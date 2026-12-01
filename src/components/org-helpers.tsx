import {
  Building2,
  User,
  Factory,
  Wrench,
  ShieldCheck,
  Truck,
  Briefcase,
  HardHat,
  Users2,
} from "lucide-react";
import type { OrgNode, EmployeeStatus, InteractionKind } from "@/lib/types";
import type { LucideIcon } from "lucide-react";

export function getNodeIcon(node: OrgNode): LucideIcon {
  if (node.type === "company") return Building2;
  if (node.type === "department") {
    const name = node.name.toLowerCase();
    if (name.includes("цех")) return Factory;
    if (name.includes("бюро") || name.includes("конструктор")) return Wrench;
    if (name.includes("безопасности") || name.includes("контрольно")) return ShieldCheck;
    if (name.includes("транспорт") || name.includes("снабжен")) return Truck;
    if (name.includes("отдел")) return Briefcase;
    if (name.includes("группа") || name.includes("участок")) return HardHat;
    return Users2;
  }
  return User;
}

/**
 * Рендерит иконку узла с правильным цветом.
 * Используется как JSX-функция, чтобы не создавать компонент в render.
 */
export function renderNodeIcon(node: OrgNode): React.ReactNode {
  const Icon = getNodeIcon(node);
  const className =
    node.type === "company"
      ? "h-4 w-4 shrink-0 text-primary"
      : node.type === "department"
        ? "h-4 w-4 shrink-0 text-muted-foreground"
        : "h-4 w-4 shrink-0 text-foreground/70";
  return <Icon className={className} />;
}

export const STATUS_LABELS: Record<EmployeeStatus, string> = {
  active: "Работает",
  maternity: "В декрете",
  parental_leave: "Отпуск по уходу за ребёнком",
  internal_plurality: "Внутреннее совместительство",
  external_plurality: "Внешнее совместительство",
  vacant: "Вакансия",
};

export const STATUS_COLORS: Record<EmployeeStatus, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  maternity: "bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300",
  parental_leave: "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  internal_plurality:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  external_plurality:
    "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300",
  vacant: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
};

export const INTERACTION_LABELS: Record<InteractionKind, string> = {
  functional: "Функциональное подчинение",
  coordination: "Согласование",
  information: "Информирование",
  cooperation: "Сотрудничество",
  custom: "Связь",
};

export const INTERACTION_COLORS: Record<InteractionKind, string> = {
  functional: "border-l-rose-500",
  coordination: "border-l-amber-500",
  information: "border-l-sky-500",
  cooperation: "border-l-emerald-500",
  custom: "border-l-slate-500",
};
