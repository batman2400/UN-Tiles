export interface CartItem {
  id: string;
  name: string;
  image: string;
  category: string;
  price_per_sqft: number;
  cartQuantitySqft: number;
  stockSqft?: number;
  dimensions?: string;
  finish?: string;
}

export interface CatalogSyncProduct {
  id: string;
  name?: string;
  image?: string;
  category?: string;
  price_per_sqft: number;
  stockSqft: number;
  dimensions?: string;
  finish?: string;
}

export interface CartReconcileResult {
  items: CartItem[];
  changed: boolean;
  priceChanges: number;
  stockAdjustments: number;
  removedItems: string[];
}

const DEFAULT_FALLBACK_IMAGE = "/tiles/floor_agaria.jpg";

export function sanitizeStoredCart(rawJson: string | null): CartItem[] {
  if (!rawJson) return [];
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    const result: CartItem[] = [];

    for (const entry of parsed) {
      if (typeof entry !== "object" || entry === null) continue;
      const obj = entry as Record<string, unknown>;

      if (typeof obj.id !== "string" || obj.id.trim().length === 0) continue;
      if (typeof obj.name !== "string" || obj.name.trim().length === 0) continue;
      if (typeof obj.category !== "string" || obj.category.trim().length === 0) continue;

      if (
        typeof obj.cartQuantitySqft !== "number" ||
        !Number.isFinite(obj.cartQuantitySqft) ||
        Math.floor(obj.cartQuantitySqft) < 1
      ) {
        continue;
      }

      if (
        typeof obj.price_per_sqft !== "number" ||
        !Number.isFinite(obj.price_per_sqft) ||
        obj.price_per_sqft < 0
      ) {
        continue;
      }

      let stockSqft: number | undefined;
      if (obj.stockSqft !== undefined) {
        if (typeof obj.stockSqft !== "number" || !Number.isFinite(obj.stockSqft) || obj.stockSqft < 0) {
          continue;
        }
        stockSqft = Math.floor(obj.stockSqft);
        if (stockSqft === 0) continue;
      }

      const normalizedQty =
        stockSqft !== undefined
          ? Math.max(1, Math.min(Math.floor(obj.cartQuantitySqft), stockSqft))
          : Math.floor(obj.cartQuantitySqft);

      result.push({
        id: obj.id,
        name: obj.name,
        category: obj.category,
        image:
          typeof obj.image === "string" && obj.image.trim()
            ? obj.image
            : DEFAULT_FALLBACK_IMAGE,
        price_per_sqft: obj.price_per_sqft,
        cartQuantitySqft: normalizedQty,
        ...(stockSqft !== undefined ? { stockSqft } : {}),
        ...(typeof obj.dimensions === "string" && obj.dimensions.trim()
          ? { dimensions: obj.dimensions }
          : {}),
        ...(typeof obj.finish === "string" && obj.finish.trim()
          ? { finish: obj.finish }
          : {}),
      });
    }

    return result;
  } catch {
    return [];
  }
}

export function mergeCarts(primary: CartItem[], incoming: CartItem[]): CartItem[] {
  const byId = new Map<string, CartItem>();

  const upsert = (item: CartItem) => {
    const existing = byId.get(item.id);
    if (!existing) {
      const maxStock = item.stockSqft ?? Infinity;
      if (maxStock <= 0) return;
      const qty = Math.max(1, Math.min(Math.floor(item.cartQuantitySqft), maxStock));
      byId.set(item.id, { ...item, cartQuantitySqft: qty });
      return;
    }

    const maxStock = existing.stockSqft ?? item.stockSqft ?? Infinity;
    if (maxStock <= 0) {
      byId.delete(item.id);
      return;
    }

    const combined = Math.floor(existing.cartQuantitySqft) + Math.floor(item.cartQuantitySqft);
    const clamped = Math.max(1, Math.min(combined, maxStock));
    byId.set(item.id, {
      ...existing,
      price_per_sqft: item.price_per_sqft,
      stockSqft: item.stockSqft ?? existing.stockSqft,
      dimensions: item.dimensions ?? existing.dimensions,
      finish: item.finish ?? existing.finish,
      cartQuantitySqft: clamped,
    });
  };

  for (const item of primary) upsert(item);
  for (const item of incoming) upsert(item);

  return [...byId.values()];
}

export function reconcileCartWithCatalog(
  cartItems: CartItem[],
  catalog: CatalogSyncProduct[]
): CartReconcileResult {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const nextItems: CartItem[] = [];
  let changed = false;
  let priceChanges = 0;
  let stockAdjustments = 0;
  const removedItems: string[] = [];

  for (const item of cartItems) {
    const live = byId.get(item.id);
    if (!live) {
      nextItems.push(item);
      continue;
    }

    const liveStock = Math.max(0, Math.floor(Number(live.stockSqft)));
    if (liveStock <= 0) {
      changed = true;
      stockAdjustments += 1;
      removedItems.push(live.name || item.name);
      continue;
    }

    const livePrice = Number(live.price_per_sqft);
    const priceChanged = Number.isFinite(livePrice) && livePrice >= 0 && livePrice !== item.price_per_sqft;
    if (priceChanged) {
      changed = true;
      priceChanges += 1;
    }

    const clampedQty = Math.min(item.cartQuantitySqft, liveStock);
    if (clampedQty !== item.cartQuantitySqft) {
      changed = true;
      stockAdjustments += 1;
    }

    if (
      item.stockSqft !== liveStock ||
      (live.dimensions && live.dimensions !== item.dimensions) ||
      (live.finish && live.finish !== item.finish) ||
      (live.image && live.image !== item.image) ||
      (live.name && live.name !== item.name)
    ) {
      changed = true;
    }

    nextItems.push({
      ...item,
      name: live.name || item.name,
      image: live.image || item.image,
      category: live.category || item.category,
      price_per_sqft: priceChanged ? livePrice : item.price_per_sqft,
      stockSqft: liveStock,
      cartQuantitySqft: Math.max(1, clampedQty),
      dimensions: live.dimensions || item.dimensions,
      finish: live.finish || item.finish,
    });
  }

  return { items: nextItems, changed, priceChanges, stockAdjustments, removedItems };
}
