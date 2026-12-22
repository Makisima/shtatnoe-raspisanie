"use client";

import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import {
  getChildren,
  getDescendants,
  getEmployeesInSubtree,
  rollupNode,
  getPath,
  findNode,
  getInteractionsForNode,
} from "@/lib/tree-utils";
import { formatRub, formatRubShort } from "@/lib/taxes";
import type { OrgNode } from "@/lib/types";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { DepartmentCharter } from "./department-charter";
import { DepartmentLinkSection } from "./department-link-section";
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
  Users,
  Layers,
  Factory,
  Building2,
  Coins,
  TrendingUp,
  ChevronRight,
  Briefcase,
  UserCog,
  UserX,
  Save,
  X,
  Pencil,
} from "lucide-react";
import { renderNodeIcon, INTERACTION_LABELS } from "./org-helpers";
import { ColorPicker } from "./color-picker";
import { cn } from "@/lib/utils";

interface Props {
  node: OrgNode;
}

export function DepartmentCard({ node }: Props) {
  const nodes = useOrgStore((s) => s.nodes);
  const interactions = useOrgStore((s) => s.interactions);
  const selectNode = useOrgStore((s) => s.selectNode);
  const addDepartment = useOrgStore((s) => s.addDepartment);
  const addPosition = useOrgStore((s) => s.addPosition);
  const addEmployee = useOrgStore((s) => s.addEmployee);
  const removeEmployeeToVacancy = useOrgStore((s) => s.removeEmployeeToVacancy);
  const fillVacancy = useOrgStore((s) => s.fillVacancy);
  const updateDepartment = useOrgStore((s) => s.updateDepartment);
  const updatePosition = useOrgStore((s) => s.updatePosition);
  const removeNode = useOrgStore((s) => s.removeNode);
  const toggleExpand = useOrgStore((s) => s.toggleExpand);
  const expandedIds = useOrgStore((s) => s.expandedIds);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";
  const setNodeColor = useOrgStore((s) => s.setNodeColor);
  const taxParams = useOrgStore((s) => s.taxParams);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(node.name);
  const [showAddDept, setShowAddDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");
  const [showAddPosition, setShowAddPosition] = useState(false);
  const [newPosition, setNewPosition] = useState({
    name: "",
    plannedRate: 1,
    salary: 80000,
    allowances: 0,
  });
  const [showEmpTargetId, setShowEmpTargetId] = useState<string | null>(null);
  const [newEmp, setNewEmp] = useState({
    name: "",
    rate: 1,
  });
  const [showFillVacancy, setShowFillVacancy] = useState<string | null>(null);
  const [fillEmp, setFillEmp] = useState({ name: "", rate: 1 });
  const [editingPositionId, setEditingPositionId] = useState<string | null>(null);
  const [positionDraft, setPositionDraft] = useState({
    name: "",
    plannedRate: 1,
    salary: 0,
    allowances: 0,
  });

  const rollup = useMemo(
    () => rollupNode(nodes, node.id, taxParams),
    [nodes, node.id, taxParams],
  );
  const path = useMemo(() => getPath(nodes, node.id), [nodes, node.id]);
  const directChildren = useMemo(
    () => getChildren(nodes, node.id),
    [nodes, node.id],
  );
  const subDepts = directChildren.filter((n) => n.type === "department");
  const positions = directChildren.filter((n) => n.type === "position");
  const directEmployees = directChildren.filter((n) => n.type === "employee");
  const allEmployeesInSubtree = useMemo(
    () => getEmployeesInSubtree(nodes, node.id),
    [nodes, node.id],
  );
  const descendants = useMemo(
    () => getDescendants(nodes, node.id),
    [nodes, node.id],
  );

  const nodeInteractions = useMemo(
    () => getInteractionsForNode(interactions, node.id),
    [interactions, node.id],
  );

  const isCompany = node.type === "company";
  const isExpanded = expandedIds.includes(node.id);

  const pathString = path
    .slice(0, -1)
    .map((p) => p.name)
    .join(" › ");

  // подытог по каждому прямому дочернему подразделению
  const subDeptRollups = useMemo(
    () =>
      subDepts.map((sd) => ({
        node: sd,
        rollup: rollupNode(nodes, sd.id, taxParams),
      })),
    [nodes, subDepts, taxParams],
  );

  const handleAddDept = () => {
    if (!newDeptName.trim()) return;
    addDepartment(node.id, newDeptName);
    setNewDeptName("");
    setShowAddDept(false);
    if (!isExpanded) toggleExpand(node.id);
  };

  const handleAddPosition = () => {
    if (!newPosition.name.trim()) return;
    addPosition(node.id, newPosition);
    setNewPosition({
      name: "",
      plannedRate: 1,
      salary: 80000,
      allowances: 0,
    });
    setShowAddPosition(false);
  };

  const handleAddEmpToPosition = (positionId: string) => {
    if (!newEmp.name.trim()) return;
    addEmployee(positionId, {
      name: newEmp.name,
      rate: Number(newEmp.rate) || 1,
    });
    setNewEmp({ name: "", rate: 1 });
    setShowEmpTargetId(null);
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

  const handleEditPosition = (pos: OrgNode) => {
    setPositionDraft({
      name: pos.name,
      plannedRate: pos.plannedRate ?? 1,
      salary: pos.salary ?? 0,
      allowances: pos.allowances ?? 0,
    });
    setEditingPositionId(pos.id);
  };

  const handleSavePosition = () => {
    if (!editingPositionId) return;
    updatePosition(editingPositionId, {
      name: positionDraft.name.trim(),
      plannedRate: Number(positionDraft.plannedRate) || 0,
      salary: Number(positionDraft.salary) || 0,
      allowances: Number(positionDraft.allowances) || 0,
    });
    setEditingPositionId(null);
  };

  // общая средняя ЗП на 1 ставку
  const avgFot = rollup.totalRate > 0 ? rollup.monthlyFot / rollup.totalRate : 0;

  const [deptTab, setDeptTab] = useState<"main" | "charter">("main");

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <Tabs value={deptTab} onValueChange={(v) => setDeptTab(v as "main" | "charter")}>
        <TabsList className="h-9">
          <TabsTrigger value="main" className="text-xs">
            Карточка
          </TabsTrigger>
          <TabsTrigger value="charter" className="text-xs">
            Положение об отделе
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {deptTab === "charter" ? (
        <DepartmentCharter node={node} />
      ) : (
        <>
      {/* Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                {isCompany ? (
                  <Building2 className="h-5 w-5 text-primary" />
                ) : (
                  <Layers className="h-5 w-5 text-primary" />
                )}
                {editingName ? (
                  <div className="flex flex-1 items-center gap-2">
                    <Input
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="text-xl font-semibold h-9"
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (nameDraft.trim()) {
                          updateDepartment(node.id, { name: nameDraft.trim() });
                        }
                        setEditingName(false);
                      }}
                    >
                      OK
                    </Button>
                  </div>
                ) : (
                  <CardTitle
                    className={
                      isCompany ? "text-2xl truncate" : "text-xl truncate"
                    }
                  >
                    {node.name}
                  </CardTitle>
                )}
              </div>
              <CardDescription>
                {isCompany
                  ? "Корневая организация — все показатели считаются по всему дереву."
                  : `Подразделение${pathString ? " · " + pathString : ""}`}
              </CardDescription>
            </div>
            <div className="flex shrink-0 gap-2">
              {!isViewMode && (
                <ColorPicker
                  color={node.color}
                  onChange={(c) => setNodeColor(node.id, c)}
                />
              )}
              {!isCompany && !isViewMode && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingName(!editingName)}
                >
                  Переименовать
                </Button>
              )}
              {!isViewMode && (
                <>
                  <Button size="sm" variant="outline" onClick={() => setShowAddDept(true)}>
                    <Plus className="mr-1 h-3.5 w-3.5" /> Подразделение
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowAddPosition(true)}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Должность
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
        <DepartmentLinkSection node={node} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <BigStat
              icon={<Users className="h-4 w-4" />}
              label="Сотрудников"
              value={`${rollup.headcount}`}
              hint={`Сумма ставок: ${rollup.totalRate.toFixed(2)}`}
            />
            <BigStat
              icon={<Coins className="h-4 w-4" />}
              label="ФОТ в месяц"
              value={formatRub(rollup.monthlyFot)}
              hint={`${formatRubShort(rollup.monthlyFot)}`}
              tone="primary"
            />
            <BigStat
              icon={<TrendingUp className="h-4 w-4" />}
              label="ФОТ в год"
              value={formatRub(rollup.annualFot)}
              hint={`${formatRubShort(rollup.annualFot)}`}
              tone="primary"
            />
            <BigStat
              icon={<Factory className="h-4 w-4" />}
              label="Страх. взносы / год"
              value={formatRub(rollup.insuranceAnnual.total)}
              hint={`≈ ${formatRubShort(rollup.insuranceAnnual.total)}`}
              tone="amber"
            />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <MiniStat
              label="НДФЛ (год, все сотрудники)"
              value={formatRub(rollup.ndflAnnual)}
            />
            <MiniStat
              label="Средняя ЗП на 1 ставку (мес)"
              value={formatRub(avgFot)}
            />
            <MiniStat
              label="Стоимость для компании / год"
              value={formatRub(rollup.annualFot + rollup.insuranceAnnual.total)}
              tone="primary"
            />
          </div>
        </CardContent>
      </Card>

      {/* Add department */}
      {showAddDept && (
        <Card className="border-primary/40">
          <CardContent className="space-y-3 pt-4">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Label className="text-xs">Название подразделения</Label>
                <Input
                  autoFocus
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="Например: Отдел маркетинга"
                  onKeyDown={(e) => e.key === "Enter" && handleAddDept()}
                />
              </div>
              <Button size="sm" onClick={handleAddDept}>
                Добавить
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowAddDept(false)}
              >
                Отмена
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add employee */}
      {/* Форма добавления должности */}
      {showAddPosition && (
        <Card className="border-primary/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Новая должность в штатном расписании</CardTitle>
            <CardDescription>
              Должность создаётся с указанным количеством штатных единиц и оклада.
              Сразу после создания появится вакансия, которую можно заполнить сотрудником.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <Label className="text-xs">Название должности</Label>
                <Input
                  autoFocus
                  value={newPosition.name}
                  onChange={(e) =>
                    setNewPosition({ ...newPosition, name: e.target.value })
                  }
                  placeholder="Например: Инженер-конструктор"
                />
              </div>
              <div>
                <Label className="text-xs">Штатных единиц</Label>
                <Input
                  type="number"
                  step="0.05"
                  value={newPosition.plannedRate}
                  onChange={(e) =>
                    setNewPosition({
                      ...newPosition,
                      plannedRate: Number(e.target.value) || 1,
                    })
                  }
                />
              </div>
              <div>
                <Label className="text-xs">Оклад (₽/мес)</Label>
                <Input
                  type="number"
                  value={newPosition.salary}
                  onChange={(e) =>
                    setNewPosition({
                      ...newPosition,
                      salary: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <Label className="text-xs">Надбавки (₽/мес)</Label>
                <Input
                  type="number"
                  value={newPosition.allowances}
                  onChange={(e) =>
                    setNewPosition({
                      ...newPosition,
                      allowances: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleAddPosition}>
                Создать должность
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowAddPosition(false)}
              >
                Отмена
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Subdepartments rollup */}
      {subDeptRollups.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Подчинённые подразделения
            </CardTitle>
            <CardDescription>
              Roll-up ФОТ по каждому прямому подразделению (рекурсивно).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Подразделение</TableHead>
                    <TableHead className="text-right">Сотрудников</TableHead>
                    <TableHead className="text-right">Ставок</TableHead>
                    <TableHead className="text-right">ФОТ/мес</TableHead>
                    <TableHead className="text-right">ФОТ/год</TableHead>
                    <TableHead className="text-right">Взносы/год</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subDeptRollups.map(({ node: sd, rollup: r }) => {
                    const sdIcon = renderNodeIcon(sd);
                    return (
                      <TableRow
                        key={sd.id}
                        className="cursor-pointer hover:bg-muted/40"
                        onClick={() => selectNode(sd.id)}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {sdIcon}
                            <span className="truncate">{sd.name}</span>
                            <ChevronRight className="h-3 w-3 text-muted-foreground" />
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.headcount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.totalRate.toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatRub(r.monthlyFot)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatRub(r.annualFot)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatRub(r.insuranceAnnual.total)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow className="font-semibold bg-muted/30">
                    <TableCell>Итого по {node.name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {rollup.headcount}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {rollup.totalRate.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRub(rollup.monthlyFot)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRub(rollup.annualFot)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRub(rollup.insuranceAnnual.total)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Должности в подразделении (штатное расписание) — expandable с сотрудниками */}
      {positions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Должности в подразделении
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                ({positions.length} должностей)
              </span>
            </CardTitle>
            <CardDescription>
              Штатное расписание. Кликните на шеврон слева, чтобы развернуть
              список сотрудников на должности. Кнопка «Редактировать» меняет
              оклад/штатные единицы — это редактирование штатного расписания.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {positions.map((pos) => {
              const posEmployees = getChildren(nodes, pos.id).filter(
                (n) => n.type === "employee",
              );
              const occupied = posEmployees
                .filter((e) => !e.isVacancy)
                .reduce((s, e) => s + (e.rate ?? 0), 0);
              const vacant = posEmployees
                .filter((e) => e.isVacancy)
                .reduce((s, e) => s + (e.rate ?? 0), 0);
              const planned = pos.plannedRate ?? 0;
              const monthlyFot =
                ((pos.salary ?? 0) + (pos.allowances ?? 0)) * planned;
              const isEditingThis = editingPositionId === pos.id;
              return (
                <div
                  key={pos.id}
                  className="overflow-hidden rounded-md border"
                >
                  {/* Шапка должности */}
                  <div className="flex flex-wrap items-center gap-2 bg-muted/30 px-3 py-2">
                    {isEditingThis ? (
                      <>
                        <Input
                          autoFocus
                          value={positionDraft.name}
                          onChange={(e) =>
                            setPositionDraft({
                              ...positionDraft,
                              name: e.target.value,
                            })
                          }
                          className="h-7 flex-1 text-sm"
                        />
                        <Input
                          type="number"
                          step="0.05"
                          value={positionDraft.plannedRate}
                          onChange={(e) =>
                            setPositionDraft({
                              ...positionDraft,
                              plannedRate: Number(e.target.value) || 0,
                            })
                          }
                          className="h-7 w-20 text-sm"
                          title="Штатных единиц"
                        />
                        <Input
                          type="number"
                          value={positionDraft.salary}
                          onChange={(e) =>
                            setPositionDraft({
                              ...positionDraft,
                              salary: Number(e.target.value) || 0,
                            })
                          }
                          className="h-7 w-28 text-sm"
                          title="Оклад"
                        />
                        <Input
                          type="number"
                          value={positionDraft.allowances}
                          onChange={(e) =>
                            setPositionDraft({
                              ...positionDraft,
                              allowances: Number(e.target.value) || 0,
                            })
                          }
                          className="h-7 w-24 text-sm"
                          title="Надбавки"
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2"
                          onClick={handleSavePosition}
                        >
                          <Save className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2"
                          onClick={() => setEditingPositionId(null)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Briefcase className="h-4 w-4 shrink-0 text-primary" />
                        <button
                          type="button"
                          onClick={() => selectNode(pos.id)}
                          className="truncate font-medium text-sm hover:underline"
                          title={pos.name}
                        >
                          {pos.name}
                        </button>
                        <div className="ml-auto flex flex-wrap items-center gap-3 text-xs tabular-nums text-muted-foreground">
                          <span title="Штатных единиц">
                            <strong className="text-foreground">
                              {planned.toFixed(2)}
                            </strong>{" "}
                            ст.
                          </span>
                          <span title="Занято">
                            занято:{" "}
                            <strong className="text-foreground">
                              {occupied.toFixed(2)}
                            </strong>
                          </span>
                          {vacant > 0 && (
                            <span title="Вакансий" className="text-amber-700">
                              вак.: {vacant.toFixed(2)}
                            </span>
                          )}
                          <span title="Оклад">
                            оклад:{" "}
                            <strong className="text-foreground">
                              {formatRub(pos.salary ?? 0)}
                            </strong>
                          </span>
                          <span title="ФОТ плановый / мес" className="text-primary font-semibold">
                            {formatRub(monthlyFot)}
                          </span>
                        </div>
                        {!isViewMode && (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() => handleEditPosition(pos)}
                              title="Редактировать должность (штатное расписание)"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() => removeNode(pos.id)}
                              title="Удалить должность"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Список сотрудников на должности */}
                  <div className="divide-y">
                    {posEmployees.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-muted-foreground">
                        Нет сотрудников и вакансий.
                      </div>
                    ) : (
                      posEmployees.map((emp) => {
                        const fot =
                          ((pos.salary ?? 0) + (pos.allowances ?? 0)) *
                          (emp.rate ?? 0);
                        return (
                          <div
                            key={emp.id}
                            className={cn(
                              "flex flex-wrap items-center gap-2 px-3 py-1.5 hover:bg-muted/30",
                              emp.isVacancy && "bg-amber-50/40 dark:bg-amber-950/10",
                            )}
                          >
                            {emp.isVacancy ? (
                              <UserX className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            ) : (
                              <UserCog className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            )}
                            <button
                              type="button"
                              onClick={() => selectNode(emp.id)}
                              className={cn(
                                "truncate text-sm hover:underline",
                                emp.isVacancy && "text-amber-700",
                              )}
                            >
                              {emp.name}
                            </button>
                            {emp.isVacancy ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-amber-500 text-amber-700"
                              >
                                Вакансия
                              </Badge>
                            ) : emp.status && emp.status !== "active" ? (
                              <Badge
                                variant="outline"
                                className="text-[10px]"
                              >
                                {emp.status === "maternity"
                                  ? "декрет"
                                  : emp.status === "parental_leave"
                                    ? "ОУР"
                                    : emp.status === "internal_plurality"
                                      ? "вн.совм."
                                      : emp.status === "external_plurality"
                                        ? "совм."
                                        : "работает"}
                              </Badge>
                            ) : null}
                            <div className="ml-auto flex items-center gap-3 text-xs tabular-nums">
                              <span className="text-muted-foreground">
                                ст.: {(emp.rate ?? 0).toFixed(2)}
                              </span>
                              <span className="font-semibold">
                                {emp.isVacancy ? "—" : formatRub(fot)}
                              </span>
                              {!isViewMode && (
                                <div className="flex gap-1">
                                  {emp.isVacancy ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-6 px-2 text-[11px]"
                                      onClick={() => {
                                        setShowFillVacancy(emp.id);
                                        setFillEmp({
                                          name: "",
                                          rate: emp.rate ?? 1,
                                        });
                                      }}
                                    >
                                      Заполнить
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 px-2 text-[11px] text-amber-700"
                                      onClick={() => {
                                        if (
                                          confirm(
                                            `Освободить ставку «${emp.name}»? Появится вакансия.`,
                                          )
                                        ) {
                                          removeEmployeeToVacancy(emp.id);
                                        }
                                      }}
                                      title="Уволить → вакансия"
                                    >
                                      В вакансию
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-6 px-2 text-[11px] text-destructive"
                                    onClick={() => {
                                      if (
                                        confirm(`Удалить «${emp.name}»?`)
                                      ) {
                                        removeNode(emp.id);
                                      }
                                    }}
                                    title="Удалить"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {/* Кнопка + сотрудника на эту должность */}
                    {!isViewMode && !isEditingThis && (
                      <div className="px-3 py-1.5">
                        {showEmpTargetId === pos.id ? (
                          <div className="flex flex-wrap items-center gap-2 rounded border border-primary/30 bg-primary/5 p-2">
                            <Input
                              autoFocus
                              value={newEmp.name}
                              onChange={(e) =>
                                setNewEmp({ ...newEmp, name: e.target.value })
                              }
                              placeholder="ФИО нового сотрудника"
                              className="h-7 flex-1 text-sm"
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleAddEmpToPosition(pos.id);
                                if (e.key === "Escape") setShowEmpTargetId(null);
                              }}
                            />
                            <Input
                              type="number"
                              step="0.05"
                              value={newEmp.rate}
                              onChange={(e) =>
                                setNewEmp({
                                  ...newEmp,
                                  rate: Number(e.target.value) || 1,
                                })
                              }
                              className="h-7 w-20 text-sm"
                              title="Ставка"
                            />
                            <Button
                              size="sm"
                              className="h-7"
                              onClick={() => handleAddEmpToPosition(pos.id)}
                            >
                              <Plus className="mr-1 h-3 w-3" /> Добавить
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7"
                              onClick={() => setShowEmpTargetId(null)}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setNewEmp({ name: "", rate: 1 });
                              setShowEmpTargetId(pos.id);
                            }}
                          >
                            <Plus className="mr-1 h-3 w-3" /> Сотрудника на должность
                          </Button>
                        )}
                      </div>
                    )}

                    {/* Форма заполнения вакансии */}
                    {showFillVacancy && (
                      <div className="border-t border-primary/30 bg-primary/5 px-3 py-2">
                        <div className="mb-1 text-xs font-medium">
                          Заполнить вакансию сотрудником
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            autoFocus
                            value={fillEmp.name}
                            onChange={(e) =>
                              setFillEmp({ ...fillEmp, name: e.target.value })
                            }
                            placeholder="ФИО сотрудника"
                            className="h-7 flex-1 text-sm"
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && showFillVacancy) {
                                handleFillVacancy(showFillVacancy);
                              }
                            }}
                          />
                          <Input
                            type="number"
                            step="0.05"
                            value={fillEmp.rate}
                            onChange={(e) =>
                              setFillEmp({
                                ...fillEmp,
                                rate: Number(e.target.value) || 1,
                              })
                            }
                            className="h-7 w-20 text-sm"
                            title="Ставка"
                          />
                          <Button
                            size="sm"
                            className="h-7"
                            onClick={() =>
                              showFillVacancy &&
                              handleFillVacancy(showFillVacancy)
                            }
                          >
                            Заполнить
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7"
                            onClick={() => setShowFillVacancy(null)}
                          >
                            Отмена
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {directChildren.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Layers className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              В этом подразделении пока нет ни сотрудников, ни дочерних узлов.
              Добавьте их кнопками выше.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Interactions */}
      {nodeInteractions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Связи взаимодействия</CardTitle>
            <CardDescription>
              Неиерархические связи этого подразделения с другими узлами.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {nodeInteractions.map((i) => {
              const other = findNode(
                nodes,
                i.fromId === node.id ? i.toId : i.fromId,
              );
              return (
                <div
                  key={i.id}
                  className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {INTERACTION_LABELS[i.kind]}
                    </Badge>
                    <span
                      className="cursor-pointer font-medium hover:underline"
                      onClick={() => other && selectNode(other.id)}
                    >
                      {other?.name ?? "—"}
                    </span>
                  </div>
                  {i.note && (
                    <span className="truncate text-xs text-muted-foreground">
                      {i.note}
                    </span>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Delete (for non-company, edit mode only) */}
      {!isCompany && !isViewMode && (
        <Card className="border-destructive/30">
          <CardContent className="flex items-center justify-between pt-4">
            <p className="text-sm text-muted-foreground">
              Удалить подразделение вместе со всеми подчинёнными узлами.
            </p>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (
                  confirm(
                    `Удалить «${node.name}» со всеми подчинёнными узлами? Действие необратимо.`,
                  )
                ) {
                  removeNode(node.id);
                }
              }}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Удалить подразделение
            </Button>
          </CardContent>
        </Card>
      )}
        </>
      )}
    </div>
  );
}

function BigStat({
  icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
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
    <div className={cn("min-w-0 overflow-hidden rounded-md border p-3", toneClass)}>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 truncate text-lg font-bold tabular-nums sm:text-xl">{value}</div>
      {hint && (
        <div className="mt-0.5 truncate text-[10px] text-muted-foreground">{hint}</div>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "primary";
}) {
  return (
    <div
      className={cn(
        "rounded-md border p-2.5",
        tone === "primary"
          ? "border-primary/30 bg-primary/5"
          : "border-border bg-muted/30",
      )}
    >
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}
