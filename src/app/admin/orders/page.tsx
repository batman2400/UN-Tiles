import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { OrdersTable, type AdminOrder } from "./OrdersTable";

const VALID_STATUSES = new Set(["Pending", "Processing", "Shipped", "Delivered", "Cancelled"]);

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const supabase = await createClient();
  const resolvedParams = await searchParams;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [profileRes, ordersRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single(),
    supabase
      .from("orders")
      .select(`
        id, status, status_description, status_history, status_updated_at, items, total, delivery_method, delivery_address, payment_method, payment_status, payment_details, date,
        profiles (
          first_name, last_name, email, phone
        )
      `)
      .order("date", { ascending: false }),
  ]);

  const profile = profileRes.data;
  const error = ordersRes.error;

  if (!profile || profile.role !== "admin") {
    redirect("/login");
  }

  if (error) {
    console.error("Failed to load orders for admin:", error);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const adminOrders: AdminOrder[] = (ordersRes.data ?? []).map((row: any) => ({
    id: row.id,
    status: row.status,
    status_description: row.status_description ?? null,
    status_history: row.status_history ?? [],
    status_updated_at: row.status_updated_at ?? null,
    items: row.items,
    total: row.total,
    delivery_method: row.delivery_method,
    delivery_address: row.delivery_address ?? null,
    payment_method: row.payment_method ?? null,
    payment_status: row.payment_status ?? null,
    payment_details: row.payment_details ?? null,
    date: row.date,
    profiles: Array.isArray(row.profiles) ? row.profiles[0] : row.profiles,
  }));

  const initialStatusFilter =
    resolvedParams.status && VALID_STATUSES.has(resolvedParams.status)
      ? resolvedParams.status
      : "All";

  return (
    <div className="max-w-[1360px] mx-auto">
      <OrdersTable
        initialOrders={adminOrders}
        initialStatusFilter={initialStatusFilter}
      />
    </div>
  );
}
