import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  SetMetadata,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Request, Response } from "express";
import { z } from "zod";
import { loginSchema, passwordSchema, type User } from "@freshphones/contracts";
import { Validate } from "../http";
import {
  CurrentUser,
  LegalExempt,
  MfaExempt,
  PersonalAccess,
  Public,
} from "./access";
import { AuthService, localDemoEmails } from "./auth.service";
import { AbusePolicy, addressGroup } from "../abuse/policies";
import { normalizeProfilePhoto, profilePhotoMaxBytes } from "./profile-photo";
import type { PrivateUpload } from "../storage/private-storage.service";

const passwordBody = z
  .object({ password: z.string().min(1).max(128) })
  .strict();

const codeBody = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();

const passkeyName = z.string().trim().min(1).max(64);

const passkeyIdBody = z.object({ id: z.string().uuid() }).strict();

const renamePasskeyBody = passkeyIdBody.extend({ name: passkeyName });

const passkeyLoginBody = z
  .object({
    response: z.object({
      id: z.string().min(1),
      rawId: z.string().min(1),
      type: z.literal("public-key"),
      response: z.object({
        clientDataJSON: z.string().min(1),
        authenticatorData: z.string().min(1),
        signature: z.string().min(1),
        userHandle: z.string().nullable().optional(),
      }),
    }),
  })
  .strict();

const passkeyRegisterBody = z
  .object({
    response: z
      .object({
        id: z.string().min(1),
        rawId: z.string().min(1),
        type: z.literal("public-key"),
        response: z
          .object({
            clientDataJSON: z.string().min(1),
            attestationObject: z.string().min(1),
          })
          .passthrough(),
      })
      .passthrough(),
    name: passkeyName.optional(),
  })
  .strict();

