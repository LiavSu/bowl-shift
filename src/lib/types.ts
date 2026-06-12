export const ROLES = [
  "דלפק",
  "קפיטריה",
  "מטבח",
  "לייזר",
  "מלצר",
  "פיקולו",
] as const;

export type Role = (typeof ROLES)[number];

export type Employee = {
  id: string;
  full_name: string;
  role_priority_1: Role;
  role_priority_2: Role | null;
  role_priority_3: Role | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};
