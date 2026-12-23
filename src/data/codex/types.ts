import type { IconName } from "../../icons";

export interface CodexEntry {
  id: string;
  name: string;
  detail: string;
  text: string;
  accent?: string;
  spin?: string[];
  huge?: boolean;
  art?: string;
  characterId?: string;
  episode?: string;
  collectionId?: string;
  facts?: [label: string, value: string][];
  also?: string;
}

export interface CodexGroup {
  title: string;
  note?: string;
  layout?: "cards" | "tornadoes" | "steps";
  entries: CodexEntry[];
}

export interface CodexSection {
  id: string;
  label: string;
  icon: IconName;
  groups: CodexGroup[];
}
