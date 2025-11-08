const BASE = "https://app.mochi.cards/api/";

/** Build Authorization header (HTTP Basic) using env var */
function authHeader(): string {
  const key = process.env.MOCHI_API_KEY;
  if (!key) throw new Error("MOCHI_API_KEY is not set");
  const basic = Buffer.from(`${key}:`).toString("base64");
  return `Basic ${basic}`;
}

/** Minimal JSON fetch wrapper with Mochi headers & error surface */
export async function mochiFetch<T = any>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const url = new URL(path.replace(/^\//, ""), BASE).toString();
  const res = await fetch(url, {
    ...init,
    headers: {
      "Accept": "application/json",
      "Content-Type": "application/json",
      "Authorization": authHeader(),
      ...(init.headers || {})
    }
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Mochi ${res.status} ${res.statusText} @ ${path} :: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Types from Mochi list endpoints */
export type DeckDoc = { id: string; name: string; sort?: number };
export type ListDecksResponse = { bookmark?: string; docs: DeckDoc[] };

/** GET /decks (paged with bookmark) */
export async function listDecks(opts?: { bookmark?: string; limit?: number }) {
  const params = new URLSearchParams();
  if (opts?.bookmark) params.set("bookmark", opts.bookmark);
  if (opts?.limit) params.set("limit", String(opts.limit));
  return mochiFetch<ListDecksResponse>(`/decks?${params.toString()}`);
}

/** Resolve deck ID from an ID or a case-insensitive deck name */
export async function resolveDeckId(deckIdOrName: string): Promise<string> {
  const candidate = deckIdOrName.trim();
  if (/^[A-Za-z0-9_-]{5,}$/.test(candidate)) return candidate; // looks like an ID
  let bookmark: string | undefined = undefined;
  for (let i = 0; i < 12; i++) {
    const page = await listDecks({ bookmark });
    const hit = page.docs.find(d => d.name.trim().toLowerCase() === candidate.toLowerCase());
    if (hit) return hit.id;
    if (!page.bookmark) break;
    bookmark = page.bookmark;
  }
  throw new Error(`Deck not found by name: "${deckIdOrName}"`);
}

/** Aggregate tags by scanning cards (Mochi surfaces tags via cards; no tags endpoint) */
export async function listTagsAggregate(opts: {
  deckId?: string;
  limitPerPage: number;
  pages: number;
  startsWith?: string;
}): Promise<string[]> {
  const out = new Set<string>();
  let bookmark: string | undefined = undefined;

  for (let i = 0; i < opts.pages; i++) {
    const params = new URLSearchParams();
    params.set("limit", String(opts.limitPerPage));
    if (bookmark) params.set("bookmark", bookmark);
    if (opts.deckId) params.set("deck-id", opts.deckId);

    const page = await mochiFetch<{ bookmark?: string; docs: any[] }>(`/cards?${params.toString()}`);
    for (const c of page.docs || []) {
      const tags: string[] = c["manual-tags"] || c["tags"] || [];
      for (const t of tags) {
        const norm = String(t).trim();
        if (!norm) continue;
        if (opts.startsWith && !norm.startsWith(opts.startsWith)) continue;
        out.add(norm);
      }
    }
    if (!page.bookmark) break;
    bookmark = page.bookmark;
  }

  return Array.from(out).sort();
}

/** POST /cards/ (create one card with exact Mochi JSON payload) */
export async function createCard(payload: Record<string, unknown>): Promise<{ id?: string }> {
  return mochiFetch(`/cards/`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
