"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2, MapPin, X } from "lucide-react";
import { createAddress } from "@/app/actions/addresses";
import type { SavedAddress } from "@/lib/address";
import { useModalBehavior } from "@/hooks/useModalBehavior";

export function AddAddressModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (address: SavedAddress) => void;
}) {
  const [label, setLabel] = useState("Home");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
    } else {
      setLabel("Home");
      setLine1("");
      setLine2("");
      setCity("");
      setPhone("");
      setError(null);
      setSaving(false);
    }
  }, [open]);

  useModalBehavior(open, onClose, saving);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!line1.trim()) {
      setError("Enter a street address.");
      return;
    }

    setSaving(true);
    setError(null);

    const extraParts = [line2.trim(), city.trim(), phone.trim() ? `Tel: ${phone.trim()}` : ""].filter(
      Boolean
    );

    try {
      const result = await createAddress({
        label: label.trim() || "Home",
        line1: line1.trim(),
        line2: extraParts.join(", "),
      });

      if (!result.success || !result.address) {
        setError(result.error || "Could not save the address.");
        return;
      }

      onSaved(result.address);
      onClose();
    } catch {
      setError("Failed to save the address. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[220]"
        onClick={saving ? undefined : onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-address-modal-title"
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] max-w-md max-h-[min(90vh,calc(100dvh-1.5rem))] overflow-y-auto bg-white rounded-2xl shadow-2xl z-[221] p-5 sm:p-6"
      >
        <div className="flex items-center justify-between mb-5 shrink-0">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-yellow-600" />
            <h3 id="add-address-modal-title" className="font-display font-bold text-zinc-900">
              Add Delivery Address
            </h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-10 min-w-10 inline-flex items-center justify-center p-1 text-gray-500 hover:text-zinc-900 rounded-md disabled:opacity-50"
            aria-label="Close address modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="addr-label" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
              Address Label
            </label>
            <input
              id="addr-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Home, Studio, Site"
              className="w-full text-sm px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:border-yellow-500 bg-white"
            />
          </div>
          <div>
            <label htmlFor="addr-line1" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
              Street Address *
            </label>
            <input
              id="addr-line1"
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              placeholder="No. 42, Galle Road"
              required
              autoFocus
              className="w-full text-sm px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:border-yellow-500 bg-white"
            />
          </div>
          <div>
            <label htmlFor="addr-line2" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
              Apartment / Landmark (Optional)
            </label>
            <input
              id="addr-line2"
              value={line2}
              onChange={(e) => setLine2(e.target.value)}
              placeholder="Near landmark or floor details"
              className="w-full text-sm px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:border-yellow-500 bg-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="addr-city" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                City / District
              </label>
              <input
                id="addr-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Colombo 05"
                className="w-full text-sm px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:border-yellow-500 bg-white"
              />
            </div>
            <div>
              <label htmlFor="addr-phone" className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                Site Contact Phone
              </label>
              <input
                id="addr-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+94 77 ..."
                className="w-full text-sm px-3 py-2.5 rounded-lg border border-gray-200 outline-none focus:border-yellow-500 bg-white"
              />
            </div>
          </div>
          <p className="text-[11px] text-gray-500 uppercase tracking-wider">Country: Sri Lanka</p>

          {error && (
            <p role="alert" className="text-xs font-semibold text-red-700">{error}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-zinc-900 text-white hover:bg-zinc-800 font-semibold rounded-xl py-3.5 text-xs uppercase tracking-widest transition-all disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Address"
            )}
          </button>
        </form>
      </div>
    </>
  );
}
