import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleDestroy,
} from "@nestjs/common";
import type {
  StaffConversation,
  StaffMessage,
  User,
} from "@freshphones/contracts";
import { Database } from "../database";
import type { Prisma } from "../generated/prisma/client";
import { randomUUID } from "node:crypto";
import { CONFIG, type Config } from "../config";
import { namespace, redisConnection } from "../redis/connection";
import type { Redis } from "ioredis";

const personSelect = {
  id: true,
  name: true,
  role: true,
  image: true,
  active: true,
  supervisorId: true,
  version: true,
} as const;

const messageView = (row: {
  id: string;
  senderId: string;
  clientId: string;
  body: string;
  createdAt: Date;
}): StaffMessage => {
  return {
    id: row.id,
    senderId: row.senderId,
    clientId: row.clientId,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  };
};

type ConversationRow = Prisma.StaffConversationGetPayload<{
  include: {
    a: { select: typeof personSelect };
    b: { select: typeof personSelect };
    task: true;
  };
}>;

@Injectable()
export class MessagingService implements OnModuleDestroy {
  private presence?: Redis;

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  onModuleDestroy() {
    this.presence?.disconnect();
  }

  async heartbeat(user: User) {
    await this.staff(user);

    const now = new Date();

    await this.db.user.updateMany({
      where: {
        id: user.id,
        active: true,
        role: { not: "CUSTOMER" },
        OR: [
          { lastActiveAt: null },
          { lastActiveAt: { lt: new Date(now.getTime() - 20000) } },
        ],
      },
      data: { lastActiveAt: now },
    });

    return { ok: true };
  }

  async colleaguePresence(user: User, id: string) {
    const row = await this.conversation(user, id);

    if (!(await this.access(user, row)).canSend) {
      return { online: null, lastActiveAt: null };
    }

    const colleague = await this.db.user.findUnique({
      where: { id: row.aId === user.id ? row.bId : row.aId },
      select: { lastActiveAt: true, active: true, role: true },
    });

    const lastActiveAt =
      colleague?.active && colleague.role !== "CUSTOMER"
        ? colleague.lastActiveAt
        : null;

    return {
      online: lastActiveAt ? Date.now() - lastActiveAt.getTime() < 60000 : null,
      lastActiveAt: lastActiveAt?.toISOString() ?? null,
    };
  }

  async typing(user: User, id: string, active?: boolean) {
    const row = await this.conversation(user, id);

    if (!(await this.access(user, row)).canSend || !this.config.REDIS_URL) {
      return { typing: false };
    }

    this.presence ??= redisConnection(this.config);

    const prefix = `${namespace(this.config)}:typing:${id}:`;

    try {
      if (active !== undefined) {
        if (active) {
          await this.presence.set(prefix + user.id, "1", "EX", 6);
        } else {
          await this.presence.del(prefix + user.id);
        }
      }

      const colleague = row.aId === user.id ? row.bId : row.aId;

      return { typing: (await this.presence.exists(prefix + colleague)) === 1 };
    } catch {
      // Presence is best effort; it must never prevent sending a message.
      return { typing: false };
    }
  }

  private async staff(user: User, db: Prisma.TransactionClient = this.db) {
    const actor = await db.user.findUnique({
      where: { id: user.id },
      select: { active: true, role: true },
    });

    if (!actor?.active || actor.role === "CUSTOMER") {
      throw new ForbiddenException(
        "Messaging is available to active staff only.",
      );
    }
  }

  private async conversation(
    user: User,
    id: string,
    db: Prisma.TransactionClient = this.db,
  ) {
    await this.staff(user, db);

    if (db !== this.db) {
      await db.$queryRaw`SELECT u.id FROM "User" u JOIN "StaffConversation" c ON (u.id = c."aId" OR u.id = c."bId") WHERE c.id = ${id}::uuid ORDER BY u.id FOR SHARE OF u`;
    }

    const row = await db.staffConversation.findFirst({
      where: { id, OR: [{ aId: user.id }, { bId: user.id }] },
      include: {
        a: { select: personSelect },
        b: { select: personSelect },
        task: true,
      },
    });

    if (!row) {
      throw new NotFoundException("Conversation not found.");
    }

    const actor = row.aId === user.id ? row.a : row.b;

    if (!actor.active || actor.role === "CUSTOMER") {
      throw new ForbiddenException(
        "Messaging is available to active staff only.",
      );
    }

    return row;
  }

