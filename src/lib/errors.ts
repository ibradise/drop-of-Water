import { ApiError } from "@/lib/api/client";

const DEFAULT_MESSAGE = "Something went wrong. Please try again.";

/**
 * Turns any thrown value into a message that is safe to show a user.
 * `ApiError` carries the backend's messages; anything else falls back to the
 * supplied text so we never leak raw stack traces into the UI.
 */
export function getErrorMessage(error: unknown, fallback: string = DEFAULT_MESSAGE): string {
  if (error instanceof ApiError) {
    const messages = error.messages.map((m) => m.trim()).filter(Boolean);
    if (messages.length > 0) return messages.join(" ");
    if (error.error) return error.error;
    return fallback;
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}

/** Returns the individual messages from an error, useful for field summaries. */
export function getErrorMessages(error: unknown, fallback: string = DEFAULT_MESSAGE): string[] {
  if (error instanceof ApiError) {
    const messages = error.messages.map((m) => m.trim()).filter(Boolean);
    if (messages.length > 0) return messages;
  }
  return [getErrorMessage(error, fallback)];
}

/**
 * Maps an error to a short, user-friendly toast message.
 *
 * Never exposes status codes, stack traces, Zod internals, or raw upstream
 * text beyond a small set of known field-level validation messages. Unknown
 * failures (network, CORS, 5xx, anything unrecognised) get `fallback`.
 */
export function describeApiError(error: unknown, fallback: string = DEFAULT_MESSAGE): string {
  if (error instanceof ApiError) {
    switch (error.statusCode) {
      case 400: {
        const detail = error.messages.join(" ").toLowerCase();
        if (detail.includes("phone")) {
          return "Enter a valid phone number, e.g. 0912345678 or +251912345678.";
        }
        if (detail.includes("email")) {
          return "Enter a valid email address.";
        }
        if (detail.includes("name")) {
          return "Enter a valid name (2–120 characters).";
        }
        if (detail.includes("url") || detail.includes("link")) {
          return "Enter a valid URL starting with https://.";
        }
        return "Please check the highlighted fields and try again.";
      }
      case 401:
        return "Your session expired. Please sign in again.";
      case 403:
        return "You don't have permission to do that.";
      case 409:
        return "An account with this email already exists. Try signing in instead.";
      case 429:
        return "Too many attempts. Please wait a moment and try again.";
      default:
        return fallback;
    }
  }
  return fallback;
}
