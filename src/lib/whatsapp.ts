import { DEFAULT_PHONE_COUNTRY_CODE } from "@/config/phone";

export interface WhatsappNumber {
  /** International number, digits only, e.g. "9613123456" */
  digits: string;
  /** True when the phone had no country code and DEFAULT_PHONE_COUNTRY_CODE was added */
  assumedCountry: boolean;
}

// Shortest real international numbers have 8 digits; E.164 caps them at 15
const isInternationalLength = (digits: string) => digits.length >= 8 && digits.length <= 15;

/**
 * The number WhatsApp needs (international, digits only) from a phone as
 * typed in the patient file:
 *   "+961 3 123 456", "00961 3-123456", "961 3 123 456" → "9613123456"
 *   "03 123 456", "71 123 456" (no country code)        → "961" + the number without its leading 0
 * Null when there is no phone or it is too short or long to be real: the
 * share then opens WhatsApp's own chat picker.
 */
export function whatsappNumber(phone: string | null | undefined): WhatsappNumber | null {
  const typed = phone?.trim() ?? "";
  const digits = typed.replace(/\D/g, "");
  if (!digits) return null;

  // Written with its country code: "+961…" or "00961…"
  if (typed.startsWith("+") || digits.startsWith("00")) {
    const international = digits.replace(/^00/, "");
    return isInternationalLength(international) ? { digits: international, assumedCountry: false } : null;
  }

  // The default country code typed without the "+" ("961 3 123 456"): a local
  // number is at most 8 digits, so anything longer already carries it
  const code = DEFAULT_PHONE_COUNTRY_CODE;
  if (digits.startsWith(code) && digits.length > 8 && isInternationalLength(digits)) {
    return { digits, assumedCountry: false };
  }

  // A local number: drop the trunk 0 ("03 123 456" → "3123456") and add the country code
  const local = digits.replace(/^0+/, "");
  const international = `${code}${local}`;
  return local.length >= 6 && isInternationalLength(international) ? { digits: international, assumedCountry: true } : null;
}
