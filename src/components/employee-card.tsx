"use client";

import { useState, useEffect, useMemo } from "react";
import { useUIStore } from "@/lib/ui-store";
import { useOrgTree, useUpdateNode } from "@/lib/api-hooks";
import { calcEmployeeFot, formatRub } from "@/lib/taxes";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Save,
  X,
  Pencil,
  User,
  Trash2,
  UserX,
  Palette,
} from "lucide-react";
import type { OrgNode, EmployeeStatus } from "@/lib/types";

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

const STATUS_OPTIONS: EmployeeStatus[] = [
  "active",
  "maternity",
  "childcare",
  "internal_part",
  "external_part",
  "vacancy",
];

export function EmployeeCard({ node }: Props) {
  const updateNode = useUpdateNode();
  const treeQuery = useOrgTree();
  const viewMode = useUIStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [editing, setEditing] = useState(false);
  const [rate, setRate] = useState(String(node.rate ?? 1));
  const [status, setStatus] = useState<EmployeeStatus>(
    (node.status as EmployeeStatus) ?? "active"
  );

  // Находим родительскую должность, чтобы взять оклад и надбавки
  const positionNode = useMemo(() => {
    if (!treeQuery.data || !node.parentId) return null;
    return treeQuery.data.nodes.find((n) => n.id === node.parentId);
  }, [treeQuery.data, node.parentId]);

  // Сбрасываем локальный стейт при смене узла
  useEffect(() => {
    setRate(String(node.rate ?? 1));
    setStatus((node.status as EmployeeStatus) ?? "active");
    setEditing(false);
  }, [node.id, node.rate, node.status]);

  const salary = positionNode?.salary ?? 0;
  const allowances = positionNode?.allowances ?? 0;
  const fot = calcEmployeeFot(salary, allowances, parseFloat(rate) || 0);

  const handleSave = () => {
    const newRate = parseFloat(rate);
    if (isNaN(newRate) || newRate <= 0) {
      alert("Ставка должна быть больше 0");
      return;
    }
    updateNode.mutate(
      {
        id: node.id,
        rate: newRate,
        status,
      },
      {
        onSuccess: () => setEditing(false),
      }
    );
  };

  const handleFire = () => {
    if (!confirm(`Уволить «${node.name}» и создать вакансию?`)) return;
    updateNode.mutate({
      id: node.id,
      isVacancy: true,
      name: "Вакансия",
      status: "vacancy",
    });
  };

  const handleDelete = () => {
    if (!confirm(`Полностью удалить «${node.name}»? Это действие нельзя отменить.`)) return;
    updateNode.mutate({ id: node.id, _delete: true });
  };

  return (
    <Card>
      <CardHeader className="pb-3 flex flex-row items-start justify-between">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            {node.name}
          </CardTitle>
          <CardDescription>
            {positionNode?.name ?? "Должность не найдена"}
            {node.isVacancy && (
              <Badge variant="outline" className="ml-2">
                Вакансия
              </Badge>
            )}
            {!node.isVacancy && (
              <Badge variant="secondary" className="ml-2">
                {STATUS_LABELS[status] ?? status}
              </Badge>
            )}
          </CardDescription>
        </div>
        {!isViewMode && !editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="mr-1 h-3.5 w-3.5" /> Редактировать
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* readonly: должность, оклад, надбавки */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">Оклад</div>
            <div className="font-medium">{formatRub(salary)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Надбавки</div>
            <div className="font-medium">{formatRub(allowances)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Ставка</div>
            <div className="font-medium">{node.rate ?? 1}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">ФОТ/мес</div>
            <div className="font-medium">{formatRub(fot.monthly)}</div>
          </div>
        </div>

        <Separator />

        {/* НДФЛ и взносы */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">НДФЛ/мес</div>
            <div>{formatRub(fot.ndflMonthly)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Взносы/мес</div>
            <div>{formatRub(fot.contributionsMonthly)}</div>
          </div>
        </div>

        <Separator />

        {/* Форма редактирования */}
        {editing ? (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label className="text-xs">Ставка</Label>
              <Input
                type="number"
                step="0.1"
                min="0.1"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Статус</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as EmployeeStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2 flex-wrap">
              <Button size="sm" onClick={handleSave} disabled={updateNode.isPending}>
                <Save className="mr-1 h-3.5 w-3.5" /> Сохранить
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setRate(String(node.rate ?? 1));
                  setStatus((node.status as EmployeeStatus) ?? "active");
                  setEditing(false);
                }}
              >
                <X className="mr-1 h-3.5 w-3.5" /> Отмена
              </Button>
            </div>
          </div>
        ) : (
          !isViewMode && (
            <div className="flex gap-2 flex-wrap">
              <Button size="sm" variant="destructive" onClick={handleFire}>
                <UserX className="mr-1 h-3.5 w-3.5" /> Уволить → вакансия
              </Button>
              <Button size="sm" variant="outline" onClick={handleDelete}>
                <Trash2 className="mr-1 h-3.5 w-3.5" /> Удалить
              </Button>
              <Button size="sm" variant="outline">
                <Palette className="mr-1 h-3.5 w-3.5" /> Цвет
              </Button>
            </div>
          )
        )}
      </CardContent>
    </Card>
  );
}