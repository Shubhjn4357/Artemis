/**
 * Strict TypeScript contracts for the C++20 3D Styles Atlas, Screening Room,
 * Source Inspector, and Studio Workspace.
 */

export type AtlasSurfaceMode = "globe" | "bubbles" | "drift" | "grid";

export type AtlasGroupOrder =
  | "number"
  | "name"
  | "collection"
  | "family"
  | "mood"
  | "scale"
  | "camera"
  | "light"
  | "movement"
  | "colour"
  | "shuffle";

export type WorkspaceDrawer = "none" | "create" | "autopilot" | "library" | "social" | "settings";

export interface CppStyleSummary {
  number: number;
  style_id: string;
  code: string;
  name: string;
  title: string;
  action: string;
  description: string;
  mechanism: string;
  collection: string;
  family: string;
  mood: string;
  scale: string;
  camera: string;
  light: string;
  movement: string;
  colour: string;
  palette: string[];
  tags: string[];
  still_url: string;
  has_sample: boolean;
  sample_url: string | null;
  simple: boolean;
  classic?: string;
}

export interface CppStyleDetail extends CppStyleSummary {
  raw_recipe: {
    number?: number;
    id?: string;
    style?: string;
    title?: string;
    action?: string;
    description?: string;
    mechanism?: string;
    recipe?: {
      family?: string;
      mood?: string;
      scale?: string;
      camera?: string;
      light?: string;
      movement?: string;
      form?: string;
      surface?: string;
      optics?: string;
      tags?: string[];
    };
    visual?: {
      colour?: string;
      palette?: string[];
    };
  };
}

export interface CppStyleFacets {
  collection: string[];
  family: string[];
  mood: string[];
  scale: string[];
  camera: string[];
  light: string[];
  movement: string[];
  colour: string[];
}

export interface CppFacetFilterState {
  simple: boolean;
  collection: string;
  family: string;
  mood: string;
  scale: string;
  camera: string;
  light: string;
  movement: string;
  colour: string;
}

export const EMPTY_FACET_FILTERS: CppFacetFilterState = {
  simple: false,
  collection: "",
  family: "",
  mood: "",
  scale: "",
  camera: "",
  light: "",
  movement: "",
  colour: "",
};

export interface CppSpriteSheetSpec {
  url: string;
  cols: number;
  rows: number;
  tile_w: number;
  tile_h: number;
}

export interface CppAtlasResponse {
  ok: boolean;
  total: number;
  facets: CppStyleFacets;
  sprite?: CppSpriteSheetSpec;
  items: CppStyleSummary[];
}

export interface CppSourceFile {
  path: string;
  language: "cpp" | "text";
  lines: number;
  content: string;
}

export interface CppStatusInfo {
  ok: boolean;
  total_styles: number;
  compiler_available: boolean;
  compiler: { command: string; name: string; kind: string } | null;
}

export const COLOUR_TONALITIES: Record<string, string> = {
  Red: "#de5940",
  Orange: "#ee913a",
  Gold: "#edc34e",
  Green: "#89ae6c",
  Teal: "#53bbb2",
  Blue: "#689bea",
  Violet: "#9c84d8",
  Pink: "#e785aa",
  Neutral: "#bcbeb8",
};

export function formatStyleNumber(num: number): string {
  return String(num).padStart(3, "0");
}

export function getStyleGroupValue(item: CppStyleSummary, order: AtlasGroupOrder): string {
  switch (order) {
    case "number":
      return String(item.number);
    case "name":
      return item.name;
    case "collection":
      return item.collection;
    case "family":
      return item.family;
    case "mood":
      return item.mood;
    case "scale":
      return item.scale;
    case "camera":
      return item.camera;
    case "light":
      return item.light;
    case "movement":
      return item.movement;
    case "colour":
      return item.colour;
    case "shuffle":
      return item.collection || "All";
  }
}
