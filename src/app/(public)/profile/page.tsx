"use client";

import { useState, FormEvent, useEffect, useRef, Suspense } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User,
  Package,
  MapPin,
  LogOut,
  CheckCircle,
  FileText,
  ChevronRight,
  Plus,
  Trash2,
  Star,
  ShoppingBag,
  Calendar,
  ArrowUpRight,
  Loader2,
  Truck,
  Store,
  Clock,
  XCircle,
  MessageSquareQuote,
  Sparkles,
  History,
  ShieldCheck,
  Printer,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/utils/supabase/client";
import { formatAddressSnapshot, isDeliveryMethod, type AddressSnapshot } from "@/lib/address";
import { deleteAddress, listAddresses } from "@/app/actions/addresses";
import { AddAddressModal } from "@/components/AddAddressModal";
import { CancelOrderModal } from "@/components/CancelOrderModal";
import { useModalBehavior } from "@/hooks/useModalBehavior";
import {
  formatDateColombo,
  formatOrderDisplayId,
  isOrderCancellable,
  parseAndFormatTotal,
} from "@/lib/orderFormatting";

type SidebarSection = "account" | "orders" | "addresses";
type ProfileFormState = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

export interface StatusHistoryItem {
  status: string;
  description?: string | null;
  timestamp: string;
  updated_by?: string | null;
}

interface OrderRecord {
  id: string;
  status: string;
  status_description?: string | null;
  status_history?: StatusHistoryItem[] | null;
  status_updated_at?: string | null;
  items: string;
  date: string;
  total: string;
  delivery_method: string | null;
  delivery_address: AddressSnapshot | null;
  payment_method?: string | null;
  payment_status?: string | null;
  payment_details?: Record<string, unknown> | null;
}

interface AddressRecord {
  id: string;
  label: string | null;
  line1: string;
  line2: string | null;
  country: string | null;
}

const sidebarLinks: { key: SidebarSection; label: string; icon: typeof User }[] = [
  { key: "account", label: "Account Details", icon: User },
  { key: "orders", label: "Order History", icon: Package },
  { key: "addresses", label: "Saved Addresses", icon: MapPin },
];

