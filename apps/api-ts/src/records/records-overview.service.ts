import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import {
  businessRole,
  type RecordsOverview,
  type User,
} from "@freshphones/contracts";
import { requireCurrentUser } from "../auth/access";
import { Database } from "../database";
import { financeStageSql } from "../finance/payment-workflow-query";
import { Prisma } from "../generated/prisma/client";
import { requirement } from "../portal/requirements";

const previewSize = 6;

@Injectable()
export class RecordsOverviewService {
  constructor(@Inject(Database) private readonly db: Database) {}

  async get(user: User): Promise<RecordsOverview> {
    return this.db.$transaction(
      async (tx) => {
        const current = await requireCurrentUser(
          tx,
          user,
          "PAYMENT_COMPLETENESS_REVIEW",
          "DOCUMENT_REVIEW",
          "GCASH_HISTORY_REVIEW",
        );

        if (businessRole(current.role) !== "RECORDS") {
          throw new ForbiddenException("Records workspace access required.");
        }

        // Reuse the verification gate's current-evidence/reviewer checks. An old
        // approval must not remove a corrected payment from the Records inbox.
        const paymentsFrom = Prisma.sql`FROM "Payment" p JOIN "Batch" b ON b.id = p."batchId"
        JOIN "Client" c ON c.id = p."clientId"
        WHERE (${financeStageSql()}) = 'waiting_records'
          AND c."retentionErasedAt" IS NULL
          AND p."recordedById" <> ${current.id}::uuid`;

        const [totals] = await tx.$queryRaw<
          { ready: bigint; missing: bigint }[]
        >(Prisma.sql`
        SELECT COUNT(*) FILTER (WHERE p."proofFileId" IS NOT NULL) AS ready,
          COUNT(*) FILTER (WHERE p."proofFileId" IS NULL) AS missing ${paymentsFrom}`);

        const payments = await tx.$queryRaw<
          { id: string; name: string; code: string; createdAt: Date }[]
        >(Prisma.sql`
        SELECT p.id, c.name, b.code, p."createdAt" ${paymentsFrom}
          AND p."proofFileId" IS NOT NULL
        ORDER BY p."createdAt" ASC, p.id ASC LIMIT ${previewSize}`);

        const documentWhere: Prisma.CustomerDocumentWhereInput = {
          status: "SUBMITTED",
          client: { retentionErasedAt: null },
        };

        const statementWhere: Prisma.GcashHistoryWhereInput = {
          status: "SUBMITTED",
          archivedAt: null,
        };

        const [documentCount, documents, statementCount, statements] =
          await Promise.all([
            tx.customerDocument.count({ where: documentWhere }),
            tx.customerDocument.findMany({
              where: documentWhere,
              take: previewSize,
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
              select: {
                id: true,
                clientId: true,
                requirementKey: true,
                createdAt: true,
                client: { select: { name: true } },
              },
            }),
            tx.gcashHistory.count({ where: statementWhere }),
            tx.gcashHistory.findMany({
              where: statementWhere,
              take: previewSize,
              orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
              select: {
                id: true,
                periodStart: true,
                periodEnd: true,
                updatedAt: true,
                batch: { select: { code: true } },
              },
            }),
          ]);

        return {
          asOf: new Date().toISOString(),
          missingReceipts: Number(totals.missing),
          queues: {
            payments: {
              count: Number(totals.ready),
              items: payments.map((row) => {
                return {
                  id: row.id,
                  title: row.name,
                  detail: `${row.code} · Receipt attached`,
                  submittedAt: row.createdAt.toISOString(),
                  href: `/system/payments?payment=${row.id}`,
                };
              }),
            },
            documents: {
              count: documentCount,
              items: documents.map((row) => {
                return {
                  id: row.id,
                  title: row.client.name,
                  detail:
                    requirement(row.requirementKey)?.label ??
                    row.requirementKey,
                  submittedAt: row.createdAt.toISOString(),
                  href: `/system/clients?client=${row.clientId}&documents=${row.clientId}#document-${row.requirementKey}`,
                };
              }),
            },
            statements: {
              count: statementCount,
              items: statements.map((row) => {
                return {
                  id: row.id,
                  title: row.batch.code,
                  detail: `${row.periodStart.toISOString().slice(0, 10)} – ${row.periodEnd.toISOString().slice(0, 10)}`,
                  submittedAt: row.updatedAt.toISOString(),
                  href: `/system/gcash-history?history=${row.id}`,
                };
              }),
            },
          },
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
