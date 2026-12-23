import type { CatalogQuery, CharacterSummary, DashboardPayload } from "./types";

export type ViewId = "home" | "browse" | "mindmap" | "characters" | "codex";

export interface WatchOptions {
  service?: string;
  launch?: boolean;
}

export interface App {
  dashboard: DashboardPayload;
  characters: CharacterSummary[];
  query: CatalogQuery;
  show: (view: ViewId) => void;
  openEpisode: (episodeId: string, options?: WatchOptions) => Promise<void>;
  openCharacter: (characterId: string) => Promise<void>;
  openCollection: (collectionId: string) => void;
  openFigures: (heroId: string) => void;
  openEra: (eraId: string) => void;
  editLinks: (episodeId: string) => Promise<void>;
  openLinkLibrary: () => Promise<void>;
  startWalkthrough: () => void;
  refresh: () => Promise<void>;
}

export function seasonQuery(collectionId: string, orderMode: CatalogQuery["order_mode"] = "chronological"): CatalogQuery {
  return {
    search: "",
    era_id: "all",
    collection_id: collectionId,
    kind: "all",
    watched_filter: "all",
    order_mode: orderMode,
    page: 1,
    page_size: 50,
  };
}
