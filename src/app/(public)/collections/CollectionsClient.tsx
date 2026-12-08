"use client";

import { useState, useMemo, useEffect, useRef, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import type { Product, CategoryCard } from "@/data/products";
import { Search, X, SlidersHorizontal, ChevronDown } from "lucide-react";
import { AiFeatureIcon } from "@/components/ui/AiFeatureIcon";

interface CollectionsClientProps {
  allProducts: Product[];
  categories: CategoryCard[];
}

type SortOption = "featured" | "price-asc" | "price-desc";

function CollectionsUrlSync({
  onSync,
}: {
  onSync: (state: {
    cat: string;
    dims: string[];
    finishes: string[];
    stockFlag: boolean;
    q: string;
    sort: SortOption;
  }) => void;
}) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const cat = searchParams.get("category") || "";
    const q = searchParams.get("q") || "";
    const dims = searchParams.getAll("dim").map((d) => d.replace(/\+/g, " "));
    const finishes = searchParams.getAll("finish");
    const stockFlag = searchParams.get("inStock") === "1";
    const sortParam = searchParams.get("sort");
    const sort: SortOption =
      sortParam === "price-asc" || sortParam === "price-desc" ? sortParam : "featured";
    onSync({ cat, dims, finishes, stockFlag, q, sort });
  }, [searchParams, onSync]);

  return null;
}

function sortDimensionsList(dims: string[]): string[] {
  return [...dims].sort((a, b) => {
    const numA = parseFloat(a.match(/\d+(?:\.\d+)?/)?.[0] ?? "0");
    const numB = parseFloat(b.match(/\d+(?:\.\d+)?/)?.[0] ?? "0");
    if (numA !== numB) return numB - numA;
    return a.localeCompare(b);
  });
}

