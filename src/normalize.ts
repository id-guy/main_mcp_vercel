import { TFriendlyCard, TMochiCardPayload } from "./schema.js";

/** Normalize a single friendly card → exact Mochi JSON */
export async function normalizeOneCard(
  friendly: TFriendlyCard,
  resolveDeckId: (idOrName: string) => Promise<string>
): Promise<TMochiCardPayload> {
  const deckId = await resolveDeckId(friendly.deckIdOrName);

  // Build markdown content (respect multi-side)
  let content = friendly.content?.trim() ?? "";
  if (!content && friendly.sides?.length) {
    content = friendly.sides.map(s => s.trim()).filter(Boolean).join("\n---\n");
  }
  if (!content) throw new Error("Provide either `content` or `sides` for each card");

  // Clean tags (remove leading '#')
  const tags = friendly.tags?.map(t => t.replace(/^#/, "").trim()).filter(Boolean);

  const payload: TMochiCardPayload = {
    content,
    "deck-id": deckId
  };
  if (friendly.templateId) payload["template-id"] = friendly.templateId;
  if (friendly.reviewReverse !== undefined) payload["review-reverse?"] = friendly.reviewReverse;
  if (friendly.archived !== undefined) payload["archived?"] = friendly.archived;
  if (friendly.pos) payload.pos = friendly.pos;
  if (tags?.length) payload["manual-tags"] = tags;

  // (Optional) payload.fields for template‑based cards: add here later
  return payload;
}

/** Normalize many cards in order */
export async function normalizeCards(
  cards: TFriendlyCard[],
  resolveDeckId: (idOrName: string) => Promise<string>
): Promise<TMochiCardPayload[]> {
  const out: TMochiCardPayload[] = [];
  for (const c of cards) out.push(await normalizeOneCard(c, resolveDeckId));
  return out;
}
