export interface ExtractedProfileMetadata {
  firstName: string;
  lastName: string;
  avatarUrl: string;
}

/**
 * Extract first/last name and avatar URL from Supabase user_metadata
 * (supports email signup `first_name`/`last_name` as well as Google OAuth
 * `given_name`/`family_name`/`full_name`/`name`/`picture`).
 */
export function extractNameFromMetadata(
  meta: Record<string, unknown> | null | undefined
): ExtractedProfileMetadata {
  const str = (key: string): string => {
    const val = meta?.[key];
    return typeof val === "string" ? val.trim() : "";
  };

  const directFirst = str("first_name") || str("given_name");
  const directLast = str("last_name") || str("family_name");
  const fullName = str("full_name") || str("name");
  const [splitFirst = "", ...splitRest] = fullName ? fullName.split(/\s+/) : [];
  const splitLast = splitRest.join(" ");

  const firstName = directFirst || splitFirst;
  const lastName =
    directLast ||
    (!directFirst || splitFirst.toLowerCase() === directFirst.toLowerCase() ? splitLast : "");

  return {
    firstName,
    lastName,
    avatarUrl: str("avatar_url") || str("picture"),
  };
}
