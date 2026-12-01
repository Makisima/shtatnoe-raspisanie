"use client";

import { useMemo, useState } from "react";
// ИСПРАВЛЕНО: импорты из новых мест
import { useOrgTree, useCreateNode, useUpdateNode, useDeleteNode } from "@/lib/api-hooks";
import { useUIStore } from "@/lib/ui-store";
import { getChildren, rollupNode } from "@/lib/tree-utils";
import { formatRubShort } from "@/lib/taxes";
import type { OrgNode } from "@/lib/types";
import {
  ChevronRight,
  ChevronDown,
  Plus,
  Trash2,
  MoreHorizontal,
  User,
  Briefcase,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { renderNodeIcon, STATUS_LABELS, STATUS_COLORS } from "./org-helpers";
import { cn } from "@/lib/utils";

interface TreeNodeProps {
  node: OrgNode;
  depth: number;
}

function TreeNode({ node, depth }: TreeNodeProps) {
  // ИСПРАВЛЕНО: все данные из useOrgTree, UI из useUIStore
  const { data } = useOrgTree();
  const nodes = data?.nodes || [];
  const taxParams = data?.taxParams;

  const expandedIds = useUIStore((s) => s.expandedIds);
  const selectedNodeId = useUIStore((s) => s.selectedNodeId);
  const setSelectedNodeId = useUIStore((s) => s.setSelectedNodeId);
  const toggleExpand = useUIStore((s) => s.toggleExpand);
  const viewMode = useUIStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const createNode = useCreateNode();
  const updateNode = useUpdateNode();
  const deleteNode = useDeleteNode();

  const isExpanded = expandedIds.includes(node.id);
  const isSelected = selectedNodeId === node.id;
  const hasChildren = nodes.some((n) => n.parentId === node.id);

  const children = useMemo(
    () => (isExpanded ? getChildren(nodes, node.id) : []),
    [nodes, node.id, isExpanded],
  );

  // ИСПРАВЛЕНО: передаём taxParams третьим аргументом
  const rollup = useMemo(
    () => (node.type === "employee" || !taxParams ? null : rollupNode(nodes, node.id, taxParams)),
    [nodes, node.id, node.type, taxParams],
  );

  const iconNode = renderNodeIcon(node);

  // Обёртки для сохранения сигнатуры
  const addDepartment = (parentId: string, name: string) =>
    createNode.mutate({ type: "department", parentId, name });
  const addPosition = (parentId: string, name: string, salary: number, plannedRate: number) =>
    createNode.mutate({ type: "position", parentId, name, salary, plannedRate });
  const addEmployee = (parentId: string, name: string, rate: number) =>
    createNode.mutate({ type: "employee", parentId, name, rate });
  const removeNode = (id: string) => deleteNode.mutate(id);

  const handleAddDept = () => {
    const name = prompt("Название нового подразделения:");
    if (name) {
      addDepartment(node.id, name);
      if (!isExpanded) toggleExpand(node.id);
    }
  };

  const handleAddPosition = () => {
    const name = prompt("Название должности:");
    if (!name) return;
    const salaryStr = prompt("Оклад (руб/мес, полная ставка):", "80000") ?? "80000";
    const salary = Number(salaryStr) || 0;
    const rateStr = prompt("Штатная численность (ставок):", "1") ?? "1";
    const plannedRate = Number(rateStr) || 1;
    addPosition(node.id, name, salary, plannedRate);
    if (!isExpanded) toggleExpand(node.id);
  };

  const handleAddEmp = () => {
    const name = prompt("ФИО нового сотрудника:");
    if (!name) return;
    const rateStr = prompt("Ставка (например 1, 0.5, 0.25):", "1") ?? "1";
    const rate = Number(rateStr) || 1;
    // В новой архитектуре сотрудник добавляется ПОД должность
    addEmployee(node.id, name, rate);
    if (!isExpanded) toggleExpand(node.id);
  };

  const handleRename = () => {
    const label = node.type === "employee" ? "ФИО" : "Название";
    const newName = prompt(`${label}:`, node.name);
    if (newName && newName !== node.name) {
      updateNode.mutate({ id: node.id, name: newName });
    }
  };

  const handleDelete = () => {
    if (
      confirm(
        `Удалить «${node.name}» со всеми подчинёнными узлами? Действие необратимо.`,
      )
    ) {
      removeNode(node.id);
    }
  };

  // В режиме просмотра — простой div без контекстного меню и без кнопок добавления
  if (isViewMode) {
    return (
      <div
        role="treeitem"
        aria-expanded={hasChildren ? isExpanded : undefined}
        aria-selected={isSelected}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setSelectedNodeId(node.id);
          } else if (e.key === "ArrowRight" && hasChildren && !isExpanded) {
            toggleExpand(node.id);
          } else if (e.key === "ArrowLeft" && hasChildren && isExpanded) {
            toggleExpand(node.id);
          }
        }}
        onClick={() => setSelectedNodeId(node.id)}
        className={cn(
          "group flex items-center gap-1 rounded-md px-1.5 py-1.5 cursor-pointer transition-colors",
          "hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isSelected && "bg-primary/10 ring-1 ring-primary/30",
        )}
        style={{ paddingLeft: depth * 14 + 6 }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand(node.id);
            }}
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-muted"
            aria-label={isExpanded ? "Свернуть" : "Развернуть"}
          >
            {isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <span className="inline-block h-4 w-4 shrink-0" />
        )}
        {iconNode}
        <span
          className={cn(
            "flex-1 truncate text-sm",
            node.type === "company" && "font-semibold",
            node.type === "department" && "font-medium",
          )}
          title={node.name}
        >
          {node.name}
        </span>
        {node.type === "employee" && node.isVacancy && (
          <Badge
            variant="outline"
            className="px-1 py-0 text-[10px] font-normal border-amber-500 text-amber-700"
          >
            Вакансия
          </Badge>
        )}
        {node.type === "employee" &&
          node.status &&
          node.status !== "active" &&
          !node.isVacancy && (
            <Badge
              variant="outline"
              className={cn(
                "px-1 py-0 text-[10px] font-normal",
                STATUS_COLORS[node.status as string] ?? "",
              )}
            >
              {STATUS_LABELS[node.status as string] ?? node.status}
            </Badge>
          )}
        {node.type === "employee" && node.rate !== undefined && (
          <span
            className={cn(
              "text-[10px] tabular-nums",
              node.isVacancy ? "text-amber-700" : "text-muted-foreground",
            )}
          >
            {node.rate.toFixed(2)}
          </span>
        )}
        {node.type === "position" && (
          <span className="text-[10px] tabular-nums text-muted-foreground">
            {(node.plannedRate ?? 0).toFixed(2)} ст.
          </span>
        )}
        {rollup && (
          <span className="hidden items-center gap-2 text-[11px] tabular-nums text-muted-foreground sm:flex">
            <span title="Сотрудников в поддереве">{rollup.headcount} чел.</span>
            <span title="Месячный ФОТ поддерева">
              {formatRubShort(rollup.monthlyFot)}
            </span>
          </span>
        )}
      </div>
    );
  }

  // ИСПРАВЛЕНО: контекстное меню адаптировано под иерархию
  // company/department → "Add department" + "Add position"
  // position → "Add employee"
  const canAddDepartment = node.type === "company" || node.type === "department";
  const canAddPosition = node.type === "department";
  const canAddEmployee = node.type === "position";

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          role="treeitem"
          aria-expanded={hasChildren ? isExpanded : undefined}
          aria-selected={isSelected}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setSelectedNodeId(node.id);
            } else if (e.key === "ArrowRight" && hasChildren && !isExpanded) {
              toggleExpand(node.id);
            } else if (e.key === "ArrowLeft" && hasChildren && isExpanded) {
              toggleExpand(node.id);
            }
          }}
          onClick={() => setSelectedNodeId(node.id)}
          className={cn(
            "group flex items-center gap-1 rounded-md px-1.5 py-1.5 cursor-pointer transition-colors",
            "hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isSelected && "bg-primary/10 ring-1 ring-primary/30",
          )}
          style={{ paddingLeft: depth * 14 + 6 }}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(node.id);
              }}
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-muted"
              aria-label={isExpanded ? "Свернуть" : "Развернуть"}
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <span className="inline-block h-4 w-4 shrink-0" />
          )}

          {iconNode}

          <span
            className={cn(
              "flex-1 truncate text-sm",
              node.type === "company" && "font-semibold",
              node.type === "department" && "font-medium",
            )}
            title={node.name}
          >
            {node.name}
          </span>

          {node.type === "employee" && node.status && node.status !== "active" && (
            <Badge
              variant="outline"
              className={cn(
                "px-1 py-0 text-[10px] font-normal",
                STATUS_COLORS[node.status as string] ?? "",
              )}
            >
              {STATUS_LABELS[node.status as string] ?? node.status}
            </Badge>
          )}
          {node.type === "employee" && node.rate !== undefined && (
            <span className="text-[10px] tabular-nums text-muted-foreground">
              {node.rate.toFixed(2)}
            </span>
          )}

          {rollup && (
            <span className="hidden items-center gap-2 text-[11px] tabular-nums text-muted-foreground sm:flex">
              <span title="Сотрудников в поддереве">{rollup.headcount} чел.</span>
              <span title="Месячный ФОТ поддерева">
                {formatRubShort(rollup.monthlyFot)}
              </span>
            </span>
          )}

          {/* Быстрая кнопка добавления — зависит от типа узла */}
          {canAddEmployee && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleAddEmp();
              }}
              className="hidden h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground group-hover:flex"
              title="Добавить сотрудника"
              aria-label="Добавить сотрудника"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-56">
        {canAddDepartment && (
          <ContextMenuItem onClick={handleAddDept}>
            <Building2 className="mr-2 h-4 w-4" /> Добавить подразделение
          </ContextMenuItem>
        )}
        {canAddPosition && (
          <ContextMenuItem onClick={handleAddPosition}>
            <Briefcase className="mr-2 h-4 w-4" /> Добавить должность
          </ContextMenuItem>
        )}
        {canAddEmployee && (
          <ContextMenuItem onClick={handleAddEmp}>
            <User className="mr-2 h-4 w-4" /> Добавить сотрудника
          </ContextMenuItem>
        )}
        <ContextMenuSeparator />
        <ContextMenuItem onClick={handleRename}>
          <MoreHorizontal className="mr-2 h-4 w-4" /> Переименовать
        </ContextMenuItem>
        {node.type !== "company" && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem
              onClick={handleDelete}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" /> Удалить…
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
      {hasChildren && isExpanded && (
        <div role="group">
          {children.map((child) => (
            <TreeNode key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </ContextMenu>
  );
}

export function OrgTree() {
  const { data } = useOrgTree();
  const nodes = data?.nodes || [];
  const expandAll = useUIStore((s) => s.expandAll);
  const collapseAll = useUIStore((s) => s.collapseAll);
  const [filter, setFilter] = useState("");

  const root = nodes.find((n) => n.type === "company");

  if (!root) {
    return (
      <div className="p-4 text-sm text-muted-foreground">
        Структура пуста. Обратитесь к администратору для инициализации данных.
      </div>
    );
  }

  const handleExpandAll = () => {
    const allIds = nodes.map((n) => n.id);
    expandAll(allIds);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Поиск по имени/должности…"
          className="h-8 flex-1 rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={handleExpandAll}
          className="h-8 px-2"
          title="Развернуть все"
        >
          <ChevronDown className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={collapseAll}
          className="h-8 px-2"
          title="Свернуть все"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-auto p-1.5" role="tree">
        <FilteringTreeRoot root={root} filter={filter} />
      </div>
    </div>
  );
}

/** Если фильтр задан — показываем все совпадения плоско, иначе обычное дерево */
function FilteringTreeRoot({
  root,
  filter,
}: {
  root: OrgNode;
  filter: string;
}) {
  const { data } = useOrgTree();
  const nodes = data?.nodes || [];
  const setSelectedNodeId = useUIStore((s) => s.setSelectedNodeId);

  if (!filter.trim()) {
    return <TreeNode node={root} depth={0} />;
  }

  const q = filter.toLowerCase();
  const matches = nodes.filter(
    (n) =>
      n.type === "employee" &&
      n.name.toLowerCase().includes(q),
  );

  if (matches.length === 0) {
    return (
      <div className="p-4 text-sm text-muted-foreground">
        Ничего не найдено.
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {matches.map((n) => (
        <button
          key={n.id}
          onClick={() => setSelectedNodeId(n.id)}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
        >
          <User className="h-4 w-4 text-muted-foreground" />
          <div className="flex-1 truncate">
            <div className="truncate">{n.name}</div>
          </div>
        </button>
      ))}
    </div>
  );
}
