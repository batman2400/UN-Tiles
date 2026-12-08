import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getSafeNextPath } from "@/lib/safeNextPath";
import { extractNameFromMetadata } from "@/lib/authMetadata";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = getSafeNextPath(searchParams.get("next"), "/");

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  const baseOrigin =
    !isLocalEnv && forwardedHost && /^[a-zA-Z0-9.-]+(?::\d+)?$/.test(forwardedHost)
      ? `https://${forwardedHost}`
      : origin;

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (data.user) {
        try {
          const { firstName, lastName, avatarUrl } = extractNameFromMetadata(
            data.user.user_metadata
          );
          if (firstName || lastName || avatarUrl) {
            const { data: existing } = await supabase
              .from("profiles")
              .select("id, first_name, last_name, avatar_url")
              .eq("id", data.user.id)
              .maybeSingle();

            if (!existing) {
              await supabase.from("profiles").insert({
                id: data.user.id,
                email: data.user.email ?? "",
                first_name: firstName,
                last_name: lastName,
                avatar_url: avatarUrl || null,
              });
            } else {
              const patch: Record<string, string> = {};
              if (
                !existing.first_name?.trim() &&
                !existing.last_name?.trim() &&
                (firstName || lastName)
              ) {
                patch.first_name = firstName;
                patch.last_name = lastName;
              }
              if (!existing.avatar_url?.trim() && avatarUrl) {
                patch.avatar_url = avatarUrl;
              }
              if (Object.keys(patch).length > 0) {
                await supabase.from("profiles").update(patch).eq("id", data.user.id);
              }
            }
          }
        } catch (syncError) {
          console.error("Failed to sync OAuth profile metadata:", syncError);
        }
      }

      return NextResponse.redirect(`${baseOrigin}${next}`);
    }
  }

  return NextResponse.redirect(`${baseOrigin}/login?error=oauth_failed`);
}
