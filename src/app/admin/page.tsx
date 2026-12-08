import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import {
  Package,
  ShoppingCart,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import { OrdersActivityChart, type DayBucket } from "@/components/admin/OrdersActivityChart";
import { OrderStatusBadge, StockStatusBadge } from "@/components/admin/StatusBadge";
import {
  formatCurrencyLkr,
  formatDateColombo,
  formatOrderDisplayId,
  parseAndFormatTotal,
} from "@/lib/orderFormatting";

const LOW_STOCK_THRESHOLD = 50;
const ACTIVITY_WINDOW_DAYS = 14;

/** Buckets a flat list of order timestamps into per-day counts for the trailing N days. */
function bucketOrdersByDay(dates: string[], days: number): DayBucket[] {
  const counts = new Map<string, number>();
  for (const iso of dates) {
    const key = iso.slice(0, 10); // YYYY-MM-DD
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const buckets: DayBucket[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    const key = day.toISOString().slice(0, 10);
    buckets.push({
      label: day.toLocaleDateString("en-US", { weekday: "narrow" }),
      shortDate: day.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      fullLabel: day.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      count: counts.get(key) ?? 0,
    });
  }
  return buckets;
}

/** Computes the ISO boundaries for "this week" vs "the week before" comparisons. */
function getTrendWindowBoundaries() {
  const now = Date.now();
  return {
    sevenDaysAgo: new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString(),
    fourteenDaysAgo: new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

function parseTotalNumeric(totalStr: string | null | undefined): number {
  if (!totalStr) return 0;
  const cleaned = totalStr.replace(/,/g, "");
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return 0;
  const val = parseFloat(match[0]);
  return Number.isFinite(val) ? val : 0;
}

/**
 * Computes a calm week-over-week trend label from two real counts.
 */
function computeTrend(current: number, previous: number, higherIsGood: boolean) {
  if (previous === 0 && current === 0) {
    return { label: "No orders this week", color: "text-[#78716c]", Icon: Minus };
  }
  if (previous === 0) {
    return { label: "New this week", color: "text-emerald-700", Icon: TrendingUp };
  }

  const percent = Math.round(((current - previous) / previous) * 100);
  if (percent === 0) {
    return { label: "No change vs prior 7d", color: "text-[#78716c]", Icon: Minus };
  }

  const isIncrease = percent > 0;
  const isGood = isIncrease === higherIsGood;
  return {
    label: `${isIncrease ? "+" : ""}${percent}% vs prior 7d`,
    color: isGood ? "text-emerald-700" : "text-red-600",
    Icon: isIncrease ? TrendingUp : TrendingDown,
  };
}

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { sevenDaysAgo, fourteenDaysAgo } = getTrendWindowBoundaries();
  const activeStatuses = ["Pending", "Processing"];

  const [
    profileRes,
    totalOrdersRes,
    activeOrdersRes,
    completedOrdersRes,
    lowStockRes,
    ordersLast7Res,
    ordersPrev7Res,
    activeLast7Res,
    activePrev7Res,
    completedLast7Res,
    completedPrev7Res,
    activityWindowRes,
    recentOrdersRes,
    lowStockItemsRes,
  ] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).single(),
    supabase.from("orders").select("*", { count: "exact", head: true }),
    supabase.from("orders").select("*", { count: "exact", head: true }).in("status", activeStatuses),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "Delivered"),
    supabase.from("products").select("*", { count: "exact", head: true }).lte("stock_sqft", LOW_STOCK_THRESHOLD),
    supabase.from("orders").select("*", { count: "exact", head: true }).gte("date", sevenDaysAgo),
    supabase.from("orders").select("*", { count: "exact", head: true }).gte("date", fourteenDaysAgo).lt("date", sevenDaysAgo),
    supabase.from("orders").select("*", { count: "exact", head: true }).in("status", activeStatuses).gte("date", sevenDaysAgo),
    supabase.from("orders").select("*", { count: "exact", head: true }).in("status", activeStatuses).gte("date", fourteenDaysAgo).lt("date", sevenDaysAgo),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "Delivered").gte("date", sevenDaysAgo),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "Delivered").gte("date", fourteenDaysAgo).lt("date", sevenDaysAgo),
    supabase.from("orders").select("date, total, status").gte("date", fourteenDaysAgo),
    supabase
      .from("orders")
      .select("id, status, total, date, payment_status, profiles(first_name, last_name, email)")
      .order("date", { ascending: false })
      .limit(5),
    supabase
      .from("products")
      .select("id, sku, name, stock_sqft, category_slug")
      .lte("stock_sqft", LOW_STOCK_THRESHOLD)
      .order("stock_sqft", { ascending: true })
      .limit(5),
  ]);

  const profile = profileRes.data;
  if (!profile || profile.role !== "admin") {
    redirect("/login");
  }

  const totalOrders = totalOrdersRes.count ?? 0;
  const pendingOrders = activeOrdersRes.count ?? 0;
  const completedOrders = completedOrdersRes.count ?? 0;
  const lowStockProducts = lowStockRes.count ?? 0;

  const totalTrend = computeTrend(ordersLast7Res.count ?? 0, ordersPrev7Res.count ?? 0, true);
  const activeTrend = computeTrend(activeLast7Res.count ?? 0, activePrev7Res.count ?? 0, false);
  const completedTrend = computeTrend(completedLast7Res.count ?? 0, completedPrev7Res.count ?? 0, true);

  const windowRows = activityWindowRes.data ?? [];
  const activityBuckets = bucketOrdersByDay(
    windowRows.map((r) => r.date),
    ACTIVITY_WINDOW_DAYS
  );
  const windowRevenue = windowRows.reduce((sum, r) => {
    if (r.status === "Cancelled") return sum;
    return sum + parseTotalNumeric(r.total);
  }, 0);
  const totalRevenueFormatted = formatCurrencyLkr(windowRevenue);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recentOrders = (recentOrdersRes.data ?? []).map((row: any) => ({
    id: row.id as string,
    status: row.status as string,
    total: row.total as string,
    date: row.date as string,
    profile: Array.isArray(row.profiles) ? row.profiles[0] : row.profiles,
  }));

  const lowStockItems = (lowStockItemsRes.data ?? []).map((row) => ({
    id: row.id as string,
    sku: row.sku as string,
    name: row.name as string,
    stock_sqft: Number(row.stock_sqft),
    category_slug: row.category_slug as string,
  }));

  const metrics = [
    {
      title: "Total Orders",
      value: totalOrders,
      icon: ShoppingCart,
      href: "/admin/orders",
      trend: totalTrend.label,
      trendColor: totalTrend.color,
      TrendIcon: totalTrend.Icon,
    },
    {
      title: "Active Orders",
      value: pendingOrders,
      icon: AlertCircle,
      href: "/admin/orders?status=Pending",
      trend: activeTrend.label,
      trendColor: activeTrend.color,
      TrendIcon: activeTrend.Icon,
    },
    {
      title: "Low Stock SKUs",
      value: lowStockProducts,
      icon: Package,
      href: "/admin/inventory?stock=low",
      trend: lowStockProducts > 0 ? "Requires restock" : "All SKUs stocked",
      trendColor: lowStockProducts > 0 ? "text-amber-700" : "text-emerald-700",
      TrendIcon: lowStockProducts > 0 ? AlertCircle : CheckCircle2,
    },
    {
      title: "Completed Orders",
      value: completedOrders,
      icon: CheckCircle2,
      href: "/admin/orders?status=Delivered",
      trend: completedTrend.label,
      trendColor: completedTrend.color,
      TrendIcon: completedTrend.Icon,
    },
  ];

  return (
    <div className="max-w-[1360px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1c1917]">Dashboard</h1>
          <p className="text-sm text-[#78716c] mt-1">
            Overview of store orders, fulfillment, and inventory health.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#e0d9cf] bg-white text-sm font-medium text-[#1c1917] hover:bg-[#f5f2ed] hover:border-[#d1c8bc] transition-colors"
          >
            View Orders
          </Link>
          <Link
            href="/admin/inventory"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1c1917] text-white text-sm font-medium hover:bg-[#2e2a27] transition-colors"
          >
            Inventory
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          const TrendIcon = metric.TrendIcon;

          return (
            <Link
              key={metric.title}
              href={metric.href}
              className="bg-white rounded-xl border border-[#e7e2da] hover:border-[#cfc7bc] shadow-[0_1px_2px_rgba(28,25,23,0.04)] p-5 transition-colors group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#78716c]">{metric.title}</span>
                <div className="w-8 h-8 rounded-lg bg-[#faf8f5] border border-[#efe9e2] flex items-center justify-center text-[#57534e] shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <p className="text-3xl font-semibold tracking-tight text-[#1c1917] tabular-nums mt-3">
                {metric.value.toLocaleString()}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div className={`inline-flex items-center gap-1.5 text-xs font-medium ${metric.trendColor}`}>
                  <TrendIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{metric.trend}</span>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-[#1c1917] transition-colors shrink-0" />
              </div>
            </Link>
          );
        })}
      </div>

      <OrdersActivityChart
        data={activityBuckets}
        totalRevenueFormatted={totalRevenueFormatted}
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Recent Orders */}
        <section className="lg:col-span-3 bg-white rounded-xl border border-[#e7e2da] shadow-[0_1px_2px_rgba(28,25,23,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e7e2da] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1c1917]">Recent Orders</h2>
              <p className="text-xs text-[#78716c] mt-0.5">Latest customer orders awaiting or in fulfillment</p>
            </div>
            <Link
              href="/admin/orders"
              className="text-xs font-medium text-[#57534e] hover:text-[#1c1917] inline-flex items-center gap-1 transition-colors"
            >
              <span>View all</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#78716c]">
              No orders placed yet.
            </div>
          ) : (
            <div className="divide-y divide-[#efe9e2]">
              {recentOrders.map((order) => {
                const customerName =
                  `${order.profile?.first_name ?? ""} ${order.profile?.last_name ?? ""}`.trim() ||
                  order.profile?.email ||
                  "Customer";

                return (
                  <Link
                    key={order.id}
                    href="/admin/orders"
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#faf8f5] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1c1917]">
                          #{formatOrderDisplayId(order.id)}
                        </span>
                        <span className="text-xs text-stone-300">·</span>
                        <span className="text-xs text-[#78716c] tabular-nums">
                          {formatDateColombo(order.date, { month: "short", day: "numeric" })}
                        </span>
                      </div>
                      <p className="text-xs text-[#57534e] truncate mt-0.5">{customerName}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-medium text-[#1c1917] tabular-nums">
                        {parseAndFormatTotal(order.total)}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Inventory Attention */}
        <section className="lg:col-span-2 bg-white rounded-xl border border-[#e7e2da] shadow-[0_1px_2px_rgba(28,25,23,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e7e2da] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1c1917]">Inventory Attention</h2>
              <p className="text-xs text-[#78716c] mt-0.5">SKUs at or below {LOW_STOCK_THRESHOLD} sq ft</p>
            </div>
            <Link
              href="/admin/inventory?stock=low"
              className="text-xs font-medium text-[#57534e] hover:text-[#1c1917] inline-flex items-center gap-1 transition-colors"
            >
              <span>Manage stock</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#1c1917]">All SKUs well stocked</p>
              <p className="text-xs text-[#78716c] mt-0.5">
                No products are below {LOW_STOCK_THRESHOLD} sq ft.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#efe9e2]">
              {lowStockItems.map((item) => (
                <Link
                  key={item.id}
                  href="/admin/inventory?stock=low"
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#faf8f5] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1c1917] truncate">{item.name}</p>
                    <p className="font-mono text-xs text-[#78716c] mt-0.5">{item.sku}</p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-xs font-semibold text-[#1c1917] tabular-nums">
                      {item.stock_sqft.toLocaleString()} sq ft
                    </span>
                    <StockStatusBadge stock={item.stock_sqft} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
