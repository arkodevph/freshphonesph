import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import {
  staffGroupSchema,
  groupMessageSchema,
  readConversationSchema,
  type User,
} from "@freshphones/contracts";
import type { z } from "zod";
import { CurrentUser, PersonalAccess } from "../auth/access";
import { Validate } from "../http";
import { MessagingGroupsService } from "./groups.service";

@PersonalAccess()
@Controller("messaging/groups")
export class MessagingGroupsController {
  constructor(
    @Inject(MessagingGroupsService)
    private readonly groups: MessagingGroupsService,
  ) {}

  @Get() list(@CurrentUser() user: User) {
    return this.groups.list(user);
  }

  @Post() create(
    @CurrentUser() user: User,
    @Body(new Validate(staffGroupSchema))
    body: z.infer<typeof staffGroupSchema>,
  ) {
    return this.groups.create(user, body);
  }

  @Get(":id/messages") history(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Query("before") before?: string,
  ) {
    return this.groups.history(user, id, before);
  }

  @Post(":id/messages") send(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new Validate(groupMessageSchema))
    body: z.infer<typeof groupMessageSchema>,
  ) {
    return this.groups.send(user, id, body);
  }

  @Post(":id/read") read(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new Validate(readConversationSchema))
    body: z.infer<typeof readConversationSchema>,
  ) {
    return this.groups.read(user, id, body.messageId);
  }
}
