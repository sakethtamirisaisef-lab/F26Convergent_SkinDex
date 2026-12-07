// Thin client for the Skindex API. Every call carries the signed-in user's token.
const BASE = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');

let tokenGetter: () => Promise<string | null> = async () => null;
let onUnauthorized: () => void = () => {};

export function configureApi(getToken: () => Promise<string | null>, unauthorized: () => void) {
  tokenGetter = getToken;
  onUnauthorized = unauthorized;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

function messageFrom(body: any, status: number): string {
  if (body && typeof body.detail === 'string') return body.detail;
  if (body && Array.isArray(body.detail) && body.detail.length)
    return body.detail.map((d: any) => String(d.msg || '').replace(/^Value error, /, '')).join(' ');
  return status >= 500 ? 'Something went wrong on our side. Try again in a moment.' : `Request failed (${status}).`;
}

export async function api<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  const token = await tokenGetter();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body = init.body;
  if (init.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers, body });
  } catch {
    throw new ApiError("Can't reach Skindex. Check your connection and that the server is running.", 0);
  }
  if (res.status === 204) return null as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) onUnauthorized();
    throw new ApiError(messageFrom(data, res.status), res.status);
  }
  return data as T;
}

export const apiBase = BASE;

// ---------- types (mirror the backend) ----------
export type Me = {
  id: string; email: string | null; display_name: string; training_consent: boolean;
  consent_updated_at: string | null; created_at: string; has_preferences: boolean;
};
export type Product = {
  id: number; slug: string; brand: string; name: string; category: string; short_name: string; size: string;
  description: string; image_url: string; key_ingredients: string[]; goals: string[]; featured: boolean; shelf: number;
};
export type Recommended = Product & { score: number; reasons: string[] };
export type Finding = { id: string; name: string; score: number };
export type Analysis = { status: 'pending' | 'done' | 'failed' | 'skipped'; model_version: string;
  findings: Finding[]; flagged: boolean; completed_at: string | null };
export type Entry = {
  id: string; photo_url: string | null; feel: string; note: string; local_date: string; created_at: string;
  quality_warnings: string[]; products: Product[]; analysis: Analysis | null;
};
export type Progress = { total_checkins: number; leaves: number; checkins_this_leaf: number; leaf_every: number;
  current_streak_days: number; longest_streak_days: number; checked_in_today: boolean };
export type Preferences = {
  goals: string[]; ingredients: string[]; updated_at: string | null;
  skin_type?: string | null; concerns?: string[]; sensitivity?: string | null; main_goal?: string | null;
};
export type QuizOptions = { goals: string[]; ingredients: string[]; feels: string[] };

export function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
