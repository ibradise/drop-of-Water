import { z } from "zod";

const SEPARATORS = /[\s().-]/g;

/**
 * Normalizes a phone number to international E.164 form.
 *
 * Accepts the formats people actually type in Ethiopia and internationally:
 *   `0912345678`, `0712345678`, `+251912345678`, `251912345678`, `+251 912 345 678`
 * plus any other valid E.164 number (`+14155552671`).
 *
 * Returns `undefined` when the input is empty (the field is optional) and
 * `null` when the input is present but cannot be interpreted as a number.
 */
export function normalizeEthiopianPhone(raw: string): string | undefined | null {
  const cleaned = (raw ?? "").replace(SEPARATORS, "");
  if (!cleaned) return undefined;

  // Local mobile: 09xxxxxxxx / 07xxxxxxxx (10 digits)
  if (/^0[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned.slice(1)}`;
  }

  // International without a plus sign: 2519xxxxxxxx
  if (/^251[79]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  // Ethiopian E.164
  if (/^\+251[79]\d{8}$/.test(cleaned)) {
    return cleaned;
  }

  // Any other valid E.164 number
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }

  return null;
}

/**
 * Optional phone field for forms and API payloads.
 *
 * Empty input stays optional (`undefined`); non-empty input is normalized
 * to `+251…` / E.164 and rejected with a field-level message when invalid.
 *
 * `.optional()` sits outside the transform on purpose: that keeps the key
 * optional in both zod's input and output types, which react-hook-form's
 * resolver and partial update payloads require.
 */
export const phoneNumberSchema = z
  .string()
  .transform((value, ctx) => {
    const normalized = normalizeEthiopianPhone(value);
    if (normalized === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid phone number, e.g. 0912345678 or +251912345678",
      });
      return z.NEVER;
    }
    return normalized;
  })
  .optional();
