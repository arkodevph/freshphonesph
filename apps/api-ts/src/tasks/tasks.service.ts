import { replayCooWrite } from "../coo-security/request-replay";
import { staffScope, taskScope } from "../records/scope";
import {
  businessRole,
  type taskWorkUpdateSchema,
} from "@freshphones/contracts";
import type { z } from "zod";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { User } from "@freshphones/contracts";
import { allowed, requireCurrentUser } from "../auth/access";
import { Database } from "../database";
import {
  Prisma,
  type KpiDecision,
  type TaskPriority,
} from "../generated/prisma/client";
import {
  PrivateStorageService,
  type PrivateUpload,
} from "../storage/private-storage.service";
import { queueTaskEmail } from "../staff/email-queue";
import { assignmentId } from "./assignment-key";

const taskInclude = {
  assignee: { select: { id: true, name: true, role: true } },
  creator: { select: { id: true, name: true } },
  attachment: {
    select: { id: true, originalName: true, mimeType: true, size: true },
  },
  review: { include: { reviewer: { select: { name: true } } } },
} as const;

type TaskRow = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;

const json = (value: unknown): Prisma.InputJsonValue => {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
};

const pageSize = 20;

function view(row: TaskRow, showReview: boolean) {
  return {
    id: row.id,
    title: row.title,
    instructions: row.instructions,
    assigneeId: row.assigneeId,
    assigneeName: row.assignee.name,
    creatorId: row.creatorId,
    creatorName: row.creator.name,
    priority: row.priority,
    deadline: row.deadline.toISOString(),
    status: row.status,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancellationReason: row.cancellationReason,
    report: row.report,
    workProgress: row.progressUpdatedAt
      ? {
          note: row.progressNote,
          percent: row.progressPercent,
          blocker: row.progressBlocker,
          workUrl: row.progressWorkUrl,
          updatedAt: row.progressUpdatedAt.toISOString(),
        }
      : null,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    lateFlag: row.lateFlag,
    attachment: row.attachment
      ? {
          id: row.attachment.id,
          fileName: row.attachment.originalName,
          mimeType: row.attachment.mimeType,
          size: row.attachment.size,
        }
      : null,
    reviewed: Boolean(row.review),
    review:
      showReview && row.review
        ? {
            id: row.review.id,
            reviewerName: row.review.reviewer.name,
            factualEvidence: row.review.factualEvidence,
            evaluation: row.review.evaluation,
            recommendation: row.review.recommendation,
            decision: row.review.decision,
            createdAt: row.review.createdAt.toISOString(),
          }
        : null,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class TasksService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(PrivateStorageService)
    private readonly storage: PrivateStorageService,
  ) {}

  private taskView(user: User, row: Parameters<typeof view>[0]) {
    const result = view(row, allowed(user, "KPI_REVIEW"));

    if (
      businessRole(user.role) === "KPI_OFFICER" &&
      row.assigneeId !== user.id
    ) {
      return {
        ...result,
        instructions: "",
        report: "",
        attachment: null,
        workProgress: null,
      };
    }

    return result;
  }
  private staff(user: User) {
    if (user.role === "CUSTOMER") {
      throw new ForbiddenException("Staff access required.");
    }
  }
  private visible(user: User, task: { assigneeId: string }) {
    this.staff(user);

    if (
      allowed(user, "TASK_ASSIGN") ||
      allowed(user, "KPI_REVIEW") ||
      task.assigneeId === user.id
    ) {
      return;
    }

    throw new NotFoundException("Task not found.");
  }
  private async write<T>(
    user: User,
    run: (
      tx: Prisma.TransactionClient,
      current: {
        id: string;
        role: User["role"];
        active: boolean;
        hrConfidentialAccess: boolean;
      },
    ) => Promise<T>,
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(740015)`;

      const current = await tx.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          role: true,
          active: true,
          hrConfidentialAccess: true,
        },
      });

      if (!current?.active || current.role === "CUSTOMER") {
        throw new ForbiddenException("Staff access required.");
      }

      return replayCooWrite(tx, user.id, () => {
        return run(tx, current);
      });
    });
  }
  private async record(
    tx: Prisma.TransactionClient,
    actorId: string,
    taskId: string,
    action: string,
    before: unknown,
    after: unknown,
  ) {
    await tx.auditEntry.create({
      data: {
        actorId,
        action,
        entity: "task",
        recordId: taskId,
        before: before === null ? Prisma.JsonNull : json(before),
        after: json(after),
      },
    });

    await tx.changeEvent.create({ data: { entity: "task", recordId: taskId } });
  }

  async assignees(user: User) {
    if (!allowed(user, "TASK_ASSIGN")) {
      throw new ForbiddenException("Task assignment access required.");
    }

    return this.db.user.findMany({
      where: staffScope(user),
      select: { id: true, name: true, role: true, image: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    });
  }
  async list(
    user: User,
    query: {
      page: number;
      status?: "TODO" | "IN_PROGRESS" | "SUBMITTED" | "DONE" | "CANCELLED";
      view?: "own" | "team";
    },
  ) {
    user = await requireCurrentUser(this.db, user, "TASK_READ");

    this.staff(user);

    if (query.view && businessRole(user.role) !== "PIONEER_AGENT") {
      throw new ForbiddenException(
        "Pioneer task views are unavailable for this role.",
      );
    }

    const where: Prisma.TaskWhereInput = {
      ...taskScope(user),
      ...(query.status ? { status: query.status } : {}),
      ...(query.view === "own" ? { assigneeId: user.id } : {}),
      ...(query.view === "team"
        ? {
            AND: [
              {
                assignee: {
                  active: true,
                  role: "AGENT",
                  supervisorId: user.id,
                },
              },
            ],
          }
        : {}),
    };

    const [rows, count] = await this.db.$transaction([
      this.db.task.findMany({
        where,
        include: taskInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.task.count({ where }),
    ]);

    return {
      results: rows.map((row) => {
        return this.taskView(user, row);
      }),
      count,
      page: query.page,
      pageSize,
    };
  }
  async detail(user: User, id: string) {
    user = await requireCurrentUser(this.db, user, "TASK_READ");

    const row = await this.db.task.findFirst({
      where: { id, ...taskScope(user) },
      include: taskInclude,
    });

    if (!row) {
      throw new NotFoundException("Task not found.");
    }

    this.visible(user, row);

    return this.taskView(user, row);
  }
  async activity(user: User, id: string) {
    // Reuse current permissions and task scope before exposing any event metadata.
    await this.detail(user, id);

    const rows = await this.db.auditEntry.findMany({
      where: { entity: "task", recordId: id },
      select: {
        id: true,
        action: true,
        createdAt: true,
        actor: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });

    return rows.map((row) => {
      return {
        id: row.id,
        action: row.action,
        actorName: row.actor.name,
        createdAt: row.createdAt.toISOString(),
      };
    });
  }
  async create(
    user: User,
    input: {
      title: string;
      instructions: string;
      assigneeId: string;
      priority: TaskPriority;
      deadline: string;
    },
    key?: string,
  ) {
    if (!allowed(user, "TASK_ASSIGN")) {
      throw new ForbiddenException("Task assignment access required.");
    }

    const deadline = new Date(input.deadline);

    return this.write(user, async (tx, current) => {
      if (!allowed(current, "TASK_ASSIGN")) {
        throw new ForbiddenException("Your task access has changed.");
      }

      const assignee = await tx.user.findFirst({
        where: {
          id: input.assigneeId,
          ...staffScope({ id: user.id, role: current.role }),
        },
        select: { active: true, role: true },
      });

      if (!assignee?.active || assignee.role === "CUSTOMER") {
        throw new BadRequestException("Choose an active staff assignee.");
      }

      const id =
        businessRole(current.role) === "PIONEER_AGENT" && key !== undefined
          ? assignmentId(user.id, key)
          : undefined;

      if (id) {
        const existing = await tx.task.findUnique({
          where: { id },
          include: taskInclude,
        });

        if (existing) {
          if (
            existing.creatorId !== user.id ||
            existing.assigneeId.toLowerCase() !==
              input.assigneeId.toLowerCase() ||
            existing.title !== input.title ||
            existing.instructions !== input.instructions ||
            existing.priority !== input.priority ||
            existing.deadline.getTime() !== deadline.getTime()
          ) {
            throw new ConflictException(
              "This assignment key was already used for different task details.",
            );
          }

          return this.taskView({ ...user, role: current.role }, existing);
        }
      }

      if (
        !Number.isFinite(deadline.getTime()) ||
        deadline.getTime() <= Date.now()
      ) {
        throw new BadRequestException("Choose a future deadline.");
      }

      const row = await tx.task.create({
        data: {
          ...(id ? { id } : {}),
          title: input.title,
          instructions: input.instructions,
          assigneeId: input.assigneeId,
          creatorId: user.id,
          priority: input.priority,
          deadline,
        },
        include: taskInclude,
      });

      await this.record(tx, user.id, row.id, "task.assigned", null, {
        title: row.title,
        assigneeId: row.assigneeId,
        deadline: row.deadline.toISOString(),
        priority: row.priority,
      });

      await queueTaskEmail(tx, row, "TASK_ASSIGNED");

      return view(row, allowed(current, "KPI_REVIEW"));
    });
  }
  async edit(
    user: User,
    id: string,
    input: {
      version: number;
      title?: string;
      instructions?: string;
      assigneeId?: string;
      priority?: TaskPriority;
      deadline?: string;
    },
  ) {
    return this.write(user, async (tx, current) => {
      if (!allowed(current, "TASK_ASSIGN")) {
        throw new ForbiddenException("Your task access has changed.");
      }

      const actor = { ...user, ...current };

      const before = await tx.task.findFirst({
        where: { id, ...taskScope(actor) },
      });

      if (!before) {
        throw new NotFoundException("Task not found.");
      }

      if (before.version !== input.version) {
        throw new ConflictException(
          "Task changed. Load the latest task before editing.",
        );
      }

      if (!["TODO", "IN_PROGRESS"].includes(before.status)) {
        throw new ConflictException(
          "Only tasks awaiting submission can be edited.",
        );
      }

      // KPI's summary-only access must not overwrite hidden task instructions.
      if (
        businessRole(current.role) === "KPI_OFFICER" &&
        before.assigneeId !== user.id &&
        input.instructions !== undefined
      ) {
        throw new ForbiddenException(
          "Task instructions are private to the assignee.",
        );
      }

      const deadline =
        input.deadline === undefined
          ? before.deadline
          : new Date(input.deadline);

      const reassigned =
        input.assigneeId !== undefined &&
        input.assigneeId !== before.assigneeId;

      if (
        (deadline.getTime() !== before.deadline.getTime() || reassigned) &&
        deadline.getTime() <= Date.now()
      ) {
        throw new BadRequestException(
          "Choose a future deadline when rescheduling or reassigning a task.",
        );
      }

      if (input.assigneeId !== undefined) {
        const assignee = await tx.user.findFirst({
          where: { id: input.assigneeId, ...staffScope(actor) },
        });

        if (!assignee?.active || assignee.role === "CUSTOMER") {
          throw new BadRequestException(
            "Choose an active staff assignee in your workspace.",
          );
        }
      }

      const { version: _version, ...fields } = input;

      const changed = await tx.task.updateMany({
        where: { id, version: input.version, status: before.status },
        data: {
          ...fields,
          deadline,
          ...(reassigned
            ? {
                status: "TODO" as const,
                progressNote: "",
                progressPercent: null,
                progressBlocker: "",
                progressWorkUrl: "",
                progressUpdatedAt: null,
              }
            : {}),
          ...(reassigned || deadline.getTime() !== before.deadline.getTime()
            ? { assignmentRevision: { increment: 1 } }
            : {}),
          version: { increment: 1 },
        },
      });

      if (!changed.count) {
        throw new ConflictException(
          "Task changed. Load the latest task before editing.",
        );
      }

      const row = await tx.task.findUniqueOrThrow({
        where: { id },
        include: taskInclude,
      });

      await this.record(
        tx,
        user.id,
        id,
        reassigned ? "task.reassigned" : "task.updated",
        {
          title: before.title,
          instructions: before.instructions,
          assigneeId: before.assigneeId,
          deadline: before.deadline,
          priority: before.priority,
          status: before.status,
          version: before.version,
        },
        {
          title: row.title,
          instructions: row.instructions,
          assigneeId: row.assigneeId,
          deadline: row.deadline,
          priority: row.priority,
          status: row.status,
          version: row.version,
        },
      );

      if (reassigned || deadline.getTime() !== before.deadline.getTime()) {
        await tx.taskAlertRead.deleteMany({ where: { taskId: id } });

        await queueTaskEmail(tx, row, "TASK_ASSIGNED");
      }

      return this.taskView(actor, row);
    });
  }

  async cancel(user: User, id: string, version: number, reason: string) {
    return this.write(user, async (tx, current) => {
      if (!allowed(current, "TASK_ASSIGN")) {
        throw new ForbiddenException("Your task access has changed.");
      }

      const actor = { ...user, ...current };

      const before = await tx.task.findFirst({
        where: { id, ...taskScope(actor) },
      });

      if (!before) {
        throw new NotFoundException("Task not found.");
      }

      if (before.version !== version) {
        throw new ConflictException(
          "Task changed. Load the latest task before cancelling.",
        );
      }

      if (!["TODO", "IN_PROGRESS"].includes(before.status)) {
        throw new ConflictException(
          "Only tasks awaiting submission can be cancelled.",
        );
      }

      const changed = await tx.task.updateMany({
        where: { id, version, status: before.status },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancellationReason: reason,
          version: { increment: 1 },
        },
      });

      if (!changed.count) {
        throw new ConflictException(
          "Task changed. Load the latest task before cancelling.",
        );
      }

      const row = await tx.task.findUniqueOrThrow({
        where: { id },
        include: taskInclude,
      });

      await this.record(
        tx,
        user.id,
        id,
        "task.cancelled",
        { status: before.status, version: before.version },
        {
          status: row.status,
          reason,
          cancelledAt: row.cancelledAt,
          version: row.version,
        },
      );

      return this.taskView(actor, row);
    });
  }

  async progressUpdate(
    user: User,
    id: string,
    input: z.infer<typeof taskWorkUpdateSchema>,
  ) {
    return this.write(user, async (tx, current) => {
      if (!allowed(current, "TASK_SUBMIT")) {
        throw new ForbiddenException(
          "Your task submission access has changed.",
        );
      }

      const before = await tx.task.findFirst({
        where: { id, assigneeId: user.id },
      });

      if (!before) {
        throw new NotFoundException("Task not found.");
      }

      if (
        before.version !== input.version ||
        !["TODO", "IN_PROGRESS"].includes(before.status)
      ) {
        throw new ConflictException(
          "Task changed. Load the latest task before sharing an update.",
        );
      }

      const changed = await tx.task.updateMany({
        where: {
          id,
          version: input.version,
          assigneeId: user.id,
          status: before.status,
        },
        data: {
          progressNote: input.note,
          progressPercent: input.percent,
          progressBlocker: input.blocker,
          progressWorkUrl: input.workUrl,
          progressUpdatedAt: new Date(),
          status: "IN_PROGRESS",
          version: { increment: 1 },
        },
      });

      if (!changed.count) {
        throw new ConflictException(
          "Task changed. Load the latest task before sharing an update.",
        );
      }

      const row = await tx.task.findUniqueOrThrow({
        where: { id },
        include: taskInclude,
      });

      await this.record(
        tx,
        user.id,
        id,
        "task.work_progress_shared",
        {
          note: before.progressNote,
          percent: before.progressPercent,
          blocker: before.progressBlocker,
          workUrl: before.progressWorkUrl,
          version: before.version,
        },
        {
          note: row.progressNote,
          percent: row.progressPercent,
          blocker: row.progressBlocker,
          workUrl: row.progressWorkUrl,
          updatedAt: row.progressUpdatedAt,
          version: row.version,
        },
      );

      return this.taskView({ ...user, ...current }, row);
    });
  }

  async start(user: User, id: string, version: number) {
    return this.write(user, async (tx, current) => {
      if (!allowed(current, "TASK_SUBMIT")) {
        throw new ForbiddenException(
          "Your task submission access has changed.",
        );
      }

      const before = await tx.task.findUnique({ where: { id } });

      if (!before || before.assigneeId !== user.id) {
        throw new NotFoundException("Task not found.");
      }

      if (before.version !== version) {
        throw new ConflictException("Task changed. Refresh and try again.");
      }

      if (before.status !== "TODO") {
        throw new ConflictException("Only a new task can be started.");
      }

      const row = await tx.task.update({
        where: { id },
        data: { status: "IN_PROGRESS", version: { increment: 1 } },
        include: taskInclude,
      });

      await this.record(
        tx,
        user.id,
        id,
        "task.started",
        { status: before.status },
        { status: row.status },
      );

      return view(row, allowed(current, "KPI_REVIEW"));
    });
  }
  async submit(
    user: User,
    id: string,
    version: number,
    report: string,
    upload?: PrivateUpload,
  ) {
    this.staff(user);

    if (!report && !upload) {
      throw new BadRequestException(
        "Add a report or an attachment before submitting.",
      );
    }

    const file = upload ? this.storage.validateDocument(upload) : undefined;

    const storageKey = file ? await this.storage.saveDocument(file) : undefined;

    try {
      return await this.write(user, async (tx, current) => {
        if (!allowed(current, "TASK_SUBMIT")) {
          throw new ForbiddenException(
            "Your task submission access has changed.",
          );
        }

        const before = await tx.task.findUnique({ where: { id } });

        if (!before || before.assigneeId !== user.id) {
          throw new NotFoundException("Task not found.");
        }

        if (before.version !== version) {
          throw new ConflictException("Task changed. Refresh and try again.");
        }

        if (before.status !== "TODO" && before.status !== "IN_PROGRESS") {
          throw new ConflictException("Task was already submitted.");
        }

        const submittedAt = new Date();

        const stored =
          file && storageKey
            ? await tx.storedFile.create({
                data: {
                  storageKey,
                  originalName:
                    Array.from(file.originalname).slice(0, 255).join("") ||
                    "task-evidence",
                  mimeType: file.mimetype,
                  size: file.size,
                  uploadedById: user.id,
                },
              })
            : null;

        const row = await tx.task.update({
          where: { id },
          data: {
            status: "SUBMITTED",
            report,
            submittedAt,
            lateFlag: submittedAt.getTime() > before.deadline.getTime(),
            ...(stored ? { attachmentFileId: stored.id } : {}),
            version: { increment: 1 },
          },
          include: taskInclude,
        });

        await this.record(
          tx,
          user.id,
          id,
          "task.submitted",
          { status: before.status },
          {
            status: row.status,
            submittedAt: row.submittedAt?.toISOString(),
            lateFlag: row.lateFlag,
            hasReport: Boolean(report),
            attachmentFileId: row.attachmentFileId,
          },
        );

        return view(row, allowed(current, "KPI_REVIEW"));
      });
    } catch (error) {
      if (storageKey) {
        await this.storage.remove(storageKey);
      }

      throw error;
    }
  }
  async complete(user: User, id: string, version: number) {
    if (!allowed(user, "TASK_ASSIGN")) {
      throw new ForbiddenException("Task assignment access required.");
    }

    return this.write(user, async (tx, current) => {
      if (!allowed(current, "TASK_ASSIGN")) {
        throw new ForbiddenException("Your task access has changed.");
      }

      const before = await tx.task.findFirst({
        where: { id, ...taskScope({ id: user.id, role: current.role }) },
        include: { review: { select: { id: true } } },
      });

      if (!before) {
        throw new NotFoundException("Task not found.");
      }

      if (before.version !== version) {
        throw new ConflictException("Task changed. Refresh and try again.");
      }

      if (before.status !== "SUBMITTED") {
        throw new ConflictException("Only submitted tasks can be completed.");
      }

      if (before.lateFlag && !before.review) {
        throw new ConflictException(
          "A late submission needs a human KPI review first.",
        );
      }

      const row = await tx.task.update({
        where: { id },
        data: { status: "DONE", version: { increment: 1 } },
        include: taskInclude,
      });

      await this.record(
        tx,
        user.id,
        id,
        "task.completed",
        { status: before.status },
        { status: row.status },
      );

      return view(row, allowed(current, "KPI_REVIEW"));
    });
  }
  async attachment(user: User, id: string) {
    if (businessRole(user.role) === "KPI_OFFICER") {
      const own = await this.db.task.count({
        where: { id, assigneeId: user.id },
      });

      if (!own) {
        throw new NotFoundException("Task attachment not found.");
      }
    }

    this.staff(user);

    const row = await this.db.task.findFirst({
      where: { id, ...taskScope(user) },
      include: { attachment: true },
    });

    if (
      !row?.attachment ||
      !(
        row.assigneeId === user.id ||
        allowed(user, "TASK_ASSIGN") ||
        allowed(user, "KPI_REVIEW")
      )
    ) {
      throw new NotFoundException("Task attachment not found.");
    }

    return {
      data: await this.storage.read(row.attachment.storageKey),
      mimeType: row.attachment.mimeType,
      originalName: row.attachment.originalName,
    };
  }
  async kpiQueue(user: User, page: number) {
    user = await requireCurrentUser(this.db, user, "KPI_REVIEW");

    if (!allowed(user, "KPI_REVIEW")) {
      throw new ForbiddenException("KPI review access required.");
    }

    const where: Prisma.TaskWhereInput = {
      ...taskScope(user),
      status: "SUBMITTED",
      lateFlag: true,
      review: { is: null },
    };

    const [rows, count] = await this.db.$transaction([
      this.db.task.findMany({
        where,
        include: taskInclude,
        orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.task.count({ where }),
    ]);

    return {
      results: rows.map((row) => {
        return this.taskView(user, row);
      }),
      count,
      page,
      pageSize,
    };
  }
  async kpiReviews(user: User, page: number) {
    user = await requireCurrentUser(this.db, user, "KPI_REVIEW");

    if (!allowed(user, "KPI_REVIEW")) {
      throw new ForbiddenException("KPI review access required.");
    }

    const [rows, count] = await this.db.$transaction([
      this.db.kpiReview.findMany({
        where: { task: taskScope(user) },
        include: {
          task: {
            select: { title: true, assignee: { select: { name: true } } },
          },
          reviewer: { select: { name: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.kpiReview.count({ where: { task: taskScope(user) } }),
    ]);

    return {
      results: rows.map((row) => {
        return {
          id: row.id,
          taskId: row.taskId,
          taskTitle: row.task.title,
          assigneeName: row.task.assignee.name,
          reviewerName: row.reviewer.name,
          factualEvidence: row.factualEvidence,
          evaluation: row.evaluation,
          recommendation: row.recommendation,
          decision: row.decision,
          createdAt: row.createdAt.toISOString(),
        };
      }),
      count,
      page,
      pageSize,
    };
  }
  async review(
    user: User,
    input: {
      taskId: string;
      version: number;
      evaluation: string;
      recommendation: string;
      decision: KpiDecision;
    },
  ) {
    if (!allowed(user, "KPI_REVIEW")) {
      throw new ForbiddenException("KPI review access required.");
    }

    return this.write(user, async (tx, current) => {
      if (!allowed(current, "KPI_REVIEW")) {
        throw new ForbiddenException("Your KPI access has changed.");
      }

      const task = await tx.task.findFirst({
        where: { id: input.taskId, ...taskScope(current) },
        include: { review: { select: { id: true } } },
      });

      if (!task) {
        throw new NotFoundException("Task not found.");
      }

      if (task.version !== input.version) {
        throw new ConflictException("Task changed. Refresh and review it.");
      }

      if (task.status !== "SUBMITTED" || task.review) {
        throw new ConflictException(
          "Only an unreviewed submission can be reviewed.",
        );
      }

      const evidence = `Submitted ${task.submittedAt!.toISOString()} vs deadline ${task.deadline.toISOString()} (${task.lateFlag ? "LATE" : "on time"}).`;

      const review = await tx.kpiReview.create({
        data: {
          taskId: task.id,
          reviewerId: user.id,
          factualEvidence: evidence,
          evaluation: input.evaluation,
          recommendation: input.recommendation,
          decision: input.decision,
        },
      });

      await tx.task.update({
        where: { id: task.id },
        data: { version: { increment: 1 } },
      });

      await this.record(
        tx,
        user.id,
        task.id,
        "kpi.reviewed",
        { reviewed: false },
        {
          reviewed: true,
          reviewId: review.id,
          decision: review.decision,
          reviewerId: user.id,
        },
      );

      return {
        id: review.id,
        taskId: task.id,
        decision: review.decision,
        factualEvidence: evidence,
        evaluation: review.evaluation,
        recommendation: review.recommendation,
        createdAt: review.createdAt.toISOString(),
      };
    });
  }
}
