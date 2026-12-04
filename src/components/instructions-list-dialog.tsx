"use client";

import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  BookOpen,
  Save,
  X,
  ChevronDown,
  ChevronRight,
  Search,
} from "lucide-react";
import type { OrgNode } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InstructionsListDialog({ open, onOpenChange }: Props) {
  const nodes = useOrgStore((s) => s.nodes);
  const selectNode = useOrgStore((s) => s.selectNode);
  const updatePosition = useOrgStore((s) => s.updatePosition);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editShort, setEditShort] = useState("");
  const [editFull, setEditFull] = useState("");

  // Группировка должностей по подразделениям
  const grouped = useMemo(() => {
    const positions = nodes.filter((n) => n.type === "position");
    const byDept = new Map<string, { dept: OrgNode; positions: OrgNode[] }>();
    for (const pos of positions) {
      if (!pos.parentId) continue;
      const dept = nodes.find((n) => n.id === pos.parentId);
      if (!dept) continue;
      const key = dept.id;
      if (!byDept.has(key)) {
        byDept.set(key, { dept, positions: [] });
      }
      byDept.get(key)!.positions.push(pos);
    }
    let result = Array.from(byDept.values());
    // Поиск
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result
        .map((g) => ({
          ...g,
          positions: g.positions.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              (p.instructionShort ?? "").toLowerCase().includes(q) ||
              g.dept.name.toLowerCase().includes(q),
          ),
        }))
        .filter((g) => g.positions.length > 0);
    }
    // Сортировка
    result.sort((a, b) => a.dept.name.localeCompare(b.dept.name, "ru"));
    return result;
  }, [nodes, search]);

  const totalPositions = grouped.reduce((s, g) => s + g.positions.length, 0);
  const withInstruction = grouped.reduce(
    (s, g) => s + g.positions.filter((p) => p.instructionFull).length,
    0,
  );

  const handleEdit = (pos: OrgNode) => {
    setEditShort(pos.instructionShort ?? "");
    setEditFull(pos.instructionFull ?? "");
    setEditingId(pos.id);
  };

  const handleSave = () => {
    if (!editingId) return;
    updatePosition(editingId, {
      instructionShort: editShort.trim(),
      instructionFull: editFull.trim(),
    });
    setEditingId(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Должностные инструкции
          </DialogTitle>
          <DialogDescription>
            Список всех должностей согласно штатному расписанию с должностными
            инструкциями. Заполнено: {withInstruction} из {totalPositions}.
          </DialogDescription>
        </DialogHeader>

        {/* Поиск */}
        <div className="relative">
          <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по должности или отделу…"
            className="pl-8"
          />
        </div>

        {/* Список по подразделениям */}
        <div className="max-h-[60vh] space-y-2 overflow-auto">
          {grouped.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">
              Ничего не найдено.
            </p>
          ) : (
            grouped.map(({ dept, positions }) => (
              <div key={dept.id} className="rounded-md border">
                <div className="bg-muted/30 px-3 py-2 text-sm font-medium">
                  {dept.name}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    ({positions.length} должностей)
                  </span>
                </div>
                <div className="divide-y">
                  {positions.map((pos) => {
                    const isExpanded = expandedId === pos.id;
                    const isEditing = editingId === pos.id;
                    const hasInstruction = !!pos.instructionFull;
                    return (
                      <div key={pos.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : pos.id)
                          }
                          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-muted/30"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <span className="truncate text-sm font-medium">
                            {pos.name}
                          </span>
                          {hasInstruction ? (
                            <Badge
                              variant="outline"
                              className="ml-auto shrink-0 text-[10px] border-emerald-500 text-emerald-700"
                            >
                              Заполнено
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="ml-auto shrink-0 text-[10px] text-muted-foreground"
                            >
                              Пусто
                            </Badge>
                          )}
                        </button>
                        {isExpanded && (
                          <div className="space-y-3 border-t bg-muted/10 px-3 py-3">
                            {isEditing ? (
                              <>
                                <div>
                                  <Label className="text-xs">
                                    Краткое описание обязанностей
                                  </Label>
                                  <Textarea
                                    value={editShort}
                                    onChange={(e) =>
                                      setEditShort(e.target.value)
                                    }
                                    rows={2}
                                    className="text-sm"
                                  />
                                </div>
                                <div>
                                  <Label className="text-xs">
                                    Полная должностная инструкция
                                  </Label>
                                  <Textarea
                                    value={editFull}
                                    onChange={(e) =>
                                      setEditFull(e.target.value)
                                    }
                                    rows={12}
                                    className="text-sm"
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    onClick={handleSave}
                                  >
                                    <Save className="mr-1 h-3.5 w-3.5" />{" "}
                                    Сохранить
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setEditingId(null)}
                                  >
                                    <X className="mr-1 h-3.5 w-3.5" /> Отмена
                                  </Button>
                                </div>
                              </>
                            ) : (
                              <>
                                <div>
                                  <div className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                                    Краткое описание
                                  </div>
                                  <div className="text-sm">
                                    {pos.instructionShort ? (
                                      pos.instructionShort
                                    ) : (
                                      <span className="text-muted-foreground italic">
                                        Не заполнено
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {pos.instructionFull && (
                                  <div>
                                    <div className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                                      Полная инструкция
                                    </div>
                                    <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words rounded border bg-background p-2 text-xs">
                                      {pos.instructionFull}
                                    </pre>
                                  </div>
                                )}
                                <div className="flex gap-2">
                                  {!isViewMode && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleEdit(pos)}
                                    >
                                      {hasInstruction
                                        ? "Редактировать"
                                        : "Заполнить"}
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      selectNode(pos.id);
                                      onOpenChange(false);
                                    }}
                                  >
                                    Открыть карточку должности →
                                  </Button>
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

        <div className="flex justify-end border-t pt-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
