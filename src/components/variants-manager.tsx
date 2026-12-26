"use client";

import { useState } from "react";
import { useOrgStore } from "@/lib/store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Save,
  Trash2,
  Pencil,
  Upload as UploadIcon,
  Check,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatVariantSummary, summarizeNodes } from "@/lib/variant-summary";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VariantsManager({ open, onOpenChange }: Props) {
  const savedVariants = useOrgStore((s) => s.savedVariants);
  const currentVariantId = useOrgStore((s) => s.currentVariantId);
  const isDirty = useOrgStore((s) => s.isDirty);
  const saveCurrentAsVariant = useOrgStore((s) => s.saveCurrentAsVariant);
  const updateVariant = useOrgStore((s) => s.updateVariant);
  const loadVariant = useOrgStore((s) => s.loadVariant);
  const deleteVariant = useOrgStore((s) => s.deleteVariant);
  const renameVariant = useOrgStore((s) => s.renameVariant);

  const [showSaveForm, setShowSaveForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmLoadId, setConfirmLoadId] = useState<string | null>(null);

  const handleSave = () => {
    if (!newName.trim()) return;
    saveCurrentAsVariant(newName, newDescription);
    setNewName("");
    setNewDescription("");
    setShowSaveForm(false);
  };

  const handleRename = (id: string) => {
    if (!renameValue.trim()) return;
    renameVariant(id, renameValue);
    setRenamingId(null);
    setRenameValue("");
  };

  const handleLoad = (id: string) => {
    // Если есть несохранённые изменения — спрашиваем подтверждение
    if (isDirty && currentVariantId !== id) {
      setConfirmLoadId(id);
      return;
    }
    loadVariant(id);
    onOpenChange(false);
  };

  const handleConfirmLoad = () => {
    if (confirmLoadId) {
      loadVariant(confirmLoadId);
      setConfirmLoadId(null);
      onOpenChange(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Сохранённые варианты штатного расписания</DialogTitle>
          <DialogDescription>
            Каждый вариант включает дерево оргструктуры, связи взаимодействия и
            размещение карточек в схеме. Можно сохранить несколько сценариев
            (текущее, оптимизированное, плановое и т.д.) и переключаться между ними.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Save form */}
          {!showSaveForm ? (
            <Button onClick={() => setShowSaveForm(true)}>
              <Save className="mr-1 h-3.5 w-3.5" /> Сохранить текущее состояние как вариант
            </Button>
          ) : (
            <div className="space-y-3 rounded-md border border-primary/30 bg-primary/5 p-3">
              <div className="grid gap-2 sm:grid-cols-[2fr_3fr]">
                <div>
                  <Label className="text-xs">Название варианта *</Label>
                  <Input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Например: Оптимизация 2025-Q1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Описание (необязательно)</Label>
                  <Input
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Краткое описание сценария"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave} disabled={!newName.trim()}>
                  <Save className="mr-1 h-3.5 w-3.5" /> Сохранить
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setShowSaveForm(false);
                    setNewName("");
                    setNewDescription("");
                  }}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}

          {/* List of variants */}
          {savedVariants.length === 0 ? (
            <div className="rounded-md border border-dashed p-6 text-center">
              <p className="text-sm text-muted-foreground">
                Сохранённых вариантов пока нет. Нажмите кнопку выше, чтобы
                создать первый.
              </p>
            </div>
          ) : (
            <div className="max-h-[60vh] space-y-2 overflow-auto">
              {savedVariants.map((v) => {
                const isCurrent = v.id === currentVariantId;
                const isRenaming = renamingId === v.id;
                const isConfirmingDelete = confirmDeleteId === v.id;
                return (
                  <div
                    key={v.id}
                    className={cn(
                      "rounded-md border p-3 transition-colors",
                      isCurrent ? "border-primary bg-primary/5" : "border-border",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <div className="flex items-center gap-2">
                            <Input
                              autoFocus
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleRename(v.id);
                                if (e.key === "Escape") setRenamingId(null);
                              }}
                              className="h-8 text-sm"
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2"
                              onClick={() => handleRename(v.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2"
                              onClick={() => setRenamingId(null)}
                            >
                              Отмена
                            </Button>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{v.name}</span>
                              {isCurrent && (
                                <Badge variant="default" className="text-[10px]">
                                  Текущий
                                </Badge>
                              )}
                              {isCurrent && isDirty && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] border-amber-500 text-amber-700"
                                >
                                  <AlertTriangle className="mr-1 h-3 w-3" />
                                  Есть изменения
                                </Badge>
                              )}
                            </div>
                            {v.description && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {v.description}
                              </p>
                            )}
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                              <span>Сохранён: {formatDate(v.savedAt)}</span>
                              <span>·</span>
                              <span>{formatVariantSummary(summarizeNodes(v.nodes))}</span>
                              <span>·</span>
                              <span>{v.interactions.length} связей</span>
                              {Object.keys(v.positionOverrides).length > 0 && (
                                <>
                                  <span>·</span>
                                  <span>
                                    {Object.keys(v.positionOverrides).length} перемещённых карточек
                                  </span>
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    {!isRenaming && !isConfirmingDelete && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant={isCurrent ? "secondary" : "default"}
                          onClick={() => handleLoad(v.id)}
                          disabled={isCurrent && !isDirty}
                        >
                          <UploadIcon className="mr-1 h-3.5 w-3.5" />
                          {isCurrent ? "Текущий" : "Загрузить"}
                        </Button>
                        {isCurrent && isDirty && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateVariant(v.id)}
                            title="Обновить сохранённый вариант текущими изменениями"
                          >
                            <Save className="mr-1 h-3.5 w-3.5" /> Обновить
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2"
                          onClick={() => {
                            setRenamingId(v.id);
                            setRenameValue(v.name);
                          }}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" /> Переименовать
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-destructive hover:text-destructive"
                          onClick={() => setConfirmDeleteId(v.id)}
                        >
                          <Trash2 className="mr-1 h-3.5 w-3.5" /> Удалить
                        </Button>
                      </div>
                    )}

                    {/* Delete confirmation */}
                    {isConfirmingDelete && (
                      <div className="mt-2 rounded-md border border-destructive/30 bg-destructive/5 p-2">
                        <p className="text-xs">
                          Удалить вариант «{v.name}»? Это действие необратимо.
                        </p>
                        <div className="mt-1.5 flex gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              deleteVariant(v.id);
                              setConfirmDeleteId(null);
                            }}
                          >
                            Да, удалить
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Отмена
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Load confirmation dialog */}
      <Dialog
        open={confirmLoadId !== null}
        onOpenChange={(o) => !o && setConfirmLoadId(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Загрузить другой вариант?</DialogTitle>
            <DialogDescription>
              В текущем варианте есть несохранённые изменения. Если загрузить
              другой вариант, они будут потеряны. Сначала сохраните текущее
              состояние, если хотите сохранить изменения.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmLoadId(null)}>
              Отмена
            </Button>
            <Button onClick={handleConfirmLoad}>
              Загрузить без сохранения
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
