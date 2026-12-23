import { Injectable } from "@nestjs/common"; // Enables NestJS injection.
import type { Prisma } from "../generated/prisma/client"; // Provides transaction types.
import {
  financePaymentFrom, // Defines tables and joins.
  financePaymentOrder, // Builds sorting.
  financePaymentWhere, // Builds filters.
  type FinancePaymentQuery, // Defines query options.
} from "./finance-workspace-query";

@Injectable() // Allows NestJS to provide this class.
export class PaymentRepository {
  async findFinanceQueuePage(
    tx: Prisma.TransactionClient, // Uses the caller's transaction.
    query: FinancePaymentQuery, // Receives filters and pagination.
    pageSize: number, // Limits results per page.
  ) {
    const predicate = financePaymentWhere(query); // Shares filters between both queries.

    const offset = (query.page - 1) * pageSize; // Skips earlier pages.

    // Reads one page of IDs using bound SQL parameters.
    const ids = await tx.$queryRaw<{ id: string }[]>`
      SELECT p.id
      ${financePaymentFrom}
      ${predicate}
      ${financePaymentOrder(query)}
      LIMIT ${pageSize}
      OFFSET ${offset}
    `;

    // Counts all matches without pagination.
    const [count] = await tx.$queryRaw<{ total: bigint }[]>`
      SELECT COUNT(*) AS total
      ${financePaymentFrom}
      ${predicate}
    `;

    return { ids, count }; // Returns database results to the service.
  }
}
