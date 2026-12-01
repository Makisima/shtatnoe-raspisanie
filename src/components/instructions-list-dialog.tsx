"use client";

import { useState, useMemo } from "react";
import { useUIStore } from "@/lib/ui-store";
import { useOrgTree, useUpdateNode } from "@/lib/api-hooks";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Search,
  FileText,
  ChevronDown,
  ChevronRight,
  Pencil,
  Save,
  X,
  ArrowRight,
} from "lucide-react";
import type { OrgNode } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectNode?: (nodeId: string) => void;
}

export function InstructionsListDialog({
  open,
  onOpenChange,
  onSelectNode,
}: Props) {
  const treeQuery = useOrgTree();
  const updateNode = useUpdateNode();
  const viewMode = useUIStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editShort, setEditShort] = useState("");
  const [editFull, setEditFull] = useState("");

  // Получаем все узлы-должности (type === "position")
  const positions = useMemo(() => {
    if (!treeQuery.data) return [];
    return treeQuery.data.nodes.filter((n) => n.type === "position");
  }, [treeQuery.data]);

  // Группируем по подразделениям
  const grouped = useMemo(() => {
    const map = new Map<string, OrgNode[]>();
    for (const pos of positions) {
      // Находим родительское подразделение
      const parent = treeQuery.data?.nodes.find((n) => n.id === pos.parentId);
      const deptName = parent?.name ?? "Без подразделения";
      if (!map.has(deptName)) {
        map.set(deptName, []);
      }
      map.get(deptName)!.push(pos);
    }
    return Array.from(map.entries());
  }, [positions, treeQuery.data]);

  // Фильтрация по поиску
  const filtered = useMemo(() => {
    if (!search.trim()) return grouped;
    const q = search.toLowerCase();
    return grouped
      .map(([dept, positions]) => {
        const filtered = positions.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            dept.toLowerCase().includes(q)
        );
        return filtered.length > 0 ? ([dept, filtered] as [string, OrgNode[]]) : null;
      })
      .filter(Boolean) as [string, OrgNode[]][];
  }, [grouped, search]);

  const handleEdit = (node: OrgNode) => {
    setEditingId(node.id);
    setEditShort(node.instructionShort || "");
    setEditFull(node.instructionFull || "");
  };

  const handleSave = (node: OrgNode) => {
    updateNode.mutate({
      id: node.id,
      instructionShort: editShort.trim(),
      instructionFull: editFull.trim(),
    });
    setEditingId(null);
  };

  const handleCancel = () => {
    setEditingId(null);
  };

  const handleSelectNode = (nodeId: string) => {
    onSelectNode?.(nodeId);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Должностные инструкции
          </DialogTitle>
          <DialogDescription>
            Список всех должностей с инструкциями. Поиск по названию или отделу.
          </DialogDescription>
        </DialogHeader>

        {/* Поиск */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Поиск по должности или отделу…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Статистика */}
        <div className="flex gap-2 text-sm text-muted-foreground">
          <span>Всего должностей: {positions.length}</span>
          <Separator orientation="vertical" className="h-4" />
          <span>
            Заполнено:{" "}
            {positions.filter((p) => p.instructionShort || p.instructionFull).length}
          </span>
        </div>

        {/* Список */}
        <ScrollArea className="flex-1 border rounded-md">
          <div className="p-4 space-y-4">
            {filtered.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                {search ? "Ничего не найдено" : "Нет должностей"}
              </p>
            ) : (
              filtered.map(([dept, positions]) => (
                <div key={dept} className="space-y-2">
                  <h3 className="text-sm font-semibold text-primary">{dept}</h3>
                  <div className="space-y-1">
                    {positions.map((pos) => {
                      const isExpanded = expandedId === pos.id;
                      const isEditing = editingId === pos.id;
                      const hasInstruction =
                        pos.instructionShort || pos.instructionFull;

                      return (
                        <div key={pos.id} className="border rounded-md">
                          {/* Заголовок строки */}
                          <div
                            className="flex items-center gap-2 p-3 cursor-pointer hover:bg-muted/50"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : pos.id)
                            }
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            )}
                            <span className="flex-1 text-sm font-medium">
                              {pos.name}
                            </span>
                            <Badge
                              variant={hasInstruction ? "default" : "outline"}
                              className="text-xs"
                            >
                              {hasInstruction ? "Заполнено" : "Пусто"}
                            </Badge>
                          </div>

                          {/* Развёрнутое содержимое */}
                          {isExpanded && (
                            <div className="px-3 pb-3 space-y-3 border-t pt-3">
                              {isEditing ? (
                                <>
                                  <div className="space-y-2">
                                    <label className="text-xs font-medium text-muted-foreground">
                                      Краткое описание
                                    </label>
                                    <Textarea
                                      value={editShort}
                                      onChange={(e) =>
                                        setEditShort(e.target.value)
                                      }
                                      rows={2}
                                      placeholder="Краткое описание обязанностей…"
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <label className="text-xs font-medium text-muted-foreground">
                                      Полная инструкция
                                    </label>
                                    <Textarea
                                      value={editFull}
                                      onChange={(e) =>
                                        setEditFull(e.target.value)
                                      }
                                      rows={8}
                                      placeholder="Полный текст должностной инструкции…"
                                      className="font-mono text-sm"
                                    />
                                  </div>
                                  <div className="flex gap-2">
                                    <Button
                                      size="sm"
                                      onClick={() => handleSave(pos)}
                                      disabled={updateNode.isPending}
                                    >
                                      <Save className="mr-1 h-3.5 w-3.5" />
                                      Сохранить
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={handleCancel}
                                    >
                                      <X className="mr-1 h-3.5 w-3.5" />
                                      Отмена
                                    </Button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div>
                                    <h4 className="text-xs font-medium text-muted-foreground mb-1">
                                      Краткое описание
                                    </h4>
                                    <p className="text-sm">
                                      {pos.instructionShort || (
                                        <span className="text-muted-foreground italic">
                                          Не заполнено
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                  <div>
                                    <h4 className="text-xs font-medium text-muted-foreground mb-1">
                                      Полная инструкция
                                    </h4>
                                    {pos.instructionFull ? (
                                      <div className="whitespace-pre-wrap text-sm border rounded-md p-3 bg-muted/20 max-h-48 overflow-y-auto">
                                        {pos.instructionFull}
                                      </div>
                                    ) : (
                                      <p className="text-sm text-muted-foreground italic">
                                        Не заполнено
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex gap-2">
                                    {!isViewMode && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleEdit(pos);
                                        }}
                                      >
                                        <Pencil className="mr-1 h-3.5 w-3.5" />
                                        Редактировать
                                      </Button>
                                    )}
                                    {onSelectNode && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleSelectNode(pos.id);
                                        }}
                                      >
                                        <ArrowRight className="mr-1 h-3.5 w-3.5" />
                                        Открыть карточку
                                      </Button>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}