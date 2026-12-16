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
  directConversationSchema,
  messagingTypingSchema,
  messagingRequestSchema,
  messagingDecisionSchema,
  readConversationSchema,
  staffMessageSchema,
  type User,
} from "@freshphones/contracts";
import type { z } from "zod";
import { CurrentUser, PersonalAccess } from "../auth/access";
import { Validate } from "../http";
import { MessagingService } from "./messaging.service";

@PersonalAccess()
@Controller("messaging")
export class MessagingController {
  constructor(
    @Inject(MessagingService) private readonly messages: MessagingService,
  ) {}

  @Post("presence") heartbeat(@CurrentUser() user: User) {
    return this.messages.heartbeat(user);
  }

  @Get("conversations/:id/presence") presence(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.messages.colleaguePresence(user, id);
  }

  @Get("people") people(@CurrentUser() user: User, @Query("q") q = "") {
    return this.messages.people(user, q);
  }

  @Post("conversations") start(
    @CurrentUser() user: User,
    @Body(new Validate(directConversationSchema))
    body: z.infer<typeof directConversationSchema>,
  ) {
    return this.messages.start(user, body.recipientId, body.taskId);
  }

  @Post("requests") requestAccess(
    @CurrentUser() user: User,
    @Body(new Validate(messagingRequestSchema))
    body: z.infer<typeof messagingRequestSchema>,
  ) {
    return this.messages.requestAccess(user, body);
  }

  @Post("conversations/:id/access") decide(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new Validate(messagingDecisionSchema))
    body: z.infer<typeof messagingDecisionSchema>,
  ) {
    return this.messages.decide(user, id, body.action);
  }

  @Get("conversations/:id/messages") history(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Query("before") before?: string,
  ) {
    return this.messages.history(user, id, before);
  }

  @Get("conversations") list(@CurrentUser() user: User) {
    return this.messages.list(user);
  }

  @Post("conversations/:id/messages") send(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new Validate(staffMessageSchema))
    body: z.infer<typeof staffMessageSchema>,
  ) {
    return this.messages.send(user, id, body);
  }

  @Get("conversations/:id/typing") typing(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.messages.typing(user, id);
  }

  @Post("conversations/:id/typing") updateTyping(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new Validate(messagingTypingSchema))
    body: z.infer<typeof messagingTypingSchema>,
  ) {
    return this.messages.typing(user, id, body.active);
  }

  @Post("conversations/:id/read") read(
    @CurrentUser() user: User,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new Validate(readConversationSchema))
    body: z.infer<typeof readConversationSchema>,
  ) {
    return this.messages.read(user, id, body.messageId);
  }
}
