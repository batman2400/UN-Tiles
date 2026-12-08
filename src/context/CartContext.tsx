"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  ReactNode,
} from "react";
import { useAuth } from "@/context/AuthContext";
import {
  type CartItem,
  type CartReconcileResult,
  type CatalogSyncProduct,
  mergeCarts,
  reconcileCartWithCatalog,
  sanitizeStoredCart,
} from "@/lib/cartStorage";

export type { CartItem, CartReconcileResult, CatalogSyncProduct };

interface CartContextType {
  items: CartItem[];
  cartCount: number;
  cartTotal: number;
  addToCart: (product: Omit<CartItem, "cartQuantitySqft">, sqft: number) => boolean;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, sqft: number) => void;
  clearCart: () => void;
  syncCartWithCatalog: (catalog: CatalogSyncProduct[]) => CartReconcileResult;
}

const BASE_STORAGE_KEY = "un-tiles-cart";
const GUEST_STORAGE_KEY = `${BASE_STORAGE_KEY}-guest`;

const CartContext = createContext<CartContextType | null>(null);

function readStorage(key: string): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    return sanitizeStoredCart(window.localStorage.getItem(key));
  } catch {
    return [];
  }
}

function writeStorage(key: string, items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Storage full or unavailable — silently degrade.
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const storageKey = `${BASE_STORAGE_KEY}-${user?.id || "guest"}`;

  // Store the owning storageKey alongside items so an account switch never
  // flushes the previous user's items into the new user's storageKey.
  const [cartState, setCartState] = useState<{ key: string | null; items: CartItem[] }>({
    key: null,
    items: [],
  });
  const itemsRef = useRef<CartItem[]>([]);
  const items = cartState.items;

  useEffect(() => {
    itemsRef.current = cartState.items;
  }, [cartState.items]);

  useEffect(() => {
    let nextItems = readStorage(storageKey);

    if (user?.id) {
      const guestItems = readStorage(GUEST_STORAGE_KEY);
      if (guestItems.length > 0) {
        nextItems = mergeCarts(nextItems, guestItems);
        writeStorage(storageKey, nextItems);
        try {
          window.localStorage.removeItem(GUEST_STORAGE_KEY);
        } catch {
          // Ignore cleanup errors.
        }
      }
    }

    itemsRef.current = nextItems;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCartState({ key: storageKey, items: nextItems });
  }, [storageKey, user?.id]);

  // Cross-tab cart synchronization
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      const synced = sanitizeStoredCart(event.newValue);
      itemsRef.current = synced;
      setCartState({ key: storageKey, items: synced });
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [storageKey]);

  useEffect(() => {
    if (cartState.key !== storageKey) return;
    writeStorage(storageKey, cartState.items);
  }, [cartState, storageKey]);

  const addToCart = useCallback(
    (product: Omit<CartItem, "cartQuantitySqft">, sqft: number): boolean => {
      if (!Number.isFinite(sqft) || sqft <= 0) return false;
      const normalizedSqft = Math.floor(sqft);
      if (normalizedSqft <= 0) return false;

      const maxStock = product.stockSqft ?? Infinity;
      if (maxStock <= 0 || normalizedSqft > maxStock) return false;

      const current = itemsRef.current;
      const existing = current.find((item) => item.id === product.id);
      let nextItems: CartItem[];

      if (existing) {
        const newTotal = existing.cartQuantitySqft + normalizedSqft;
        if (newTotal > maxStock) return false;
        nextItems = current.map((item) =>
          item.id === product.id
            ? {
                ...item,
                name: product.name,
                image: product.image,
                category: product.category,
                price_per_sqft: product.price_per_sqft,
                stockSqft: product.stockSqft ?? item.stockSqft,
                dimensions: product.dimensions ?? item.dimensions,
                finish: product.finish ?? item.finish,
                cartQuantitySqft: newTotal,
              }
            : item
        );
      } else {
        nextItems = [
          ...current,
          { ...product, cartQuantitySqft: Math.min(normalizedSqft, maxStock) },
        ];
      }

      itemsRef.current = nextItems;
      setCartState((prev) => ({ key: prev.key ?? storageKey, items: nextItems }));
      return true;
    },
    [storageKey]
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      const nextItems = itemsRef.current.filter((item) => item.id !== productId);
      itemsRef.current = nextItems;
      setCartState((prev) => ({ key: prev.key ?? storageKey, items: nextItems }));
    },
    [storageKey]
  );

  const updateQuantity = useCallback(
    (productId: string, sqft: number) => {
      if (!Number.isFinite(sqft)) return;
      const normalized = Math.floor(sqft);
      if (normalized <= 0) {
        const nextItems = itemsRef.current.filter((item) => item.id !== productId);
        itemsRef.current = nextItems;
        setCartState((prev) => ({ key: prev.key ?? storageKey, items: nextItems }));
        return;
      }

      const nextItems = itemsRef.current.flatMap((item) => {
        if (item.id !== productId) return [item];
        const maxStock = item.stockSqft ?? Infinity;
        if (maxStock <= 0) return [];
        const clamped = Math.min(normalized, maxStock);
        return [{ ...item, cartQuantitySqft: Math.max(1, clamped) }];
      });
      itemsRef.current = nextItems;
      setCartState((prev) => ({ key: prev.key ?? storageKey, items: nextItems }));
    },
    [storageKey]
  );

  const clearCart = useCallback(() => {
    itemsRef.current = [];
    setCartState((prev) => ({ key: prev.key ?? storageKey, items: [] }));
  }, [storageKey]);

  const syncCartWithCatalog = useCallback(
    (catalog: CatalogSyncProduct[]): CartReconcileResult => {
      const current = itemsRef.current;
      const result = reconcileCartWithCatalog(current, catalog);
      if (result.changed) {
        itemsRef.current = result.items;
        setCartState((prev) => ({ key: prev.key ?? storageKey, items: result.items }));
      }
      return result;
    },
    [storageKey]
  );

  const cartCount = items.length;

  const cartTotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + item.price_per_sqft * item.cartQuantitySqft,
        0
      ),
    [items]
  );

  const value = useMemo<CartContextType>(
    () => ({
      items,
      cartCount,
      cartTotal,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      syncCartWithCatalog,
    }),
    [items, cartCount, cartTotal, addToCart, removeFromCart, updateQuantity, clearCart, syncCartWithCatalog]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextType {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
