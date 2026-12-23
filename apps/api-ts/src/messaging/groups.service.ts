import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  StaffGroup,
  StaffGroupMessage,
  User,
  groupMessageSchema,
  staffGroupSchema,
} from "@freshphones/contracts";
import type { z } from "zod";
import type { Prisma } from "../generated/prisma/client";
import { Database } from "../database";

const senderSelect = { id: true, name: true, role: true } as const;

const messageInclude = { sender: { select: senderSelect } } as const;

type MessageRow = Prisma.StaffGroupMessageGetPayload<{
  include: typeof messageInclude;
}>;

function view(row: MessageRow): StaffGroupMessage {
  return {
    id: row.id,
    clientId: row.clientId,
    senderId: row.senderId,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    sender: row.sender,
    important: row.important,
    share:
      row.shareTitle && row.shareUrl
        ? { title: row.shareTitle, url: row.shareUrl }
        : null,
  };
}

@Injectable()
export class MessagingGroupsService {
  constructor(@Inject(Database) private readonly db: Database) {}

  private async staff(user: User, tx: Prisma.TransactionClient = this.db) {
    const actor = await tx.user.findUnique({
      where: { id: user.id },
      select: { id: true, active: true, role: true },
    });

    if (!actor?.active || actor.role === "CUSTOMER") {
      throw new ForbiddenException(
        "Groups are available to active staff only.",
      );
    }

    return actor;
  }

  private canPublish(role: string) {
    return ["CEO", "SYSTEM_ADMIN"].includes(role);
  }

  private async member(
    user: User,
    id: string,
    tx: Prisma.TransactionClient = this.db,
  ) {
    const actor = await this.staff(user, tx);

    const member = await tx.staffGroupMember.findUnique({
      where: { groupId_userId: { groupId: id, userId: user.id } },
    });

    if (!member) {
      throw new NotFoundException("Group not found.");
    }

    return { actor, member };
  }

  async create(user: User, input: z.infer<typeof staffGroupSchema>) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(740015)`;

      const ids = [...new Set([user.id, ...input.memberIds])].sort();

      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR SHARE`;

      const actor = await this.staff(user, tx);

      if (!this.canPublish(actor.role)) {
        throw new ForbiddenException(
          "Only admins and the CEO can create groups.",
        );
      }

      const count = await tx.user.count({
        where: { id: { in: ids }, active: true, role: { not: "CUSTOMER" } },
      });

      if (count !== ids.length || ids.length < 2) {
        throw new BadRequestException(
          "Choose at least one available staff member.",
        );
      }

      const group = await tx.staffGroup.create({
        data: {
          name: input.name,
          creatorId: actor.id,
          members: {
            create: ids.map((userId) => {
              return { userId };
            }),
          },
        },
      });

      await tx.auditEntry.create({
        data: {
          actorId: user.id,
          action: "messaging.group_created",
          entity: "staff-group",
          recordId: group.id,
          after: { name: group.name, memberIds: ids },
        },
      });

      await tx.changeEvent.create({
        data: { entity: "staff-group", recordId: group.id },
      });

      return { id: group.id };
    });
  }

  async list(user: User): Promise<StaffGroup[]> {
    const actor = await this.staff(user);

    const rows = await this.db.staffGroup.findMany({
      where: { members: { some: { userId: user.id } } },
      include: {
        members: { include: { user: { select: senderSelect } } },
        messages: {
          orderBy: { seq: "desc" },
          take: 1,
          include: messageInclude,
        },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: 100,
    });

    const unread = await this.db.$queryRaw<{ id: string; count: bigint }[]>`
      SELECT g."groupId" AS id, count(m.id) AS count FROM "StaffGroupMember" g
      JOIN "StaffGroupMessage" m ON m."groupId" = g."groupId" AND m.seq > g."readSeq" AND m."senderId" <> ${user.id}::uuid
      WHERE g."userId" = ${user.id}::uuid GROUP BY g."groupId"`;

    const counts = new Map(
      unread.map((row) => {
        return [row.id, Number(row.count)];
      }),
    );

    return rows.map((row) => {
      return {
        id: row.id,
        name: row.name,
        canPublish: this.canPublish(actor.role),
        members: row.members.map((member) => {
          return member.user;
        }),
        lastMessage: row.messages[0] ? view(row.messages[0]) : null,
        unread: counts.get(row.id) ?? 0,
      };
    });
  }

  async history(user: User, id: string, before?: string) {
    await this.member(user, id);

    const cursor = before
      ? await this.db.staffGroupMessage.findFirst({
          where: { id: before, groupId: id },
        })
      : null;

    if (before && !cursor) {
      throw new BadRequestException("Invalid group message cursor.");
    }

    const rows = await this.db.staffGroupMessage.findMany({
      where: { groupId: id, ...(cursor ? { seq: { lt: cursor.seq } } : {}) },
      orderBy: { seq: "desc" },
      take: 51,
      include: messageInclude,
    });

    const page = rows.slice(0, 50).reverse();

    return {
      items: page.map(view),
      nextBefore: rows.length > 50 ? page[0].id : null,
    };
  }

  async send(
    user: User,
    id: string,
    input: z.infer<typeof groupMessageSchema>,
  ) {
    return this.db.$transaction(async (tx) => {
      // Account/retention writes share this lock before locking the actor/group.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(740015)`;

      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id}::uuid FOR SHARE`;

      await tx.$queryRaw`SELECT id FROM "StaffGroup" WHERE id = ${id}::uuid FOR UPDATE`;

      const { actor } = await this.member(user, id, tx);

      if (!this.canPublish(actor.role)) {
        throw new ForbiddenException(
          "Only admins and the CEO can publish group updates.",
        );
      }

      const previous = await tx.staffGroupMessage.findUnique({
        where: {
          senderId_clientId: { senderId: user.id, clientId: input.clientId },
        },
        include: messageInclude,
      });

      if (previous) {
        if (
          previous.groupId !== id ||
          previous.body !== input.body ||
          previous.important !== input.important ||
          previous.shareTitle !== (input.share?.title ?? null) ||
          previous.shareUrl !== (input.share?.url ?? null)
        ) {
          throw new ConflictException(
            "This send identifier was already used for a different update.",
          );
        }

        return view(previous);
      }

      const row = await tx.staffGroupMessage.create({
        data: {
          groupId: id,
          senderId: user.id,
          clientId: input.clientId,
          body: input.body,
          important: input.important,
          shareTitle: input.share?.title,
          shareUrl: input.share?.url,
        },
        include: messageInclude,
      });

      await tx.staffGroup.update({
        where: { id },
        data: { updatedAt: new Date() },
      });

      await tx.changeEvent.create({
        data: { entity: "staff-group", recordId: id },
      });

      return view(row);
    });
  }

  async read(user: User, id: string, messageId: string) {
    await this.member(user, id);

    const message = await this.db.staffGroupMessage.findFirst({
      where: { id: messageId, groupId: id },
    });

    if (!message) {
      throw new BadRequestException("Message not found in this group.");
    }

    await this.db.staffGroupMember.updateMany({
      where: { groupId: id, userId: user.id, readSeq: { lt: message.seq } },
      data: { readSeq: message.seq },
    });

    return { ok: true };
  }
}