function getStatusBadgeStyle(status: string) {
  switch (status.toLowerCase()) {
    case "delivered":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200/60";
    case "shipped":
      return "bg-purple-50 text-purple-700 border border-purple-200/60";
    case "processing":
      return "bg-blue-50 text-blue-700 border border-blue-200/60";
    case "pending":
      return "bg-amber-50 text-amber-800 border border-amber-200/60";
    case "cancelled":
      return "bg-red-50 text-red-700 border border-red-200/60";
    default:
      return "bg-gray-50 text-gray-700 border border-gray-200/60";
  }
}

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading, logout, updateProfile } = useAuth();

  const tabParam = searchParams.get("tab") as SidebarSection | null;
  const initialTab =
    tabParam && ["account", "orders", "addresses"].includes(tabParam)
      ? tabParam
      : "account";

  const [activeSection, setActiveSection] = useState<SidebarSection>(initialTab);

  const [prevTab, setPrevTab] = useState(initialTab);
  if (initialTab !== prevTab) {
    setPrevTab(initialTab);
    setActiveSection(initialTab);
  }

  const [profileEdits, setProfileEdits] = useState<Partial<ProfileFormState>>({});
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [viewOrder, setViewOrder] = useState<OrderRecord | null>(null);
  const [orderToCancel, setOrderToCancel] = useState<OrderRecord | null>(null);
  const [cancelFeedback, setCancelFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingAddressId, setDeletingAddressId] = useState<string | null>(null);

  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const updateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    };
  }, []);

  useModalBehavior(Boolean(viewOrder && !orderToCancel), () => setViewOrder(null), false);

  const handleTabChange = (key: SidebarSection) => {
    setActiveSection(key);
    const nextUrl = key === "account" ? "/profile" : `/profile?tab=${key}`;
    window.history.replaceState(null, "", nextUrl);
  };

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (!user?.id) return;

    if (!supabaseRef.current) {
      supabaseRef.current = createClient();
    }
    const supabase = supabaseRef.current;

    const fetchUserData = async () => {
      const [ordersRes, addressesRes] = await Promise.all([
        supabase
          .from("orders")
          .select(
            "id, status, status_description, status_history, status_updated_at, items, date, total, delivery_method, delivery_address, payment_method, payment_status, payment_details"
          )
          .eq("user_id", user.id)
          .order("date", { ascending: false }),
        listAddresses(),
      ]);

      if (ordersRes.error) {
        setOrdersError(ordersRes.error.message || "Could not load your orders.");
      } else if (ordersRes.data) {
        setOrdersError(null);
        setOrders(ordersRes.data as OrderRecord[]);
      }
      if (addressesRes.success) {
        setAddresses(addressesRes.addresses);
      } else if (addressesRes.error) {
        setAddressError(addressesRes.error);
      }
    };

    void fetchUserData();

    // Subscribe to real-time order updates
    const channel = supabase
      .channel("schema-db-changes")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (payload: any) => {
          setOrders((current) =>
            current.map((o) =>
              o.id === payload.new.id
                ? {
                    ...o,
                    status: payload.new.status,
                    status_description: payload.new.status_description,
                    status_history: payload.new.status_history,
                    status_updated_at: payload.new.status_updated_at,
                    delivery_method: payload.new.delivery_method,
                    payment_method: payload.new.payment_method,
                    payment_status: payload.new.payment_status,
                    payment_details: payload.new.payment_details,
                  }
                : o
            )
          );
          setViewOrder((prev) =>
            prev && prev.id === payload.new.id
              ? {
                  ...prev,
                  status: payload.new.status,
                  status_description: payload.new.status_description,
                  status_history: payload.new.status_history,
                  status_updated_at: payload.new.status_updated_at,
                  delivery_method: payload.new.delivery_method,
                  payment_method: payload.new.payment_method,
                  payment_status: payload.new.payment_status,
                  payment_details: payload.new.payment_details,
                }
              : prev
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const formValues: ProfileFormState = {
    firstName: profileEdits.firstName ?? user?.firstName ?? "",
    lastName: profileEdits.lastName ?? user?.lastName ?? "",
    email: profileEdits.email ?? user?.email ?? "",
    phone: profileEdits.phone ?? user?.phone ?? "",
  };

  const updateFormField = <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K]
  ) => {
    setProfileEdits((prev) => ({ ...prev, [key]: value }));
  };

  const handleProfileUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    setUpdateSuccess(false);
    setUpdateError(null);

    const result = await updateProfile(formValues);
    setIsUpdating(false);

    if (result.success) {
      setProfileEdits({});
      setUpdateSuccess(true);
      if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
      updateTimerRef.current = setTimeout(() => setUpdateSuccess(false), 3000);
    } else {
      setUpdateError(result.error || "Could not update profile. Please try again.");
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const handleDeleteAddress = async (id: string) => {
    setDeletingAddressId(id);
    setAddressError(null);
    try {
      const result = await deleteAddress(id);
      if (!result.success) {
        setAddressError(result.error || "Could not delete the address.");
        return;
      }
      setAddresses((current) => current.filter((addr) => addr.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setAddressError("Could not delete the address. Please try again.");
    } finally {
      setDeletingAddressId(null);
    }
  };

  if (isLoading) {
    return (
      <section className="min-h-[calc(100vh-6rem)] bg-gradient-to-b from-gray-50/50 to-gray-100/50 pt-32 pb-16 md:pt-40 px-6 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 bg-white/90 backdrop-blur-md p-8 rounded-2xl border border-gray-100 shadow-xl">
          <Loader2 className="w-8 h-8 animate-spin text-yellow-500" />
          <p className="text-xs uppercase tracking-widest font-semibold text-gray-500">
            Loading Studio Portal...
          </p>
        </div>
      </section>
    );
  }

  if (!user) return null;

  const initialF = user.firstName
    ? user.firstName[0].toUpperCase()
    : (user.email.charAt(0) || "U").toUpperCase();
  const initialL = user.lastName ? user.lastName[0].toUpperCase() : "";
  const initials = `${initialF}${initialL}`;
  const displayName = user.firstName ? `${user.firstName} ${user.lastName}`.trim() : "Studio Member";

  return (
    <section className="min-h-[calc(100svh-6rem)] bg-gradient-to-b from-gray-50/60 via-gray-50 to-gray-100/40 pt-24 sm:pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Portal Header */}
        <div className="mb-8 motion-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-800 bg-yellow-500/10 px-3 py-1 rounded-full border border-yellow-500/20">
                Studio Account Portal
              </span>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-zinc-900 mt-2 tracking-tight">
                Welcome back, {user.firstName || "Member"}
              </h1>
            </div>
          </div>
        </div>

        {/* Mobile Header / Navigation */}
        <div className="md:hidden mb-6 motion-fade-up">
          <div className="bg-white/90 backdrop-blur-md p-5 sm:p-6 rounded-2xl shadow-lg border border-gray-100">
            <div className="flex items-center gap-4 mb-5 min-w-0">
              <div className="relative shrink-0">
                <div className="w-14 h-14 bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-200 p-0.5 rounded-full shadow-md">
                  <div className="w-full h-full bg-zinc-900 rounded-full flex items-center justify-center overflow-hidden relative">
                    {user.avatarUrl ? (
                      <Image src={user.avatarUrl} alt="Profile" fill sizes="56px" unoptimized className="object-cover" />
                    ) : (
                      <span className="text-lg font-display font-bold text-yellow-400 tracking-wider">{initials}</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display font-bold text-zinc-900 text-base truncate">{displayName}</h2>
                <p className="text-xs text-gray-500 truncate">{user.email}</p>
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sidebarLinks.map(({ key, label, icon: Icon }) => {
                const isActive = activeSection === key;
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => handleTabChange(key)}
                    className={`flex items-center gap-2 px-4 py-2.5 min-h-11 text-xs font-semibold uppercase tracking-wider rounded-xl whitespace-nowrap transition-all ${
                      isActive
                        ? "bg-yellow-500/15 text-amber-900 border border-yellow-500/30 shadow-sm"
                        : "bg-gray-50 text-gray-600 hover:bg-gray-100 hover:text-zinc-900"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2.5 min-h-11 text-xs font-semibold uppercase tracking-wider rounded-xl whitespace-nowrap text-red-700 bg-red-50 hover:bg-red-100 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Log Out
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-8">
          {/* Desktop Sidebar Navigation */}
          <aside className="hidden md:block w-72 flex-shrink-0 motion-fade-up">
            <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-lg border border-gray-100 overflow-hidden sticky top-28">
              <div className="p-8 text-center border-b border-gray-100/80 bg-gradient-to-b from-gray-50/50 to-transparent">
                <div className="relative inline-block mb-4">
                  <div className="w-20 h-20 bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-200 p-0.5 rounded-full shadow-md">
                    <div className="w-full h-full bg-zinc-900 rounded-full flex items-center justify-center overflow-hidden relative">
                      {user.avatarUrl ? (
                        <Image src={user.avatarUrl} alt="Profile" fill sizes="80px" unoptimized className="object-cover" />
                      ) : (
                        <span className="text-2xl font-display font-bold text-yellow-400 tracking-wider">{initials}</span>
                      )}
                    </div>
                  </div>
                </div>
                <h2 className="font-display font-bold text-zinc-900 text-lg truncate">{displayName}</h2>
                <p className="text-xs text-gray-500 mt-1 truncate px-2">{user.email}</p>
              </div>

              <nav aria-label="Account sections" className="p-4 space-y-1.5">
                {sidebarLinks.map(({ key, label, icon: Icon }) => {
                  const isActive = activeSection === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => handleTabChange(key)}
                      className={`w-full flex items-center justify-between px-4 py-3.5 text-sm font-medium rounded-xl transition-all ${
                        isActive
                          ? "bg-yellow-500/10 text-amber-900 border-r-4 border-yellow-500 font-semibold shadow-sm"
                          : "text-gray-600 hover:text-zinc-900 hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${isActive ? "text-amber-700" : "text-gray-400"}`} />
                        <span>{label}</span>
                      </div>
                      <ChevronRight className={`w-4 h-4 transition-transform ${isActive ? "text-amber-700 translate-x-0.5" : "text-gray-300 opacity-0"}`} />
                    </button>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-gray-100 bg-gray-50/40">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-700 hover:bg-red-50 rounded-xl transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 min-w-0 motion-fade-up motion-delay-1">
            {/* 1. ACCOUNT DETAILS TAB */}
            {activeSection === "account" && (
              <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-10">
                <div className="mb-8 pb-6 border-b border-gray-100">
                  <h2 className="text-2xl font-display font-bold text-zinc-900 tracking-tight">Account Details</h2>
                  <p className="text-xs text-gray-500 mt-1">Manage your personal studio profile information.</p>
                </div>

                {updateSuccess && (
                  <div role="status" className="mb-8 bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3 text-emerald-800 motion-fade-up shadow-sm">
                    <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                    <p className="text-xs font-semibold uppercase tracking-wider">Profile updated successfully.</p>
                  </div>
                )}

                {updateError && (
                  <div role="alert" className="mb-8 bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3 text-red-800 motion-fade-up shadow-sm">
                    <XCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                    <p className="text-xs font-semibold">{updateError}</p>
                  </div>
                )}

                <form onSubmit={handleProfileUpdate} className="space-y-6 max-w-2xl">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label htmlFor="profile-first-name" className="block text-xs font-bold uppercase tracking-wider text-gray-500">
                        First Name
                      </label>
                      <input
                        id="profile-first-name"
                        type="text"
                        autoComplete="given-name"
                        value={formValues.firstName}
                        onChange={(e) => updateFormField("firstName", e.target.value)}
                        className="w-full bg-gray-50/50 border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-zinc-900 outline-none focus:bg-white focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500 transition-all font-medium placeholder:text-gray-400"
                        placeholder="John"
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="profile-last-name" className="block text-xs font-bold uppercase tracking-wider text-gray-500">
                        Last Name
                      </label>
                      <input
                        id="profile-last-name"
                        type="text"
                        autoComplete="family-name"
                        value={formValues.lastName}
                        onChange={(e) => updateFormField("lastName", e.target.value)}
                        className="w-full bg-gray-50/50 border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-zinc-900 outline-none focus:bg-white focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500 transition-all font-medium placeholder:text-gray-400"
                        placeholder="Doe"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="profile-email" className="block text-xs font-bold uppercase tracking-wider text-gray-500">
                      Email Address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={user.email}
                      readOnly
                      disabled
                      className="w-full bg-gray-100/80 border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-gray-500 cursor-not-allowed font-medium"
                    />
                    <p className="text-[11px] text-gray-500">Your email is tied to your verified login account and cannot be edited here.</p>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="profile-phone" className="block text-xs font-bold uppercase tracking-wider text-gray-500">
                      Phone Number
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      autoComplete="tel"
                      value={formValues.phone}
                      onChange={(e) => updateFormField("phone", e.target.value)}
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-zinc-900 outline-none focus:bg-white focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500 transition-all font-medium placeholder:text-gray-400"
                      placeholder="+94 77 123 4567"
                    />
                  </div>

                  <div className="pt-4">
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="w-full sm:w-auto bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-3.5 px-8 shadow-md hover:shadow-xl transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isUpdating && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span className="text-xs uppercase tracking-widest">
                        {isUpdating ? "Updating Profile..." : "Update Profile"}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* 2. ORDER HISTORY TAB */}
            {activeSection === "orders" && (
              <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-10">
                <div className="mb-8 pb-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-display font-bold text-zinc-900 tracking-tight">Order History</h2>
                    <p className="text-xs text-gray-500 mt-1">Review your luxury tile orders and fulfillment status.</p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-gray-600 bg-gray-100 px-3 py-1.5 rounded-lg self-start sm:self-auto">
                    {orders.length} Total {orders.length === 1 ? "Order" : "Orders"}
                  </span>
                </div>

                {ordersError && (
                  <div role="alert" className="mb-6 p-4 rounded-xl text-xs font-medium bg-red-50 border border-red-200 text-red-800">
                    {ordersError}
                  </div>
                )}

                {cancelFeedback && (
                  <div
                    role="status"
                    className={`mb-6 p-4 rounded-xl text-xs font-medium flex items-center justify-between gap-3 animate-in fade-in duration-200 ${
                      cancelFeedback.type === "success"
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                        : "bg-red-50 border border-red-200 text-red-800"
                    }`}
                  >
                    <span>{cancelFeedback.message}</span>
                    <button
                      type="button"
                      aria-label="Dismiss notification"
                      onClick={() => setCancelFeedback(null)}
                      className="text-gray-500 hover:text-zinc-900 text-sm font-bold px-2 py-1"
                    >
                      &times;
                    </button>
                  </div>
                )}

                <div className="space-y-6">
                  {orders.length === 0 ? (
                    <div className="bg-gray-50/50 border-2 border-dashed border-gray-200 rounded-2xl p-10 sm:p-12 text-center text-gray-500">
                      <ShoppingBag className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                      <h3 className="font-display font-bold text-zinc-900 text-base mb-1">No Orders Placed Yet</h3>
                      <p className="text-xs text-gray-500 max-w-sm mx-auto mb-6">
                        Explore our luxury architectural tile collection to elevate your spaces.
                      </p>
                      <button
                        type="button"
                        onClick={() => router.push("/collections")}
                        className="bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-3 px-6 text-xs uppercase tracking-widest shadow-md transition-all"
                      >
                        Explore Collections
                      </button>
                    </div>
                  ) : (
                    orders.map((order) => {
                      const badgeStyle = getStatusBadgeStyle(order.status);
                      const isCancelled = order.status.toLowerCase() === "cancelled";
                      const isDelivery = isDeliveryMethod(order.delivery_method);
                      const isCOD = order.delivery_method === "Cash on Delivery";

                      const steps = ["Pending", "Processing", "Shipped", "Delivered"];
                      const currentStepIndex = isCancelled
                        ? -1
                        : steps.findIndex((s) => s.toLowerCase() === order.status.toLowerCase());

                      return (
                        <div
                          key={order.id}
                          className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all group"
                        >
                          {/* Card Header Row */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
                                <span className="font-mono text-sm sm:text-base font-bold text-zinc-900 group-hover:text-amber-700 transition-colors break-all">
                                  #{formatOrderDisplayId(order.id)}
                                </span>
                                <span className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full ${badgeStyle}`}>
                                  {order.status}
                                </span>
                                {order.payment_status === "Paid" ? (
                                  <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center gap-1">
                                    <ShieldCheck className="w-3 h-3" /> {order.payment_method?.includes("Stripe") ? "Paid (Stripe)" : "Paid"}
                                  </span>
                                ) : order.payment_status === "Refunded" ? (
                                  <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60 flex items-center gap-1">
                                    <ShieldCheck className="w-3 h-3" /> Refunded
                                  </span>
                                ) : order.payment_status === "Refund Pending" ? (
                                  <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200/60 flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> Refund Pending
                                  </span>
                                ) : !isCancelled ? (
                                  <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/60 flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> Pay Pending
                                  </span>
                                ) : null}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-500 mt-1 font-mono">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>{formatDateColombo(order.date)}</span>
                              </div>
                            </div>

                            <div className="text-left sm:text-right shrink-0">
                              <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 block">Total Amount</span>
                              <span className="font-mono text-lg font-bold text-zinc-900">{parseAndFormatTotal(order.total)}</span>
                            </div>
                          </div>

                          {/* Order Tracking Visual Stepper */}
                          <div className="py-6 border-b border-gray-100">
                            <div className="flex items-center justify-between mb-4">
                              <h3 className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Fulfillment Status</h3>
                              {order.status_updated_at && (
                                <span className="text-[10px] font-mono text-gray-500">
                                  Updated {formatDateColombo(order.status_updated_at, { month: "short", day: "numeric" })}
                                </span>
                              )}
                            </div>
                            {isCancelled ? (
                              <div className="flex items-center gap-3 text-red-700 bg-red-50 p-4 rounded-xl border border-red-100">
                                <XCircle className="w-5 h-5 flex-shrink-0" />
                                <span className="text-sm font-semibold">Order Cancelled</span>
                                <p className="text-xs text-red-600 ml-auto hidden sm:block">Please contact support for more details.</p>
                              </div>
                            ) : (
                              <div className="relative flex items-center justify-between w-full max-w-2xl px-3 sm:px-4 pb-8">
                                {/* Connecting Background Line aligned to top-3 (center of w-6 h-6 circles) */}
                                <div className="absolute left-3 right-3 sm:left-4 sm:right-4 top-3 -translate-y-1/2 h-1 bg-gray-100 rounded-full" />
                                {/* Active Connecting Line */}
                                <div
                                  className="absolute left-3 sm:left-4 top-3 -translate-y-1/2 h-1 bg-yellow-500 rounded-full transition-all duration-700 ease-out"
                                  style={{
                                    width: `calc((100% - 1.5rem) * ${Math.max(0, currentStepIndex / (steps.length - 1))})`,
                                  }}
                                />

                                {steps.map((step, idx) => {
                                  const isCompleted = idx <= currentStepIndex;
                                  const isCurrent = idx === currentStepIndex;

                                  return (
                                    <div key={step} className="relative flex flex-col items-center gap-2 z-10">
                                      <div
                                        className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300 ${
                                          isCompleted
                                            ? "bg-yellow-500 text-zinc-950 shadow-md ring-4 ring-yellow-500/20"
                                            : "bg-gray-200 text-gray-500"
                                        }`}
                                      >
                                        {isCompleted ? <CheckCircle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                                      </div>
                                      <span
                                        className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wider absolute top-8 whitespace-nowrap transition-colors ${
                                          idx === 0
                                            ? "left-0 sm:left-1/2 sm:-translate-x-1/2"
                                            : idx === steps.length - 1
                                            ? "right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2"
                                            : "left-1/2 -translate-x-1/2"
                                        } ${
                                          isCurrent ? "text-zinc-900" : isCompleted ? "text-amber-800" : "text-gray-400"
                                        }`}
                                      >
                                        {step}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Status Note Capsule */}
                            {order.status_description && (
                              <button
                                type="button"
                                onClick={() => setViewOrder(order)}
                                className="w-full mt-2 p-3.5 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/25 hover:border-amber-500/40 rounded-xl flex items-start gap-3 text-left transition-all group/note cursor-pointer"
                              >
                                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0 mt-0.5 group-hover/note:scale-105 transition-transform">
                                  <MessageSquareQuote className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-900 flex items-center gap-1.5">
                                      <Sparkles className="w-3 h-3 text-amber-700" />
                                      Latest Status Note
                                    </span>
                                    <span className="text-[10px] font-semibold text-amber-800 group-hover/note:translate-x-0.5 transition-transform flex items-center gap-1 shrink-0">
                                      View details &rarr;
                                    </span>
                                  </div>
                                  <p className="text-xs font-medium text-zinc-800 mt-1 line-clamp-2 leading-relaxed">
                                    {order.status_description}
                                  </p>
                                </div>
                              </button>
                            )}
                          </div>

                          {/* Items Preview Row */}
                          <div className="py-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="flex items-center gap-4 min-w-0 max-w-md">
                              <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center flex-shrink-0 border border-yellow-500/20 text-amber-700">
                                <Package className="w-6 h-6" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-zinc-900 truncate" title={order.items}>
                                  {order.items}
                                </p>
                                <p className="text-xs text-gray-500">Order Specification</p>
                              </div>
                            </div>

                            {order.delivery_method && !isCancelled && (
                              <div
                                className={`p-4 rounded-xl flex items-start gap-3 w-full md:w-auto border ${
                                  isDelivery ? "bg-emerald-50 border-emerald-100 text-emerald-800" : "bg-blue-50 border-blue-100 text-blue-800"
                                }`}
                              >
                                {isDelivery ? <Truck className="w-5 h-5 flex-shrink-0 mt-0.5" /> : <Store className="w-5 h-5 flex-shrink-0 mt-0.5" />}
                                <div className="min-w-0">
                                  <span className="text-xs font-bold uppercase tracking-widest block mb-1">
                                    {order.delivery_method}
                                  </span>
                                  <p className="text-xs font-medium opacity-90 max-w-[240px] break-words">
                                    {isDelivery
                                      ? formatAddressSnapshot(order.delivery_address) ||
                                        (isCOD
                                          ? "Please prepare exact change for collection upon delivery."
                                          : "Scheduled for direct island-wide delivery to your saved address.")
                                      : "Please visit our flagship showroom with your Order ID for collection."}
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Action Items Footer */}
                          <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            {!isCancelled ? (
                              <button
                                type="button"
                                onClick={() => setViewOrder(order)}
                                className="flex items-center gap-2 text-xs font-semibold text-gray-600 hover:text-zinc-900 transition-colors self-start sm:self-auto min-h-9"
                              >
                                <FileText className="w-3.5 h-3.5 text-gray-400" />
                                <span>View Order Receipt</span>
                              </button>
                            ) : (
                              <span className="text-xs font-medium text-red-700/80">
                                Order Cancelled
                              </span>
                            )}

                            <div className="flex items-center gap-3 self-end sm:self-auto">
                              {isOrderCancellable(order.status) && (
                                <button
                                  type="button"
                                  onClick={() => setOrderToCancel(order)}
                                  className="text-xs font-semibold text-red-700 hover:text-red-800 hover:underline transition-colors px-2 py-1 min-h-9"
                                >
                                  Cancel Order
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setViewOrder(order)}
                                className="flex items-center gap-1 text-xs font-semibold text-zinc-900 hover:text-amber-700 transition-colors min-h-9"
                              >
                                <span>View Order Details</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* 3. SAVED ADDRESSES TAB */}
            {activeSection === "addresses" && (
              <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-10">
                <div className="mb-8 pb-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-display font-bold text-zinc-900 tracking-tight">Saved Addresses</h2>
                    <p className="text-xs text-gray-500 mt-1">Manage delivery locations for faster studio checkout.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddressForm(true)}
                    className="bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-3 px-5 text-xs uppercase tracking-widest transition-all shadow-sm flex items-center gap-2 self-start sm:self-auto w-full sm:w-auto justify-center"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Address</span>
                  </button>
                </div>

                {addressError && (
                  <p role="alert" className="mb-4 text-xs font-semibold text-red-700">{addressError}</p>
                )}

                {addresses.length === 0 ? (
                  <div className="bg-gray-50/50 border-2 border-dashed border-gray-200 rounded-2xl p-12 text-center text-gray-500">
                    <div className="w-16 h-16 bg-yellow-500/10 text-amber-700 rounded-full flex items-center justify-center mx-auto mb-4 border border-yellow-500/20">
                      <MapPin className="w-8 h-8" />
                    </div>
                    <h3 className="font-display font-bold text-zinc-900 text-base mb-1">No Saved Addresses Found</h3>
                    <p className="text-xs text-gray-500 max-w-sm mx-auto mb-6">
                      Add your studio or job site addresses to speed up tile delivery checkout.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(true)}
                      className="bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-3 px-6 text-xs uppercase tracking-widest shadow-md transition-all inline-flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      Add Address Now
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {addresses.map((addr, idx) => (
                      <div key={addr.id} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all relative flex flex-col justify-between group">
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <span className="text-xs font-bold uppercase tracking-wider text-zinc-900 flex items-center gap-2">
                              <MapPin className="w-4 h-4 text-yellow-600" />
                              {addr.label}
                            </span>
                            {idx === 0 && (
                              <span className="text-[10px] font-bold uppercase tracking-widest bg-yellow-500/15 text-amber-800 px-2.5 py-1 rounded-full border border-yellow-500/30 flex items-center gap-1">
                                <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />
                                Most Recent
                              </span>
                            )}
                          </div>

                          <div className="space-y-1 text-sm text-gray-600 mb-6">
                            <p className="font-medium text-zinc-900 break-words">{addr.line1}</p>
                            {addr.line2 && <p className="break-words">{addr.line2}</p>}
                            <p className="text-xs text-gray-500 mt-2 font-mono uppercase">{addr.country}</p>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-2">
                          {confirmDeleteId === addr.id ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingAddressId === addr.id}
                                onClick={() => void handleDeleteAddress(addr.id)}
                                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 inline-flex items-center gap-1.5"
                              >
                                {deletingAddressId === addr.id && <Loader2 className="w-3 h-3 animate-spin" />}
                                Confirm
                              </button>
                              <button
                                type="button"
                                disabled={deletingAddressId === addr.id}
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-60"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(addr.id)}
                              aria-label={`Delete ${addr.label || "address"}`}
                              className="min-h-10 min-w-10 inline-flex items-center justify-center p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => setShowAddressForm(true)}
                      className="bg-gray-50/50 hover:bg-white border-2 border-dashed border-gray-200 hover:border-yellow-500/50 rounded-2xl p-6 flex flex-col items-center justify-center text-center group transition-all min-h-[180px]"
                    >
                      <div className="w-10 h-10 bg-white group-hover:bg-yellow-500 group-hover:text-black text-gray-400 rounded-full flex items-center justify-center shadow-sm border border-gray-200 transition-all mb-3">
                        <Plus className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold uppercase tracking-widest text-gray-600 group-hover:text-zinc-900 transition-colors">
                        + Add New Address
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      {viewOrder && (
        <>
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] animate-in fade-in duration-200 no-print"
            onClick={() => setViewOrder(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-order-drawer-title"
            className="printable-receipt-root fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-[201] flex flex-col animate-in slide-in-from-right duration-300 overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 bg-gray-50 sticky top-0 z-10">
              <div className="min-w-0">
                <h3 id="profile-order-drawer-title" className="font-bold text-zinc-900">
                  Order Details
                </h3>
                <p className="font-mono text-xs text-gray-500 mt-0.5 truncate">
                  #{formatOrderDisplayId(viewOrder.id)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close order details"
                onClick={() => setViewOrder(null)}
                className="no-print min-h-11 min-w-11 inline-flex items-center justify-center text-gray-500 hover:text-zinc-900 rounded-lg hover:bg-gray-200/60 transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-6">
              {/* Status Header & Status Description Callout */}
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Order Status</span>
                  <span className={`inline-flex px-3 py-1.5 rounded-md border text-[10px] font-bold uppercase tracking-widest ${getStatusBadgeStyle(viewOrder.status)}`}>
                    {viewOrder.status}
                  </span>
                </div>

                {viewOrder.status_description && (
                  <div className="p-3.5 bg-gradient-to-r from-amber-500/15 to-amber-500/5 border border-amber-500/30 rounded-xl text-xs text-amber-950">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-amber-900 flex items-center gap-1.5 mb-1">
                      <Sparkles className="w-3 h-3 text-amber-700" />
                      Status Update Note
                    </span>
                    <p className="leading-relaxed font-medium">{viewOrder.status_description}</p>
                    {viewOrder.status_updated_at && (
                      <span className="text-[10px] text-amber-900/80 mt-1 block font-mono">
                        Updated{" "}
                        {formatDateColombo(viewOrder.status_updated_at, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Order Cancellation Callout (when eligible) */}
              {isOrderCancellable(viewOrder.status) && (
                <div className="no-print p-4 bg-red-50/70 border border-red-200/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-red-700 block mb-0.5">
                      Need to Cancel?
                    </span>
                    <p className="text-xs text-red-900 font-medium leading-relaxed">
                      You can cancel while status is <strong>{viewOrder.status}</strong>. Deducted stock is restored.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOrderToCancel(viewOrder)}
                    className="shrink-0 px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors shadow-sm text-center"
                  >
                    Cancel Order
                  </button>
                </div>
              )}

              {/* Status History Timeline */}
              {viewOrder.status_history && viewOrder.status_history.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" /> Progress &amp; Updates Timeline
                  </p>
                  <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200">
                    {viewOrder.status_history.slice().reverse().map((entry, idx) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-white border-2 border-yellow-500 flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${getStatusBadgeStyle(entry.status)}`}>
                              {entry.status}
                            </span>
                            <span className="text-[10px] text-gray-500 font-mono">
                              {formatDateColombo(entry.timestamp, {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          {entry.description && (
                            <p className="text-xs text-gray-700 mt-2 font-medium leading-relaxed">
                              {entry.description}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Date Placed</span>
                  <p className="text-sm font-semibold text-zinc-900">
                    {formatDateColombo(viewOrder.date, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Total Amount</span>
                  <p className="font-mono text-xl font-bold text-zinc-900">
                    {parseAndFormatTotal(viewOrder.total)}
                  </p>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Payment Status &amp; Method</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5 ${
                        viewOrder.payment_status === "Paid"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : viewOrder.payment_status === "Refunded"
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : viewOrder.payment_status === "Refund Pending"
                          ? "bg-orange-50 text-orange-700 border border-orange-200"
                          : viewOrder.status.toLowerCase() === "cancelled"
                          ? "bg-gray-100 text-gray-600 border border-gray-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {viewOrder.payment_status === "Paid" ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{viewOrder.payment_method?.includes("Stripe") ? "Paid (Stripe)" : "Paid"}</span>
                        </>
                      ) : viewOrder.payment_status === "Refunded" ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Refunded</span>
                        </>
                      ) : viewOrder.payment_status === "Refund Pending" ? (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>Refund Pending</span>
                        </>
                      ) : viewOrder.status.toLowerCase() === "cancelled" ? (
                        <span>Unpaid / Cancelled</span>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>Payment Pending</span>
                        </>
                      )}
                    </span>
                    {viewOrder.payment_method && (
                      <span className="text-xs text-gray-600 font-medium">
                        via {viewOrder.payment_method}
                      </span>
                    )}
                  </div>
                </div>

                {viewOrder.payment_details && Boolean((viewOrder.payment_details as Record<string, unknown>).transaction_id) && (
                  <div className="bg-gradient-to-br from-gray-50 to-amber-50/20 p-3.5 rounded-xl border border-gray-200/80 font-mono text-xs space-y-1.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-gray-500">
                      <span className="shrink-0">Transaction ID:</span>
                      <span className="text-zinc-900 font-bold break-all">
                        {String((viewOrder.payment_details as Record<string, unknown>).transaction_id)}
                      </span>
                    </div>
                    {Boolean((viewOrder.payment_details as Record<string, unknown>).auth_code) && (
                      <div className="flex items-center justify-between gap-2 text-gray-500">
                        <span>Authorization Code:</span>
                        <span className="text-zinc-800 break-all">
                          {String((viewOrder.payment_details as Record<string, unknown>).auth_code)}
                        </span>
                      </div>
                    )}
                    {Boolean((viewOrder.payment_details as Record<string, unknown>).card_brand) && (
                      <div className="flex items-center justify-between gap-2 text-gray-500">
                        <span>Card:</span>
                        <span className="text-zinc-800">
                          {String((viewOrder.payment_details as Record<string, unknown>).card_brand)} ••••{" "}
                          {String((viewOrder.payment_details as Record<string, unknown>).last4 ?? "")}
                        </span>
                      </div>
                    )}
                    {Boolean((viewOrder.payment_details as Record<string, unknown>).wallet_provider) && (
                      <div className="flex items-center justify-between gap-2 text-gray-500">
                        <span>Wallet:</span>
                        <span className="text-zinc-800">
                          {String((viewOrder.payment_details as Record<string, unknown>).wallet_provider)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Delivery Method</span>
                  <p className="text-sm font-medium text-gray-700">
                    {viewOrder.delivery_method || "Pickup at Showroom"}
                  </p>
                </div>
                {isDeliveryMethod(viewOrder.delivery_method) && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Delivery Address</span>
                    <p className="text-sm font-medium text-gray-700 break-words">
                      {formatAddressSnapshot(viewOrder.delivery_address) || "No delivery address on this order."}
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-6 border-t border-gray-100">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-4">Order Items</h4>
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 text-sm text-gray-700 whitespace-pre-wrap break-words">
                  {viewOrder.items}
                </div>
              </div>
            </div>

            <div className="no-print mt-auto p-5 sm:p-6 border-t border-gray-100 bg-gray-50 flex flex-wrap sm:flex-nowrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 border border-gray-200 bg-white hover:bg-gray-100 text-zinc-800 font-semibold rounded-xl py-3 px-4 text-xs uppercase tracking-widest transition-colors shrink-0"
                title="Print receipt"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              {isOrderCancellable(viewOrder.status) && (
                <button
                  type="button"
                  onClick={() => setOrderToCancel(viewOrder)}
                  className="flex-1 min-w-[100px] bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold rounded-xl py-3 text-xs uppercase tracking-widest transition-colors text-center"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewOrder(null)}
                className="flex-1 min-w-[100px] bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-3 text-xs uppercase tracking-widest transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </>
      )}

      <AddAddressModal
        open={showAddressForm}
        onClose={() => setShowAddressForm(false)}
        onSaved={(address) => {
          setAddresses((current) => [address, ...current.filter((row) => row.id !== address.id)]);
          setAddressError(null);
        }}
      />
      <CancelOrderModal
        open={!!orderToCancel}
        order={orderToCancel}
        onClose={() => setOrderToCancel(null)}
        onCancelled={(orderId, statusDescription, statusHistory, statusUpdatedAt, paymentStatus) => {
          const now = statusUpdatedAt || new Date().toISOString();
          const cleanDesc = statusDescription || "Order cancelled by customer.";
          const newHistoryItem: StatusHistoryItem = {
            status: "Cancelled",
            description: cleanDesc,
            timestamp: now,
            updated_by: "Customer",
          };

          setOrders((current) =>
            current.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    status: "Cancelled",
                    payment_status: paymentStatus ?? o.payment_status,
                    status_description: cleanDesc,
                    status_history: statusHistory || [...(o.status_history || []), newHistoryItem],
                    status_updated_at: now,
                  }
                : o
            )
          );

          setViewOrder((prev) =>
            prev && prev.id === orderId
              ? {
                  ...prev,
                  status: "Cancelled",
                  payment_status: paymentStatus ?? prev.payment_status,
                  status_description: cleanDesc,
                  status_history: statusHistory || [...(prev.status_history || []), newHistoryItem],
                  status_updated_at: now,
                }
              : prev
          );

          const formattedId = formatOrderDisplayId(orderId);
          const refundSuffix =
            paymentStatus === "Refunded"
              ? " Your Stripe refund has been initiated."
              : paymentStatus === "Refund Pending"
              ? " Your refund is queued for processing."
              : "";

          setCancelFeedback({
            type: "success",
            message: `Order #${formattedId} was successfully cancelled. Reserved stock has been restored to inventory.${refundSuffix}`,
          });
        }}
      />
    </section>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-6rem)] bg-gradient-to-b from-gray-50/50 to-gray-100/50 flex items-center justify-center pt-32 pb-16 px-6">
          <div className="flex flex-col items-center gap-3 bg-white p-8 rounded-2xl border border-gray-100 shadow-xl">
            <Loader2 className="w-8 h-8 animate-spin text-yellow-500" />
            <p className="text-xs uppercase tracking-widest font-semibold text-gray-500">
              Loading Studio Portal...
            </p>
          </div>
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
