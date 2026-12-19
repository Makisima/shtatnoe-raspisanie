"use client";

import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import { findNode, getDescendants } from "@/lib/tree-utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  ChevronRight,
  Plus,
  Trash2,
  X,
  ArrowUpDown,
  CornerDownRight,
} from "lucide-react";
import { toast } from "sonner";
import type { OrgNode } from "@/lib/types";

/**
 * DepartmentLinkSection — раздел «Связь: кому подчиняется»
 * в карточке подразделения.
 *
 * Блок 1. Административное подчинение (иерархия):
 *   показывает текущего родителя (node.parentId) и позволяет
 *   ПЕРЕМЕСТИТЬ узел под другого родителя.
 *   store.moveNode → автоматически уходит на сервер
 *   (PUT /api/org/nodes/[id] c parentId, см. store-api-sync.ts).
 *
 * Блок 2. Функциональные связи (interactions, kind="functional"):
 *   «кому функционально подчиняется, помимо прямого начальника».
 */
interface Props {
  node: OrgNode;
}

export function DepartmentLinkSection({ node }: Props) {
  const nodes = useOrgStore((s) => s.nodes);
  const interactions = useOrgStore((s) => s.interactions);
  const addInteraction = useOrgStore((s) => s.addInteraction);
  const removeInteraction = useOrgStore((s) => s.removeInteraction);
  const moveNode = useOrgStore((s) => s.moveNode);
  const selectNode = useOrgStore((s) => s.selectNode);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  // ─── Блок 1: административное подчинение (иерархия) ───
  const [showMove, setShowMove] = useState(false);
  const [moveTargetId, setMoveTargetId] = useState("");

  const parent = node.parentId ? findNode(nodes, node.parentId) : undefined;
  const isCompany = node.type === "company";

  // Допустимые новые родители: организация и подразделения,
  // исключаем сам узел, его потомков и текущего родителя.
  const moveTargets = useMemo(() => {
    const excluded = new Set<string>([
      node.id,
      ...getDescendants(nodes, node.id).map((n) => n.id),
    ]);
    if (node.parentId) excluded.add(node.parentId);
    return nodes.filter(
      (n) =>
        (n.type === "company" || n.type === "department") &&
        !excluded.has(n.id)
    );
  }, [nodes, node.id, node.parentId]);

  const handleMoveConfirm = () => {
    if (!moveTargetId) {
      toast.error("Выберите, куда переместить подразделение");
      return;
    }
    const target = findNode(nodes, moveTargetId);
    if (!target) return;

    moveNode(node.id, moveTargetId);
    toast.success(`Теперь «${node.name}» подчиняется «${target.name}»`);
    setShowMove(false);
    setMoveTargetId("");
  };

  // ─── Блок 2: функциональные связи ───
  const [showAdd, setShowAdd] = useState(false);
  const [targetId, setTargetId] = useState("");

  // Связи этого подразделения (где оно — from), тип functional
  const links = useMemo(
    () =>
      interactions.filter(
        (i) => i.fromId === node.id && i.kind === "functional"
      ),
    [interactions, node.id]
  );

  // Доступные узлы для функциональной связи (исключаем себя и потомков)
  const availableTargets = useMemo(() => {
    const descendantIds = new Set(
      getDescendants(nodes, node.id).map((n) => n.id)
    );
    descendantIds.add(node.id);

    return nodes.filter((n) => {
      // Нельзя подчиняться самому себе или потомкам
      if (descendantIds.has(n.id)) return false;
      // Нельзя дублировать существующую связь
      if (links.some((l) => l.toId === n.id)) return false;
      // Только company или department
      return n.type === "company" || n.type === "department";
    });
  }, [nodes, node.id, links]);

  const handleAddLink = () => {
    if (!targetId) {
      toast.error("Выберите, кому подчиняется подразделение");
      return;
    }
    const target = nodes.find((n) => n.id === targetId);
    if (!target) return;

    addInteraction(node.id, targetId, "functional", `Подчиняется: ${target.name}`);
    toast.success(`Добавлена связь: подчиняется «${target.name}»`);
    setTargetId("");
    setShowAdd(false);
  };

  const handleRemoveLink = (interactionId: string, targetName: string) => {
    removeInteraction(interactionId);
    toast.success(`Удалена связь с «${targetName}»`);
  };

  const typeBadge = (n: OrgNode) =>
    n.type === "company" ? "Организация" : "Подразделение";

  return (
    <div className="rounded-md border p-3 space-y-3">
      {/* ─── Блок 1: административное подчинение (иерархия) ─── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Административное подчинение
          </Label>
          {!isViewMode && !isCompany && !showMove && moveTargets.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => {
                setShowMove(true);
                setShowAdd(false);
              }}
              title="Переместить под другого родителя"
            >
              <ArrowUpDown className="h-3 w-3 mr-1" />
              Переместить
            </Button>
          )}
        </div>

        {isCompany ? (
          <div className="text-xs text-muted-foreground italic">
            Это корневая организация — она не подчиняется другим узлам.
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-md border bg-muted/20 px-2 py-1.5 text-sm">
            <CornerDownRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            {parent ? (
              <button
                onClick={() => selectNode(parent.id)}
                className="font-medium hover:underline truncate"
                title="Перейти к узлу"
              >
                {parent.name}
              </button>
            ) : (
              <span className="text-muted-foreground italic">
                Родитель не найден
              </span>
            )}
            {parent && (
              <Badge variant="outline" className="text-[10px] ml-auto shrink-0">
                {typeBadge(parent)}
              </Badge>
            )}
          </div>
        )}

        {showMove && (
          <div className="space-y-2 rounded-md border border-dashed p-2">
            <Label className="text-xs text-muted-foreground">
              Куда переместить «{node.name}»:
            </Label>
            <div className="flex items-center gap-2">
              <Select value={moveTargetId} onValueChange={setMoveTargetId}>
                <SelectTrigger className="h-8 flex-1 text-xs">
                  <SelectValue placeholder="Выберите нового родителя..." />
                </SelectTrigger>
                <SelectContent>
                  {moveTargets.map((n) => (
                    <SelectItem key={n.id} value={n.id}>
                      {n.type === "company"
                        ? `🏢 ${n.name} (организация)`
                        : n.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                className="h-8 text-xs"
                onClick={handleMoveConfirm}
                disabled={!moveTargetId}
              >
                ОК
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 text-xs"
                onClick={() => {
                  setShowMove(false);
                  setMoveTargetId("");
                }}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="text-[10px] text-muted-foreground">
              Узел переедет вместе с должностями и сотрудниками. Само
              поддерево и его внутренняя структура не изменятся.
            </div>
          </div>
        )}
      </div>

      {/* ─── Блок 2: функциональные связи ─── */}
      <div className="space-y-2 pt-1 border-t">
        <div className="flex items-center justify-between gap-2 pt-2">
          <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Функциональные связи
          </Label>
          {!isViewMode && !showAdd && availableTargets.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => {
                setShowAdd(true);
                setShowMove(false);
              }}
            >
              <Plus className="h-3 w-3 mr-1" />
              Добавить
            </Button>
          )}
        </div>

        {showAdd && (
          <div className="flex items-center gap-2 pb-2 border-b">
            <Select value={targetId} onValueChange={setTargetId}>
              <SelectTrigger className="h-8 flex-1 text-xs">
                <SelectValue placeholder="Выберите..." />
              </SelectTrigger>
              <SelectContent>
                {availableTargets.map((n) => (
                  <SelectItem key={n.id} value={n.id}>
                    {n.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={handleAddLink}
              disabled={!targetId}
            >
              ОК
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 text-xs"
              onClick={() => {
                setShowAdd(false);
                setTargetId("");
              }}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        {links.length === 0 && !showAdd ? (
          <div className="text-xs text-muted-foreground italic">
            Функциональных связей нет. Добавьте связь, чтобы показать
            дополнительное подчинение (не по иерархии).
          </div>
        ) : (
          <div className="space-y-1">
            {links.map((link) => {
              const target = findNode(nodes, link.toId);
              if (!target) return null;

              return (
                <div
                  key={link.id}
                  className="flex items-center gap-2 rounded-md border bg-muted/20 px-2 py-1.5 text-sm"
                >
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <button
                    onClick={() => selectNode(target.id)}
                    className="font-medium hover:underline truncate"
                    title="Перейти к узлу"
                  >
                    {target.name}
                  </button>
                  <Badge
                    variant="outline"
                    className="text-[10px] ml-auto shrink-0"
                  >
                    {typeBadge(target)}
                  </Badge>
                  {!isViewMode && (
                    <Button
                      variant="ghost"
                      className="h-5 w-5 p-0 shrink-0"
                      onClick={() => handleRemoveLink(link.id, target.name)}
                      title="Удалить связь"
                    >
                      <Trash2 className="h-3 w-3 text-red-500" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {availableTargets.length === 0 &&
          !isViewMode &&
          links.length > 0 &&
          !showAdd && (
            <div className="text-[10px] text-muted-foreground">
              Все доступные узлы уже добавлены.
            </div>
          )}
      </div>
    </div>
  );
}
