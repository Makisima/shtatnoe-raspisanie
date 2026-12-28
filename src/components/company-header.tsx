"use client";
import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import { rollupNode, getChildren } from "@/lib/tree-utils";
import { formatRub, formatRubShort } from "@/lib/taxes";
import {
  Building2,
  Users,
  Coins,
  TrendingUp,
  PiggyBank,
  Calculator,
  Settings,
  Percent,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ViewModeToggle } from "./view-mode-toggle";
import { FileMenu } from "./file-menu";
import { SettingsDialog } from "./settings-dialog";
import { TaxSettingsDialog } from "./tax-settings-dialog";
import { InstructionsListDialog } from "./instructions-list-dialog";
import { cn } from "@/lib/utils";

export function CompanyHeader() {
  const nodes = useOrgStore((s) => s.nodes);
  const interactions = useOrgStore((s) => s.interactions);
  const currentVariant = useOrgStore((s) =>
    s.savedVariants.find((v) => v.id === s.currentVariantId),
  );
  // Название активного варианта из базы (заполняется меню «Файл» при открытии/сохранении)
  const activeVariantName = useOrgStore((s) => s.activeVariantName);
  const isDirty = useOrgStore((s) => s.isDirty);
  const taxParams = useOrgStore((s) => s.taxParams);
  const [showSettings, setShowSettings] = useState(false);
  const [showTaxSettings, setShowTaxSettings] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  const root = nodes.find((n) => n.type === "company");
  const rollup = useMemo(
    () => (root ? rollupNode(nodes, root.id, taxParams) : null),
    [nodes, root, taxParams],
  );

  const topDepartments = useMemo(() => {
    if (!root) return [];
    const directDepts = getChildren(nodes, root.id).filter(
      (n) => n.type === "department",
    );
    return directDepts
      .map((d) => ({ node: d, rollup: rollupNode(nodes, d.id, taxParams) }))
      .sort((a, b) => b.rollup.monthlyFot - a.rollup.monthlyFot)
      .slice(0, 3);
  }, [nodes, root, taxParams]);

  // Панель кнопок шапки — одна на оба варианта шапки (полная и пустая),
  // чтобы меню «Файл», «Налоги», «Инструкции» и «Настройки» были доступны
  // всегда, даже когда структура ещё пуста.
  const headerButtons = (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
      <FileMenu />
      <Button
        size="sm"
        variant="outline"
        onClick={() => setShowTaxSettings(true)}
        className="h-8 px-2 sm:px-3"
        title="Налоги и выплаты — ставки НДФЛ, страховых взносов, предельные базы"
      >
        <Percent className="h-3.5 w-3.5" />
        <span className="hidden md:inline">Налоги и выплаты</span>
        <span className="hidden sm:inline md:hidden">Налоги</span>
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setShowInstructions(true)}
        className="h-8 px-2 sm:px-3"
        title="Должностные инструкции — список всех должностей"
      >
        <BookOpen className="h-3.5 w-3.5" />
        <span className="hidden md:inline">Должностные инструкции</span>
        <span className="hidden sm:inline md:hidden">Инструкции</span>
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setShowSettings(true)}
        className="h-8 px-2 sm:px-3"
        title="Настройки"
      >
        <Settings className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Настройки</span>
      </Button>
      <ViewModeToggle />
    </div>
  );

  // Структура пуста: шапка со статистикой не имеет смысла, но меню и кнопки
  // должны оставаться доступными — иначе при пустой базе возникает замкнутый
  // круг: нет дерева → нет меню → нечем открыть расписание из базы или файла.
  // Рисуем шапку с заголовком-заглушкой и полной панелью кнопок.
  if (!root || !rollup) {
    return (
      <div className="border-b bg-card">
        <div className="flex flex-col gap-2 px-3 py-2 sm:px-4 sm:py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 sm:h-10 sm:w-10">
              <Building2 className="h-4 w-4 text-primary sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold leading-tight sm:text-lg">
                Штатное расписание + ФОТ
              </h1>
              <p className="truncate text-[11px] text-muted-foreground sm:text-xs">
                Структура пуста — откройте расписание из базы или из файла через
                меню «Файл»
              </p>
            </div>
          </div>
          {headerButtons}
        </div>
        <SettingsDialog open={showSettings} onOpenChange={setShowSettings} />
        <TaxSettingsDialog
          open={showTaxSettings}
          onOpenChange={setShowTaxSettings}
        />
        <InstructionsListDialog
          open={showInstructions}
          onOpenChange={setShowInstructions}
        />
      </div>
    );
  }

  return (
    <div className="border-b bg-card">
      <div className="flex flex-col gap-2 px-3 py-2 sm:px-4 sm:py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 sm:h-10 sm:w-10">
            <Building2 className="h-4 w-4 text-primary sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold leading-tight sm:text-lg">
              {root.name}
            </h1>
            <p className="truncate text-[11px] text-muted-foreground sm:text-xs">
              {currentVariant || activeVariantName ? (
                <>
                  <span className="font-medium text-foreground">
                    {currentVariant?.name ?? activeVariantName}
                  </span>
                  {isDirty && (
                    <span className="ml-1 text-amber-600 dark:text-amber-400">
                      · есть изменения
                    </span>
                  )}
                  {" · "}
                </>
              ) : isDirty ? (
                <>
                  <span className="text-amber-600 dark:text-amber-400">
                    несохранённое состояние
                  </span>
                  {" · "}
                </>
              ) : null}
              {rollup.headcount} сотрудников · {rollup.totalRate.toFixed(2)} ставок ·{" "}
              {interactions.length} связей
            </p>
          </div>
        </div>
        {headerButtons}
      </div>

      <div className="grid grid-cols-2 gap-1.5 px-3 pb-2 sm:grid-cols-3 sm:gap-2 sm:px-4 sm:pb-3 lg:grid-cols-6">
        <HeaderStat
          icon={<Users className="h-3.5 w-3.5" />}
          label="Сотрудников"
          value={`${rollup.headcount}`}
          sub={`ставок: ${rollup.totalRate.toFixed(2)}`}
        />
        <HeaderStat
          icon={<Coins className="h-3.5 w-3.5" />}
          label="ФОТ / мес"
          value={formatRubShort(rollup.monthlyFot)}
          sub={formatRub(rollup.monthlyFot)}
          tone="primary"
        />
        <HeaderStat
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="ФОТ / год"
          value={formatRubShort(rollup.annualFot)}
          sub={formatRub(rollup.annualFot)}
          tone="primary"
        />
        <HeaderStat
          icon={<PiggyBank className="h-3.5 w-3.5" />}
          label="Страх. взносы / год"
          value={formatRubShort(rollup.insuranceAnnual.total)}
          sub={`ПФР ${formatRubShort(
            rollup.insuranceAnnual.pension,
          )} · ФФОМС ${formatRubShort(
            rollup.insuranceAnnual.medical,
          )} · ФСС ${formatRubShort(rollup.insuranceAnnual.social)}`}
          tone="amber"
        />
        <HeaderStat
          icon={<Calculator className="h-3.5 w-3.5" />}
          label="НДФЛ / год"
          value={formatRubShort(rollup.ndflAnnual)}
          sub="прогрессивная шкала 13/15%"
        />
        <HeaderStat
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="Стоимость / год"
          value={formatRubShort(
            rollup.annualFot + rollup.insuranceAnnual.total,
          )}
          sub="ФОТ + страховые взносы"
          tone="emerald"
        />
      </div>

      {topDepartments.length > 0 && (
        <div className="border-t bg-muted/20 px-3 py-1.5 sm:px-4 sm:py-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs">
            <span className="font-medium text-muted-foreground">
              Топ-3 по ФОТ/мес:
            </span>
            {topDepartments.map(({ node, rollup: r }) => (
              <span key={node.id} className="tabular-nums">
                <button
                  onClick={() => useOrgStore.getState().selectNode(node.id)}
                  className="font-medium text-foreground hover:underline"
                >
                  {node.name}
                </button>
                <span className="ml-1 text-muted-foreground">
                  {formatRubShort(r.monthlyFot)} ({r.headcount} чел.)
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      <SettingsDialog open={showSettings} onOpenChange={setShowSettings} />
      <TaxSettingsDialog
        open={showTaxSettings}
        onOpenChange={setShowTaxSettings}
      />
      <InstructionsListDialog
        open={showInstructions}
        onOpenChange={setShowInstructions}
      />
    </div>
  );
}

function HeaderStat({
  icon,
  label,
  value,
  sub,
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "primary" | "amber" | "emerald";
}) {
  const toneClass =
    tone === "primary"
      ? "border-primary/30 bg-primary/5"
      : tone === "amber"
        ? "border-amber-500/30 bg-amber-500/5"
        : tone === "emerald"
          ? "border-emerald-500/30 bg-emerald-500/5"
          : "border-border bg-card";

  return (
    <div className={cn("min-w-0 overflow-hidden rounded-md border p-2 sm:p-2.5", toneClass)}>
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-0.5 truncate text-sm font-bold tabular-nums leading-tight sm:text-base">
        {value}
      </div>
      {sub && (
        <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
          {sub}
        </div>
      )}
    </div>
  );
}