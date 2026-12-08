"use client";

import Link from "next/link";
import { UserCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function AuthNavIcon({ className }: { className?: string }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-10 w-10 flex items-center justify-center" aria-hidden="true">
        <div className="w-7 h-7 rounded-full bg-surface-container-high animate-pulse" />
      </div>
    );
  }

  if (user) {
    const initialF = user.firstName
      ? user.firstName[0].toUpperCase()
      : (user.email.charAt(0) || "U").toUpperCase();
    const initialL = user.lastName ? user.lastName[0].toUpperCase() : "";
    const displayName = user.firstName ? `${user.firstName} ${user.lastName}`.trim() : user.email;

    return (
      <Link
        href="/profile"
        aria-label={`Account profile (${displayName})`}
        title={displayName}
        className="icon-button-lift flex items-center justify-center w-10 h-10 rounded-full bg-primary text-on-primary text-xs font-display font-bold transition-colors duration-300 hover:bg-primary-dim overflow-hidden"
      >
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt=""
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span>
            {initialF}
            {initialL}
          </span>
        )}
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      aria-label="Sign in"
      className={`icon-button-lift inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-300 ${className ?? "text-on-surface-variant hover:text-on-surface"}`}
    >
      <UserCircle className="w-5 h-5" />
    </Link>
  );
}
