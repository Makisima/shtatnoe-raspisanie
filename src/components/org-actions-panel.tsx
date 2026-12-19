"use client";

import { useState } from "react";
import { useOrgStore } from "@/lib/store";
import { useUIStore } from "@/lib/ui-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Trash2, Building2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

/**
 * OrgActionsPanel — панель кнопок над оргструктурой.
 * Кнопки: «Создать подразделение», «Удалить подразделение».
 * «Создать» — добавляет department под корневой company.
 * «Удалить» — удаляет выбранный узел (если это department).
 */
export function OrgActionsPanel() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");

  const nodes = useOrgStore((s) => s.nodes);
  const addDepartment = useOrgStore((s) => s.addDepartment);
  const removeNode = useOrgStore((s) => s.removeNode);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const selectedId = useUIStore((s) => s.selectedNodeId);

  const root = nodes.find((n) => n.type === "company");
  const selectedNode = selectedId ? nodes.find((n) => n.id === selectedId) : undefined;

  // Можно ли создать: нужен root (company)
  const canCreate = !!root && !isViewMode;

  // Можно ли удалить: выбран department (не company, не position, не employee)
  const canDelete =
    !isViewMode && selectedNode?.type === "department";

  const handleCreateClick = () => {
    if (!root) {
      toast.error("Нет корневой организации. Создайте новое расписание через «Файл → Создать».");
      return;
    }
    setNewDeptName("");
    setShowCreateDialog(true);
  };

  const handleCreateConfirm = () => {
    const name = newDeptName.trim();
    if (!name) {
      toast.error("Введите название подразделения");
      return;
    }
    if (!root) return;

    const id = addDepartment(root.id, name);
    if (id) {
      toast.success(`Подразделение «${name}» создано`);
      setShowCreateDialog(false);
      setNewDeptName("");
    } else {
      toast.error("Не удалось создать подразделение");
    }
  };

  const handleDeleteClick = () => {
    if (!selectedNode || selectedNode.type !== "department") {
      toast.error("Выберите подразделение для удаления");
      return;
    }
    setShowDeleteDialog(true);
  };

  const handleDeleteConfirm = () => {
    if (!selectedNode) return;

    // Удаляем сам узел и всех потомков (cascade в store.removeNode)
    // Также удаляем все связи, где этот узел участвует
    const interactions = useOrgStore.getState().interactions;
    const toRemove = new Set<string>();

    // Собираем все ID в поддереве
    const collectIds = (id: string) => {
      toRemove.add(id);
      nodes
        .filter((n) => n.parentId === id)
        .forEach((child) => collectIds(child.id));
    };
    collectIds(selectedNode.id);

    // Удаляем связи, где участвуют удаляемые узлы
    const remainingInteractions = interactions.filter(
      (i) => !toRemove.has(i.fromId) && !toRemove.has(i.toId)
    );

    // Удаляем узел (store сделает cascade для потомков)
    removeNode(selectedNode.id);

    // Обновляем interactions
    if (remainingInteractions.length !== interactions.length) {
      useOrgStore.setState({ interactions: remainingInteractions });
    }

    // Сбрасываем выбор
    useUIStore.getState().setSelectedNodeId(null);

    toast.success(`Подразделение «${selectedNode.name}» удалено`);
    setShowDeleteDialog(false);
  };

  if (isViewMode) return null;

  return (
    <>
      <div className="flex items-center gap-1.5 px-2 py-1.5 border-b bg-muted/20">
        <Button
          size="sm"
          variant="outline"
          onClick={handleCreateClick}
          disabled={!canCreate}
          className="h-7 px-2 text-xs gap-1"
          title="Создать новое подразделение"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Создать подразделение</span>
          <span className="sm:hidden">Подразделение</span>
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={handleDeleteClick}
          disabled={!canDelete}
          className="h-7 px-2 text-xs gap-1 text-red-600 hover:text-red-700"
          title={canDelete ? "Удалить выбранное подразделение" : "Выберите подразделение для удаления"}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Удалить подразделение</span>
          <span className="sm:hidden">Удалить</span>
        </Button>
      </div>

      {/* Диалог «Создать подразделение» */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              Создать подразделение
            </DialogTitle>
            <DialogDescription>
              Новое подразделение будет добавлено в корневую организацию
              {root ? ` «${root.name}»` : ""}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="dept-name">Название подразделения *</Label>
              <Input
                id="dept-name"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="Например: Бухгалтерия, Производственный отдел, Цех №1…"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newDeptName.trim()) {
                    handleCreateConfirm();
                  }
                }}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Отмена
            </Button>
            <Button
              onClick={handleCreateConfirm}
              disabled={!newDeptName.trim()}
            >
              <Plus className="h-4 w-4 mr-2" />
              Создать
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Диалог «Удалить подразделение» */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Удалить подразделение
            </DialogTitle>
            <DialogDescription>
              Вы собираетесь удалить подразделение <strong>«{selectedNode?.name}»</strong>
              со всеми дочерними должностями и сотрудниками.
              Все связи этого подразделения также будут удалены.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
            ⚠️ Это действие необратимо. Все данные о должностях, сотрудниках
            и связях в этом подразделении будут потеряны.
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Отмена
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm}>
              <Trash2 className="h-4 w-4 mr-2" />
              Удалить полностью
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
