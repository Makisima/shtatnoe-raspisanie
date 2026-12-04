"use client";

import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import {
  getChildren,
  getPath,
} from "@/lib/tree-utils";
import { formatRub } from "@/lib/taxes";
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
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Trash2,
  UserCog,
  Briefcase,
  UserX,
  Pencil,
  Save,
  X,
} from "lucide-react";
import { ColorPicker } from "./color-picker";
import { cn } from "@/lib/utils";
import type { OrgNode } from "@/lib/types";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PositionInstruction } from "./position-instruction";

interface Props {
  node: OrgNode;
}

import type { OrgNode } from "@/lib/types";

export function PositionCard({ node }: Props) {
  const nodes = useOrgStore((s) => s.nodes);
  const selectNode = useOrgStore((s) => s.selectNode);
  const updatePosition = useOrgStore((s) => s.updatePosition);
  const removeNode = useOrgStore((s) => s.removeNode);
  const addEmployee = useOrgStore((s) => s.addEmployee);
  const removeEmployeeToVacancy = useOrgStore((s) => s.removeEmployeeToVacancy);
  const fillVacancy = useOrgStore((s) => s.fillVacancy);
  const setNodeColor = useOrgStore((s) => s.setNodeColor);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [editing, setEditing] = useState(false);
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [showFillVacancy, setShowFillVacancy] = useState<string | null>(null);
  const [newEmp, setNewEmp] = useState({ name: "", rate: 1 });
  const [fillEmp, setFillEmp] = useState({ name: "", rate: 1 });

  // Форма редактирования должности
  const [draft, setDraft] = useState({
    name: node.name,
    plannedRate: node.plannedRate ?? 1,
    salary: node.salary ?? 0,
    allowances: node.allowances ?? 0,
  });

  const path = useMemo(() => getPath(nodes, node.id), [nodes, node.id]);

  const employees = useMemo(
    () =>
      getChildren(nodes, node.id).filter((n) => n.type === "employee"),
    [nodes, node.id],
  );

  const realEmployees = employees.filter((e) => !e.isVacancy);
  const vacancies = employees.filter((e) => e.isVacancy);

  const plannedRate = node.plannedRate ?? 0;
  const occupiedRate = realEmployees.reduce((s, e) => s + (e.rate ?? 0), 0);
  const vacantRate = vacancies.reduce((s, v) => s + (v.rate ?? 0), 0);
  const fotPerFullRate =
    (node.salary ?? 0) + (node.allowances ?? 0);
  const plannedMonthlyFot = fotPerFullRate * plannedRate;
  const occupiedMonthlyFot = fotPerFullRate * occupiedRate;

  const handleSavePosition = () => {
    updatePosition(node.id, {
      name: draft.name.trim() || node.name,
      plannedRate: Number(draft.plannedRate) || 0,
      salary: Number(draft.salary) || 0,
      allowances: Number(draft.allowances) || 0,
    });
    setEditing(false);
  };

  const handleAddEmployee = () => {
    if (!newEmp.name.trim()) return;
    addEmployee(node.id, {
      name: newEmp.name,
      rate: Number(newEmp.rate) || 1,
    });
    setNewEmp({ name: "", rate: 1 });
    setShowAddEmp(false);
  };

  const handleFillVacancy = (vacancyId: string) => {
    if (!fillEmp.name.trim()) return;
    fillVacancy(vacancyId, {
      name: fillEmp.name,
      rate: Number(fillEmp.rate) || undefined,
    });
    setFillEmp({ name: "", rate: 1 });
    setShowFillVacancy(null);
  };

  const pathString = path
    .slice(0, -1)
    .map((p) => p.name)
    .join(" › ");

  const [posTab, setPosTab] = useState<"main" | "instruction">("main");

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <Tabs value={posTab} onValueChange={(v) => setPosTab(v as "main" | "instruction")}>
        <TabsList className="h-9">
          <TabsTrigger value="main" className="text-xs">
            Должность
          </TabsTrigger>
          <TabsTrigger value="instruction" className="text-xs">
            Должностная инструкция
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {posTab === "instruction" ? (
        <PositionInstruction node={node} />
      ) : (
        <>
      {/* Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-primary" />
                {editing ? (
                  <Input
                    value={draft.name}
                    onChange={(e) =>
                      setDraft({ ...draft, name: e.target.value })
                    }
                    className="text-xl font-semibold h-9"
                  />
                ) : (
                  <CardTitle className="text-xl truncate">{node.name}</CardTitle>
                )}
              </div>
              <CardDescription>
                Должность в штатном расписании
                {pathString && ` · ${pathString}`}
              </CardDescription>
            </div>
            <div className="flex shrink-0 gap-2">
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
                  onClick={() => {
                    if (editing) {
                      handleSavePosition();
                    } else {
                      setDraft({
                        name: node.name,
                        plannedRate: node.plannedRate ?? 1,
                        salary: node.salary ?? 0,
                        allowances: node.allowances ?? 0,
                      });
                      setEditing(true);
                    }
                  }}
                >
                  {editing ? (
                    <>
                      <Save className="mr-1 h-3.5 w-3.5" /> Сохранить
                    </>
                  ) : (
                    <>
                      <Pencil className="mr-1 h-3.5 w-3.5" /> Редактировать
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {/* Поля должности */}
          {editing ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label className="text-xs">Количество штатных единиц</Label>
                <Input
                  type="number"
                  step="0.05"
                  value={draft.plannedRate}
                  onChange={(e) =>
                    setDraft({ ...draft, plannedRate: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label className="text-xs">Оклад (полная ставка, ₽/мес)</Label>
                <Input
                  type="number"
                  value={draft.salary}
                  onChange={(e) =>
                    setDraft({ ...draft, salary: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label className="text-xs">Надбавки (₽/мес)</Label>
                <Input
                  type="number"
                  value={draft.allowances}
                  onChange={(e) =>
                    setDraft({ ...draft, allowances: Number(e.target.value) })
                  }
                />
              </div>
              <div className="flex items-end gap-2">
                <Button size="sm" onClick={handleSavePosition}>
                  <Save className="mr-1 h-3.5 w-3.5" /> Сохранить
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditing(false)}
                >
                  <X className="mr-1 h-3.5 w-3.5" /> Отмена
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label="Штатных единиц"
                value={plannedRate.toFixed(2)}
                hint={`Занято: ${occupiedRate.toFixed(2)} · Вакансий: ${vacantRate.toFixed(2)}`}
              />
              <Stat
                label="Оклад (полная ставка)"
                value={formatRub(node.salary ?? 0)}
                hint="₽/мес"
                tone="primary"
              />
              <Stat
                label="Надбавки"
                value={formatRub(node.allowances ?? 0)}
                hint="₽/мес"
              />
              <Stat
                label="ФОТ плановый / мес"
                value={formatRub(plannedMonthlyFot)}
                hint={`Фактически: ${formatRub(occupiedMonthlyFot)}`}
                tone="emerald"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Сотрудники на этой должности */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Сотрудники на этой должности
              </CardTitle>
              <CardDescription>
                {realEmployees.length} сотрудников · {vacancies.length} вакансий
              </CardDescription>
            </div>
            {!isViewMode && (
              <Button size="sm" onClick={() => setShowAddEmp(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Сотрудника
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {showAddEmp && (
            <div className="mb-3 rounded-md border border-primary/40 bg-primary/5 p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Label className="text-xs">ФИО сотрудника</Label>
                  <Input
                    autoFocus
                    value={newEmp.name}
                    onChange={(e) =>
                      setNewEmp({ ...newEmp, name: e.target.value })
                    }
                    placeholder="Иванов Иван Иванович"
                  />
                </div>
                <div>
                  <Label className="text-xs">Ставка</Label>
                  <Input
                    type="number"
                    step="0.05"
                    value={newEmp.rate}
                    onChange={(e) =>
                      setNewEmp({ ...newEmp, rate: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                <Button size="sm" onClick={handleAddEmployee}>
                  Добавить
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowAddEmp(false)}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}

          {employees.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              На этой должности нет сотрудников.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ФИО / Вакансия</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Ставка</TableHead>
                    <TableHead className="text-right">ФОТ/мес</TableHead>
                    {!isViewMode && <TableHead></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.map((emp) => {
                    const fot =
                      ((node.salary ?? 0) + (node.allowances ?? 0)) *
                      (emp.rate ?? 0);
                    return (
                      <TableRow
                        key={emp.id}
                        className={cn(
                          "cursor-pointer hover:bg-muted/40",
                          emp.isVacancy && "bg-amber-50/50 dark:bg-amber-950/10",
                        )}
                        onClick={() => selectNode(emp.id)}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {emp.isVacancy ? (
                              <UserX className="h-4 w-4 text-amber-600" />
                            ) : (
                              <UserCog className="h-4 w-4 text-muted-foreground" />
                            )}
                            <span className="truncate">{emp.name}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {emp.isVacancy ? (
                            <Badge
                              variant="outline"
                              className="border-amber-500 text-amber-700"
                            >
                              Вакансия
                            </Badge>
                          ) : (
                            <Badge variant="outline">
                              {emp.status === "active"
                                ? "Работает"
                                : emp.status === "maternity"
                                  ? "Декрет"
                                  : emp.status === "parental_leave"
                                    ? "ОУР"
                                    : emp.status === "internal_plurality"
                                      ? "Вн. совм."
                                      : emp.status === "external_plurality"
                                        ? "Совм."
                                        : "Работает"}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {(emp.rate ?? 0).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {emp.isVacancy ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            formatRub(fot)
                          )}
                        </TableCell>
                        {!isViewMode && (
                          <TableCell>
                            <div className="flex gap-1">
                              {emp.isVacancy ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShowFillVacancy(emp.id);
                                    setFillEmp({
                                      name: "",
                                      rate: emp.rate ?? 1,
                                    });
                                  }}
                                >
                                  <UserCog className="mr-1 h-3 w-3" /> Заполнить
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs text-amber-700"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (
                                      confirm(
                                        `Освободить ставку сотрудника «${emp.name}»? На его месте появится вакансия.`,
                                      )
                                    ) {
                                      removeEmployeeToVacancy(emp.id);
                                    }
                                  }}
                                  title="Уволить → вакансия"
                                >
                                  <UserX className="mr-1 h-3 w-3" /> В вакансию
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-destructive"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (
                                    confirm(
                                      `Полностью удалить «${emp.name}»?`,
                                    )
                                  ) {
                                    removeNode(emp.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Форма заполнения вакансии */}
          {showFillVacancy && (
            <div className="mt-3 rounded-md border border-primary/40 bg-primary/5 p-3">
              <div className="mb-2 text-sm font-medium">
                Заполнить вакансию сотрудником
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Label className="text-xs">ФИО сотрудника</Label>
                  <Input
                    autoFocus
                    value={fillEmp.name}
                    onChange={(e) =>
                      setFillEmp({ ...fillEmp, name: e.target.value })
                    }
                    placeholder="Иванов Иван Иванович"
                  />
                </div>
                <div>
                  <Label className="text-xs">Ставка</Label>
                  <Input
                    type="number"
                    step="0.05"
                    value={fillEmp.rate}
                    onChange={(e) =>
                      setFillEmp({ ...fillEmp, rate: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleFillVacancy(showFillVacancy)}
                >
                  Заполнить
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowFillVacancy(null)}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Удаление должности */}
      {!isViewMode && (
        <Card className="border-destructive/30">
          <CardContent className="flex items-center justify-between pt-4">
            <p className="text-sm text-muted-foreground">
              Удалить должность со всеми сотрудниками и вакансиями.
            </p>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (
                  confirm(
                    `Удалить должность «${node.name}» со всеми сотрудниками?`,
                  )
                ) {
                  removeNode(node.id);
                }
              }}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Удалить должность
            </Button>
          </CardContent>
        </Card>
      )}
        </>
      )}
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
      <div className="mt-0.5 truncate text-base font-bold tabular-nums sm:text-lg">
        {value}
      </div>
      {hint && (
        <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
          {hint}
        </div>
      )}
    </div>
  );
}
