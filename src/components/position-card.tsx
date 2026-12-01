"use client";

import { useMemo, useState, useEffect } from "react";
import { useUIStore } from "@/lib/ui-store";
import { useOrgTree, useUpdateNode, useCreateNode, useDeleteNode } from "@/lib/api-hooks";
import { getChildren, getPath } from "@/lib/tree-utils";
import { calcEmployeeFot, formatRub } from "@/lib/taxes";
import type { OrgNode, EmployeeStatus } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Save,
  X,
  Pencil,
  Briefcase,
  UserPlus,
  Trash2,
  Users,
  ChevronRight,
} from "lucide-react";
import { EmployeeCard } from "./employee-card";

interface Props {
  node: OrgNode;
}

const STATUS_LABELS: Record<EmployeeStatus, string> = {
  active: "Работает",
  maternity: "Декрет",
  childcare: "ОУР",
  internal_part: "Вн. совм.",
  external_part: "Совм.",
  vacancy: "Вакансия",
};

export function PositionCard({ node }: Props) {
  const treeQuery = useOrgTree();
  const updateNode = useUpdateNode();
  const createNode = useCreateNode();
  const deleteNode = useDeleteNode();
  const viewMode = useUIStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [editing, setEditing] = useState(false);
  const [salary, setSalary] = useState(String(node.salary ?? 0));
  const [allowances, setAllowances] = useState(String(node.allowances ?? 0));
  const [plannedRate, setPlannedRate] = useState(String(node.plannedRate ?? 1));

  useEffect(() => {
    setSalary(String(node.salary ?? 0));
    setAllowances(String(node.allowances ?? 0));
    setPlannedRate(String(node.plannedRate ?? 1));
    setEditing(false);
  }, [node.id, node.salary, node.allowances, node.plannedRate]);

  const employees = useMemo(() => {
    if (!treeQuery.data) return [];
    return getChildren(treeQuery.data.nodes, node.id).filter(
      (n) => n.type === "employee"
    );
  }, [treeQuery.data, node.id]);

  const path = useMemo(() => {
    if (!treeQuery.data) return [];
    return getPath(treeQuery.data.nodes, node.id);
  }, [treeQuery.data, node.id]);

  const plannedFot = useMemo(
    () => calcEmployeeFot(node.salary ?? 0, node.allowances ?? 0, node.plannedRate ?? 1),
    [node.salary, node.allowances, node.plannedRate]
  );

  const actualFot = useMemo(() => {
    let monthly = 0;
    let yearly = 0;
    for (const emp of employees) {
      const empFot = calcEmployeeFot(
        node.salary ?? 0,
        node.allowances ?? 0,
        emp.rate ?? 1
      );
      monthly += empFot.monthly;
      yearly += empFot.yearly;
    }
    return { monthly, yearly };
  }, [employees, node.salary, node.allowances]);

  const handleSave = () => {
    const newSalary = parseFloat(salary);
    const newAllowances = parseFloat(allowances);
    const newPlannedRate = parseFloat(plannedRate);

    if (isNaN(newSalary) || newSalary < 0) {
      alert("Оклад должен быть >= 0");
      return;
    }
    if (isNaN(newAllowances) || newAllowances < 0) {
      alert("Надбавки должны быть >= 0");
      return;
    }
    if (isNaN(newPlannedRate) || newPlannedRate <= 0) {
      alert("Плановая ставка должна быть > 0");
      return;
    }

    updateNode.mutate(
      {
        id: node.id,
        salary: newSalary,
        allowances: newAllowances,
        plannedRate: newPlannedRate,
      },
      {
        onSuccess: () => setEditing(false),
      }
    );
  };

  const handleAddEmployee = () => {
    const name = prompt("ФИО сотрудника:");
    if (!name?.trim()) return;

    createNode.mutate({
      type: "employee",
      name: name.trim(),
      parentId: node.id,
      rate: 1,
      status: "active",
      isVacancy: false,
    });
  };

  const handleAddVacancy = () => {
    createNode.mutate({
      type: "employee",
      name: "Вакансия",
      parentId: node.id,
      rate: 1,
      status: "vacancy",
      isVacancy: true,
    });
  };

  const handleDeletePosition = () => {
    if (employees.length > 0) {
      alert(
        `Нельзя удалить должность: под ней ${employees.length} сотрудник(ов). Сначала удалите или переведите их.`
      );
      return;
    }
    if (!confirm(`Удалить должность «${node.name}»?`)) return;
    deleteNode.mutate(node.id);
  };

  const activeEmployees = employees.filter((e) => !e.isVacancy);
  const vacancies = employees.filter((e) => e.isVacancy);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
          {path.map((p, i) => (
            <span key={p.id} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-3 w-3" />}
              <span>{p.name}</span>
            </span>
          ))}
        </div>

        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-primary" />
              {node.name}
            </CardTitle>
            <CardDescription>
              Должность · Плановая ставка: {node.plannedRate ?? 1}
            </CardDescription>
          </div>

          {!isViewMode && !editing && (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="mr-1 h-3.5 w-3.5" /> Редактировать
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {editing ? (
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label className="text-xs">Оклад (₽/мес)</Label>
              <Input
                type="number"
                min="0"
                step="1000"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Надбавки (₽/мес)</Label>
              <Input
                type="number"
                min="0"
                step="1000"
                value={allowances}
                onChange={(e) => setAllowances(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Плановая ставка</Label>
              <Input
                type="number"
                min="0.1"
                step="0.1"
                value={plannedRate}
                onChange={(e) => setPlannedRate(e.target.value)}
              />
            </div>

            <div className="col-span-3 flex gap-2">
              <Button size="sm" onClick={handleSave} disabled={updateNode.isPending}>
                <Save className="mr-1 h-3.5 w-3.5" /> Сохранить
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSalary(String(node.salary ?? 0));
                  setAllowances(String(node.allowances ?? 0));
                  setPlannedRate(String(node.plannedRate ?? 1));
                  setEditing(false);
                }}
              >
                <X className="mr-1 h-3.5 w-3.5" /> Отмена
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground">Оклад</div>
              <div className="font-medium">{formatRub(node.salary ?? 0)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Надбавки</div>
              <div className="font-medium">{formatRub(node.allowances ?? 0)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Плановая ставка</div>
              <div className="font-medium">{node.plannedRate ?? 1}</div>
            </div>
          </div>
        )}

        <Separator />

        <div className="grid grid-cols-2 gap-4">
          <div className="border rounded-md p-3 bg-muted/20">
            <div className="text-xs font-medium text-muted-foreground mb-2">
              ПЛАНОВЫЙ ФОТ (по ставке {node.plannedRate ?? 1})
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>В месяц:</span>
                <span className="font-medium">{formatRub(plannedFot.monthly)}</span>
              </div>
              <div className="flex justify-between">
                <span>В год:</span>
                <span className="font-medium">{formatRub(plannedFot.yearly)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>НДФЛ/мес:</span>
                <span>{formatRub(plannedFot.ndflMonthly)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Взносы/мес:</span>
                <span>{formatRub(plannedFot.contributionsMonthly)}</span>
              </div>
            </div>
          </div>

          <div className="border rounded-md p-3 bg-muted/20">
            <div className="text-xs font-medium text-muted-foreground mb-2">
              ФАКТИЧЕСКИЙ ФОТ ({activeEmployees.length} сотр. + {vacancies.length} вак.)
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>В месяц:</span>
                <span className="font-medium">{formatRub(actualFot.monthly)}</span>
              </div>
              <div className="flex justify-between">
                <span>В год:</span>
                <span className="font-medium">{formatRub(actualFot.yearly)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Отклонение:</span>
                <span
                  className={
                    actualFot.monthly > plannedFot.monthly
                      ? "text-red-600"
                      : actualFot.monthly < plannedFot.monthly
                      ? "text-green-600"
                      : ""
                  }
                >
                  {formatRub(actualFot.monthly - plannedFot.monthly)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <Separator />

        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <Users className="h-4 w-4" />
              Сотрудники ({employees.length})
            </h4>
            {!isViewMode && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={handleAddEmployee}>
                  <UserPlus className="mr-1 h-3.5 w-3.5" /> Сотрудник
                </Button>
                <Button size="sm" variant="outline" onClick={handleAddVacancy}>
                  <UserPlus className="mr-1 h-3.5 w-3.5" /> Вакансия
                </Button>
              </div>
            )}
          </div>

          {employees.length === 0 ? (
            <p className="text-sm text-muted-foreground italic text-center py-4">
              Нет сотрудников. Добавьте первого.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {employees.map((emp) => (
                <EmployeeCard key={emp.id} node={emp} />
              ))}
            </div>
          )}
        </div>

        <Separator />

        {!isViewMode && (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="destructive"
              onClick={handleDeletePosition}
              disabled={employees.length > 0}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Удалить должность
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}