"use client";

/**
 * ActiveScheduleBar — компактная строка статуса активного штатного расписания.
 *
 * Показывает, с каким расписанием сейчас работаем:
 *  - название варианта (из базы или локального);
 *  - источник: «в базе» / «локальный» / «не сохранён»;
 *  - действующие сотрудники, подразделения, должности, связи;
 *  - статус изменений: «сохранено» или «есть несохранённые изменения».
 *
 * Размещается на главной странице под шапкой и видна ВСЕГДА —
 * в том числе когда шапка скрыта через «Видимость окон» (showHeader = false).
 *
 * Данные берутся из org store:
 *  - currentVariantId + savedVariants → локальный вариант;
 *  - activeVariantName → название варианта из базы (заполняется в меню «Файл»
 *    при «Открыть из базы» / «Сохранить как»);
 *  - isDirty → несохранённые изменения.
 */

import { useMemo } from "react";
import { useOrgStore } from "@/lib/store";
import { plural, summarizeNodes } from "@/lib/variant-summary";
import { Database, FileText, HardDrive } from "lucide-react";
import { cn } from "@/lib/utils";

type VariantSource = "db" | "local" | "none";

export function ActiveScheduleBar() {
  const nodes = useOrgStore((s) => s.nodes);
  const interactionsCount = useOrgStore((s) => s.interactions.length);
  const savedVariants = useOrgStore((s) => s.savedVariants);
  const currentVariantId = useOrgStore((s) => s.currentVariantId);
  const activeVariantName = useOrgStore((s) => s.activeVariantName);
  const isDirty = useOrgStore((s) => s.isDirty);

  // Локальный вариант (создан через «Варианты» в шапке) — имя берём из списка
  const localVariant = savedVariants.find((v) => v.id === currentVariantId);

  // Откуда взялось активное расписание
  const source: VariantSource = localVariant
    ? "local"
    : currentVariantId && activeVariantName
      ? "db"
      : "none";

  // Название активного расписания; если варианта нет — название предприятия
  const displayName = localVariant?.name ?? activeVariantName ?? null;
  const root = nodes.find((n) => n.type === "company");

  // Состав расписания: действующие сотрудники, подразделения, должности
  const summary = useMemo(() => summarizeNodes(nodes), [nodes]);

  const badgeCls =
    "hidden shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium sm:inline-flex";

  return (
    <div
      className="flex h-8 min-w-0 items-center gap-2 border-b bg-muted/40 px-3 text-xs sm:px-4"
      title="Активное штатное расписание — то, с которым вы сейчас работаете"
    >
      <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
        <FileText className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Активное расписание:</span>
      </span>

      <span className="truncate font-semibold text-foreground">
        {displayName ?? root?.name ?? "Без названия"}
      </span>

      {source === "db" && (
        <span
          className={cn(badgeCls, "border-primary/30 bg-primary/5 text-primary")}
          title="Расписание открыто из базы или сохранено в ней (Файл → Открыть из базы / Сохранить как)"
        >
          <Database className="h-3 w-3" />
          в базе
        </span>
      )}
      {source === "local" && (
        <span
          className={cn(badgeCls, "border-border bg-card text-muted-foreground")}
          title="Локальный вариант из диалога «Варианты» (хранится в этом браузере)"
        >
          <HardDrive className="h-3 w-3" />
          локальный
        </span>
      )}
      {source === "none" && (
        <span
          className={cn(
            badgeCls,
            "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
          )}
          title="Расписание не сохранено как вариант — Файл → Сохранить как…"
        >
          не сохранён
        </span>
      )}

      <span className="hidden shrink-0 tabular-nums text-muted-foreground lg:inline">
        · {summary.employees}{" "}
        {plural(summary.employees, "сотрудник", "сотрудника", "сотрудников")} ·{" "}
        {summary.departments}{" "}
        {plural(
          summary.departments,
          "подразделение",
          "подразделения",
          "подразделений",
        )} · {summary.positions}{" "}
        {plural(summary.positions, "должность", "должности", "должностей")} ·{" "}
        {interactionsCount} {plural(interactionsCount, "связь", "связи", "связей")}
      </span>

      <span className="hidden shrink-0 tabular-nums text-muted-foreground md:inline lg:hidden">
        · {summary.employees}{" "}
        {plural(summary.employees, "сотр.", "сотр.", "сотр.")} · {summary.departments}{" "}
        {plural(summary.departments, "подр.", "подр.", "подр.")} · {interactionsCount}{" "}
        {plural(interactionsCount, "связь", "связи", "связей")}
      </span>

      <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-2">
        {isDirty ? (
          <>
            <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
            <span className="hidden text-amber-600 sm:inline dark:text-amber-400">
              есть несохранённые изменения
            </span>
            <span className="text-amber-600 sm:hidden dark:text-amber-400">
              изменения
            </span>
          </>
        ) : source === "none" ? (
          <span className="text-muted-foreground">не сохранено</span>
        ) : (
          <>
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span className="text-muted-foreground">сохранено</span>
          </>
        )}
      </span>
    </div>
  );
}
