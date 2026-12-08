"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  ReactNode,
} from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import { getSafeNextPath } from "@/lib/safeNextPath";

export interface UserData {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role?: string;
  avatarUrl?: string;
}

interface AuthContextType {
  user: UserData | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (
    data: UserData & { password: string; emailRedirectTo?: string }
  ) => Promise<{ success: boolean; error?: string; hasSession?: boolean }>;
  logout: () => Promise<void>;
  updateProfile: (data: UserData) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: (nextPath?: string) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "An unexpected error occurred.";
}

function createFallbackUser(authUser: User, fallbackEmail?: string): UserData {
  const fullName =
    typeof authUser.user_metadata?.full_name === "string"
      ? authUser.user_metadata.full_name.trim()
      : "";
  const [metaFirst = "", ...metaRest] = fullName ? fullName.split(/\s+/) : [];
  return {
    id: authUser.id,
    firstName: authUser.user_metadata?.first_name || metaFirst || "",
    lastName: authUser.user_metadata?.last_name || metaRest.join(" ") || "",
    email: authUser.email ?? fallbackEmail ?? "",
    phone: "",
    avatarUrl: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || "",
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const hasSupabaseEnv = !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(hasSupabaseEnv);

  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const profileRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);
  const activeSessionUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const getSupabase = useCallback(() => {
    if (!supabaseRef.current) {
      supabaseRef.current = createClient();
    }
    return supabaseRef.current;
  }, []);

  const loadProfile = useCallback(
    async (authUser: User, fallbackEmail?: string) => {
      const requestId = ++profileRequestIdRef.current;
      const fallback = createFallbackUser(authUser, fallbackEmail);

      try {
        const { data, error } = await getSupabase()
          .from("profiles")
          .select("*")
          .eq("id", authUser.id)
          .single();

        if (!isMountedRef.current || requestId !== profileRequestIdRef.current) {
          return;
        }

        if (error && error.code !== "PGRST116") {
          console.error("Error loading profile:", error);
        }

        if (data) {
          setUser({
            id: authUser.id,
            firstName: data.first_name || fallback.firstName,
            lastName: data.last_name || fallback.lastName,
            email: fallback.email || data.email || "",
            phone: data.phone || "",
            role: data.role || "user",
            avatarUrl: data.avatar_url || fallback.avatarUrl || "",
          });
          return;
        }

        setUser(fallback);
      } catch (error) {
        if (!isMountedRef.current || requestId !== profileRequestIdRef.current) {
          return;
        }
        console.error("Unexpected profile load error:", error);
        setUser(fallback);
      }
    },
    [getSupabase]
  );

  useEffect(() => {
    if (!hasSupabaseEnv) {
      return;
    }

    let isMounted = true;
    let initialResolved = false;
    const supabase = getSupabase();

    const applySession = async (session: Session | null, forceReload = false) => {
      if (!isMounted) return;

      if (session?.user) {
        const isSameUser = activeSessionUserIdRef.current === session.user.id;
        activeSessionUserIdRef.current = session.user.id;

        if (!isSameUser || forceReload) {
          setUser((previousUser) =>
            previousUser?.id === session.user.id
              ? previousUser
              : createFallbackUser(session.user)
          );
          await loadProfile(session.user);
        }
      } else {
        activeSessionUserIdRef.current = null;
        profileRequestIdRef.current += 1;
        setUser(null);
      }

      if (isMounted) {
        setIsLoading(false);
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, session: Session | null) => {
        if (event === "INITIAL_SESSION") {
          initialResolved = true;
        }
        const forceReload = event === "SIGNED_IN" || event === "USER_UPDATED";
        void applySession(session, forceReload);
      }
    );

    void supabase.auth
      .getSession()
      .then(({ data }: { data: { session: Session | null } }) => {
        if (!initialResolved) {
          void applySession(data.session, false);
        }
      })
      .catch(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile, getSupabase, hasSupabaseEnv]);

  const login = useCallback(
    async (email: string, password: string) => {
      if (!hasSupabaseEnv) {
        return { success: false, error: "Authentication service is not configured." };
      }
      try {
        const { data, error } = await getSupabase().auth.signInWithPassword({ email, password });
        if (error) {
          return { success: false, error: error.message };
        }

        if (data.user) {
          activeSessionUserIdRef.current = data.user.id;
          setUser(createFallbackUser(data.user, email));
          await loadProfile(data.user, email);
        }
        return { success: true };
      } catch (error: unknown) {
        return { success: false, error: getErrorMessage(error) };
      }
    },
    [getSupabase, hasSupabaseEnv, loadProfile]
  );

  const register = useCallback(
    async (data: UserData & { password: string; emailRedirectTo?: string }) => {
      if (!hasSupabaseEnv) {
        return { success: false, error: "Authentication service is not configured." };
      }
      try {
        const { data: signUpData, error } = await getSupabase().auth.signUp({
          email: data.email,
          password: data.password,
          options: {
            emailRedirectTo: data.emailRedirectTo,
            data: {
              first_name: data.firstName,
              last_name: data.lastName,
            },
          },
        });
        if (error) return { success: false, error: error.message };
        return { success: true, hasSession: Boolean(signUpData.session) };
      } catch (error: unknown) {
        return { success: false, error: getErrorMessage(error) };
      }
    },
    [getSupabase, hasSupabaseEnv]
  );

  const logout = useCallback(async () => {
    activeSessionUserIdRef.current = null;
    profileRequestIdRef.current += 1;
    if (!hasSupabaseEnv) {
      setUser(null);
      return;
    }
    try {
      await getSupabase().auth.signOut();
    } finally {
      if (isMountedRef.current) {
        setUser(null);
      }
    }
  }, [getSupabase, hasSupabaseEnv]);

  const loginWithGoogle = useCallback(
    async (nextPath?: string) => {
      if (!hasSupabaseEnv) {
        return { success: false, error: "Authentication service is not configured." };
      }
      try {
        const next = getSafeNextPath(nextPath, "/");
        const nextQuery = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
        const { error } = await getSupabase().auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${window.location.origin}/auth/callback${nextQuery}`,
          },
        });
        if (error) return { success: false, error: error.message };
        return { success: true };
      } catch (error: unknown) {
        return { success: false, error: getErrorMessage(error) };
      }
    },
    [getSupabase, hasSupabaseEnv]
  );

  const updateProfile = useCallback(
    async (data: UserData) => {
      if (!user?.id) return { success: false, error: "Not logged in" };
      try {
        // Use server-side action with field whitelisting — role and email are never modified here
        const { updateUserProfile } = await import("@/app/actions/profile");
        const result = await updateUserProfile({
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
        });

        if (!result.success) return { success: false, error: result.error || "Update failed" };

        setUser((prev) =>
          prev
            ? {
                ...prev,
                firstName: data.firstName,
                lastName: data.lastName,
                phone: data.phone,
              }
            : prev
        );
        return { success: true };
      } catch (error: unknown) {
        return { success: false, error: getErrorMessage(error) };
      }
    },
    [user?.id]
  );

  const value = useMemo<AuthContextType>(
    () => ({ user, isLoading, login, register, logout, updateProfile, loginWithGoogle }),
    [user, isLoading, login, register, logout, updateProfile, loginWithGoogle]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
