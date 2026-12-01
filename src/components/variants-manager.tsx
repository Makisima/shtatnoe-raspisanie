"use client";

import { useState, useEffect } from "react";
import { useUIStore } from "@/lib/ui-store";
import { useOrgTree, useVariants, useCreateVariant, useDeleteVariant } from "@/lib/api-hooks";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Save,
  Trash2,
  FolderOpen,
  Plus,
  FileText,
  Calendar,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import type { OrgTreeSnapshot } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VariantsManager({ open, onOpenChange }: Props) {
  const treeQuery = useOrgTree();
  const variantsQuery = useVariants();
  const createVariant = useCreateVariant();
  const deleteVariant = useDeleteVariant();
  const viewMode = useUIStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");

  // Сброс формы при открытии/закрытии
  useEffect(() => {
    if (!open) {
      setCreating(false);
      setNewName("");
      setNewDescription("");
    }
  }, [open]);

  const handleCreate = () => {
    if (!newName.trim()) {
      alert("Введите название варианта");
      return;
    }
    if (!treeQuery.data) {
      alert("Нет данных для сохранения");
      return;
    }

    // Формируем снапшот текущего состояния
    const snapshot: OrgTreeSnapshot = {
      nodes: treeQuery.data.nodes,
      taxParams: treeQuery.data.taxParams,
    };

    createVariant.mutate(
      {
        name: newName.trim(),
        description: newDescription.trim() || undefined,
        payload: snapshot,
      },
      {
        onSuccess: () => {
          setNewName("");
          setNewDescription("");
          setCreating(false);
        },
      }
    );
  };

  const handleDelete = (id: string, name: string) => {
    if (!confirm(`Удалить вариант «${name}»? Это действие нельзя отменить.`)) return;
    deleteVariant.mutate(id);
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-primary" />
            Варианты штатного расписания
          </DialogTitle>
          <DialogDescription>
            Сохраняйте разные сценарии ШР для сравнения и анализа.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Кнопка создания */}
          {!isViewMode && !creating && (
            <Button onClick={() => setCreating(true)} className="w-full">
              <Plus className="mr-2 h-4 w-4" /> Создать новый вариант
            </Button>
          )}

          {/* Форма создания */}
          {creating && (
            <div className="border rounded-md p-4 space-y-3">
              <div className="space-y-2">
                <Label className="text-xs">Название *</Label>
                <Input
                  placeholder="Например: План 2026, Оптимизация..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Описание (необязательно)</Label>
                <Input
                  placeholder="Краткое описание варианта..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleCreate}
                  disabled={createVariant.isPending || !newName.trim()}
                >
                  <Save className="mr-1 h-3.5 w-3.5" /> Сохранить вариант
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setCreating(false);
                    setNewName("");
                    setNewDescription("");
                  }}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}

          <Separator />

          {/* Список вариантов */}
          <div>
            <h3 className="text-sm font-semibold mb-3">
              Сохранённые варианты ({variantsQuery.data?.length ?? 0})
            </h3>

            {variantsQuery.isLoading ? (
              <p className="text-center text-muted-foreground py-4">
                Загрузка вариантов…
              </p>
            ) : variantsQuery.isError ? (
              <p className="text-center text-destructive py-4">
                Ошибка загрузки: {variantsQuery.error.message}
              </p>
            ) : !variantsQuery.data || variantsQuery.data.length === 0 ? (
              <p className="text-center text-muted-foreground italic py-4">
                Нет сохранённых вариантов
              </p>
            ) : (
              <ScrollArea className="h-64">
                <div className="space-y-2">
                  {variantsQuery.data.map((variant: any) => (
                    <div
                      key={variant.id}
                      className="border rounded-md p-3 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <FileText className="h-4 w-4 text-primary flex-shrink-0" />
                            <h4 className="font-medium text-sm truncate">
                              {variant.name}
                            </h4>
                          </div>
                          {variant.description && (
                            <p className="text-xs text-muted-foreground mb-1">
                              {variant.description}
                            </p>
                          )}
                          {variant.createdAt && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              <span>{formatDate(variant.createdAt)}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex gap-1 flex-shrink-0">
                          <Badge variant="outline" className="text-xs">
                            {variant.payload?.nodes?.length ?? 0} узлов
                          </Badge>
                          {!isViewMode && (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() =>
                                handleDelete(variant.id, variant.name)
                              }
                              disabled={deleteVariant.isPending}
                              className="h-7 w-7 text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          {/* Предупреждение */}
          {treeQuery.isLoading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-md p-3">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              <span>
                Данные загружаются. Создание варианта будет доступно после
                завершения загрузки.
              </span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}