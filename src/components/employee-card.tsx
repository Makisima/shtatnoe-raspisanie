"use client";

import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import { calcEmployeeFot, formatRub } from "@/lib/taxes";
import { getInteractionsForNode, getPath, findNode } from "@/lib/tree-utils";
import type { OrgNode, EmployeeStatus } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Trash2,
  Save,
  X,
  Coins,
  TrendingUp,
  PiggyBank,
  Calculator,
  UserX,
} from "lucide-react";
import { STATUS_LABELS, STATUS_COLORS, INTERACTION_LABELS } from "./org-helpers";
import { ColorPicker } from "./color-picker";
import { cn } from "@/lib/utils";

interface Props {
  node: OrgNode;
}

export function EmployeeCard({ node }: Props) {
  const nodes = useOrgStore((s) => s.nodes);
  const interactions = useOrgStore((s) => s.interactions);
  const updateEmployee = useOrgStore((s) => s.updateEmployee);
  const addCustomField = useOrgStore((s) => s.addCustomField);
  const updateCustomField = useOrgStore((s) => s.updateCustomField);
  const removeCustomField = useOrgStore((s) => s.removeCustomField);
  const removeNode = useOrgStore((s) => s.removeNode);
  const selectNode = useOrgStore((s) => s.selectNode);
  const addInteraction = useOrgStore((s) => s.addInteraction);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";
  const setNodeColor = useOrgStore((s) => s.setNodeColor);
  const taxParams = useOrgStore((s) => s.taxParams);

  const [editing, setEditing] = useState(false);
  const [newFieldKey, setNewFieldKey] = useState("");
  const [newFieldValue, setNewFieldValue] = useState("");
  const [showInteractions, setShowInteractions] = useState(false);
  const [newInteractionTarget, setNewInteractionTarget] = useState("");
  const [newInteractionKind, setNewInteractionKind] = useState<
    "functional" | "coordination" | "information" | "cooperation" | "custom"
  >("coordination");
  const [newInteractionNote, setNewInteractionNote] = useState("");

  // Оклад и надбавки берутся из должности (position-родителя)
  const position = useMemo(
    () =>
      node.parentId
        ? nodes.find(
            (n) => n.id === node.parentId && n.type === "position",
          )
        : undefined,
    [nodes, node.parentId],
  );

  const calc = useMemo(
    () =>
      calcEmployeeFot(
        position?.salary ?? 0,
        position?.allowances ?? 0,
        node.rate ?? 1,
        taxParams,
      ),
    [position?.salary, position?.allowances, node.rate, taxParams],
  );

  const path = useMemo(() => getPath(nodes, node.id), [nodes, node.id]);
  const nodeInteractions = useMemo(
    () => getInteractionsForNode(interactions, node.id),
    [interactions, node.id],
  );

  // кандидаты для нового взаимодействия (все, кроме текущего)
  const interactionCandidates = useMemo(
    () => nodes.filter((n) => n.id !== node.id && n.type !== "company"),
    [nodes, node.id],
  );

  const pathString = path
    .slice(0, -1)
    .map((p) => p.name)
    .join(" › ");

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <CardTitle className="text-xl truncate">
                {node.name}
              </CardTitle>
              <CardDescription className="mt-1">
                {node.position}
              </CardDescription>
              {pathString && (
                <div className="mt-2 text-xs text-muted-foreground">
                  {pathString}
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {node.status && (
                <Badge
                  variant="outline"
                  className={cn("text-xs", STATUS_COLORS[node.status])}
                >
                  {STATUS_LABELS[node.status]}
                </Badge>
              )}
              {!isViewMode && (
                <ColorPicker
                  color={node.color}
                  onChange={(c) => setNodeColor(node.id, c)}
                />
              )}
              {!isViewMode && (
                <Button
                  size="sm"
                  variant={editing ? "secondary" : "default"}
                  onClick={() => setEditing(!editing)}
                >
                  {editing ? (
                    <>
                      <X className="mr-1 h-3.5 w-3.5" /> Закрыть
                    </>
                  ) : (
                    "Редактировать"
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Editing form */}
      {editing && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Карточка сотрудника</CardTitle>
            <CardDescription>
              Поля сохраняются автоматически. Добавьте свои кастомные поля ниже.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ФИО">
                <Input
                  value={node.name}
                  onChange={(e) => updateEmployee(node.id, { name: e.target.value })}
                />
              </Field>
              <Field label="Должность (из штатного расписания)">
                <Input
                  value={position?.name ?? "—"}
                  readOnly
                  className="bg-muted/50"
                />
              </Field>
              <Field label="Оклад (из должности, ₽/мес)">
                <Input
                  type="number"
                  value={position?.salary ?? 0}
                  readOnly
                  className="bg-muted/50"
                />
              </Field>
              <Field label="Надбавки (из должности, ₽/мес)">
                <Input
                  type="number"
                  value={position?.allowances ?? 0}
                  readOnly
                  className="bg-muted/50"
                />
              </Field>
              <Field label="Ставка сотрудника">
                <Input
                  type="number"
                  step="0.05"
                  min="0"
                  max="2"
                  value={node.rate ?? 1}
                  onChange={(e) =>
                    updateEmployee(node.id, {
                      rate: Number(e.target.value) || 0,
                    })
                  }
                />
              </Field>
              <Field label="Статус">
                <Select
                  value={node.status ?? "active"}
                  onValueChange={(v) =>
                    updateEmployee(node.id, { status: v as EmployeeStatus })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(STATUS_LABELS) as EmployeeStatus[]).map((s) => (
                      <SelectItem key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
              <Button
                variant="outline"
                size="sm"
                className="border-amber-500 text-amber-700 hover:bg-amber-50"
                onClick={() => {
                  if (
                    confirm(
                      `Освободить ставку сотрудника «${node.name}»? На его месте появится вакансия.`,
                    )
                  ) {
                    useOrgStore.getState().removeEmployeeToVacancy(node.id);
                  }
                }}
              >
                <UserX className="mr-1 h-3.5 w-3.5" /> Уволить → вакансия
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  if (confirm(`Полностью удалить сотрудника «${node.name}»?`)) {
                    removeNode(node.id);
                  }
                }}
              >
                <Trash2 className="mr-1 h-3.5 w-3.5" /> Удалить сотрудника
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Money */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Coins className="h-4 w-4 text-primary" /> ФОТ и налоги
          </CardTitle>
          <CardDescription>
            Расчёт по ставке {(node.rate ?? 1).toFixed(2)}. Налоги 2025:
            НДФЛ 13%/15% свыше 5 млн ₽/год. Страховые взносы 30,2% до предельной
            базы.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="ФОТ в месяц"
              value={formatRub(calc.monthlyFot)}
              hint={`(оклад + надбавки) × ставка`}
              tone="primary"
            />
            <Stat
              label="ФОТ в год"
              value={formatRub(calc.annualFot)}
              hint={`× 12 месяцев`}
              tone="primary"
            />
            <Stat
              label="На руки / мес"
              value={formatRub(calc.netMonthly)}
              hint={`ФОТ − НДФЛ`}
              tone="emerald"
            />
            <Stat
              label="На руки / год"
              value={formatRub(calc.annualFot - calc.ndflAnnual)}
              hint={`ФОТ год − НДФЛ год`}
              tone="emerald"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <TaxBlock
              title="НДФЛ"
              icon={<Calculator className="h-4 w-4" />}
              rows={[
                { label: "В месяц (≈)", value: formatRub(calc.ndflMonthly) },
                { label: "В год", value: formatRub(calc.ndflAnnual) },
                {
                  label: "Ставка",
                  value:
                    calc.annualFot > taxParams.ndfl.threshold
                      ? "13% до 5 млн ₽ + 15% сверх"
                      : "13%",
                },
              ]}
            />
            <TaxBlock
              title="Страховые взносы работодателя"
              icon={<PiggyBank className="h-4 w-4" />}
              rows={[
                {
                  label: "ПФР (пенсионные)",
                  value: `${formatRub(calc.insuranceMonthly.pension)} / мес`,
                  hint: "22% до 2 759 000 ₽, 10% сверх",
                },
                {
                  label: "ФФОМС (медицинские)",
                  value: `${formatRub(calc.insuranceMonthly.medical)} / мес`,
                  hint: "5,1% без предела",
                },
                {
                  label: "ФСС (социальные)",
                  value: `${formatRub(calc.insuranceMonthly.social)} / мес`,
                  hint: "2,9% до 2 220 000 ₽",
                },
                {
                  label: "Травматизм (мин. класс)",
                  value: `${formatRub(calc.insuranceMonthly.injury)} / мес`,
                  hint: "0,2%",
                },
                {
                  label: "Итого взносов / мес",
                  value: formatRub(calc.insuranceMonthly.total),
                  bold: true,
                },
                {
                  label: "Итого взносов / год",
                  value: formatRub(calc.insuranceAnnual.total),
                  bold: true,
                },
              ]}
            />
          </div>

          <div className="rounded-md bg-muted/50 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                Совокупная стоимость сотрудника для компании (год)
              </span>
              <span className="font-semibold tabular-nums">
                {formatRub(calc.annualFot + calc.insuranceAnnual.total)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                Совокупная стоимость / месяц
              </span>
              <span className="font-semibold tabular-nums">
                {formatRub(calc.monthlyFot + calc.insuranceMonthly.total)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Custom fields */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Гибкие поля сотрудника
          </CardTitle>
          <CardDescription>
            Добавляйте любые собственные поля (например, «Табельный номер», «Дата
            приёма», «Город»).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {node.customFields && node.customFields.length > 0 ? (
            <div className="space-y-2">
              {node.customFields.map((cf) => (
                <div
                  key={cf.id}
                  className="grid grid-cols-[1fr_1.4fr_auto] items-center gap-2"
                >
                  <Input
                    value={cf.key}
                    onChange={(e) =>
                      updateCustomField(node.id, cf.id, { key: e.target.value })
                    }
                    placeholder="Название поля"
                    className="text-sm"
                  />
                  <Input
                    value={cf.value}
                    onChange={(e) =>
                      updateCustomField(node.id, cf.id, {
                        value: e.target.value,
                      })
                    }
                    placeholder="Значение"
                    className="text-sm"
                    readOnly={isViewMode}
                  />
                  {!isViewMode && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeCustomField(node.id, cf.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Кастомных полей пока нет.
            </p>
          )}
          {!isViewMode && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label className="text-xs">Новое поле — название</Label>
                <Input
                  value={newFieldKey}
                  onChange={(e) => setNewFieldKey(e.target.value)}
                  placeholder="Например: Табельный номер"
                  className="text-sm"
                />
              </div>
              <div className="flex-1">
                <Label className="text-xs">Значение</Label>
                <Input
                  value={newFieldValue}
                  onChange={(e) => setNewFieldValue(e.target.value)}
                  placeholder="Например: 000123"
                  className="text-sm"
                />
              </div>
              <Button
                size="sm"
                onClick={() => {
                  if (!newFieldKey.trim()) return;
                  addCustomField(node.id, newFieldKey, newFieldValue);
                  setNewFieldKey("");
                  setNewFieldValue("");
                }}
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> Добавить
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Interactions */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-primary" /> Связи
                взаимодействия
              </CardTitle>
              <CardDescription>
                Дополнительные неиерархические связи с другими узлами.
              </CardDescription>
            </div>
            {!isViewMode && (
              <Button
                size="sm"
                variant={showInteractions ? "secondary" : "default"}
                onClick={() => setShowInteractions(!showInteractions)}
              >
                {showInteractions ? "Закрыть" : "Добавить связь"}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {nodeInteractions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Связей не задано.
            </p>
          ) : (
            <div className="space-y-2">
              {nodeInteractions.map((i) => {
                const other = findNode(nodes, i.fromId === node.id ? i.toId : i.fromId);
                const isFrom = i.fromId === node.id;
                return (
                  <div
                    key={i.id}
                    className="flex items-start justify-between gap-2 rounded-md border p-2 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {INTERACTION_LABELS[i.kind]}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {isFrom ? "→" : "←"}
                        </span>
                        <span
                          className="cursor-pointer truncate font-medium hover:underline"
                          onClick={() => other && selectNode(other.id)}
                        >
                          {other?.name ?? "—"}
                        </span>
                      </div>
                      {i.note && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {i.note}
                        </p>
                      )}
                    </div>
                    {!isViewMode && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          useOrgStore.getState().removeInteraction(i.id)
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {showInteractions && (
            <div className="space-y-3 rounded-md border bg-muted/30 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">Узел (с кем связь)</Label>
                  <Select
                    value={newInteractionTarget}
                    onValueChange={setNewInteractionTarget}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Выберите узел…" />
                    </SelectTrigger>
                    <SelectContent>
                      {interactionCandidates.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                          {c.position ? ` — ${c.position}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Тип связи</Label>
                  <Select
                    value={newInteractionKind}
                    onValueChange={(v) =>
                      setNewInteractionKind(v as typeof newInteractionKind)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="functional">
                        Функциональное подчинение
                      </SelectItem>
                      <SelectItem value="coordination">Согласование</SelectItem>
                      <SelectItem value="information">Информирование</SelectItem>
                      <SelectItem value="cooperation">Сотрудничество</SelectItem>
                      <SelectItem value="custom">Связь (прочее)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="text-xs">Комментарий</Label>
                <Textarea
                  value={newInteractionNote}
                  onChange={(e) => setNewInteractionNote(e.target.value)}
                  placeholder="Например: «Согласование приёма/увольнения работников вредных производств»"
                  rows={2}
                  className="text-sm"
                />
              </div>
              <Button
                size="sm"
                onClick={() => {
                  if (!newInteractionTarget) return;
                  addInteraction(
                    node.id,
                    newInteractionTarget,
                    newInteractionKind,
                    newInteractionNote,
                  );
                  setShowInteractions(false);
                  setNewInteractionTarget("");
                  setNewInteractionNote("");
                }}
              >
                <Save className="mr-1 h-3.5 w-3.5" /> Создать связь
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "primary" | "emerald";
}) {
  const toneClass =
    tone === "primary"
      ? "border-primary/30 bg-primary/5"
      : tone === "emerald"
        ? "border-emerald-500/30 bg-emerald-500/5"
        : "border-border bg-card";
  return (
    <div className={cn("min-w-0 overflow-hidden rounded-md border p-3", toneClass)}>
      <div className="truncate text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate text-base font-bold tabular-nums sm:text-lg">{value}</div>
      {hint && (
        <div className="mt-0.5 truncate text-[10px] text-muted-foreground">{hint}</div>
      )}
    </div>
  );
}

function TaxBlock({
  title,
  icon,
  rows,
}: {
  title: string;
  icon: React.ReactNode;
  rows: {
    label: string;
    value: string;
    hint?: string;
    bold?: boolean;
  }[];
}) {
  return (
    <div className="rounded-md border bg-card p-3">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        {icon} {title}
      </div>
      <div className="space-y-1.5">
        {rows.map((r, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-2 text-sm"
          >
            <div>
              <span className={cn(r.bold && "font-medium")}>{r.label}</span>
              {r.hint && (
                <div className="text-[10px] text-muted-foreground">{r.hint}</div>
              )}
            </div>
            <span
              className={cn(
                "tabular-nums",
                r.bold && "font-semibold text-primary",
              )}
            >
              {r.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
