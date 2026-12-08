import type { Metadata } from "next";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { NewOrderNotifier } from "@/components/admin/NewOrderNotifier";
import { CommandPalette } from "@/components/admin/CommandPalette";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Admin Portal",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, first_name, last_name, email")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    redirect("/");
  }

  const fullName = `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim();
  const adminEmail = profile.email || user.email || "";
  const adminName = fullName || (adminEmail ? adminEmail.split("@")[0] : "Admin");

  return (
    <div className="min-h-screen bg-[#f6f4f0] text-[#1c1917] flex flex-col lg:flex-row overflow-x-clip">
      <AdminSidebar adminUser={{ name: adminName, email: adminEmail }} />
      <main id="main-content" className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
      <NewOrderNotifier />
      <CommandPalette />
    </div>
  );
}
