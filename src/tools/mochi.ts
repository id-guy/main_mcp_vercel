import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  ListDecksInput, ListDecksOutput,
  ListTagsInput,  ListTagsOutput,
  NormalizeCardsInput, NormalizeCardsOutput,
  CreateCardsInput, CreateCardsOutput
} from "../schema.js";

import {
  listDecks, resolveDeckId, listTagsAggregate, createCard
} from "../mochi.js";

import { normalizeCards } from "../normalize.js";

export function registerMochiTools(server: McpServer) {
  /** mochi.listDecks */
  server.registerTool(
    "mochi.listDecks",
    {
      title: "List Mochi decks",
      description: "Lists decks (paginated via bookmark).",
      inputSchema: ListDecksInput,
      outputSchema: ListDecksOutput,
      _meta: {
        "openai/toolInvocation/invoking": "Fetching decks…",
        "openai/toolInvocation/invoked": "Fetched decks"
      }
    },
    async (input) => {
      const { limit, bookmark } = ListDecksInput.parse(input);
      const data = await listDecks({ limit, bookmark });
      return {
        content: [{ type: "text", text: `Fetched ${data.docs.length} deck(s).` }],
        structuredContent: data
      };
    }
  );

  /** mochi.listTags */
  server.registerTool(
    "mochi.listTags",
    {
      title: "List tags (aggregated from cards)",
      description: "Scans /cards and returns a unique, sorted list of tags.",
      inputSchema: ListTagsInput,
      outputSchema: ListTagsOutput,
      _meta: {
        "openai/toolInvocation/invoking": "Scanning cards for tags…",
        "openai/toolInvocation/invoked": "Tags ready"
      }
    },
    async (input) => {
      const { deckId, limitPerPage, pages, startsWith } = ListTagsInput.parse(input);
      const id = deckId ? await resolveDeckId(deckId) : undefined;
      const tags = await listTagsAggregate({ deckId: id, limitPerPage, pages, startsWith });
      return {
        content: [{ type: "text", text: `Found ${tags.length} tag(s).` }],
        structuredContent: { tags }
      };
    }
  );

  /** mochi.normalizeCards */
  server.registerTool(
    "mochi.normalizeCards",
    {
      title: "Normalize cards to exact Mochi JSON",
      description: "Converts friendly specs to exact JSON payloads for Mochi POST /cards/.",
      inputSchema: NormalizeCardsInput,
      outputSchema: NormalizeCardsOutput,
      _meta: {
        "openai/toolInvocation/invoking": "Normalizing cards…",
        "openai/toolInvocation/invoked": "Cards normalized"
      }
    },
    async (input) => {
      const { cards } = NormalizeCardsInput.parse(input);
      const normalized = await normalizeCards(cards, resolveDeckId);
      return {
        content: [{ type: "text", text: "Payloads match Mochi API exactly. Review before upload." }],
        structuredContent: { normalized }
      };
    }
  );

  /** mochi.createCards */
  server.registerTool(
    "mochi.createCards",
    {
      title: "Create cards in Mochi",
      description: "Uploads exact JSON payload(s) to Mochi. Pass `normalized` or `cards` (friendly).",
      inputSchema: CreateCardsInput,
      outputSchema: CreateCardsOutput,
      _meta: {
        "openai/toolInvocation/invoking": "Creating cards in Mochi…",
        "openai/toolInvocation/invoked": "Card creation finished"
      }
    },
    async (input) => {
      const { normalized, cards } = CreateCardsInput.parse(input);
      const payloads = (normalized && normalized.length)
        ? normalized
        : await normalizeCards(cards!, resolveDeckId);

      const created = [];
      for (const p of payloads) {
        try {
          const res = await createCard(p);
          created.push({ id: res?.id, ok: true, status: 200, payload: p });
        } catch (err: any) {
          created.push({
            ok: false,
            status: Number(String(err?.message).match(/\b(\d{3})\b/)?.[1] ?? 500),
            payload: p,
            error: { message: err?.message || "Unknown error" }
          });
        }
      }

      return {
        content: [
          { type: "text", text: `Created ${created.filter(x => x.ok).length}/${created.length} card(s).` }
        ],
        structuredContent: { created }
      };
    }
  );
}
