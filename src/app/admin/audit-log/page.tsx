import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { AuditLogTable, type AuditLogEntry } from "./AuditLogTable";

const MAX_ENTRIES = 300;

export default async function AdminAuditLogPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [profileRes, logRes] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).single(),
    supabase
      .from("audit_log")
      .select("id, admin_email, action, entity_type, entity_id, details, created_at")
      .order("created_at", { ascending: false })
      .limit(MAX_ENTRIES),
  ]);

  const profile = profileRes.data;
  if (!profile || profile.role !== "admin") {
    redirect("/login");
  }

  const tableMissing = logRes.error?.code === "42P01";
  if (logRes.error && !tableMissing) {
    console.error("Failed to load audit log:", logRes.error);
  }

  const entries: AuditLogEntry[] = (logRes.data ?? []).map((row) => ({
    id: row.id,
    admin_email: row.admin_email,
    action: row.action,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    details: row.details as Record<string, unknown> | null,
    created_at: row.created_at,
  }));

  return (
    <div className="max-w-[1360px] mx-auto">
      {tableMissing ? (
        <div className="bg-white rounded-xl border border-amber-200 shadow-[0_1px_2px_rgba(28,25,23,0.04)] p-8 text-center">
          <h1 className="text-lg font-semibold text-[#1c1917] mb-2">
            Audit Log Not Configured
          </h1>
          <p className="text-sm text-[#57534e] max-w-md mx-auto">
            Run <code className="px-1.5 py-0.5 bg-[#faf8f5] border border-[#e7e2da] rounded font-mono text-xs">migrations/007_add_audit_log.sql</code> in
            your Supabase SQL Editor to create the audit trail table, then refresh this page.
          </p>
        </div>
      ) : (
        <AuditLogTable initialEntries={entries} />
      )}
    </div>
  );
}
