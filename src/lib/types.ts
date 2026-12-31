export interface GameState {
  id: number;
  current_day: 1 | 2;
  voting_open: boolean;
  auto_fill_notebook?: boolean;
  last_announcement: string | null;
  updated_at: string;
}

export interface ClueItem {
  id: string;
  source: "initial" | "ventanilla";
  category: "Caso" | "Secreto" | "Arma" | "Sitio" | "Móvil" | "Sospechoso";
  is_humo?: boolean; // Only sent to admin
  text: string;
  is_bought?: boolean;
  bought_by_player_id?: number | null;
  in_victim_folder?: boolean;
  access_type?: "owned" | "viewed";
  granted_at?: string;
}

export type MarkStatus = "none" | "discarded" | "suspect";

export interface NotebookSecretEntry {
  suspect: string;
  secret: string;
}

export interface RoomNotebookEntry {
  status?: MarkStatus;
  guests?: number[];
  note?: string;
}

export interface NotebookData {
  suspects?: Record<string, MarkStatus>;
  suspectNotes?: Record<string, string>;
  weapons?: Record<string, MarkStatus>;
  sites?: Record<string, MarkStatus>;
  rooms?: Record<string, RoomNotebookEntry>;
  motives?: Record<string, MarkStatus>;
  secrets?: NotebookSecretEntry[];
  generalNotes?: string;
}

export interface AccusationData {
  suspect: string;
  weapon: string;
  site: string;
  motive: string;
  submitted_at: string;
}

export interface PlayerData {
  id: number;
  code: string;
  role_name: string;
  player_real_name: string;
  tone: string;
  possible_motives: string;
  ability_name: string;
  ability_desc: string;
  secret: string;
  alibis: string[];
  is_killer: boolean;
  killer_brief: string | null;
  coins: number;
  ability_used_day1: boolean;
  ability_used_day2: boolean;
  is_alive: boolean;
  died_at: string | null;
  validated_secrets: number;
  personal_alert?: string | null;
  notebook: NotebookData;
  accusation: AccusationData | null;
  clues?: ClueItem[];
}

export interface ActivityLogItem {
  id: number;
  message: string;
  created_at: string;
}
