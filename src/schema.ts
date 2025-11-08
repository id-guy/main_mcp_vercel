import { z } from "zod";

/**
 * Friendly card input that humans/LLMs can write easily.
 * You can provide either `content` (markdown) OR `sides` (array) for multi-side cards.
 * Deck can be given by name or id via `deckIdOrName`.
 * Cloze is supported in `content` (use Mochi's cloze markdown).
 */
export const FriendlyCard = z.object({
  deckIdOrName: z.string().min(1, "Provide a deck ID or deck name"),
  content: z.string().optional(),
  sides: z.array(z.string()).optional(),
  reviewReverse: z.boolean().optional(),
  archived: z.boolean().optional(),
  pos: z.string().optional(),
  tags: z.array(z.string()).optional(),
  templateId: z.string().optional()
});

/** Exact Mochi JSON payload for POST /cards/ */
export const MochiCardPayload = z.object({
  "content": z.string(),
  "deck-id": z.string(),
  "template-id": z.string().optional(),
  "review-reverse?": z.boolean().optional(),
  "archived?": z.boolean().optional(),
  "pos": z.string().optional(),
  "manual-tags": z.array(z.string()).optional(),
  "fields": z
    .record(
      z.string(),
      z.object({
        id: z.string(),
        value: z.string()
      })
    )
    .optional()
});

export const NormalizeCardsInput = z.object({
  cards: z.array(FriendlyCard).min(1)
});

export const NormalizeCardsOutput = z.object({
  normalized: z.array(MochiCardPayload),
  notes: z.array(z.string()).optional()
});

export const CreateCardsInput = z.object({
  normalized: z.array(MochiCardPayload).optional(),
  cards: z.array(FriendlyCard).optional()
}).refine(
  (v) => (v.normalized && v.normalized.length > 0) || (v.cards && v.cards.length > 0),
  { message: "Provide either `normalized` or `cards`" }
);

export const CreateCardsOutput = z.object({
  created: z.array(
    z.object({
      id: z.string().optional(),
      ok: z.boolean(),
      status: z.number(),
      payload: MochiCardPayload,
      error: z
        .object({
          message: z.string(),
          body: z.unknown().optional()
        })
        .optional()
    })
  )
});

export const ListDecksInput = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  bookmark: z.string().optional()
});

export const ListDecksOutput = z.object({
  bookmark: z.string().optional(),
  docs: z.array(
    z.object({
      id: z.string(),
      sort: z.number().optional(),
      name: z.string()
    })
  )
});

export const ListTagsInput = z.object({
  deckId: z.string().optional(),
  limitPerPage: z.number().int().min(1).max(200).default(100),
  pages: z.number().int().min(1).max(20).default(3),
  startsWith: z.string().optional()
});

export const ListTagsOutput = z.object({
  tags: z.array(z.string())
});

export type TFriendlyCard = z.infer<typeof FriendlyCard>;
export type TMochiCardPayload = z.infer<typeof MochiCardPayload>;
