// Copied from production src/lib/constants/crm-stages.ts. The only change:
// CrmLifecycleStage is declared inline (production imports it from
// "@/types/crm/crm.types", a barrel this sandbox does not carry).
export type CrmLifecycleStage =
  | "subscriber"
  | "contact"
  | "lead"
  | "mql"
  | "sql"
  | "opportunity"
  | "customer"
  | "evangelist";

export const LIFECYCLE_STAGES: { value: CrmLifecycleStage; label: string }[] = [
  { value: "subscriber", label: "Subscriber" },
  { value: "contact", label: "Contact" },
  { value: "lead", label: "Lead" },
  { value: "mql", label: "MQL" },
  { value: "sql", label: "SQL" },
  { value: "opportunity", label: "Opportunity" },
  { value: "customer", label: "Customer" },
  { value: "evangelist", label: "Evangelist" },
];

export const LIFECYCLE_STAGE_VALUES: CrmLifecycleStage[] = LIFECYCLE_STAGES.map(
  (s) => s.value
);

export const STAGE_COLORS: Record<string, string> = {
  subscriber: "badge-ghost",
  contact: "badge-ghost",
  lead: "badge-info",
  mql: "badge-warning",
  sql: "badge-warning",
  opportunity: "badge-accent",
  customer: "badge-success",
  evangelist: "badge-primary",
};
