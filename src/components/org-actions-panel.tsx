"use client";

import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import { findNode } from "@/lib/tree-utils";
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
import { Plus, Trash2, Building2, AlertTriangle, CornerDownRight } from "lucide-react";
import { toast } from "sonner";
import type { OrgNode } from "@/lib/types";

/**
 * OrgActionsPanel — панель кнопок над оргструктурой.
 *
 * «Создать подразделение» — добавляет department В ВЫБРАННЫЙ узел:
 *   - если выбран company или department — внутрь него;
 *   - если выбран position/employee — в ближайший родительский
 *     department/company (подразделение не может подчиняться должности);
 *   - если ничего не выбрано — в корневую организацию.
 *   Цель создания показывается в диалоге.
 *
 * «Удалить подразделение» — удаляет выбранный department
 * со всем поддеревом (должности, сотрудники) и всеми связями.
 */
export function OrgActionsPanel() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");

  const nodes = useOrgStore((s) => s.nodes);
  const selectedId = useOrgStore((s) => s.selectedId);
  const selectNode = useOrgStore((s) => s.selectNode);
  const addDepartment = useOrgStore((s) => s.addDepartment);
  const removeNode = useOrgStore((s) => s.removeNode);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const root = nodes.find((n) => n.type === "company");
  const selectedNode = selectedId ? findNode(nodes, selectedId) : undefined;

  // Цель для создания нового подразделения:
  // идём от выбранного узла вверх, пока не встретим company/department.
  const createTarget = useMemo<OrgNode | undefined>(() => {
    if (!root) return undefined;
    let cur = selectedNode;
    while (cur) {
      if (cur.type === "company" || cur.type === "department") return cur;
      cur = cur.parentId ? findNode(nodes, cur.parentId) : undefined;
    }
    return root;
  }, [nodes, selectedNode, root]);

  const targetIsRoot = createTarget?.id === root?.id;

  // Можно ли создать: есть цель (company или department)
  const canCreate = !!createTarget && !isViewMode;

  // Можно ли удалить: выбран department (не company, не position, не employee)
  const canDelete = !isViewMode && selectedNode?.type === "department";

  const handleCreateClick = () => {
    if (!createTarget) {
      toast.error(
        "Нет корневой организации. Создайте новое расписание через «Файл → Создать»."
      );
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
    if (!createTarget) return;

    const id = addDepartment(createTarget.id, name);
    if (id) {
      toast.success(
        `Подразделение «${name}» создано в «${createTarget.name}»`
      );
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

    // Запоминаем родителя, чтобы после удаления открыть его карточку
    const parentId = selectedNode.parentId;

    // Удаляем узел (store сделает cascade для потомков)
    removeNode(selectedNode.id);

    // Обновляем interactions
    if (remainingInteractions.length !== interactions.length) {
      useOrgStore.setState({ interactions: remainingInteractions });
    }

    // Переводим выбор на родителя удалённого узла
    selectNode(parentId ?? null);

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
          title={
            createTarget
              ? `Создать подразделение внутри «${createTarget.name}»`
              : "Создать новое подразделение"
          }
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
          title={
            canDelete
              ? "Удалить выбранное подразделение"
              : "Выберите подразделение для удаления"
          }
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
              Новое подразделение будет добавлено{" "}
              {targetIsRoot ? "в корневую организацию" : "в выбранный узел"}{" "}
              <strong>«{createTarget?.name}»</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            <div className="flex items-start gap-1.5">
              <CornerDownRight className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>
                Чтобы создать подразделение внутри другого подразделения —
                сначала выберите его в схеме или в списке, затем нажмите
                «Создать подразделение».
              </span>
            </div>
          </div>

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
              Вы собираетесь удалить подразделение{" "}
              <strong>«{selectedNode?.name}»</strong>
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
