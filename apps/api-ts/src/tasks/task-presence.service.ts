import {
  businessRole,
  type TaskPresenceInput,
  type TaskPresenceSnapshot,
  type User,
} from "@freshphones/contracts";
import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import type { Redis } from "ioredis";
import { z } from "zod";
import { allowed, requireCurrentUser } from "../auth/access";
import { CONFIG, type Config } from "../config";
import { Database } from "../database";
import { taskScope, taskViewerScope } from "../records/scope";
import { namespace, redisConnection } from "../redis/connection";

// One bounded registry per task. Redis time keeps expiry consistent across API replicas.
const registry = `
local clock = redis.call('TIME')
local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)
local entries = redis.call('HGETALL', KEYS[1])
for i = 1, #entries, 2 do
  local record = cjson.decode(entries[i + 1])
  if record.expiresAt <= now then redis.call('HDEL', KEYS[1], entries[i]) end
end
if ARGV[1] == 'left' then
  redis.call('HDEL', KEYS[1], ARGV[2])
elseif ARGV[1] ~= 'read' then
  if redis.call('HEXISTS', KEYS[1], ARGV[2]) == 0 and redis.call('HLEN', KEYS[1]) >= 64 then
    return {'full'}
  end
  local editingUntil = 0
  if ARGV[1] == 'editing' then editingUntil = now + 6000 end
  redis.call('HSET', KEYS[1], ARGV[2], cjson.encode({userId = ARGV[3], expiresAt = now + 30000, editingUntil = editingUntil}))
  redis.call('EXPIRE', KEYS[1], 30)
end
local result = {tostring(now)}
local values = redis.call('HVALS', KEYS[1])
for i = 1, #values do result[#result + 1] = values[i] end
return result
`;

const entrySchema = z.object({
  userId: z.string().uuid(),
  expiresAt: z.number(),
  editingUntil: z.number(),
});

@Injectable()
export class TaskPresenceService implements OnModuleDestroy, OnModuleInit {
  private redis?: Redis;

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  onModuleInit() {
    if (this.config.REDIS_URL) {
      this.redis = redisConnection(this.config, false, 2000);
    }
  }

  onModuleDestroy() {
    this.redis?.disconnect();
  }

  async snapshot(
    user: User,
    id: string,
    input?: TaskPresenceInput,
  ): Promise<TaskPresenceSnapshot> {
    user = await requireCurrentUser(this.db, user, "TASK_READ");

    const task = await this.db.task.findFirst({
      where: { id, ...taskScope(user) },
      select: { assigneeId: true, status: true },
    });

    if (!task) {
      throw new NotFoundException("Task not found.");
    }

    if (
      businessRole(user.role) === "KPI_OFFICER" &&
      task.assigneeId !== user.id
    ) {
      throw new ForbiddenException(
        "Private work presence is outside your task review access.",
      );
    }

    const mayEdit = (
      person: Pick<User, "id" | "role" | "hrConfidentialAccess">,
    ) => {
      return (
        person.id === task.assigneeId &&
        allowed(person, "TASK_SUBMIT") &&
        ["TODO", "IN_PROGRESS"].includes(task.status)
      );
    };

    if (input?.state === "editing" && !mayEdit(user)) {
      throw new ForbiddenException(
        "Only the current assignee can edit unfinished task work.",
      );
    }

    const unavailable: TaskPresenceSnapshot = {
      available: false,
      participants: [],
    };

    if (!this.config.REDIS_URL) {
      return unavailable;
    }

    let entries: z.infer<typeof entrySchema>[];

    let now: number;

    try {
      this.redis ??= redisConnection(this.config, false, 2000);

      const result = z
        .array(z.string())
        .parse(
          await this.redis.eval(
            registry,
            1,
            `${namespace(this.config)}:task-presence:${id}`,
            input?.state ?? "read",
            input ? `${user.id}:${input.sessionId}` : "",
            user.id,
          ),
        );

      now = Number(result[0]);

      if (!Number.isFinite(now)) {
        return unavailable;
      }

      entries = result.slice(1).map((value) => {
        return entrySchema.parse(JSON.parse(value));
      });
    } catch {
      return unavailable;
    }

    if (!entries.length) return { available: true, participants: [] };

    // Redis may have stalled while the task was reassigned. Confirm the
    // assignment and the caller's scope before looking up any names.
    const assignee = await this.db.user.findFirst({
      where: {
        id: task.assigneeId,
        assignedTasks: { some: { id, ...taskScope(user) } },
      },
      select: {
        id: true,
        role: true,
        active: true,
        supervisorId: true,
        supervisor: { select: { active: true, supervisorId: true } },
      },
    });
    if (!assignee) return unavailable;

    const people = await this.db.user.findMany({
      where: {
        id: {
          in: [
            ...new Set(
              entries.map((entry) => {
                return entry.userId;
              }),
            ),
          ],
        },
        active: true,
        role: { not: "CUSTOMER" },
        AND: taskViewerScope(assignee),
      },
      select: {
        id: true,
        name: true,
        image: true,
        role: true,
        hrConfidentialAccess: true,
      },
    });

    const participants: TaskPresenceSnapshot["participants"] = [];

    // Recheck participants as well as the caller so reassigned/deactivated staff disappear.
    for (const person of people) {
      if (
        !allowed(person, "TASK_READ") ||
        (businessRole(person.role) === "KPI_OFFICER" &&
          person.id !== task.assigneeId)
      ) {
        continue;
      }

      participants.push({
        id: person.id,
        name: person.name,
        image: person.image,
        self: person.id === user.id,
        state:
          mayEdit(person) &&
          entries.some((entry) => {
            return entry.userId === person.id && entry.editingUntil > now;
          })
            ? "editing"
            : "viewing",
      });
    }

    participants.sort((a, b) => {
      return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    });

    return { available: true, participants };
  }
}
