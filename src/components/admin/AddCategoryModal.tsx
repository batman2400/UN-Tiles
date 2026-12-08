"use client";

import { useState, useRef } from "react";
import { Plus, X, Loader2, Upload } from "lucide-react";
import { createCategory } from "@/app/actions/admin";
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

export function AddCategoryModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [image, setImage] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    setSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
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
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setIsOpen(false);
    setError(null);
  };

  useModalBehavior(isOpen, handleClose, isSubmitting);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    let finalImageUrl = image.trim();
    let uploadedFilePath: string | null = null;

    try {
      if (imageFile) {
        const ext = ALLOWED_UPLOAD_TYPES[imageFile.type];
        if (!ext || imageFile.size > MAX_UPLOAD_BYTES) {
          setError("Please upload a valid JPEG, PNG, or WebP image under 5 MB.");
          return;
        }

        const supabase = createClient();
        const filePath = `category-${crypto.randomUUID()}.${ext}`;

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

        finalImageUrl = publicUrlData.publicUrl;
      }

      const res = await createCategory({
        name,
        slug,
        image: finalImageUrl || undefined,
      });

      if (!res.success) {
        if (uploadedFilePath) {
          const supabase = createClient();
          await supabase.storage.from("products").remove([uploadedFilePath]).catch(() => {});
        }
        setError(res.error || "Failed to create category");
      } else {
        setIsOpen(false);
        setName("");
        setSlug("");
        setImage("");
        handleRemoveImage();
      }
    } catch {
      if (uploadedFilePath) {
        const supabase = createClient();
        await supabase.storage.from("products").remove([uploadedFilePath]).catch(() => {});
      }
      setError("Could not create category. Please check your session and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#e0d9cf] bg-white text-sm font-medium text-[#1c1917] hover:bg-[#f5f2ed] hover:border-[#d1c8bc] transition-colors"
      >
        <Plus className="w-4 h-4 text-[#57534e]" />
        <span>New Category</span>
      </button>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 bg-[#1c1917]/50 backdrop-blur-[2px] z-[200] animate-[fade-in_0.2s_ease-out]"
        onClick={handleClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-category-modal-title"
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] max-w-md bg-white rounded-xl border border-[#e7e2da] shadow-2xl z-[201] animate-[scale-in_0.2s_ease-out] overflow-hidden flex flex-col max-h-[min(90vh,100dvh-1.5rem)]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e7e2da] bg-[#faf8f5] shrink-0">
          <div>
            <h3 id="add-category-modal-title" className="font-semibold text-[#1c1917] text-base">
              Add New Category
            </h3>
            <p className="text-xs text-[#78716c] mt-0.5">
              Organize products into a new collection group.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="text-[#78716c] hover:text-[#1c1917] p-1 rounded-lg hover:bg-[#efe9e2] transition-colors"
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

            <div>
              <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                Category Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={handleNameChange}
                placeholder="e.g. Wood Tiles"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                Category Slug
              </label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. wood-tiles"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                Category Image
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-lg border border-dashed border-[#d6cfc4] bg-[#faf8f5] hover:border-[#b8860b] transition-colors cursor-pointer">
                <div className="w-9 h-9 rounded-lg bg-white border border-[#e7e2da] flex items-center justify-center text-[#57534e] shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#1c1917]">
                    {imageFile ? "Replace selected image" : "Choose category image"}
                  </p>
                  <p className="text-xs text-[#78716c]">JPEG, PNG, or WebP · Max 5 MB</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>

              {imagePreview && (
                <div className="mt-2.5 flex items-center gap-3 p-2.5 bg-[#faf8f5] border border-[#e7e2da] rounded-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagePreview}
                    alt="Category preview"
                    className="w-12 h-12 object-cover rounded-md border border-[#e7e2da]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[#1c1917] truncate">
                      {imageFile?.name}
                    </p>
                    <p className="text-[11px] text-[#78716c]">
                      {imageFile ? `${(imageFile.size / 1024).toFixed(1)} KB` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="p-1 text-[#78716c] hover:text-red-600 rounded transition-colors"
                    title="Remove image"
                    aria-label="Remove image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {!imageFile && (
              <div>
                <label className="block text-xs font-medium text-[#57534e] mb-1.5">
                  Or Local Asset Path <span className="text-[#78716c] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="/tiles/floor_agaria.jpg or /images/..."
                  className={`${INPUT_CLASS} font-mono`}
                />
                <p className="text-[11px] text-[#78716c] mt-1">
                  Leave blank for the default image, or enter a /tiles/ or /images/ path.
                </p>
              </div>
            )}
          </div>

          <div className="px-6 py-3.5 border-t border-[#e7e2da] bg-[#faf8f5]/70 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleClose}
              className="px-4 py-2 rounded-lg border border-[#e0d9cf] bg-white text-xs font-medium text-[#1c1917] hover:bg-[#f5f2ed] transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-[#1c1917] text-white text-xs font-medium rounded-lg hover:bg-[#2e2a27] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Category"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
