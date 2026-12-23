import { MfaChallenge } from "./api";
import { ApiError, tsRequest } from "./ts-api";

export function supportsPasskeys() {
  return (
    window.isSecureContext &&
    typeof PublicKeyCredential !== "undefined" &&
    typeof PublicKeyCredential.parseCreationOptionsFromJSON === "function" &&
    typeof PublicKeyCredential.parseRequestOptionsFromJSON === "function" &&
    typeof PublicKeyCredential.prototype.toJSON === "function"
  );
}

export function passkeyError(error: unknown, registering = false) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "AbortError") {
      return "Passkey request canceled or timed out. Try again when you’re ready.";
    }

    if (error.name === "InvalidStateError") {
      return "This device already has a passkey for your account.";
    }

    return "Couldn’t use this passkey. Try another device or use your password.";
  }

  if (registering && error instanceof ApiError && error.status === 403) {
    return "Sign in again before adding a passkey.";
  }

  return error instanceof Error
    ? error.message
    : "Couldn’t use this passkey. Try again.";
}

export function passkeyRequest<T>(
  action:
    | "register/options"
    | "register/verify"
    | "login/options"
    | "login/verify"
    | "rename"
    | "delete",
  body: object = {},
) {
  return tsRequest<T>("/auth/passkeys/" + action, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function registerPasskey(name: string) {
  const options =
    await passkeyRequest<PublicKeyCredentialCreationOptionsJSON>(
      "register/options",
    );

  const credential = await navigator.credentials.create({
    publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
  });

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("No passkey was created.");
  }

  await passkeyRequest("register/verify", {
    response: credential.toJSON(),
    name,
  });
}

export async function loginWithPasskey() {
  const options =
    await passkeyRequest<PublicKeyCredentialRequestOptionsJSON>(
      "login/options",
    );

  const credential = await navigator.credentials.get({
    publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
  });

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("No passkey was selected.");
  }

  const result = await passkeyRequest<{ twoFactorRedirect?: boolean }>(
    "login/verify",
    {
      response: credential.toJSON(),
    },
  );

  if (result.twoFactorRedirect) {
    throw new MfaChallenge("Enter your verification code.");
  }
}
