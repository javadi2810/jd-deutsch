/**
 * Server-side HTTPS client for Supabase PostgREST (/rest/v1/...).
 * Uses port 443 (HTTPS) so it works inside environments that block direct
 * PostgreSQL TCP connections (ports 5432 / 6543), while keeping RLS locked
 * down on the public anon API by authenticating strictly with the server-side
 * SUPABASE_SERVICE_ROLE_KEY.
 */

export function getSupabaseConfig(): { url: string; key: string } | null {
  const rawUrl = (process.env['SUPABASE_URL'] || process.env['NEXT_PUBLIC_SUPABASE_URL'] || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/i, '');
  const key = (
    process.env['SUPABASE_SERVICE_ROLE_KEY'] ||
    process.env['SUPABASE_SECRET_KEY'] ||
    ''
  ).trim();
  if (!rawUrl || !key) return null;
  if (!/^https?:\/\//i.test(rawUrl)) return null;
  return { url: rawUrl, key };
}

export function isSupabaseRestConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

/** Escape a user-supplied value for use inside PostgREST `or=(...)` quoted literals. */
export function pgRestQuote(value: string): string {
  const escaped = value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"`;
}

/** Escape SQL LIKE wildcards inside a user search term and wrap with %...%. */
export function pgRestLikeContains(value: string): string {
  const cleaned = value.replace(/[%_\\]/g, '\\$&').replace(/,/g, ' ').trim();
  return `*${cleaned}*`;
}

/** Escape SQL LIKE wildcards inside a user prefix search term and append *. */
export function pgRestLikePrefix(value: string): string {
  const cleaned = value.replace(/[%_\\]/g, '\\$&').replace(/,/g, ' ').trim();
  return `${cleaned}*`;
}

function buildUrl(table: string, query?: Record<string, string | undefined>): string {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not configured.');
  }
  const url = new URL(`${cfg.url}/rest/v1/${encodeURIComponent(table)}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, v);
      }
    }
  }
  return url.toString();
}

async function sbRequest(
  url: string,
  init: RequestInit & { prefer?: string[] } = {}
): Promise<Response> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not configured.');
  }
  const headers = new Headers(init.headers);
  headers.set('apikey', cfg.key);
  if (!cfg.key.startsWith('sb_')) {
    headers.set('Authorization', `Bearer ${cfg.key}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (init.prefer && init.prefer.length > 0) {
    headers.set('Prefer', init.prefer.join(','));
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      ...init,
      headers,
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Supabase REST ${res.status}: ${detail.slice(0, 400)}`);
    }
    return res;
  } finally {
    clearTimeout(timeout);
  }
}

export async function sbSelect<T extends object>(
  table: string,
  query?: Record<string, string | undefined>
): Promise<T[]> {
  const url = buildUrl(table, query);
  const res = await sbRequest(url, { method: 'GET' });
  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? (data as T[]) : [];
}

export async function sbSelectOne<T extends object>(
  table: string,
  query?: Record<string, string | undefined>
): Promise<T | null> {
  const rows = await sbSelect<T>(table, { ...query, limit: '1' });
  return rows[0] ?? null;
}

export async function sbCount(
  table: string,
  query?: Record<string, string | undefined>
): Promise<number> {
  const url = buildUrl(table, {
    select: '*',
    ...query,
    limit: '1',
  });
  const res = await sbRequest(url, {
    method: 'HEAD',
    prefer: ['count=exact'],
  });
  const range = res.headers.get('content-range') || '';
  const slashIdx = range.lastIndexOf('/');
  if (slashIdx >= 0) {
    const num = Number(range.slice(slashIdx + 1));
    if (Number.isFinite(num)) return num;
  }
  return 0;
}

export async function sbInsert<T extends object>(
  table: string,
  rows: T | T[],
  options?: {
    upsert?: boolean;
    onConflict?: string;
    ignoreDuplicates?: boolean;
    returning?: boolean;
  }
): Promise<T[]> {
  const query: Record<string, string | undefined> = {};
  if (options?.onConflict) {
    query.on_conflict = options.onConflict;
  }
  const prefer: string[] = [];
  if (options?.ignoreDuplicates) {
    prefer.push('resolution=ignore-duplicates');
  } else if (options?.upsert) {
    prefer.push('resolution=merge-duplicates');
  }
  prefer.push(options?.returning ? 'return=representation' : 'return=minimal');

  const url = buildUrl(table, query);
  const payload = Array.isArray(rows) ? rows : [rows];
  if (payload.length === 0) return [];

  const res = await sbRequest(url, {
    method: 'POST',
    body: JSON.stringify(payload),
    prefer,
  });

  if (!options?.returning) return [];
  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? (data as T[]) : [];
}

export async function sbUpdate(
  table: string,
  filters: Record<string, string>,
  patch: Record<string, unknown>
): Promise<void> {
  const url = buildUrl(table, filters);
  await sbRequest(url, {
    method: 'PATCH',
    body: JSON.stringify(patch),
    prefer: ['return=minimal'],
  });
}

export async function sbDelete(
  table: string,
  filters: Record<string, string>
): Promise<void> {
  const url = buildUrl(table, filters);
  await sbRequest(url, {
    method: 'DELETE',
    prefer: ['return=minimal'],
  });
}

export function toMillis(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (val instanceof Date) return val.getTime();
  return 0;
}

export function toIsoString(val: unknown): string {
  if (typeof val === 'string' && val.trim()) {
    const ms = Date.parse(val);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  if (val instanceof Date) return val.toISOString();
  return new Date().toISOString();
}
