import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export type AuthResult =
  | { ok: true; user: AuthUser; needsEmailConfirmation?: boolean }
  | { ok: false; error: string };

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

const ACCOUNTS_KEY = "classrescue_accounts_v1";
const SESSION_KEY = "classrescue_session_v1";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function mapSupabaseUser(user: User): AuthUser {
  const email = user.email ?? "";
  const metaName =
    typeof user.user_metadata?.name === "string"
      ? user.user_metadata.name.trim()
      : typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "";
  return {
    id: user.id,
    name: metaName || email.split("@")[0] || "Coordinator",
    email,
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}

function generateSalt(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buffer), (b) =>
      b.toString(16).padStart(2, "0")
    ).join("");
  }
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  return `fb_${(hash >>> 0).toString(16)}`;
}

function loadAccounts(): StoredAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: StoredAccount[]): void {
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function toPublicUser(account: StoredAccount): AuthUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    createdAt: account.createdAt,
  };
}

export function getCurrentSession(): AuthUser | null {
  if (supabase) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw) as Partial<AuthUser>;
    if (!user.id || !user.name || !user.email) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function fetchActiveSession(): Promise<AuthUser | null> {
  if (!supabase) return getCurrentSession();
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) return null;
  return mapSupabaseUser(data.session.user);
}

export function subscribeToAuthChanges(
  onChange: (user: AuthUser | null) => void
): () => void {
  if (!supabase) {
    return () => {};
  }
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    onChange(session?.user ? mapSupabaseUser(session.user) : null);
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

export function saveSession(user: AuthUser): void {
  if (supabase) return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export async function signOutAccount(): Promise<void> {
  if (supabase) {
    await supabase.auth.signOut();
    return;
  }
  window.localStorage.removeItem(SESSION_KEY);
}

export function clearSession(): void {
  window.localStorage.removeItem(SESSION_KEY);
}

export async function signUpAccount(params: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const name = params.name.trim();
  const email = normalizeEmail(params.email);
  const password = params.password;

  if (name.length < 2) {
    return {
      ok: false,
      error: "Please enter your full name (at least 2 characters).",
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  if (password.length < 6) {
    return {
      ok: false,
      error: "Password must be at least 6 characters long.",
    };
  }

  // Real Supabase Auth (uses anon/publishable key only — never service_role)
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo:
          typeof window !== "undefined" ? window.location.origin : undefined,
        data: { name, full_name: name },
      },
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    if (!data.user) {
      return { ok: false, error: "Sign up succeeded, but no user was returned." };
    }

    const mapped = mapSupabaseUser(data.user);
    if (!data.session) {
      return {
        ok: true,
        user: mapped,
        needsEmailConfirmation: true,
      };
    }

    return { ok: true, user: mapped };
  }

  // Offline local fallback (only when Supabase env vars are not configured)
  const accounts = loadAccounts();
  if (accounts.some((a) => normalizeEmail(a.email) === email)) {
    return {
      ok: false,
      error:
        "An account with this email already exists. Please log in instead.",
    };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);

  const account: StoredAccount = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    email,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  saveAccounts([...accounts, account]);
  const user = toPublicUser(account);
  saveSession(user);
  return { ok: true, user };
}

export async function logInAccount(params: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const email = normalizeEmail(params.email);
  const password = params.password;

  if (!email || !password) {
    return { ok: false, error: "Please enter both email and password." };
  }

  // Real Supabase Auth (uses anon/publishable key only — never service_role)
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      if (
        error.code === "invalid_credentials" ||
        /invalid login credentials/i.test(error.message)
      ) {
        return {
          ok: false,
          error: "Wrong email or password. New here? Create an account.",
        };
      }
      return { ok: false, error: error.message };
    }

    if (!data.user) {
      return { ok: false, error: "Login failed. Please try again." };
    }

    return { ok: true, user: mapSupabaseUser(data.user) };
  }

  // Offline local fallback (only when Supabase env vars are not configured)
  const accounts = loadAccounts();
  const account = accounts.find((a) => normalizeEmail(a.email) === email);
  if (!account) {
    return {
      ok: false,
      error:
        "No account found with this email. Please create an account first.",
    };
  }

  const passwordHash = await hashPassword(password, account.salt);
  if (passwordHash !== account.passwordHash) {
    return { ok: false, error: "Incorrect password. Please try again." };
  }

  const user = toPublicUser(account);
  saveSession(user);
  return { ok: true, user };
}

export function getUserStorageKey(email: string): string {
  return `classrescue_state_v2_${normalizeEmail(email)}`;
}
