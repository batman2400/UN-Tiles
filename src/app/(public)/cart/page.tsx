"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Trash2,
  ShoppingBag,
  ArrowRight,
  Lock,
  Minus,
  Plus,
  Truck,
  Store,
  Check,
  Loader2,
  MapPin,
  CreditCard,
  Banknote,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { useCart, type CatalogSyncProduct } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { listAddresses } from "@/app/actions/addresses";
import { AddAddressModal } from "@/components/AddAddressModal";
import { StripePaymentModal } from "@/components/StripePaymentModal";
import type { SavedAddress } from "@/lib/address";
import { isStripeClientTestMode } from "@/lib/stripe-client";

const PENDING_STRIPE_ORDER_KEY = "un-tiles-pending-stripe-return";

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function CartPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const stripeReturnHandled = useRef(false);
  const submittingRef = useRef(false);
  const { items, cartTotal, updateQuantity, removeFromCart, clearCart, syncCartWithCatalog } =
    useCart();
  const { user } = useAuth();
  const stripeTestMode = isStripeClientTestMode();

  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingRecoveryPi, setPendingRecoveryPi] = useState<{
    paymentIntentId: string;
    fulfillment: "pickup" | "delivery";
    addressId: string | null;
  } | null>(null);

  const cartNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearConfirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const catalogSyncedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (cartNoticeTimerRef.current) clearTimeout(cartNoticeTimerRef.current);
      if (clearConfirmTimerRef.current) clearTimeout(clearConfirmTimerRef.current);
    };
  }, []);

  const showCartNotice = (message: string) => {
    setCartNotice(message);
    if (cartNoticeTimerRef.current) clearTimeout(cartNoticeTimerRef.current);
    cartNoticeTimerRef.current = setTimeout(() => setCartNotice(null), 5000);
  };

  // Reconcile cart prices & stock with live catalog once items are hydrated
  useEffect(() => {
    if (catalogSyncedRef.current || items.length === 0) return;
    catalogSyncedRef.current = true;
    let cancelled = false;

    const reconcile = async () => {
      try {
        const res = await fetch("/api/catalog");
        if (!res.ok || cancelled) return;
        const payload = await res.json();
        if (!Array.isArray(payload?.products) || cancelled) return;

        const catalogRows: CatalogSyncProduct[] = payload.products.map(
          (p: {
            id: string;
            name?: string;
            image?: string;
            categorySlug?: string;
            pricePerSqFt?: number;
            stockSqFt?: number;
            dimensions?: string;
            finish?: string;
          }) => ({
            id: p.id,
            name: p.name,
            image: p.image,
            price_per_sqft: Number(p.pricePerSqFt ?? 0),
            stockSqft: Number(p.stockSqFt ?? 0),
            dimensions: p.dimensions,
            finish: p.finish,
          })
        );

        const summary = syncCartWithCatalog(catalogRows);
        if (summary.removedItems.length > 0) {
          showCartNotice(
            `Removed out-of-stock item(s): ${summary.removedItems.join(", ")}.`
          );
        } else if (summary.priceChanges > 0 || summary.stockAdjustments > 0) {
          showCartNotice(
            "Cart prices or available stock quantities were updated to match live catalog inventory."
          );
        }
      } catch {
        // Offline or network glitch — keep existing cart
      }
    };

    void reconcile();
    return () => {
      cancelled = true;
    };
  }, [items.length, syncCartWithCatalog]);

  // Fulfillment & Payment Methods
  const [fulfillmentMethod, setFulfillmentMethod] = useState<"pickup" | "delivery">("pickup");
  const [paymentMethod, setPaymentMethod] = useState<"stripe" | "cod" | "showroom">("stripe");

  // Addresses
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);

  // Modals
  const [showStripeModal, setShowStripeModal] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setAddresses([]);
      setSelectedAddressId(null);
      return;
    }

    let cancelled = false;

    const loadAddresses = async () => {
      const result = await listAddresses();
      if (cancelled) return;

      if (!result.success) {
        setCheckoutError(result.error || "Could not load delivery addresses.");
        return;
      }

      setAddresses(result.addresses);
      setSelectedAddressId((current) => {
        if (current && result.addresses.some((row) => row.id === current)) return current;
        return result.addresses[0]?.id ?? null;
      });
    };

    void loadAddresses();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Adjust default payment option when fulfillment method changes
  const handleFulfillmentChange = (method: "pickup" | "delivery") => {
    setFulfillmentMethod(method);
    setCheckoutError(null);
    if (method === "pickup" && paymentMethod === "cod") {
      setPaymentMethod("stripe");
    } else if (method === "delivery" && paymentMethod === "showroom") {
      setPaymentMethod("stripe");
    }
  };

  const handleOpenAddressModal = () => {
    if (!user) {
      router.push("/login?next=/cart");
      return;
    }
    setShowAddressForm(true);
  };

  const handleCheckoutInitiation = async () => {
    if (submittingRef.current || isCheckingOut) return;
    setCheckoutError(null);

    if (!user) {
      router.push("/login?next=/cart");
      return;
    }

    if (items.length === 0) return;

    if (fulfillmentMethod === "delivery" && !selectedAddressId) {
      setCheckoutError("Please select or add a delivery address to continue.");
      setShowAddressForm(true);
      return;
    }

    // Launch Stripe Elements Modal
    if (paymentMethod === "stripe") {
      setShowStripeModal(true);
      return;
    }

    // For Cash on Delivery or Pay at Showroom
    submittingRef.current = true;
    setIsCheckingOut(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryMethod: fulfillmentMethod === "delivery" ? "Cash on Delivery" : "Pickup from Store",
          addressId: fulfillmentMethod === "delivery" ? selectedAddressId : null,
          paymentMethod: paymentMethod === "cod" ? "Cash on Delivery" : "Pay at Showroom",
          items: items.map((item) => ({
            product_id: item.id,
            quantity_sqft: item.cartQuantitySqft,
          })),
        }),
      });

      if (res.status === 401) {
        router.push("/login?next=/cart");
        return;
      }

      const data = await res.json();

      if (!res.ok) {
        setCheckoutError(data.error || "Checkout failed. Please try again.");
        return;
      }

      clearCart();
      router.push("/profile?tab=orders");
    } catch {
      setCheckoutError("Network error. Please check your connection and try again.");
    } finally {
      submittingRef.current = false;
      setIsCheckingOut(false);
    }
  };

  const placeOrder = async (options: {
    paymentMethod: string;
    paymentIntentId?: string;
    deliveryMethod: string;
    addressId: string | null;
  }) => {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deliveryMethod: options.deliveryMethod,
        addressId: options.addressId,
        paymentMethod: options.paymentMethod,
        paymentIntentId: options.paymentIntentId,
        items: items.map((item) => ({
          product_id: item.id,
          quantity_sqft: item.cartQuantitySqft,
        })),
      }),
    });

    if (res.status === 401) {
      router.push("/login?next=/cart");
      throw new Error("Authentication required. Please log in to complete your purchase.");
    }

    const data = await res.json().catch(() => ({ error: "Checkout failed. Please try again." }));

    if (!res.ok) {
      throw new Error(data.error || "Checkout failed. Please try again.");
    }

    try {
      window.sessionStorage.removeItem(PENDING_STRIPE_ORDER_KEY);
    } catch {
      // Ignore sessionStorage errors
    }

    clearCart();
    setShowStripeModal(false);
    setPendingRecoveryPi(null);
    router.replace("/profile?tab=orders");
  };

  const handleOnlineCheckout = async (
    paymentIntentId: string | undefined,
    methodLabel: string,
    options?: { fulfillment?: "pickup" | "delivery"; addressId?: string | null }
  ) => {
    const fulfillment = options?.fulfillment ?? fulfillmentMethod;
    const addressId = options?.addressId ?? selectedAddressId;
    try {
      await placeOrder({
        paymentMethod: methodLabel,
        paymentIntentId,
        deliveryMethod: fulfillment === "delivery" ? "Island-wide Delivery" : "Pickup from Store",
        addressId: fulfillment === "delivery" ? addressId : null,
      });
    } catch (err: unknown) {
      if (process.env.NODE_ENV === "development") {
        console.error("Payment order saving error:", err);
      }
      const msg = err instanceof Error ? err.message : "Failed to record order.";
      setCheckoutError(msg);
      throw err;
    }
  };

  // Restore pending Stripe 3DS redirect recovery info on mount if present
  useEffect(() => {
    if (searchParams.get("stripe") !== "return") return;

    const redirectStatus = searchParams.get("redirect_status");
    if (redirectStatus === "failed") {
      setCheckoutError("Card authentication did not succeed. Please try another card or payment method.");
      return;
    }

    const paymentIntentId = searchParams.get("payment_intent");
    if (!paymentIntentId) return;

    const fulfillment: "pickup" | "delivery" =
      searchParams.get("fulfillment") === "delivery" ? "delivery" : "pickup";
    const addressId = searchParams.get("addressId");

    try {
      window.sessionStorage.setItem(
        PENDING_STRIPE_ORDER_KEY,
        JSON.stringify({ paymentIntentId, fulfillment, addressId })
      );
    } catch {
      // Ignore storage errors
    }

    if (items.length === 0) {
      setCheckoutError(
        `Your card payment (${paymentIntentId}) returned, but this browser tab's cart is empty. Please re-add your items or contact support with your payment ID.`
      );
      return;
    }

    if (stripeReturnHandled.current || !user) return;

    if (fulfillment === "delivery" && !addressId) {
      setCheckoutError(
        "Delivery address is missing after Stripe authentication. Please select an address and complete checkout."
      );
      return;
    }

    stripeReturnHandled.current = true;

    const finishStripeReturn = async () => {
      setIsCheckingOut(true);
      setCheckoutError(null);
      try {
        await handleOnlineCheckout(
          paymentIntentId,
          stripeTestMode ? "Stripe (Test Mode)" : "Stripe",
          { fulfillment, addressId }
        );
      } catch {
        setPendingRecoveryPi({ paymentIntentId, fulfillment, addressId });
      } finally {
        setIsCheckingOut(false);
      }
    };

    void finishStripeReturn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, items.length, searchParams]);

  const stripeMethodLabel = stripeTestMode ? "Stripe (Test Mode)" : "Stripe";

  // ── Empty Cart State ────────────────────────────────

  if (items.length === 0) {
    return (
      <section className="min-h-[calc(100svh-6rem)] bg-gradient-to-b from-gray-50/60 via-gray-50 to-gray-100/40 pt-28 pb-16 px-4 sm:px-6 flex items-center justify-center">
        <div className="text-center motion-fade-up max-w-md w-full bg-white/90 backdrop-blur-md p-6 sm:p-10 rounded-2xl shadow-xl border border-gray-100">
          {checkoutError && (
            <div role="alert" className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 text-left text-xs font-semibold text-red-700 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{checkoutError}</span>
            </div>
          )}
          <div className="w-20 h-20 mx-auto mb-6 bg-yellow-500/10 text-yellow-700 rounded-full flex items-center justify-center border border-yellow-500/20 shadow-sm">
            <ShoppingBag className="w-9 h-9" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-zinc-900 mb-3">
            Your Cart is Empty
          </h1>
          <p className="text-sm text-gray-600 mb-8 leading-relaxed">
            Browse our curated luxury tile collections and select the ideal materials for your architectural project.
          </p>
          <Link
            href="/collections"
            className="inline-flex items-center justify-center gap-3 bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-4 px-8 text-xs uppercase tracking-widest transition-all duration-300 shadow-md hover:shadow-xl w-full sm:w-auto"
          >
            <span>Explore Collections</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    );
  }

  // ── Cart with Items ─────────────────────────────────

  return (
    <section className="min-h-[calc(100svh-6rem)] bg-gradient-to-b from-gray-50/60 via-gray-50 to-gray-100/40 pt-24 sm:pt-28 pb-32 lg:pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 motion-fade-up">
          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-800 bg-yellow-500/10 px-3 py-1 rounded-full border border-yellow-500/20">
            Shopping Cart &amp; Checkout
          </span>
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-zinc-900 mt-2">
            Your Selection ({items.length} {items.length === 1 ? "Item" : "Items"})
          </h1>
        </div>

        {pendingRecoveryPi && (
          <div role="alert" className="mb-6 bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-amber-950 space-y-1">
              <p className="font-bold">Payment authorized, order confirmation interrupted</p>
              <p className="text-amber-800">
                Reference <span className="font-mono font-semibold">{pendingRecoveryPi.paymentIntentId}</span>. Click retry to finalize your order without re-charging your card.
              </p>
            </div>
            <button
              type="button"
              disabled={isCheckingOut}
              onClick={async () => {
                setIsCheckingOut(true);
                setCheckoutError(null);
                try {
                  await handleOnlineCheckout(
                    pendingRecoveryPi.paymentIntentId,
                    stripeMethodLabel,
                    {
                      fulfillment: pendingRecoveryPi.fulfillment,
                      addressId: pendingRecoveryPi.addressId,
                    }
                  );
                } finally {
                  setIsCheckingOut(false);
                }
              }}
              className="shrink-0 bg-zinc-900 text-white hover:bg-zinc-800 px-5 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
            >
              {isCheckingOut ? "Retrying..." : "Retry Order Confirmation"}
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-8 xl:gap-10">
          {/* ── Cart Items List ───────────────────────────── */}
          <div className="flex-1 min-w-0 motion-fade-up motion-delay-1">
            {/* Desktop Column Headers */}
            <div className="hidden xl:grid xl:grid-cols-[minmax(220px,2.4fr)_minmax(90px,1fr)_auto_minmax(100px,1fr)_auto] xl:gap-6 pb-4 px-4 border-b border-gray-200/80 mb-4">
              <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500">Product Specification</span>
              <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500 text-center whitespace-nowrap">Unit Price</span>
              <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500 text-center whitespace-nowrap">Qty (sq ft)</span>
              <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500 text-right whitespace-nowrap">Subtotal</span>
              <span className="w-11" />
            </div>

            {cartNotice && (
              <div role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                {cartNotice}
              </div>
            )}

            {/* Product Item Cards */}
            <div className="space-y-4">
              {items.map((item) => {
                const lineTotal = item.price_per_sqft * item.cartQuantitySqft;
                const draftVal = qtyDrafts[item.id];
                const displayQty = draftVal !== undefined ? draftVal : String(item.cartQuantitySqft);
                const specLine =
                  item.dimensions && item.finish
                    ? `${item.dimensions} · ${item.finish}`
                    : item.dimensions || item.finish || "Architectural Tile Specification";

                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 hover:shadow-md hover:bg-gray-50/50 transition-all xl:grid xl:grid-cols-[minmax(220px,2.4fr)_minmax(90px,1fr)_auto_minmax(100px,1fr)_auto] xl:gap-6 xl:items-center group"
                  >
                    {/* Product Info */}
                    <div className="flex items-start sm:items-center justify-between gap-3 sm:gap-4 mb-4 xl:mb-0 min-w-0">
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                        <Link
                          href={`/collections/${item.id}`}
                          className="relative w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 bg-gray-100 rounded-xl overflow-hidden border border-gray-200/60 shadow-inner block"
                        >
                          <Image
                            src={item.image || "/tiles/floor_agaria.jpg"}
                            alt={item.name}
                            fill
                            sizes="80px"
                            className="object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-yellow-500/10 px-2 py-0.5 rounded border border-yellow-500/20 mb-1 inline-block">
                            {item.category}
                          </span>
                          <h3 className="font-display font-bold text-zinc-900 text-base line-clamp-2 xl:truncate">
                            <Link href={`/collections/${item.id}`} className="hover:text-amber-800 transition-colors">
                              {item.name}
                            </Link>
                          </h3>
                          <p className="text-xs text-gray-500 mt-0.5 truncate">{specLine}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="xl:hidden min-h-11 min-w-11 -mr-2 -mt-1 inline-flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-all shrink-0"
                        aria-label={`Remove ${item.name}`}
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-3.5 sm:pt-4 border-t border-gray-100 xl:contents">
                      {/* Price per sq ft */}
                      <div className="flex justify-between sm:flex-col sm:items-start xl:items-center xl:justify-center items-center">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-500 xl:hidden sm:mb-1">Unit Price</span>
                        <span className="font-mono text-sm font-semibold text-zinc-900 whitespace-nowrap">
                          {formatCurrency(item.price_per_sqft)}
                        </span>
                      </div>

                      {/* Quantity Control Pill */}
                      <div className="flex justify-between sm:flex-col sm:items-center xl:justify-center items-center">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-500 xl:hidden sm:mb-1">Qty (sq ft)</span>

                        <div className="border border-gray-200 rounded-full flex items-center overflow-hidden bg-gray-50/80 shadow-sm focus-within:border-yellow-500 focus-within:ring-1 focus-within:ring-yellow-500/30 transition-all">
                          <button
                            type="button"
                            onClick={() => {
                              const next = Math.max(1, item.cartQuantitySqft - 1);
                              updateQuantity(item.id, next);
                              setQtyDrafts((prev) => {
                                const copy = { ...prev };
                                delete copy[item.id];
                                return copy;
                              });
                            }}
                            className="min-h-10 min-w-10 px-3 hover:bg-gray-200/80 text-gray-600 transition-colors flex items-center justify-center active:scale-95"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Quantity in square feet for ${item.name}`}
                            value={displayQty}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (!/^\d*$/.test(raw)) return;
                              if (raw) {
                                const parsed = parseInt(raw, 10);
                                const max = item.stockSqft ?? Infinity;
                                if (!isNaN(parsed) && parsed > 0) {
                                  if (parsed > max) {
                                    showCartNotice(`Only ${max} sq\u00A0ft available for ${item.name}.`);
                                    updateQuantity(item.id, max);
                                    setQtyDrafts((prev) => ({ ...prev, [item.id]: String(max) }));
                                    return;
                                  } else {
                                    updateQuantity(item.id, parsed);
                                  }
                                }
                              }
                              setQtyDrafts((prev) => ({ ...prev, [item.id]: raw }));
                            }}
                            onBlur={() => {
                              const raw = qtyDrafts[item.id];
                              if (raw !== undefined) {
                                const parsed = parseInt(raw, 10);
                                const max = item.stockSqft ?? Infinity;
                                const clamped =
                                  isNaN(parsed) || parsed < 1
                                    ? 1
                                    : Math.min(parsed, max);
                                if (!isNaN(parsed) && parsed > max) {
                                  showCartNotice(`Only ${max} sq\u00A0ft available for ${item.name}.`);
                                }
                                updateQuantity(item.id, clamped);
                                setQtyDrafts((prev) => {
                                  const copy = { ...prev };
                                  delete copy[item.id];
                                  return copy;
                                });
                              }
                            }}
                            className="font-mono text-center w-12 bg-transparent border-none outline-none text-sm font-bold text-zinc-900"
                          />

                          <button
                            type="button"
                            onClick={() => {
                              const max = item.stockSqft ?? Infinity;
                              if (item.cartQuantitySqft + 1 > max) {
                                showCartNotice(`Only ${max} sq\u00A0ft available in stock for ${item.name}.`);
                              } else {
                                updateQuantity(item.id, item.cartQuantitySqft + 1);
                                setQtyDrafts((prev) => {
                                  const copy = { ...prev };
                                  delete copy[item.id];
                                  return copy;
                                });
                              }
                            }}
                            className="min-h-10 min-w-10 px-3 hover:bg-gray-200/80 text-gray-600 transition-colors flex items-center justify-center active:scale-95"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Line Subtotal */}
                      <div className="flex justify-between sm:flex-col sm:items-end xl:justify-end items-center">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-500 xl:hidden sm:mb-1">Subtotal</span>
                        <span className="font-mono text-base font-bold text-zinc-900 whitespace-nowrap">
                          {formatCurrency(lineTotal)}
                        </span>
                      </div>
                    </div>

                    {/* Desktop Delete Icon */}
                    <div className="hidden xl:flex justify-end items-center">
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="text-gray-400 hover:text-red-500 hover:bg-red-50 min-h-11 min-w-11 inline-flex items-center justify-center rounded-full transition-all"
                        aria-label={`Remove ${item.name}`}
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Cart Footer Actions */}
            <div className="mt-6 flex flex-row justify-between items-center gap-3 bg-white/70 px-4 py-3.5 rounded-xl border border-gray-100">
              <Link
                href="/collections"
                className="text-xs font-bold uppercase tracking-widest text-gray-600 hover:text-zinc-900 transition-colors flex items-center gap-2"
              >
                <span>&larr; Continue Shopping</span>
              </Link>
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearCart();
                      setConfirmClear(false);
                    }}
                    className="text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1.5 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClear(true);
                    if (clearConfirmTimerRef.current) clearTimeout(clearConfirmTimerRef.current);
                    clearConfirmTimerRef.current = setTimeout(() => setConfirmClear(false), 4000);
                  }}
                  className="text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-red-600 transition-colors shrink-0"
                >
                  Clear Cart
                </button>
              )}
            </div>
          </div>

          {/* ── Order Summary & Checkout Sidebar ────────────────── */}
          <div id="checkout-summary" className="lg:w-[380px] xl:w-[420px] shrink-0 motion-fade-up motion-delay-2">
            <div className="bg-white/90 backdrop-blur-md rounded-3xl p-5 sm:p-6 shadow-xl border border-gray-100 sticky top-24 space-y-4">
              <div className="pb-3 border-b border-gray-100">
                <h2 className="text-lg font-display font-bold text-zinc-900 tracking-tight">
                  Checkout Summary
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">Select fulfillment and payment preferences.</p>
              </div>

              {/* ── Step 1: Fulfillment Method ─────────────────── */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-gray-500 mb-2.5">
                  1. Fulfillment Option
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Pickup Option */}
                  <button
                    type="button"
                    onClick={() => handleFulfillmentChange("pickup")}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                      fulfillmentMethod === "pickup"
                        ? "border-2 border-yellow-500 bg-yellow-50/40 shadow-sm"
                        : "border-gray-200 bg-gray-50/60 hover:bg-gray-100"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className={`p-2 rounded-xl ${fulfillmentMethod === "pickup" ? "bg-yellow-500 text-zinc-950" : "bg-gray-200 text-gray-600"}`}>
                        <Store className="w-4 h-4" />
                      </div>
                      {fulfillmentMethod === "pickup" && (
                        <div className="w-4 h-4 bg-yellow-500 text-zinc-950 rounded-full flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-zinc-900 block">Showroom Pickup</span>
                      <span className="text-[10px] text-gray-500 block mt-0.5">Collect from Gallery</span>
                    </div>
                  </button>

                  {/* Delivery Option */}
                  <button
                    type="button"
                    onClick={() => handleFulfillmentChange("delivery")}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                      fulfillmentMethod === "delivery"
                        ? "border-2 border-yellow-500 bg-yellow-50/40 shadow-sm"
                        : "border-gray-200 bg-gray-50/60 hover:bg-gray-100"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className={`p-2 rounded-xl ${fulfillmentMethod === "delivery" ? "bg-yellow-500 text-zinc-950" : "bg-gray-200 text-gray-600"}`}>
                        <Truck className="w-4 h-4" />
                      </div>
                      {fulfillmentMethod === "delivery" && (
                        <div className="w-4 h-4 bg-yellow-500 text-zinc-950 rounded-full flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-zinc-900 block">Island Delivery</span>
                      <span className="text-[10px] text-gray-500 block mt-0.5">Direct to Site</span>
                    </div>
                  </button>
                </div>

                {/* Delivery Address Selector (If Delivery selected) */}
                {fulfillmentMethod === "delivery" && (
                  <div className="mt-3.5 space-y-2.5 bg-gray-50/80 p-3.5 rounded-2xl border border-gray-200/80 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-600">
                        Delivery Address
                      </p>
                      {user && (
                        <button
                          type="button"
                          onClick={handleOpenAddressModal}
                          className="text-[10px] font-bold uppercase text-amber-800 hover:text-amber-900"
                        >
                          + New
                        </button>
                      )}
                    </div>

                    {!user ? (
                      <div className="text-center py-3">
                        <p className="text-xs text-gray-600 mb-2">Sign in to manage or select a saved delivery address.</p>
                        <Link
                          href="/login?next=/cart"
                          className="inline-block text-xs font-bold uppercase tracking-wider text-zinc-900 bg-yellow-400 hover:bg-yellow-500 px-4 py-2 rounded-xl shadow-sm transition-all"
                        >
                          Sign In to Add Address
                        </Link>
                      </div>
                    ) : addresses.length === 0 ? (
                      <div className="text-center py-3">
                        <p className="text-xs text-gray-600 mb-2">No delivery address saved yet.</p>
                        <button
                          type="button"
                          onClick={handleOpenAddressModal}
                          className="text-xs font-bold uppercase tracking-wider text-zinc-900 bg-yellow-400 hover:bg-yellow-500 px-4 py-2 rounded-xl shadow-sm transition-all"
                        >
                          + Add Delivery Address
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1 [scrollbar-width:thin]">
                        {addresses.map((addr) => (
                          <label
                            key={addr.id}
                            className={`flex items-start gap-2.5 p-2.5 cursor-pointer transition-all rounded-xl ${
                              selectedAddressId === addr.id
                                ? "border-2 border-yellow-500 bg-yellow-50/50"
                                : "border border-gray-200 bg-white hover:bg-gray-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name="deliveryAddress"
                              value={addr.id}
                              checked={selectedAddressId === addr.id}
                              onChange={() => setSelectedAddressId(addr.id)}
                              className="sr-only"
                            />
                            <MapPin
                              className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${
                                selectedAddressId === addr.id ? "text-yellow-600" : "text-gray-400"
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-zinc-900">{addr.label || "Address"}</p>
                              <p className="text-[11px] text-gray-600 truncate">{addr.line1}</p>
                              {addr.line2 && (
                                <p className="text-[10px] text-gray-500 truncate">{addr.line2}</p>
                              )}
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ── Step 2: Payment Method ─────────────────────── */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-gray-500 mb-2.5">
                  2. Payment Method
                </p>
                <div className="space-y-2">
                  <label
                    className={`flex items-center gap-3.5 p-3.5 cursor-pointer transition-all rounded-2xl ${
                      paymentMethod === "stripe"
                        ? "border-2 border-yellow-500 bg-yellow-50/40 shadow-sm"
                        : "border border-gray-200 bg-gray-50/60 hover:bg-gray-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="stripe"
                      checked={paymentMethod === "stripe"}
                      onChange={() => setPaymentMethod("stripe")}
                      className="sr-only"
                    />
                    <div className={`p-2 rounded-xl ${paymentMethod === "stripe" ? "bg-yellow-500 text-zinc-950" : "bg-gray-200 text-gray-600"}`}>
                      <CreditCard className="w-4 h-4 flex-shrink-0" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                          Card / Wallet (Stripe)
                          {stripeTestMode && (
                            <span className="text-[9px] font-bold uppercase tracking-wider bg-yellow-50 text-yellow-800 px-1.5 py-0.5 rounded border border-yellow-200">
                              Test Mode
                            </span>
                          )}
                        </span>
                        {paymentMethod === "stripe" && (
                          <div className="w-4 h-4 bg-yellow-500 text-zinc-950 rounded-full flex items-center justify-center flex-shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] text-gray-500 block mt-0.5">
                        Official Stripe Cards, Apple Pay, Google Pay &amp; Link
                      </span>
                    </div>
                  </label>

                  {/* Cash on Delivery (Delivery only) */}
                  {fulfillmentMethod === "delivery" && (
                    <label
                      className={`flex items-center gap-3.5 p-3.5 cursor-pointer transition-all rounded-2xl ${
                        paymentMethod === "cod"
                          ? "border-2 border-yellow-500 bg-yellow-50/40 shadow-sm"
                          : "border border-gray-200 bg-gray-50/60 hover:bg-gray-100"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cod"
                        checked={paymentMethod === "cod"}
                        onChange={() => setPaymentMethod("cod")}
                        className="sr-only"
                      />
                      <div className={`p-2 rounded-xl ${paymentMethod === "cod" ? "bg-yellow-500 text-zinc-950" : "bg-gray-200 text-gray-600"}`}>
                        <Banknote className="w-4 h-4 flex-shrink-0" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-zinc-900">
                            Cash on Delivery (COD)
                          </span>
                          {paymentMethod === "cod" && (
                            <div className="w-4 h-4 bg-yellow-500 text-zinc-950 rounded-full flex items-center justify-center flex-shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-500 block mt-0.5">
                          Pay cash upon material unloading
                        </span>
                      </div>
                    </label>
                  )}

                  {/* Pay at Showroom (Pickup only) */}
                  {fulfillmentMethod === "pickup" && (
                    <label
                      className={`flex items-center gap-3.5 p-3.5 cursor-pointer transition-all rounded-2xl ${
                        paymentMethod === "showroom"
                          ? "border-2 border-yellow-500 bg-yellow-50/40 shadow-sm"
                          : "border border-gray-200 bg-gray-50/60 hover:bg-gray-100"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="showroom"
                        checked={paymentMethod === "showroom"}
                        onChange={() => setPaymentMethod("showroom")}
                        className="sr-only"
                      />
                      <div className={`p-2 rounded-xl ${paymentMethod === "showroom" ? "bg-yellow-500 text-zinc-950" : "bg-gray-200 text-gray-600"}`}>
                        <Store className="w-4 h-4 flex-shrink-0" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-zinc-900">
                            Pay at Showroom
                          </span>
                          {paymentMethod === "showroom" && (
                            <div className="w-4 h-4 bg-yellow-500 text-zinc-950 rounded-full flex items-center justify-center flex-shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-500 block mt-0.5">
                          Settle payment during in-person tile collection
                        </span>
                      </div>
                    </label>
                  )}
                </div>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2.5 py-4 border-t border-b border-gray-100">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500 font-medium">
                    Subtotal ({items.length} {items.length === 1 ? "item" : "items"})
                  </span>
                  <span className="font-mono text-zinc-900 font-bold">{formatCurrency(cartTotal)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500 font-medium">Shipping / Logistics</span>
                  <span className="font-mono text-emerald-700 font-bold uppercase">
                    {fulfillmentMethod === "pickup" ? "Free (Pickup)" : "Free (Island-wide)"}
                  </span>
                </div>
                <div className="flex justify-between items-baseline pt-2">
                  <span className="font-display font-bold text-zinc-900 text-base">Total Payable</span>
                  <span className="font-mono font-bold text-xl text-zinc-900">
                    {formatCurrency(cartTotal)}
                  </span>
                </div>
              </div>

              {/* Error Notification */}
              {checkoutError && (
                <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-3.5 motion-fade-up">
                  <p className="text-xs font-semibold text-red-700">{checkoutError}</p>
                </div>
              )}

              {/* Action Button */}
              <button
                type="button"
                onClick={handleCheckoutInitiation}
                disabled={isCheckingOut}
                className="bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-4 w-full shadow-lg transition-all duration-300 text-center uppercase tracking-wider disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
              >
                {isCheckingOut ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Processing Order...</span>
                  </>
                ) : !user ? (
                  <>
                    <Lock className="w-4 h-4 text-yellow-400" />
                    <span>Sign In to Checkout</span>
                  </>
                ) : paymentMethod === "stripe" ? (
                  <>
                    <CreditCard className="w-4 h-4 text-yellow-400" />
                    <span>{stripeTestMode ? "Pay with Stripe (Test Mode)" : "Pay with Stripe"}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-yellow-400" />
                    <span>Confirm &amp; Place Order</span>
                  </>
                )}
              </button>

              {Boolean(user) && fulfillmentMethod === "delivery" && !selectedAddressId && (
                <p className="text-[11px] text-amber-800 text-center font-medium">
                  You&apos;ll be prompted to add a delivery address before placing this order.
                </p>
              )}

              <div className="flex items-center justify-center gap-2 text-[10px] text-gray-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {stripeTestMode
                    ? "Stripe Test Mode & SSL Encrypted Checkout"
                    : "Stripe & SSL Encrypted Checkout"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Mobile Checkout Summary Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[10px] uppercase tracking-widest text-gray-500 font-bold block">
            {items.length} {items.length === 1 ? "Item" : "Items"} · Total
          </span>
          <span className="font-mono text-base font-bold text-zinc-900 truncate block">
            {formatCurrency(cartTotal)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCheckoutInitiation}
          disabled={isCheckingOut}
          className="bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-3 px-5 text-xs uppercase tracking-wider shrink-0 flex items-center gap-2 disabled:opacity-60"
        >
          {isCheckingOut ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-yellow-400" />
          )}
          <span>{!user ? "Sign In" : "Checkout"}</span>
        </button>
      </div>

      {/* Add Address Modal */}
      <AddAddressModal
        open={showAddressForm}
        onClose={() => setShowAddressForm(false)}
        onSaved={(address) => {
          setAddresses((current) => [address, ...current.filter((row) => row.id !== address.id)]);
          setSelectedAddressId(address.id);
          setCheckoutError(null);
        }}
      />

      {/* Stripe Payment Elements Modal */}
      <StripePaymentModal
        isOpen={showStripeModal}
        onClose={() => setShowStripeModal(false)}
        items={items}
        totalAmount={cartTotal}
        fulfillmentMethod={fulfillmentMethod}
        addressId={selectedAddressId}
        onPaymentSuccess={(paymentIntentId) => handleOnlineCheckout(paymentIntentId, stripeMethodLabel)}
      />
    </section>
  );
}

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100svh-6rem)] bg-gradient-to-b from-gray-50/60 via-gray-50 to-gray-100/40 pt-28 pb-16 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-yellow-500" />
            <p className="text-xs uppercase font-bold tracking-widest text-gray-500">
              Loading Cart &amp; Checkout...
            </p>
          </div>
        </div>
      }
    >
      <CartPageContent />
    </Suspense>
  );
}
