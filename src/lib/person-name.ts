/**
 * People's names (patients, team members). Pure functions, no React, no IO.
 *
 * Names are saved capitalized (the patient and user schemas run
 * capitalizeName), and shown through these helpers too, so names typed in
 * lowercase before that still read right.
 */

type Named = { first_name: string; last_name: string };

/**
 * First letter of each word upper case: "jean-pierre o'neil" → "Jean-Pierre
 * O'Neil". The other letters stay as typed ("McDonald", "DUPONT"); letters
 * without case (Arabic…) are unchanged.
 */
export const capitalizeName = (name: string) =>
  name.replace(/(^|[\s'’-])(\p{Ll})/gu, (_, before: string, letter: string) => before + letter.toLocaleUpperCase());

/** "Jane Doe" */
export const personName = (p: Named) => capitalizeName(`${p.first_name} ${p.last_name}`.trim());

/** "JD" */
export const personInitials = (p: Named) => `${p.first_name[0] ?? ""}${p.last_name[0] ?? ""}`.toUpperCase();
