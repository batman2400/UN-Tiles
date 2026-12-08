import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Account",
  description: "Manage your UN Tiles profile, saved addresses, and order history.",
  robots: { index: false, follow: false },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
