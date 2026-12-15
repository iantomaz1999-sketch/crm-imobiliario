export type StageKind = "open" | "won" | "lost";

export type Funnel = {
  id: string;
  name: string;
  segment: string | null;
  description: string | null;
  position: number;
  archived: boolean;
};

export type Stage = {
  id: string;
  funnel_id: string;
  name: string;
  color: string;
  position: number;
  kind: StageKind;
};

export type Profile = {
  id: string;
  full_name: string | null;
};

export type Lead = {
  id: string;
  funnel_id: string;
  stage_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  source: string | null;
  interest: string | null;
  budget: number | null;
  notes: string | null;
  assigned_to: string | null;
  loft_id: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  stage_changed_at: string;
};

export type ActivityType =
  | "nota"
  | "ligacao"
  | "whatsapp"
  | "email"
  | "visita"
  | "tarefa"
  | "mudanca_etapa";

export type Activity = {
  id: string;
  lead_id: string;
  type: ActivityType;
  content: string;
  due_at: string | null;
  done: boolean;
  created_at: string;
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  nota: "Nota",
  ligacao: "Ligação",
  whatsapp: "WhatsApp",
  email: "E-mail",
  visita: "Visita",
  tarefa: "Tarefa",
  mudanca_etapa: "Mudança de etapa",
};

export const LEAD_SOURCES = [
  "Indicação",
  "Instagram",
  "Facebook",
  "Marketplace",
  "Portal (ZAP/VivaReal/OLX)",
  "Site",
  "Loft",
  "Placa",
  "Outro",
];