@LegalExempt()
@MfaExempt()
@PersonalAccess()
@Controller("auth")
@AbusePolicy("auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}
  @Post("login")
  @Public()
  @HttpCode(200)
  login(
    @Body(new Validate(loginSchema)) body: z.infer<typeof loginSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.login(body.email, body.password, req, res);
  }
  @Post("local-demo-login")
  @Public()
  @HttpCode(200)
  demo(
    @Body(new Validate(z.object({ email: z.enum(localDemoEmails) }).strict()))
    body: { email: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.localDemoLogin(body.email, req, res);
  }
  @Post("refresh")
  @Public()
  @HttpCode(200)
  refresh(@Req() req: Request) {
    return this.auth.refresh(req);
  }
  @Post("logout")
  @Public()
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req, res);

    return { ok: true };
  }
  @Get("me") me(@CurrentUser() user: User) {
    return user;
  }
  @Post("profile")
  @HttpCode(200)
  @SetMetadata("mfaExempt", false)
  updateProfile(
    @CurrentUser() user: User,
    @Body(
      new Validate(
        z
          .object({
            name: z
              .string()
              .trim()
              .min(1)
              .max(100)
              .regex(/^[^\p{Cc}]+$/u, "Use a name without control characters."),
          })
          .strict(),
      ),
    )
    body: { name: string },
  ) {
    return this.auth.updateProfile(user.id, body.name);
  }
  @Get("passkeys")
  @SetMetadata("mfaExempt", false)
  @SetMetadata("legalExempt", false)
  listPasskeys(@CurrentUser() user: User) {
    return this.auth.listPasskeys(user.id);
  }
  @Get("security") security(@Req() req: Request) {
    return this.auth.security(req);
  }
  @Post("passkeys/register/options")
  @HttpCode(200)
  @SetMetadata("mfaExempt", false)
  @SetMetadata("legalExempt", false)
  generatePasskeyOptions(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.generatePasskeyOptions(req, res);
  }

  @Post("passkeys/register/verify")
  @HttpCode(200)
  @SetMetadata("mfaExempt", false)
  @SetMetadata("legalExempt", false)
  verifyPasskeyRegistration(
    @Body(new Validate(passkeyRegisterBody))
    body: z.infer<typeof passkeyRegisterBody>,
    @Req() req: Request,
  ) {
    return this.auth.verifyPasskeyRegistration(body.response, body.name, req);
  }

  @Post("passkeys/login/options")
  @HttpCode(200)
  @Public()
  passkeyLoginOptions(
    @Body(new Validate(z.object({}).strict())) _body: Record<string, never>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.passkeyLoginOptions(req, res);
  }

  @Post("passkeys/login/verify")
  @HttpCode(200)
  @Public()
  verifyPasskeyLogin(
    @Body(new Validate(passkeyLoginBody))
    body: z.infer<typeof passkeyLoginBody>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.verifyPasskeyLogin(body.response, req, res);
  }

  @Post("passkeys/rename")
  @HttpCode(200)
  @SetMetadata("mfaExempt", false)
  @SetMetadata("legalExempt", false)
  renamePasskey(
    @CurrentUser() user: User,
    @Body(new Validate(renamePasskeyBody))
    body: z.infer<typeof renamePasskeyBody>,
  ) {
    return this.auth.renamePasskey(user.id, body.id, body.name);
  }

  @Post("passkeys/delete")
  @HttpCode(200)
  @SetMetadata("mfaExempt", false)
  @SetMetadata("legalExempt", false)
  deletePasskey(
    @CurrentUser() user: User,
    @Body(new Validate(passkeyIdBody)) body: z.infer<typeof passkeyIdBody>,
  ) {
    return this.auth.deletePasskey(user.id, body.id);
  }

  @Post("profile-photo")
  @HttpCode(200)
  @SetMetadata("mfaExempt", false)
  @AbusePolicy("upload")
  @UseInterceptors(
    FileInterceptor("image", {
      limits: { fileSize: profilePhotoMaxBytes, files: 1, fields: 0 },
    }),
  )
  async uploadProfilePhoto(
    @CurrentUser() user: User,
    @UploadedFile() file?: PrivateUpload,
  ) {
    return this.auth.updateProfilePhoto(
      user.id,
      await normalizeProfilePhoto(file),
    );
  }
  @Post("profile-photo/remove")
  @HttpCode(200)
  @SetMetadata("mfaExempt", false)
  @AbusePolicy("upload")
  removeProfilePhoto(
    @CurrentUser() user: User,
    @Body(new Validate(z.object({}).strict())) _body: Record<string, never>,
  ) {
    return this.auth.updateProfilePhoto(user.id, null);
  }
  @Post("change-password")
  @HttpCode(200)
  changePassword(
    @CurrentUser() user: User,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body(
      new Validate(
        z
          .object({
            currentPassword: z.string().min(1).max(128),
            newPassword: passwordSchema,
          })
          .strict(),
      ),
    )
    body: { currentPassword: string; newPassword: string },
  ) {
    return this.auth.changePassword(
      user.id,
      body.currentPassword,
      body.newPassword,
      req,
      res,
    );
  }
  @Post("forgot-password")
  @Public()
  @HttpCode(200)
  async forgot(
    @Body(
      new Validate(
        z
          .object({
            email: z
              .string()
              .trim()
              .email()
              .max(254)
              .transform((v) => {
                return v.toLowerCase();
              }),
          })
          .strict(),
      ),
    )
    body: { email: string },
    @Req() req: Request,
  ) {
    await this.auth.forgot(body.email, addressGroup(req.ip), req);

    return {
      message: "If an active account exists, a reset link will be sent.",
    };
  }
  @Post("reset-password")
  @Public()
  @HttpCode(200)
  async reset(
    @Body(
      new Validate(
        z
          .object({
            token: z.string().min(24).max(128),
            password: passwordSchema,
          })
          .strict(),
      ),
    )
    body: { token: string; password: string },
    @Req() req: Request,
  ) {
    await this.auth.reset(body.token, body.password, req);

    return { ok: true };
  }
  @Post("mfa/enable")
  @HttpCode(200)
  enable(
    @Body(new Validate(passwordBody)) body: { password: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.mfa("enable", body, req, res);
  }
  @Post("mfa/verify")
  @Public()
  @HttpCode(200)
  verify(
    @Body(new Validate(codeBody)) body: { code: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.mfa("verify", body, req, res);
  }
  @Post("mfa/backup")
  @Public()
  @HttpCode(200)
  backup(
    @Body(new Validate(z.object({ code: z.string().min(6).max(40) }).strict()))
    body: { code: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.mfa("backup", body, req, res);
  }
  @Post("mfa/disable")
  @HttpCode(200)
  disable(
    @Body(new Validate(passwordBody)) body: { password: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.mfa("disable", body, req, res);
  }
  @Post("mfa/recovery-codes")
  @HttpCode(200)
  codes(
    @Body(new Validate(passwordBody)) body: { password: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.mfa("regenerate", body, req, res);
  }
  @Post("sessions/revoke")
  @HttpCode(200)
  revoke(
    @Body(
      new Validate(
        z.object({ sessionId: z.string().uuid().optional() }).strict(),
      ),
    )
    body: { sessionId?: string },
    @Req() req: Request,
  ) {
    return this.auth.revokeSessions(req, body.sessionId);
  }
}
