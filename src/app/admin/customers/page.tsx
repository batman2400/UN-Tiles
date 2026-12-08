import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { extractNameFromMetadata } from "@/lib/authMetadata";
import { CustomersTable, type AdminCustomer } from "./CustomersTable";

export default async function AdminCustomersPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [profileRes, profilesRes, ordersRes] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).single(),
    supabase
      .from("profiles")
      .select("id, first_name, last_name, email, phone, role, created_at")
      .order("created_at", { ascending: false }),
    // Only the `user_id` column — used purely to derive a per-customer order count.
    supabase.from("orders").select("user_id"),
  ]);

  const profile = profileRes.data;
  if (!profile || profile.role !== "admin") {
    redirect("/login");
  }

  if (profilesRes.error) {
    console.error("Failed to load customers for admin:", profilesRes.error);
  }

  const orderCounts = new Map<string, number>();
  for (const row of ordersRes.data ?? []) {
    orderCounts.set(row.user_id, (orderCounts.get(row.user_id) ?? 0) + 1);
  }

  const rows = (profilesRes.data ?? []).map((row) => ({
    ...row,
    first_name: row.first_name ?? "",
    last_name: row.last_name ?? "",
  }));

  const missingNameRows = rows.filter(
    (row) => !row.first_name.trim() && !row.last_name.trim()
  );

  if (missingNameRows.length > 0) {
    try {
      const adminClient = createAdminClient();
      const authMetaById = new Map<string, Record<string, unknown>>();
      const perPage = 1000;
      for (let page = 1; page <= 10; page += 1) {
        const { data: usersData, error: usersError } = await adminClient.auth.admin.listUsers({
          page,
          perPage,
        });
        if (usersError || !usersData?.users?.length) break;
        for (const authUser of usersData.users) {
          if (authUser.user_metadata) {
            authMetaById.set(authUser.id, authUser.user_metadata);
          }
        }
        if (usersData.users.length < perPage) break;
      }

      const backfills: PromiseLike<unknown>[] = [];
      for (const row of missingNameRows) {
        const meta = authMetaById.get(row.id);
        if (!meta) continue;
        const { firstName, lastName, avatarUrl } = extractNameFromMetadata(meta);
        if (!firstName && !lastName) continue;

        row.first_name = firstName;
        row.last_name = lastName;
        backfills.push(
          adminClient
            .from("profiles")
            .update({
              first_name: firstName,
              last_name: lastName,
              ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
            })
            .eq("id", row.id)
        );
      }

      if (backfills.length > 0) {
        await Promise.allSettled(backfills);
      }
    } catch (backfillErr) {
      console.error("Failed to backfill OAuth names for admin customers:", backfillErr);
    }
  }

  const customers: AdminCustomer[] = rows.map((row) => ({
    id: row.id,
    first_name: row.first_name,
    last_name: row.last_name,
    email: row.email ?? "",
    phone: row.phone ?? "",
    role: row.role ?? "user",
    created_at: row.created_at,
    orderCount: orderCounts.get(row.id) ?? 0,
  }));

  return (
    <div className="max-w-6xl mx-auto">
      <CustomersTable initialCustomers={customers} />
    </div>
  );
}