export function CollectionsClient({
  allProducts,
  categories,
}: CollectionsClientProps) {
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedDims, setSelectedDims] = useState<string[]>([]);
  const [selectedFinishes, setSelectedFinishes] = useState<string[]>([]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [visibleCount, setVisibleCount] = useState(60);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const urlTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (urlTimerRef.current) clearTimeout(urlTimerRef.current);
    };
  }, []);

  const handleUrlSync = useMemo(
    () =>
      ({
        cat,
        dims,
        finishes,
        stockFlag,
        q,
        sort,
      }: {
        cat: string;
        dims: string[];
        finishes: string[];
        stockFlag: boolean;
        q: string;
        sort: SortOption;
      }) => {
        setSelectedCategory((prev) => (prev === cat ? prev : cat));
        setSearchQuery((prev) => (prev === q ? prev : q));
        setSelectedDims((prev) => (prev.join("|") === dims.join("|") ? prev : dims));
        setSelectedFinishes((prev) => (prev.join("|") === finishes.join("|") ? prev : finishes));
        setInStockOnly((prev) => (prev === stockFlag ? prev : stockFlag));
        setSortBy((prev) => (prev === sort ? prev : sort));
      },
    []
  );

  const syncURL = (
    cat: string,
    dims: string[],
    finishes: string[],
    stockOnly: boolean,
    q: string,
    sort: SortOption,
    debounce = false
  ) => {
    const write = () => {
      const params = new URLSearchParams();
      if (cat) params.set("category", cat);
      dims.forEach((d) => params.append("dim", d));
      finishes.forEach((f) => params.append("finish", f));
      if (stockOnly) params.set("inStock", "1");
      if (q.trim()) params.set("q", q.trim());
      if (sort !== "featured") params.set("sort", sort);

      const queryString = params.toString();
      const newPath = queryString ? `/collections?${queryString}` : "/collections";
      window.history.replaceState(null, "", newPath);
    };

    if (urlTimerRef.current) clearTimeout(urlTimerRef.current);
    if (debounce) {
      urlTimerRef.current = setTimeout(write, 200);
    } else {
      write();
    }
  };

  const handleCategorySelect = (slug: string) => {
    const newCat = selectedCategory === slug ? "" : slug;
    setSelectedCategory(newCat);
    setVisibleCount(60);
    syncURL(newCat, selectedDims, selectedFinishes, inStockOnly, searchQuery, sortBy);
  };

  const handleDimToggle = (dim: string) => {
    const nextDims = selectedDims.includes(dim)
      ? selectedDims.filter((d) => d !== dim)
      : [...selectedDims, dim];
    setSelectedDims(nextDims);
    setVisibleCount(60);
    syncURL(selectedCategory, nextDims, selectedFinishes, inStockOnly, searchQuery, sortBy);
  };

  const handleFinishToggle = (finish: string) => {
    const nextFinishes = selectedFinishes.includes(finish)
      ? selectedFinishes.filter((f) => f !== finish)
      : [...selectedFinishes, finish];
    setSelectedFinishes(nextFinishes);
    setVisibleCount(60);
    syncURL(selectedCategory, selectedDims, nextFinishes, inStockOnly, searchQuery, sortBy);
  };

  const handleInStockToggle = () => {
    const next = !inStockOnly;
    setInStockOnly(next);
    setVisibleCount(60);
    syncURL(selectedCategory, selectedDims, selectedFinishes, next, searchQuery, sortBy);
  };

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    setVisibleCount(60);
    syncURL(selectedCategory, selectedDims, selectedFinishes, inStockOnly, q, sortBy, true);
  };

  const handleSortChange = (nextSort: SortOption) => {
    setSortBy(nextSort);
    setVisibleCount(60);
    syncURL(selectedCategory, selectedDims, selectedFinishes, inStockOnly, searchQuery, nextSort);
  };

  const clearAllFilters = () => {
    setSelectedCategory("");
    setSelectedDims([]);
    setSelectedFinishes([]);
    setInStockOnly(false);
    setSearchQuery("");
    setSortBy("featured");
    setVisibleCount(60);
    syncURL("", [], [], false, "", "featured");
  };

  // Client-side filtering & sorting
  const filteredProducts = useMemo(() => {
    let result = allProducts;

    if (selectedCategory) {
      result = result.filter((p) => p.categorySlug === selectedCategory);
    }

    if (selectedDims.length > 0) {
      result = result.filter((p) => selectedDims.includes(p.dimensions));
    }

    if (selectedFinishes.length > 0) {
      result = result.filter((p) => selectedFinishes.includes(p.finish));
    }

    if (inStockOnly) {
      result = result.filter((p) => p.stockSqft > 0);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.finish.toLowerCase().includes(q) ||
          p.dimensions.toLowerCase().includes(q) ||
          (p.sku && p.sku.toLowerCase().includes(q))
      );
    }

    if (sortBy === "price-asc") {
      result = [...result].sort((a, b) => a.pricePerSqft - b.pricePerSqft);
    } else if (sortBy === "price-desc") {
      result = [...result].sort((a, b) => b.pricePerSqft - a.pricePerSqft);
    }

    return result;
  }, [allProducts, selectedCategory, selectedDims, selectedFinishes, inStockOnly, searchQuery, sortBy]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  const scopedForFacets = useMemo(
    () => (selectedCategory ? allProducts.filter((p) => p.categorySlug === selectedCategory) : allProducts),
    [allProducts, selectedCategory]
  );

  const availableDimensions = useMemo(() => {
    const all = Array.from(new Set(allProducts.map((p) => p.dimensions)));
    return sortDimensionsList(all);
  }, [allProducts]);

  const scopedDimSet = useMemo(
    () => new Set(scopedForFacets.map((p) => p.dimensions)),
    [scopedForFacets]
  );

  const availableFinishes = useMemo(
    () => Array.from(new Set(allProducts.map((p) => p.finish).filter(Boolean))).sort(),
    [allProducts]
  );

  const scopedFinishSet = useMemo(
    () => new Set(scopedForFacets.map((p) => p.finish)),
    [scopedForFacets]
  );

  const hasActiveFilters = Boolean(
    selectedCategory ||
      selectedDims.length > 0 ||
      selectedFinishes.length > 0 ||
      inStockOnly ||
      searchQuery.trim()
  );

  return (
    <div className="flex flex-col min-h-screen">
      <Suspense fallback={null}>
        <CollectionsUrlSync onSync={handleUrlSync} />
      </Suspense>
      {/* ══════ HERO HEADER ══════ */}
      <section className="relative min-h-[260px] sm:min-h-[340px] flex items-end bg-zinc-900 overflow-hidden pt-24 sm:pt-28">
        <Image
          src="/images/contact_hero_v6.jpg"
          alt="UN Tiles showroom tile collection display"
          fill
          sizes="100vw"
          className="object-cover opacity-70"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/40 to-black/80" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pb-8 sm:pb-10 w-full motion-fade-up">
          <p className="text-xs uppercase tracking-[0.2em] text-amber-300 font-semibold mb-2">
            {searchQuery.trim()
              ? "Catalog Search"
              : activeCategoryObj
              ? "Category Collection"
              : "Architectural Tile Catalog"}
          </p>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight text-white mb-3 break-words">
            {searchQuery.trim()
              ? `Results for "${searchQuery.trim()}"`
              : activeCategoryObj
              ? `Buy ${activeCategoryObj.name} in Sri Lanka`
              : "Buy Tiles in Sri Lanka — Collections"}
          </h1>
          <p className="text-white/80 text-sm max-w-2xl">
            {searchQuery.trim()
              ? `Found ${filteredProducts.length} matching architectural tile specifications.`
              : activeCategoryObj
              ? `Browse and purchase premium ${activeCategoryObj.name.toLowerCase()} in Sri Lanka. Wholesale & retail LKR pricing with nationwide delivery.`
              : "Purchase high-quality floor tiles, wall tiles, and porcelain slabs in Sri Lanka. Filter by dimension, finish, or use our AI Tiles Finder to match any photo."}
          </p>
        </div>
      </section>

      {/* ══════ MAIN CONTENT ══════ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full py-6 sm:py-10">
        {/* Crawlable Category Directory Bar */}
        <nav aria-label="Browse by tile category" className="mb-5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mr-1">
            Category Pages:
          </span>
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/collections/category/${cat.slug}`}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-gray-200 bg-white text-zinc-700 hover:border-amber-700 hover:text-amber-900 transition-colors"
            >
              {cat.name} ({cat.items})
            </Link>
          ))}
          <Link
            href="/tile-prices-sri-lanka"
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-amber-700/30 bg-amber-500/10 text-amber-900 hover:bg-amber-500/20 transition-colors"
          >
            2026 LKR Price Guide
          </Link>
        </nav>

        {/* Instant Search Bar & Active Filter Badges */}
        <div className="mb-8 flex flex-col gap-4 bg-gray-50/80 p-4 rounded-2xl border border-gray-200/80">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search tiles by name, dimension, finish, or SKU"
                placeholder="Search tiles by name, size, finish..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full pl-9 sm:pl-10 pr-10 py-2.5 bg-white shadow-sm text-sm text-zinc-900 rounded-xl outline-none border border-gray-200 focus:border-accent focus:ring-1 focus:ring-accent/20 transition-all placeholder:text-gray-400 font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search query"
                  onClick={() => handleSearchChange("")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-9 min-w-9 inline-flex items-center justify-center text-gray-500 hover:text-zinc-900 rounded-full transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <Link
              href="/visual-search"
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 bg-zinc-900 hover:bg-black text-white text-xs font-semibold rounded-xl uppercase tracking-wider transition-all shadow-sm shrink-0 group min-h-11"
              title="Upload photo or inspiration image for AI tile suggestions"
            >
              <AiFeatureIcon className="w-3.5 h-3.5 text-amber-300 group-hover:rotate-12 transition-transform" />
              <span className="hidden sm:inline">AI Suggestions</span>
              <span className="sm:hidden">AI Match</span>
            </Link>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Active:</span>
              {searchQuery.trim() && (
                <span className="inline-flex items-center gap-1 text-xs font-bold bg-white text-zinc-900 px-2.5 py-1 rounded-lg border border-gray-300">
                  &ldquo;{searchQuery.trim()}&rdquo;
                  <button
                    type="button"
                    aria-label={`Remove search "${searchQuery.trim()}"`}
                    onClick={() => handleSearchChange("")}
                    className="p-0.5 hover:text-amber-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
              {selectedCategory && (
                <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-500/15 text-amber-900 px-2.5 py-1 rounded-lg border border-amber-500/30">
                  {categories.find((c) => c.slug === selectedCategory)?.name || selectedCategory}
                  <button
                    type="button"
                    aria-label="Remove category filter"
                    onClick={() => handleCategorySelect(selectedCategory)}
                    className="p-0.5 hover:text-black"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
              {selectedDims.map((dim) => (
                <span key={dim} className="inline-flex items-center gap-1 text-xs font-bold bg-surface-container text-on-surface px-2.5 py-1 rounded-lg border border-outline-variant">
                  {dim}
                  <button
                    type="button"
                    aria-label={`Remove dimension filter ${dim}`}
                    onClick={() => handleDimToggle(dim)}
                    className="p-0.5 hover:text-amber-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {selectedFinishes.map((fin) => (
                <span key={fin} className="inline-flex items-center gap-1 text-xs font-bold bg-surface-container text-on-surface px-2.5 py-1 rounded-lg border border-outline-variant">
                  {fin}
                  <button
                    type="button"
                    aria-label={`Remove finish filter ${fin}`}
                    onClick={() => handleFinishToggle(fin)}
                    className="p-0.5 hover:text-amber-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {inStockOnly && (
                <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-200">
                  In Stock Only
                  <button
                    type="button"
                    aria-label="Remove in-stock filter"
                    onClick={handleInStockToggle}
                    className="p-0.5 hover:text-black"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-bold uppercase tracking-wider text-on-surface-variant hover:text-on-surface hover:underline px-2 py-1 transition-colors"
              >
                Reset All
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col md:flex-row gap-6 md:gap-10">
          {/* Filters Sidebar */}
          <aside className="w-full md:w-64 flex-shrink-0">
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              className="md:hidden w-full mb-3 flex items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-sm border border-gray-100 min-h-12"
              aria-expanded={filtersOpen}
            >
              <span className="flex items-center gap-2 text-xs font-bold tracking-widest uppercase text-zinc-900">
                <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
                Filters
                {hasActiveFilters && (
                  <span className="bg-amber-500/15 text-amber-900 px-2 py-0.5 rounded-md text-[10px] font-bold">
                    Active
                  </span>
                )}
              </span>
              <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${filtersOpen ? "rotate-180" : ""}`} />
            </button>
            <div
              className={`${
                filtersOpen ? "block" : "hidden"
              } md:block md:sticky md:top-24 md:max-h-[calc(100vh-7rem)] md:overflow-y-auto space-y-7 bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100`}
            >
              {/* Category Filter */}
              <div>
                <h2 className="text-xs font-bold tracking-widest uppercase text-zinc-900 mb-4 flex items-center justify-between">
                  <span>Categories</span>
                  <SlidersHorizontal className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                </h2>
                <ul className="space-y-1.5">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory("");
                        syncURL("", selectedDims, selectedFinishes, inStockOnly, searchQuery, sortBy);
                      }}
                      className={`w-full min-h-10 flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-all ${
                        !selectedCategory
                          ? "bg-surface-dark text-on-surface-dark font-bold shadow-sm"
                          : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                      }`}
                    >
                      <span>All Categories</span>
                      <span className="font-mono opacity-80">({allProducts.length})</span>
                    </button>
                  </li>
                  {categories.map((c) => {
                    const isSelected = selectedCategory === c.slug;
                    return (
                      <li key={c.slug}>
                        <button
                          type="button"
                          onClick={() => handleCategorySelect(c.slug)}
                          className={`w-full min-h-10 flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-all ${
                            isSelected
                              ? "bg-zinc-900 text-white font-bold shadow-sm"
                              : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                          }`}
                        >
                          <span>{c.name}</span>
                          <span className="font-mono opacity-80">({c.items})</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="h-[1px] bg-gray-100" />

              {/* Dimensions Filter */}
              <div>
                <h2 className="text-xs font-bold tracking-widest uppercase text-zinc-900 mb-3">Dimensions</h2>
                <div className="flex flex-wrap gap-2">
                  {availableDimensions.map((dim) => {
                    const isChecked = selectedDims.includes(dim);
                    const isAvailableInCategory = scopedDimSet.has(dim);
                    return (
                      <button
                        type="button"
                        key={dim}
                        onClick={() => handleDimToggle(dim)}
                        aria-pressed={isChecked}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                          isChecked
                            ? "bg-zinc-900 border-zinc-900 text-white shadow-sm"
                            : isAvailableInCategory
                            ? "bg-surface border-outline-variant text-on-surface hover:border-amber-700 hover:text-amber-800"
                            : "bg-surface/50 border-outline-variant/40 text-on-surface-variant/50 hover:border-outline-variant"
                        }`}
                      >
                        {dim}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="h-[1px] bg-gray-100" />

              {/* Surface Finish Filter */}
              <div>
                <h2 className="text-xs font-bold tracking-widest uppercase text-zinc-900 mb-3">Surface Finish</h2>
                <div className="flex flex-wrap gap-2">
                  {availableFinishes.map((finish) => {
                    const isChecked = selectedFinishes.includes(finish);
                    const isAvailableInCategory = scopedFinishSet.has(finish);
                    return (
                      <button
                        type="button"
                        key={finish}
                        onClick={() => handleFinishToggle(finish)}
                        aria-pressed={isChecked}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                          isChecked
                            ? "bg-zinc-900 border-zinc-900 text-white shadow-sm"
                            : isAvailableInCategory
                            ? "bg-surface border-outline-variant text-on-surface hover:border-amber-700 hover:text-amber-800"
                            : "bg-surface/50 border-outline-variant/40 text-on-surface-variant/50 hover:border-outline-variant"
                        }`}
                      >
                        {finish}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="h-[1px] bg-gray-100" />

              {/* Availability Toggle */}
              <div>
                <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
                  <span className="text-xs font-bold tracking-widest uppercase text-zinc-900">
                    In Stock Only
                  </span>
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={handleInStockToggle}
                    className="h-4 w-4 rounded border-outline accent-zinc-900 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </aside>

          {/* Product Grid Area */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-6 bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-600">
                Showing <strong className="text-zinc-900 font-bold">{filteredProducts.length}</strong>{" "}
                {filteredProducts.length === 1 ? "Specification" : "Specifications"}
              </span>

              {/* Sorting */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label htmlFor="collections-sort" className="text-xs text-gray-500 font-medium shrink-0">
                  Sort By:
                </label>
                <select
                  id="collections-sort"
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value as SortOption)}
                  className="flex-1 sm:flex-none bg-surface border border-outline-variant rounded-lg text-xs font-bold text-on-surface px-3 py-2.5 outline-none cursor-pointer focus:border-accent transition-all min-h-11"
                >
                  <option value="featured">Featured First</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            {/* Product Cards Grid */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 sm:p-12 text-center border border-gray-100 shadow-sm">
                <p className="text-base font-display font-bold text-zinc-900 mb-2">No Matching Tiles Found</p>
                <p className="text-xs text-gray-600 max-w-sm mx-auto mb-6">
                  Try clearing your active category, dimension, or finish filters to view more products.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="bg-surface-dark text-on-surface-dark hover:bg-zinc-800 font-semibold rounded-xl py-3 px-6 text-xs uppercase tracking-widest transition-all shadow-md w-full sm:w-auto"
                  >
                    Clear All Filters
                  </button>
                  <Link
                    href="/visual-search"
                    className="inline-flex items-center justify-center gap-2 border border-amber-700/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 font-semibold rounded-xl py-3 px-6 text-xs uppercase tracking-widest transition-all w-full sm:w-auto"
                  >
                    <AiFeatureIcon className="w-3.5 h-3.5" />
                    <span>Try AI Suggestions</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6 items-stretch">
                  {filteredProducts.slice(0, visibleCount).map((product, idx) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      priority={idx < 3}
                    />
                  ))}
                </div>
                {visibleCount < filteredProducts.length && (
                  <div className="mt-12 flex justify-center motion-fade-up">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + 12)}
                      className="kinetic-button inline-flex items-center justify-center space-x-3 bg-white text-on-surface border border-outline-variant w-full sm:w-auto px-8 py-4 uppercase tracking-widest text-sm font-semibold hover:bg-surface-container hover:border-accent transition-colors shadow-sm rounded-lg"
                    >
                      <span>Load More Products</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ══════ SEO BUYING GUIDE: BUY TILES IN SRI LANKA ══════ */}
        <div className="mt-16 sm:mt-24 pt-12 sm:pt-16 border-t border-gray-200 space-y-10">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.2em] text-amber-800 font-semibold mb-2">Buying Guide</p>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-zinc-900 mb-4">
              How to Buy &amp; Purchase Tiles in Sri Lanka
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              At UN Tiles (Unicorn Enterprises), we make purchasing tiles in Sri Lanka transparent, reliable, and convenient. Whether you are building a new luxury residence in Colombo or renovating a commercial space in Kandy, our direct importing model guarantees world-class porcelain and ceramic tiles at competitive wholesale and retail rates.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gray-50/80 p-6 rounded-2xl border border-gray-200/80 space-y-2.5">
              <h3 className="text-base font-bold text-zinc-900">Per-Sqft LKR Pricing</h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                All tile prices are listed in Sri Lankan Rupees (LKR) per square foot with transparent stock availability, ensuring accurate budgeting without hidden distributor markups.
              </p>
            </div>
            <div className="bg-gray-50/80 p-6 rounded-2xl border border-gray-200/80 space-y-2.5">
              <h3 className="text-base font-bold text-zinc-900">Sri Lanka Islandwide Delivery</h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                We deliver safely to all districts in Sri Lanka including Colombo, Gampaha, Kalutara, Kandy, Kurunegala, and Galle with professional packaging to prevent transport damage.
              </p>
            </div>
            <div className="bg-gray-50/80 p-6 rounded-2xl border border-gray-200/80 space-y-2.5">
              <h3 className="text-base font-bold text-zinc-900">AI Visual Match &amp; Smart Planner</h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Unsure which tile suits your space? Use our multimodal AI Tiles Finder to match room photos, then calculate your exact tiles and cut wastage in our free Smart Planner.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
