"use client";

import { useState, useEffect } from "react";
import { X, Loader2, Upload } from "lucide-react";
import { updateProduct } from "@/app/actions/admin";
import { createClient } from "@/utils/supabase/client";
import { useModalBehavior } from "@/hooks/useModalBehavior";

const ALLOWED_UPLOAD_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const INPUT_CLASS =
  "w-full px-3 py-2 bg-white border border-[#e0d9cf] rounded-lg text-sm text-[#1c1917] placeholder:text-stone-400 focus:border-[#b8860b] focus:ring-2 focus:ring-[#b8860b]/15 outline-none transition-colors";

export interface EditableProduct {
  id: string;
  sku: string;
  name: string;
  stock_sqft: number;
  price_per_sqft: number;
  category_slug: string;
  image: string;
  dimensions?: string;
  finish?: string;
  application?: string;
}

export function EditProductModal({
  product,
  categories,
  onClose,
  onUpdated,
}: {
  product: EditableProduct;
  categories: { name: string; slug: string }[];
  onClose: () => void;
  onUpdated: (updated: EditableProduct) => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    sku: product.sku,
    name: product.name,
    category_slug: product.category_slug,
    dimensions: product.dimensions || "60x60 cm",
    price_per_sqft: String(product.price_per_sqft),
    image: product.image || "",
    finish: product.finish || "Matte",
    application: product.application || "Interior",
  });

  useModalBehavior(true, onClose, isSubmitting);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!ALLOWED_UPLOAD_TYPES[file.type]) {
        setError("Please select a JPEG, PNG, or WebP image.");
        e.target.value = "";
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setError("Image must be 5 MB or smaller.");
        e.target.value = "";
        return;
      }
      setError(null);
      if (imagePreview) URL.revokeObjectURL(imagePreview);
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
      setImagePreview(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const price = parseFloat(formData.price_per_sqft) || 0;
    if (!formData.name.trim() || !formData.sku.trim() || !formData.category_slug || price <= 0) {
      setError("Please fill out all required fields properly.");
      setIsSubmitting(false);
      return;
    }

    let imageUrl = formData.image.trim();
    let uploadedFilePath: string | null = null;

    try {
      if (imageFile) {
        const ext = ALLOWED_UPLOAD_TYPES[imageFile.type];
        if (!ext || imageFile.size > MAX_UPLOAD_BYTES) {
          setError("Please upload a valid JPEG, PNG, or WebP image under 5 MB.");
          return;
        }

        const supabase = createClient();
        const filePath = `product-${crypto.randomUUID()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("products")
          .upload(filePath, imageFile, { contentType: imageFile.type });

        if (uploadError) {
          setError(`Image upload failed: ${uploadError.message}`);
          return;
        }

        uploadedFilePath = filePath;
        const { data: publicUrlData } = supabase.storage
          .from("products")
          .getPublicUrl(filePath);

        imageUrl = publicUrlData.publicUrl;
      }

      const res = await updateProduct({
        id: product.id,
        sku: formData.sku.trim(),
        name: formData.name.trim(),
        category_slug: formData.category_slug,
        dimensions: formData.dimensions.trim(),
        price_per_sqft: price,
        image: imageUrl || undefined,
        finish: formData.finish.trim(),
        application: formData.application.trim(),
      });

      if (!res.success) {
        if (uploadedFilePath) {
          const supabase = createClient();
          await supabase.storage.from("products").remove([uploadedFilePath]).catch(() => {});
        }
        setError(res.error || "Failed to update product.");
        return;
      }

      onUpdated({
        ...product,
        ...res.product,
      });
      onClose();
    } catch {
      if (uploadedFilePath) {
        const supabase = createClient();
        await supabase.storage.from("products").remove([uploadedFilePath]).catch(() => {});
      }
      setError("Could not update product. Please check your session and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-[#1c1917]/50 backdrop-blur-[2px] z-[200] animate-[fade-in_0.2s_ease-out]"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-product-modal-title"
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] max-w-2xl bg-white rounded-xl border border-[#e7e2da] shadow-2xl z-[201] animate-[scale-in_0.2s_ease-out] overflow-hidden flex flex-col max-h-[min(90vh,100dvh-1.5rem)]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e7e2da] bg-[#faf8f5] shrink-0">
          <div>
            <h3 id="edit-product-modal-title" className="font-semibold text-[#1c1917] text-base">
              Edit Product
            </h3>
            <p className="text-xs text-[#78716c] font-mono mt-0.5">{product.sku}</p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="text-[#78716c] hover:text-[#1c1917] p-1 rounded-lg hover:bg-[#efe9e2] transition-colors disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 flex flex-col gap-4 overflow-y-auto">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 text-red-800 text-xs font-medium border border-red-200">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                  Product Name
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534e] mb-1.5">SKU</label>
                <input
                  type="text"
                  name="sku"
                  required
                  value={formData.sku}
                  onChange={handleChange}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                  Category
                </label>
                <select
                  name="category_slug"
                  required
                  value={formData.category_slug}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                  Dimensions
                </label>
                <input
                  type="text"
                  name="dimensions"
                  required
                  value={formData.dimensions}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                  Price / sq ft (LKR)
                </label>
                <input
                  type="number"
                  name="price_per_sqft"
                  required
                  min={1}
                  value={formData.price_per_sqft}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534e] mb-1.5">Finish</label>
                <input
                  type="text"
                  name="finish"
                  value={formData.finish}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                  Application
                </label>
                <input
                  type="text"
                  name="application"
                  value={formData.application}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                Replace Product Image <span className="text-[#78716c] font-normal">(optional)</span>
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-lg border border-dashed border-[#d6cfc4] bg-[#faf8f5] hover:border-[#b8860b] transition-colors cursor-pointer">
                <div className="w-9 h-9 rounded-lg bg-white border border-[#e7e2da] flex items-center justify-center text-[#57534e] shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#1c1917]">
                    {imageFile ? "Replace selected image" : "Choose replacement image"}
                  </p>
                  <p className="text-xs text-[#78716c]">JPEG, PNG, or WebP · Max 5 MB</p>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>

              {(imagePreview || formData.image) && (
                <div className="mt-2.5 flex items-center gap-3 p-2.5 bg-[#faf8f5] border border-[#e7e2da] rounded-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagePreview || formData.image}
                    alt={formData.name || "Product preview"}
                    className="w-12 h-12 object-cover rounded-md border border-[#e7e2da]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[#1c1917] truncate">
                      {imageFile ? imageFile.name : formData.image}
                    </p>
                    {imageFile && (
                      <p className="text-[11px] text-[#78716c]">
                        {(imageFile.size / 1024).toFixed(1)} KB
                      </p>
                    )}
                  </div>
                  {imageFile && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="p-1 text-[#78716c] hover:text-red-600 rounded transition-colors"
                      title="Discard new upload"
                      aria-label="Discard new upload"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="px-6 py-3.5 border-t border-[#e7e2da] bg-[#faf8f5]/70 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#e0d9cf] bg-white text-xs font-medium text-[#1c1917] hover:bg-[#f5f2ed] transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-[#1c1917] text-white text-xs font-medium rounded-lg hover:bg-[#2e2a27] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
