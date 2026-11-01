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
