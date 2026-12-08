const LKR_CURRENCY_FORMATTER = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatCurrencyLkr(amount: number): string {
  if (!Number.isFinite(amount)) return "LKR 0";
  return LKR_CURRENCY_FORMATTER.format(amount);
}

/**
 * Parses currency strings such as "45000", "LKR 45,000", or "Rs. 15,000.00"
 * without letting leading dots (like "Rs.") corrupt numeric parsing.
 */
export function parseAndFormatTotal(totalStr: string): string {
  if (typeof totalStr !== "string") return String(totalStr ?? "");
  const cleaned = totalStr.replace(/,/g, "");
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return totalStr;

  const parsed = parseFloat(match[0]);
  if (!Number.isFinite(parsed)) return totalStr;

  return formatCurrencyLkr(parsed);
}

export function formatOrderDisplayId(id: string): string {
  if (!id) return "ORDER";
  if (id.startsWith("UN-")) {
    return id.toUpperCase();
  }
  return id.slice(0, 8).toUpperCase();
}

export function isOrderCancellable(status: string | undefined | null): boolean {
  if (!status) return false;
  const s = status.toLowerCase();
  return s === "pending" || s === "processing";
}

export function formatDateColombo(
  iso: string | Date,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }
): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleString("en-US", {
    timeZone: "Asia/Colombo",
    ...options,
  });
}
