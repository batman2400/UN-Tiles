"use server";

import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import type { SavedAddress } from "@/lib/address";

const MAX_ADDRESSES_PER_USER = 20;

const addressSchema = z.object({
  label: z.string().trim().max(80).optional().default("Home"),
  line1: z.string().trim().min(1, "Enter a street address.").max(200),
  line2: z.string().trim().max(250).optional().default(""),
});

const addressIdSchema = z.string().uuid("Invalid address identifier.");

function asSavedAddress(row: {
  id: string;
  label: string | null;
  line1: string;
  line2: string | null;
  country: string | null;
}): SavedAddress {
  return {
    id: row.id,
    label: row.label,
    line1: row.line1,
    line2: row.line2,
    country: row.country,
  };
}

export async function listAddresses(): Promise<{
  success: boolean;
  addresses: SavedAddress[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, addresses: [], error: "Authentication required" };
  }

  const { data, error } = await supabase
    .from("addresses")
    .select("id, label, line1, line2, country")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[listAddresses] DB error:", error);
    return { success: false, addresses: [], error: "Could not load saved addresses." };
  }

  return { success: true, addresses: (data ?? []).map(asSavedAddress) };
}

export async function createAddress(raw: {
  label: string;
  line1: string;
  line2: string;
}): Promise<{ success: boolean; address?: SavedAddress; error?: string }> {
  const parsed = addressSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid address" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required. Please log in." };
  }

  const { count } = await supabase
    .from("addresses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if (typeof count === "number" && count >= MAX_ADDRESSES_PER_USER) {
    return {
      success: false,
      error: `You can save up to ${MAX_ADDRESSES_PER_USER} addresses. Delete an older address first.`,
    };
  }

  const { data, error } = await supabase
    .from("addresses")
    .insert({
      user_id: user.id,
      label: parsed.data.label || "Home",
      line1: parsed.data.line1,
      line2: parsed.data.line2 || null,
      country: "Sri Lanka",
    })
    .select("id, label, line1, line2, country")
    .single();

  if (error || !data) {
    console.error("[createAddress] DB error:", error);
    return { success: false, error: "Could not save the address. Please try again." };
  }

  return { success: true, address: asSavedAddress(data) };
}

export async function deleteAddress(
  id: string
): Promise<{ success: boolean; error?: string }> {
  const parsedId = addressIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { success: false, error: "Invalid address identifier." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required" };
  }

  const { error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", parsedId.data)
    .eq("user_id", user.id);

  if (error) {
    console.error("[deleteAddress] DB error:", error);
    return { success: false, error: "Could not delete the address. Please try again." };
  }

  return { success: true };
}