  async people(user: User, query: string) {
    await this.staff(user);

    const people = await this.db.user.findMany({
      where: {
        active: true,
        role: { not: "CUSTOMER" },
        id: { not: user.id },
        name: { contains: query.slice(0, 100), mode: "insensitive" },
      },
      select: personSelect,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 50,
    });

    const actor = await this.db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: personSelect,
    });

    const direct = await this.db.staffConversation.findMany({
      where: {
        scope: "direct",
        OR: [
          {
            aId: user.id,
            bId: {
              in: people.map((p) => {
                return p.id;
              }),
            },
          },
          {
            bId: user.id,
            aId: {
              in: people.map((p) => {
                return p.id;
              }),
            },
          },
        ],
      },
      include: {
        a: { select: personSelect },
        b: { select: personSelect },
        task: true,
      },
    });

    const blocks = await this.db.staffConversation.findMany({
      where: {
        accessState: "BLOCKED",
        OR: [{ aId: user.id }, { bId: user.id }],
      },
      select: { id: true, aId: true, bId: true, blockedBy: true },
    });

    const tasks = await this.db.task.findMany({
      where: {
        cancelledAt: null,
        status: { in: ["TODO", "IN_PROGRESS", "SUBMITTED"] },
        OR: [{ creatorId: user.id }, { assigneeId: user.id }],
      },
      select: { id: true, title: true, creatorId: true, assigneeId: true },
      take: 100,
    });

    return Promise.all(
      people.map(async (person) => {
        const row = direct.find((r) => {
          return r.aId === person.id || r.bId === person.id;
        });

        const blocked = blocks.find((r) => {
          return r.aId === person.id || r.bId === person.id;
        });

        const canStart =
          !blocked &&
          (row
            ? (await this.access(user, row)).canSend ||
              (["CEO", "COO"].includes(actor.role) &&
                !["BLOCKED", "REVOKED", "DECLINED"].includes(row.accessState))
            : ["CEO", "COO"].includes(actor.role) ||
              (person.role !== "CEO" &&
                (actor.supervisorId === person.id ||
                  person.supervisorId === actor.id)));

        return {
          ...this.person(person),
          canStart,
          ...(blocked
            ? {
                blockedConversation: {
                  id: blocked.id,
                  byMe: blocked.blockedBy === user.id,
                },
              }
            : {}),
          tasks: blocked
            ? []
            : tasks
                .filter((task) => {
                  return (
                    task.creatorId === person.id ||
                    task.assigneeId === person.id
                  );
                })
                .map(({ id, title }) => {
                  return { id, title };
                }),
        };
      }),
    );
  }

  private person(person: {
    id: string;
    name: string;
    role: string;
    image: string | null;
    active: boolean;
  }) {
    return {
      id: person.id,
      name: person.name,
      role: person.role,
      image: person.image,
      active: person.active,
    };
  }

  private async access(
    user: User,
    row: ConversationRow,
    db: Prisma.TransactionClient = this.db,
  ) {
    const blocked = await db.staffConversation.findFirst({
      where: { aId: row.aId, bId: row.bId, accessState: "BLOCKED" },
      select: { blockedBy: true },
    });

    const incoming = row.requestedBy !== null && row.requestedBy !== user.id;

    let canSend = false;

    const available =
      row.a.active &&
      row.b.active &&
      row.a.role !== "CUSTOMER" &&
      row.b.role !== "CUSTOMER";

    if (
      available &&
      !blocked &&
      !["PENDING", "DECLINED", "BLOCKED", "REVOKED"].includes(row.accessState)
    ) {
      if (row.taskId) {
        if (db !== this.db) {
          await db.$queryRaw`SELECT id FROM "Task" WHERE id = ${row.taskId}::uuid FOR SHARE`;
        }

        // Context access expires on reassignment or closure; it never grants general DMs.
        canSend = Boolean(
          await db.task.findFirst({
            where: {
              id: row.taskId,
              cancelledAt: null,
              status: { in: ["TODO", "IN_PROGRESS", "SUBMITTED"] },
              OR: [
                { creatorId: row.aId, assigneeId: row.bId },
                { creatorId: row.bId, assigneeId: row.aId },
              ],
            },
            select: { id: true },
          }),
        );
      } else if (["ACCEPTED", "INVITED"].includes(row.accessState)) {
        // User.version includes name/avatar edits; consent is bound to roles.
        canSend = row.aRole === row.a.role && row.bRole === row.b.role;
      } else {
        canSend =
          row.a.role !== "CEO" &&
          row.b.role !== "CEO" &&
          (row.a.supervisorId === row.bId || row.b.supervisorId === row.aId);
      }
    }

    return {
      state: blocked ? "BLOCKED" : row.accessState,
      canSend,
      incoming,
      blockedByMe: blocked?.blockedBy === user.id,
      reason: row.reason,
      taskTitle: row.task?.title ?? null,
    };
  }

  private async pair(
    user: User,
    recipientId: string,
    tx: Prisma.TransactionClient,
    taskId?: string,
  ) {
    await this.staff(user, tx);

    if (recipientId === user.id) {
      throw new BadRequestException("Choose a colleague to message.");
    }

    const recipient = await tx.user.findFirst({
      where: { id: recipientId, active: true, role: { not: "CUSTOMER" } },
    });

    if (!recipient) {
      throw new NotFoundException("Colleague unavailable.");
    }

    const [aId, bId] = [user.id, recipientId].sort();

    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${aId + ":" + bId}, 0))`;

    if (taskId) {
      const task = await tx.task.findFirst({
        where: {
          id: taskId,
          cancelledAt: null,
          status: { in: ["TODO", "IN_PROGRESS", "SUBMITTED"] },
          OR: [
            { creatorId: user.id, assigneeId: recipientId },
            { creatorId: recipientId, assigneeId: user.id },
          ],
        },
      });

      const actor = await tx.user.findUniqueOrThrow({ where: { id: user.id } });

      if (!task) {
        throw new ForbiddenException("An active assigned task is required.");
      }
    }

    const scope = taskId ?? "direct";

    const [row] = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO "StaffConversation" (id, "aId", "bId", scope, "taskId")
      VALUES (${randomUUID()}::uuid, ${aId}::uuid, ${bId}::uuid, ${scope}, ${taskId ?? null}::uuid)
      ON CONFLICT ("aId", "bId", scope) DO UPDATE SET "aId" = EXCLUDED."aId" RETURNING id`;

    const conversation = await this.conversation(user, row.id, tx);

    const colleague =
      conversation.aId === user.id ? conversation.b : conversation.a;

    if (!colleague.active || colleague.role === "CUSTOMER") {
      throw new NotFoundException("Colleague unavailable.");
    }

    return conversation;
  }

  private async record(
    tx: Prisma.TransactionClient,
    actorId: string,
    row: ConversationRow,
    state: string,
    extra: Prisma.StaffConversationUpdateInput = {},
  ) {
    await tx.staffConversation.update({
      where: { id: row.id },
      data: {
        accessState: state,
        accessUpdatedAt: new Date(),
        aVersion: row.a.version,
        bVersion: row.b.version,
        aRole: row.a.role,
        bRole: row.b.role,
        ...extra,
      },
    });

    await tx.auditEntry.create({
      data: {
        actorId,
        action: `messaging.${state.toLowerCase()}`,
        entity: "staff-messaging-access",
        recordId: row.id,
        before: { state: row.accessState },
        after: { state },
      },
    });

    await tx.changeEvent.create({
      data: { entity: "staff-message", recordId: row.id },
    });
  }

  async requestAccess(
    user: User,
    input: { recipientId: string; reason: string },
  ) {
    return this.db.$transaction(async (tx) => {
      // Audited access changes take the business lock before participant locks.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(740015)`;

      // Serialize one sender's request budget and each canonical pair's transitions.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id}, 0))`;

      const row = await this.pair(user, input.recipientId, tx);

      if ((await this.access(user, row, tx)).state === "BLOCKED") {
        throw new ForbiddenException("Messaging access is blocked.");
      }

      if (row.accessState === "PENDING") {
        const current = row.aRole === row.a.role && row.bRole === row.b.role;

        if (
          current &&
          row.requestedBy === user.id &&
          row.reason === input.reason
        ) {
          return { id: row.id };
        }

        if (current || row.requestedBy !== user.id) {
          throw new ConflictException("A message request is already pending.");
        }
        // The original sender can renew a stale request against current accounts.
        // This is a new request for the daily budget, not an idempotent replay.
      }

      if ((await this.access(user, row, tx)).canSend) {
        throw new ConflictException("Messaging access is already available.");
      }

      if (
        ["DECLINED", "REVOKED"].includes(row.accessState) &&
        row.accessUpdatedAt.getTime() > Date.now() - 7 * 86400000
      ) {
        throw new ForbiddenException(
          "You can request access again after seven days.",
        );
      }

      const recent = await tx.auditEntry.count({
        where: {
          actorId: user.id,
          entity: "staff-messaging-access",
          action: "messaging.pending",
          createdAt: { gt: new Date(Date.now() - 86400000) },
        },
      });

      if (recent >= 5) {
        throw new ForbiddenException(
          "You can send up to five message requests per day.",
        );
      }

      await this.record(tx, user.id, row, "PENDING", {
        requestedBy: user.id,
        blockedBy: null,
        reason: input.reason,
      });

      return { id: row.id };
    });
  }

  async decide(
    user: User,
    id: string,
    action: "accept" | "decline" | "block" | "revoke" | "unblock",
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(740015)`;

      const pair = await tx.staffConversation.findFirst({
        where: { id, OR: [{ aId: user.id }, { bId: user.id }] },
        select: { aId: true, bId: true },
      });

      if (!pair) {
        throw new NotFoundException("Conversation not found.");
      }

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${pair.aId + ":" + pair.bId}, 0))`;

      await tx.$queryRaw`SELECT id FROM "StaffConversation" WHERE id = ${id}::uuid FOR UPDATE`;

      const row = await this.conversation(user, id, tx);

      const other = row.aId === user.id ? row.b : row.a;

      if (["accept", "decline"].includes(action)) {
        if (row.accessState !== "PENDING" || row.requestedBy === user.id) {
          throw new ForbiddenException(
            "Only the recipient can decide a pending request.",
          );
        }

        if (
          action === "accept" &&
          (!other.active ||
            other.role === "CUSTOMER" ||
            row.a.role !== row.aRole ||
            row.b.role !== row.bRole)
        ) {
          throw new ForbiddenException(
            "Account access changed. A new request is required.",
          );
        }
      }

      const blocked = await tx.staffConversation.findFirst({
        where: { aId: row.aId, bId: row.bId, accessState: "BLOCKED" },
      });

      if (blocked && (action !== "unblock" || blocked.blockedBy !== user.id)) {
        throw new ForbiddenException(
          "Only the person who blocked this conversation can unblock it.",
        );
      }

      if (action === "unblock" && (!blocked || blocked.blockedBy !== user.id)) {
        throw new ForbiddenException(
          "This conversation was not blocked by you.",
        );
      }

      const state = {
        accept: "ACCEPTED",
        decline: "DECLINED",
        block: "BLOCKED",
        revoke: "REVOKED",
        unblock: "REVOKED",
      }[action];

      await this.record(tx, user.id, row, state, {
        blockedBy: action === "block" ? user.id : null,
      });

      if (action === "unblock") {
        await tx.staffConversation.updateMany({
          where: {
            aId: row.aId,
            bId: row.bId,
            blockedBy: user.id,
            accessState: "BLOCKED",
          },
          data: {
            accessState: "REVOKED",
            blockedBy: null,
            accessUpdatedAt: new Date(),
          },
        });
      }

      return { ok: true };
    });
  }

  async start(user: User, recipientId: string, taskId?: string) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(740015)`;

      const row = await this.pair(user, recipientId, tx, taskId);

      const actor = row.aId === user.id ? row.a : row.b;

      if (
        ["CEO", "COO"].includes(actor.role) &&
        !taskId &&
        (await this.access(user, row, tx)).state !== "BLOCKED" &&
        !["REVOKED", "DECLINED"].includes(row.accessState)
      ) {
        if (
          row.accessState !== "INVITED" ||
          row.requestedBy !== user.id ||
          row.aRole !== row.a.role ||
          row.bRole !== row.b.role
        ) {
          await this.record(tx, user.id, row, "INVITED", {
            requestedBy: user.id,
            reason: `${actor.role} invitation`,
          });
        }
      } else if (!(await this.access(user, row, tx)).canSend) {
        throw new ForbiddenException(
          "Request messaging access before starting this conversation.",
        );
      }

      return { id: row.id };
    });
  }

  async list(user: User): Promise<StaffConversation[]> {
    await this.staff(user);

    const rows = await this.db.staffConversation.findMany({
      where: { OR: [{ aId: user.id }, { bId: user.id }] },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      include: {
        a: { select: personSelect },
        b: { select: personSelect },
        task: true,
        messages: { orderBy: { seq: "desc" }, take: 1 },
      },
      take: 100,
    });

    const counts = await this.db.$queryRaw<{ id: string; unread: bigint }[]>`
      SELECT c.id, COUNT(m.id) AS unread FROM "StaffConversation" c
      JOIN "StaffMessage" m ON m."conversationId" = c.id
        AND m.seq > CASE WHEN c."aId" = ${user.id}::uuid THEN c."readA" ELSE c."readB" END
        AND m."senderId" <> ${user.id}::uuid
      WHERE c."aId" = ${user.id}::uuid OR c."bId" = ${user.id}::uuid GROUP BY c.id`;

    const unread = new Map(
      counts.map((row) => {
        return [row.id, Number(row.unread)];
      }),
    );

    return Promise.all(
      rows.map(async (row) => {
        return {
          id: row.id,
          colleague: this.person(row.aId === user.id ? row.b : row.a),
          access: await this.access(user, row),
          lastMessage: row.messages[0] ? messageView(row.messages[0]) : null,
          unread: unread.get(row.id) ?? 0,
        };
      }),
    );
  }

  async history(user: User, id: string, before?: string) {
    await this.conversation(user, id);

    const cursor = before
      ? await this.db.staffMessage.findFirst({
          where: { id: before, conversationId: id },
        })
      : null;

    if (before && !cursor) {
      throw new BadRequestException("Invalid message cursor.");
    }

    const rows = await this.db.staffMessage.findMany({
      where: {
        conversationId: id,
        ...(cursor ? { seq: { lt: cursor.seq } } : {}),
      },
      orderBy: { seq: "desc" },
      take: 51,
    });

    const more = rows.length > 50;

    const page = rows.slice(0, 50).reverse();

    return {
      items: page.map(messageView),
      nextBefore: more ? page[0].id : null,
    };
  }

  async send(
    user: User,
    id: string,
    input: { clientId: string; body: string },
  ) {
    return this.db.$transaction(async (tx) => {
      const pair = await tx.staffConversation.findFirst({
        where: { id, OR: [{ aId: user.id }, { bId: user.id }] },
        select: { aId: true, bId: true },
      });

      if (!pair) {
        throw new NotFoundException("Conversation not found.");
      }

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${pair.aId + ":" + pair.bId}, 0))`;

      await tx.$queryRaw`SELECT id FROM "StaffConversation" WHERE id = ${id}::uuid FOR UPDATE`;

      const row = await this.conversation(user, id, tx);

      if (!(await this.access(user, row, tx)).canSend) {
        throw new ForbiddenException(
          "Messaging permission is required or has expired.",
        );
      }

      const colleague = row.aId === user.id ? row.b : row.a;

      if (!colleague.active || colleague.role === "CUSTOMER") {
        throw new ForbiddenException("This colleague is no longer available.");
      }

      const existing = await tx.staffMessage.findUnique({
        where: {
          senderId_clientId: { senderId: user.id, clientId: input.clientId },
        },
      });

      if (existing) {
        if (existing.conversationId !== id || existing.body !== input.body) {
          throw new ConflictException(
            "This send identifier was already used for a different message.",
          );
        }

        return messageView(existing);
      }

      const message = await tx.staffMessage.create({
        data: { conversationId: id, senderId: user.id, ...input },
      });

      await tx.staffConversation.update({
        where: { id },
        data: { updatedAt: new Date() },
      });

      await tx.changeEvent.create({
        data: { entity: "staff-message", recordId: id },
      });

      return messageView(message);
    });
  }

  async read(user: User, id: string, messageId: string) {
    const row = await this.conversation(user, id);

    const message = await this.db.staffMessage.findFirst({
      where: { id: messageId, conversationId: id },
    });

    if (!message) {
      throw new BadRequestException("Message not found in this conversation.");
    }

    const field = row.aId === user.id ? "readA" : "readB";

    await this.db.staffConversation.updateMany({
      where: { id, [field]: { lt: message.seq } },
      data: { [field]: message.seq },
    });

    return { ok: true };
  }
}
