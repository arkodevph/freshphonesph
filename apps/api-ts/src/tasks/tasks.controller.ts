import { AbusePolicy } from "../abuse/policies";
import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import {
  taskPresenceInputSchema,
  taskWorkUpdateSchema,
  type User,
} from "@freshphones/contracts";
import { z } from "zod";
import { CurrentUser, Requires, RequiresAny } from "../auth/access";
import { Validate } from "../http";
import type { PrivateUpload } from "../storage/private-storage.service";
import { TasksService } from "./tasks.service";
import { TaskPresenceService } from "./task-presence.service";

const pageSchema = z
  .object({ page: z.coerce.number().int().min(1).max(10000).default(1) })
  .strict();

const taskListSchema = pageSchema.extend({
  status: z
    .enum(["TODO", "IN_PROGRESS", "SUBMITTED", "DONE", "CANCELLED"])
    .optional(),
  view: z.enum(["own", "team"]).optional(),
});

const createSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    instructions: z.string().trim().max(5000).default(""),
    assigneeId: z.string().uuid(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
    deadline: z.string().datetime({ offset: true }),
  })
  .strict();

const versionSchema = z
  .object({ version: z.number().int().positive() })
  .strict();

const editSchema = createSchema
  .partial()
  .extend({
    version: z.number().int().positive(),
  })
  .strict()
  .refine(
    (input) => {
      return Object.keys(input).some((key) => {
        return key !== "version";
      });
    },
    {
      message: "Choose at least one task field to update.",
    },
  );

const cancelSchema = versionSchema.extend({
  reason: z.string().trim().min(3).max(1000),
});

const submitSchema = z
  .object({
    version: z.coerce.number().int().positive(),
    report: z.string().trim().max(5000).default(""),
  })
  .strict();

const reviewSchema = z
  .object({
    taskId: z.string().uuid(),
    version: z.number().int().positive(),
    evaluation: z.string().trim().min(3).max(5000),
    recommendation: z.string().trim().max(200).default(""),
    decision: z.enum(["NOTED", "ACTION_RECOMMENDED"]),
  })
  .strict();

@Controller()
export class TasksController {
  constructor(
    @Inject(TasksService) private readonly tasks: TasksService,
    @Inject(TaskPresenceService) private readonly presence: TaskPresenceService,
  ) {}

  @Get("tasks/:id/presence")
  @Requires("TASK_READ")
  @AbusePolicy("taskPresence")
  @Header("Cache-Control", "private, no-store")
  viewers(@CurrentUser() user: User, @Param("id", ParseUUIDPipe) id: string) {
    return this.presence.snapshot(user, id);
  }

  @Post("tasks/:id/presence")
  @AbusePolicy("taskPresence")
  @Requires("TASK_READ")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  updatePresence(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new Validate(taskPresenceInputSchema))
    input: z.infer<typeof taskPresenceInputSchema>,
  ) {
    return this.presence.snapshot(user, id, input);
  }

  @Get("tasks/assignees") @Requires("TASK_ASSIGN") assignees(
    @CurrentUser() user: User,
  ) {
    return this.tasks.assignees(user);
  }
  @Get("tasks") @Requires("TASK_READ") list(
    @CurrentUser() user: User,
    @Query(new Validate(taskListSchema)) query: z.infer<typeof taskListSchema>,
  ) {
    return this.tasks.list(user, query);
  }
  @Get("tasks/:id") @Requires("TASK_READ") detail(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.tasks.detail(user, id);
  }
  @Get("tasks/:id/activity") @Requires("TASK_READ") activity(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.tasks.activity(user, id);
  }
  @Post("tasks") @Requires("TASK_ASSIGN") create(
    @CurrentUser() user: User,
    @Body(new Validate(createSchema)) body: z.infer<typeof createSchema>,
    @Headers("Idempotency-Key") key?: string,
  ) {
    return this.tasks.create(user, body, key);
  }
  @Patch("tasks/:id/start") @HttpCode(200) @Requires("TASK_SUBMIT") start(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new Validate(versionSchema)) body: z.infer<typeof versionSchema>,
  ) {
    return this.tasks.start(user, id, body.version);
  }
  @Patch("tasks/:id") @Requires("TASK_ASSIGN") edit(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new Validate(editSchema)) body: z.infer<typeof editSchema>,
  ) {
    return this.tasks.edit(user, id, body);
  }
  @Post("tasks/:id/cancel") @HttpCode(200) @Requires("TASK_ASSIGN") cancel(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new Validate(cancelSchema)) body: z.infer<typeof cancelSchema>,
  ) {
    return this.tasks.cancel(user, id, body.version, body.reason);
  }
  @Patch("tasks/:id/work-progress") @Requires("TASK_SUBMIT") progressUpdate(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new Validate(taskWorkUpdateSchema))
    body: z.infer<typeof taskWorkUpdateSchema>,
  ) {
    return this.tasks.progressUpdate(user, id, body);
  }

  @Post("tasks/:id/submit")
  @HttpCode(200)
  @AbusePolicy("upload")
  @UseInterceptors(
    FileInterceptor("attachment", {
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  @Requires("TASK_SUBMIT")
  submit(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new Validate(submitSchema)) body: z.infer<typeof submitSchema>,
    @UploadedFile() file?: PrivateUpload,
  ) {
    return this.tasks.submit(user, id, body.version, body.report, file);
  }
  @Post("tasks/:id/complete")
  @Requires("TASK_ASSIGN")
  @HttpCode(200)
  complete(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new Validate(versionSchema)) body: z.infer<typeof versionSchema>,
  ) {
    return this.tasks.complete(user, id, body.version);
  }
  @AbusePolicy("download")
  @Get("tasks/:id/attachment")
  @Requires("TASK_READ")
  async attachment(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Res() response: Response,
  ) {
    const file = await this.tasks.attachment(user, id);

    response.type(file.mimeType);

    const safeName = file.originalName.replace(/["\\/\r\n]/g, "_");

    response.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeName.replace(/[^\x20-\x7E]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
    );

    response.setHeader("Content-Length", file.data.length);

    response.send(file.data);
  }
  @Get("kpi/queue") @Requires("KPI_REVIEW") queue(
    @CurrentUser() user: User,
    @Query(new Validate(pageSchema)) query: z.infer<typeof pageSchema>,
  ) {
    return this.tasks.kpiQueue(user, query.page);
  }
  @Get("kpi/reviews") @Requires("KPI_REVIEW") reviews(
    @CurrentUser() user: User,
    @Query(new Validate(pageSchema)) query: z.infer<typeof pageSchema>,
  ) {
    return this.tasks.kpiReviews(user, query.page);
  }
  @Post("kpi/reviews") @Requires("KPI_REVIEW") review(
    @CurrentUser() user: User,
    @Body(new Validate(reviewSchema)) body: z.infer<typeof reviewSchema>,
  ) {
    return this.tasks.review(user, body);
  }
}
