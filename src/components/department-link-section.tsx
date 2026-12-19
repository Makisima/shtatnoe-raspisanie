"use client";

import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import { useUIStore } from "@/lib/ui-store";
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
import { ChevronRight, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { OrgNode } from "@/lib/types";

/**
 * DepartmentLinkSection — раздел «Связь: кому подчиняется»
 * в карточке подразделения.
 *
 * Показывает:
 *  - кому подчиняется это подразделение (функциональная связь)
 *  - кнопку «Добавить связь»
 *  - удаление связи
 *
 * Связь хранится в store.interactions как kind="functional".
 */
interface Props {
  node: OrgNode;
}

export function DepartmentLinkSection({ node }: Props) {
  const nodes = useOrgStore((s) => s.nodes);
  const interactions = useOrgStore((s) => s.interactions);
  const addInteraction = useOrgStore((s) => s.addInteraction);
  const removeInteraction = useOrgStore((s) => s.removeInteraction);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const setSelectedNodeId = useUIStore((s) => s.setSelectedNodeId);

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

  // Доступные узлы для выбора (исключаем себя и потомков)
  const availableTargets = useMemo(() => {
    const descendantIds = new Set(getDescendants(nodes, node.id).map((n) => n.id));
    descendantIds.add(node.id);

    return nodes.filter((n) => {
      // Нельзя подчиняться самому себе или потомкам
      if (descendantIds.has(n.id)) return false;
      // Нельзя дублировать существующую связь
      if (links.some((l) => l.toId === n.id)) return false;
      // Только company или department (подчиняться можно организации или другому подразделению)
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

  return (
    <div className="rounded-md border p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Связь: кому подчиняется
        </Label>
        {!isViewMode && !showAdd && availableTargets.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-xs"
            onClick={() => setShowAdd(true)}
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
          Связей нет. Подразделение не подчиняется другим узлам.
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
                  onClick={() => setSelectedNodeId(target.id)}
                  className="font-medium hover:underline truncate"
                  title="Перейти к узлу"
                >
                  {target.name}
                </button>
                <Badge variant="outline" className="text-[10px] ml-auto shrink-0">
                  {target.type === "company" ? "Организация" : "Подразделение"}
                </Badge>
                {!isViewMode && (
                  <Button
                    size="ghost"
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

      {availableTargets.length === 0 && !isViewMode && links.length > 0 && !showAdd && (
        <div className="text-[10px] text-muted-foreground">
          Все доступные узлы уже добавлены.
        </div>
      )}
    </div>
  );
}
