"use client";

import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  LogOut,
  ArrowUpRight,
  Search,
  History,
  Menu,
  X,
} from "lucide-react";
import Image from "next/image";
import { createClient } from "@/utils/supabase/client";
import { motion, AnimatePresence } from "motion/react";

const NAV_GROUPS = [
  {
    label: "Operations",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { href: "/admin/inventory", label: "Inventory", icon: Package },
    ],
  },
  {
    label: "Directory",
    items: [
      { href: "/admin/customers", label: "Customers", icon: Users },
      { href: "/admin/audit-log", label: "Audit Log", icon: History },
    ],
  },
];

function getInitials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length > 0) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (email[0] ?? "A").toUpperCase();
}

export function AdminSidebar({
  adminUser,
}: {
  adminUser?: { name: string; email: string };
}) {
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    if (mobileOpen) setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const openPalette = () => {
    setMobileOpen(false);
    window.dispatchEvent(new CustomEvent("admin:open-command-palette"));
  };

  const displayName = adminUser?.name || "Admin";
  const displayEmail = adminUser?.email || "";
  const initials = getInitials(displayName, displayEmail);

  const renderNav = (isDrawer = false) => (
    <>
      <div className="h-16 flex items-center justify-between px-5 border-b border-[#e7e2da] shrink-0">
        <Link href="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 min-w-0">
          <Image
            src="/images/final Logo without background.png"
            alt="UN Tiles Admin"
            width={130}
            height={42}
            className="h-8 w-auto object-contain"
          />
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#f5f2ed] text-[#57534e] border border-[#e7e2da] shrink-0">
            Admin
          </span>
        </Link>
        {isDrawer && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close admin menu"
            className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg text-[#78716c] hover:text-[#1c1917] hover:bg-[#faf8f5] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="px-3 pt-4 pb-2 shrink-0">
        <button
          type="button"
          onClick={openPalette}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#78716c] bg-[#faf8f5] border border-[#e7e2da] hover:bg-[#f5f2ed] hover:border-[#d6cfc4] hover:text-[#1c1917] transition-colors"
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span className="flex-1 text-left">Quick jump...</span>
          <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-[10px] font-medium text-[#78716c] bg-white rounded border border-[#e7e2da]">
            ⌘K
          </kbd>
        </button>
      </div>

      <nav className="flex-1 py-3 px-3 space-y-5 overflow-y-auto" aria-label="Admin navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 text-[11px] font-medium text-stone-400 mb-1.5">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                      isActive
                        ? "bg-[#f5f2ed] text-[#1c1917] font-medium before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r before:bg-[#b8860b]"
                        : "text-[#57534e] font-normal hover:bg-[#faf8f5] hover:text-[#1c1917]"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-[#b8860b]" : "text-[#78716c]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#e7e2da] space-y-2 shrink-0">
        {adminUser && (
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-[#faf8f5] border border-[#efe9e2]">
            <div className="w-7 h-7 rounded-full bg-[#1c1917] text-[#faf8f5] text-[11px] font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#1c1917] truncate">{displayName}</p>
              {displayEmail && (
                <p className="text-[11px] text-[#78716c] truncate">{displayEmail}</p>
              )}
            </div>
          </div>
        )}

        <div className="space-y-0.5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#57534e] hover:bg-[#faf8f5] hover:text-[#1c1917] transition-colors"
          >
            <span>View Storefront</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#78716c]" />
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#57534e] hover:text-red-600 hover:bg-red-50/70 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <>
      <header className="lg:hidden sticky top-0 z-40 h-14 bg-white/95 backdrop-blur-md border-b border-[#e7e2da] px-4 flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2">
          <Image
            src="/images/final Logo without background.png"
            alt="UN Tiles Admin"
            width={110}
            height={36}
            className="h-7 w-auto object-contain"
          />
          <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#f5f2ed] text-[#57534e] border border-[#e7e2da]">
            Admin
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={openPalette}
            aria-label="Open command palette"
            className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg text-[#57534e] hover:text-[#1c1917] hover:bg-[#f5f2ed] transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin menu"
            className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg text-[#1c1917] hover:bg-[#f5f2ed] transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[200] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-[#1c1917]/50 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="absolute top-0 right-0 h-full w-[min(18rem,88vw)] bg-white border-l border-[#e7e2da] shadow-2xl flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
            >
              {renderNav(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <aside className="hidden lg:flex w-60 xl:w-64 bg-white border-r border-[#e7e2da] flex-col sticky top-0 h-screen shrink-0">
        {renderNav(false)}
      </aside>
    </>
  );
}
