import { Controller, Get, Inject, Query } from "@nestjs/common";
import type { User } from "@freshphones/contracts";
import { z } from "zod";
import { CurrentUser, Requires } from "../auth/access";
import { Validate } from "../http";
import { RecordsOverviewService } from "./records-overview.service";

@Controller("records/overview")
export class RecordsOverviewController {
  constructor(
    @Inject(RecordsOverviewService)
    private readonly overview: RecordsOverviewService,
  ) {}

  @Get()
  @Requires(
    "PAYMENT_COMPLETENESS_REVIEW",
    "DOCUMENT_REVIEW",
    "GCASH_HISTORY_REVIEW",
  )
  get(
    @CurrentUser() user: User,
    @Query(new Validate(z.object({}).strict())) _query: Record<string, never>,
  ) {
    return this.overview.get(user);
  }
}
