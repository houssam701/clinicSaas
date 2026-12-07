/**
 * The number WhatsApp needs (international, digits only) from a phone as
 * typed in the patient file, e.g. "+961 3 123 456" or "00961 3-123456" →
 * "9613123456". Null when the number has no country code ("03 123 456"):
 * WhatsApp would read it as a number in the wrong country, so the share
 * opens WhatsApp's own chat picker instead.
 */
export function whatsappNumber(phone: string | null | undefined): string | null {
  const typed = phone?.trim() ?? "";
  const international = typed.startsWith("+") || typed.startsWith("00");
  const digits = typed.replace(/\D/g, "").replace(/^00/, "");
  // Shortest real international numbers have 8 digits; E.164 caps them at 15
  return international && digits.length >= 8 && digits.length <= 15 ? digits : null;
}
