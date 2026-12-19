"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  OrgNode,
  NodeType,
  Interaction,
  CustomField,
  PositionOverride,
  SavedVariant,
  ViewMode,
} from "./types";
import { buildSeedNodes, buildSeedInteractions } from "./seed-data_А";
import { makeId } from "./seed-data_А";
import { build2025SeedNodes } from "./seed-data-2025_А";
import { removeNodeAndDescendants } from "./tree-utils";
import { DEFAULT_TAX_PARAMS } from "./taxes";
import type { TaxParams } from "./types";
import { DEFAULT_THEME_ID } from "./themes";
import { getRealSalary } from "./real-salaries";

interface OrgState {
  nodes: OrgNode[];
  interactions: Interaction[];
  selectedId: string | null;
  expandedIds: string[];

  // Position overrides для схемы — теперь в store (сохраняются вместе с вариантом)
  positionOverrides: Record<string, PositionOverride>;
  // Состояние свёрнутости узлов в схеме
  collapsedInChartIds: string[];

  // Режим просмотра/редактирования
  viewMode: ViewMode;

  // Цветовая схема
  currentThemeId: string;
  setTheme: (id: string) => void;

  // Налоговые параметры (ставки и предельные базы) — редактируемые
  taxParams: TaxParams;
  setTaxParams: (patch: Partial<TaxParams>) => void;
  setTaxRate: (
    group: "rates" | "ratesOverLimit" | "ndfl",
    key: string,
    value: number,
  ) => void;
  resetTaxParams: () => void;

  // Масштаб и позиция схемы (сохраняются в варианте)
  chartZoom: number;
  chartScrollLeft: number;
  chartScrollTop: number;
  setChartViewport: (zoom: number, scrollLeft: number, scrollTop: number) => void;

  // Сохранённые варианты
  savedVariants: SavedVariant[];
  currentVariantId: string | null;
  /** Признак того, что после загрузки варианта были несохранённые изменения */
  isDirty: boolean;

  // actions: навигация
  selectNode: (id: string | null) => void;
  toggleExpand: (id: string) => void;
  expandAll: () => void;
  collapseAll: () => void;

  // actions: узлы
  addDepartment: (parentId: string, name: string) => string | null;
  addPosition: (
    parentId: string,
    data: {
      name: string;
      plannedRate: number;
      salary: number;
      allowances?: number;
    },
  ) => string | null;
  updatePosition: (id: string, patch: Partial<OrgNode>) => void;
  addEmployee: (
    parentId: string,
    data: {
      name: string;
      rate: number;
      status?: OrgNode["status"];
      /** Старый формат: название должности (для совместимости с деревом) */
      position?: string;
      /** Оклад — у сотрудника наследуется от должности, поле принимается для совместимости */
      salary?: number;
      /** Надбавки — принимается для совместимости с деревом */
      allowances?: number;
    },
  ) => string | null;
  /** Удалить сотрудника и создать на его месте вакансию (если ставка осталась) */
  removeEmployeeToVacancy: (employeeId: string) => void;
  /** Превратить вакансию в сотрудника */
  fillVacancy: (
    vacancyId: string,
    data: { name: string; rate?: number; status?: OrgNode["status"] },
  ) => void;
  updateEmployee: (id: string, patch: Partial<OrgNode>) => void;
  updateDepartment: (id: string, patch: Partial<OrgNode>) => void;
  removeNode: (id: string) => void;
  moveNode: (id: string, newParentId: string) => void;
  setNodeColor: (id: string, color: string | null) => void;

  // actions: кастомные поля
  addCustomField: (nodeId: string, key: string, value: string) => void;
  updateCustomField: (
    nodeId: string,
    fieldId: string,
    patch: Partial<CustomField>,
  ) => void;
  removeCustomField: (nodeId: string, fieldId: string) => void;

  // actions: взаимодействия
  addInteraction: (
    fromId: string,
    toId: string,
    kind: Interaction["kind"],
    note?: string,
  ) => void;
  removeInteraction: (id: string) => void;

  // actions: позиции карточек в схеме
  setPositionOverride: (nodeId: string, pos: PositionOverride) => void;
  resetPositions: () => void;
  setCollapsedInChart: (ids: string[]) => void;
  toggleCollapsedInChart: (id: string) => void;

  // actions: режим просмотра
  setViewMode: (mode: ViewMode) => void;

  // actions: варианты
  saveCurrentAsVariant: (name: string, description?: string) => string;
  updateVariant: (id: string) => void;
  loadVariant: (id: string) => void;
  deleteVariant: (id: string) => void;
  renameVariant: (id: string, name: string) => void;

  // maintenance
  resetToSeed: () => void;
  load2025Seed: () => void;
  importData: (data: {
    nodes: OrgNode[];
    interactions: Interaction[];
    taxParams?: TaxParams;
  }) => void;
}

const initialNodes = buildSeedNodes();
const initialInteractionsData = buildSeedInteractions(initialNodes);
const initialInteractions: Interaction[] = initialInteractionsData.map((i) => ({
  id: makeId("int"),
  ...i,
}));

/** Помощник: вычислить стартовое состояние collapsedInChartIds —
 * сворачиваем все department-узлы с department-детьми, КРОМЕ прямых детей корня. */
function computeInitialCollapsed(nodes: OrgNode[]): string[] {
  const root = nodes.find((n) => n.type === "company");
  if (!root) return [];
  const topLevelDepts = nodes.filter(
    (n) => n.type === "department" && n.parentId === root.id,
  );
  const topLevelIds = new Set(topLevelDepts.map((n) => n.id));
  return nodes
    .filter(
      (n) =>
        n.type === "department" &&
        topLevelIds.has(n.id) &&
        nodes.some((c) => c.type === "department" && c.parentId === n.id),
    )
    .map((n) => n.id);
}

export const useOrgStore = create<OrgState>()(
  persist(
    (set, get) => ({
      nodes: initialNodes,
      interactions: initialInteractions,
      selectedId: initialNodes[0]?.id ?? null,
      expandedIds: initialNodes
        .filter((n) => n.type === "company" || n.type === "department")
        .map((n) => n.id),

      positionOverrides: {},
      collapsedInChartIds: computeInitialCollapsed(initialNodes),

      viewMode: "edit",

      currentThemeId: DEFAULT_THEME_ID,
      setTheme: (id) => set({ currentThemeId: id, isDirty: true }),

      // Налоговые параметры — редактируемые пользователем
      taxParams: DEFAULT_TAX_PARAMS,
      setTaxParams: (patch) =>
        set((s) => ({
          taxParams: { ...s.taxParams, ...patch },
          isDirty: true,
        })),
      setTaxRate: (group, key, value) =>
        set((s) => ({
          taxParams: {
            ...s.taxParams,
            [group]: { ...s.taxParams[group], [key]: value },
          },
          isDirty: true,
        })),
      resetTaxParams: () =>
        set({ taxParams: DEFAULT_TAX_PARAMS, isDirty: true }),

      chartZoom: 1,
      chartScrollLeft: 0,
      chartScrollTop: 0,
      setChartViewport: (zoom, scrollLeft, scrollTop) =>
        set({
          chartZoom: zoom,
          chartScrollLeft: scrollLeft,
          chartScrollTop: scrollTop,
          isDirty: true,
        }),

      savedVariants: (() => {
        // Предустановленные варианты: 2023 и 2025
        const variants: SavedVariant[] = [];
        // Вариант 2023
        const nodes2023 = initialNodes;
        variants.push({
          id: "preset_2023",
          name: "Штатное расписание 2023",
          description: "Штатная расстановка на 31.12.2023 (212 сотрудников, 200.73 ставок)",
          savedAt: "2023-12-31T00:00:00.000Z",
          nodes: nodes2023,
          interactions: initialInteractions,
          positionOverrides: {},
          collapsedInChartIds: computeInitialCollapsed(nodes2023),
          themeId: DEFAULT_THEME_ID,
          chartZoom: 1,
          chartScrollLeft: 0,
          chartScrollTop: 0,
          taxParams: DEFAULT_TAX_PARAMS,
        });
        // Вариант 2025
        const nodes2025 = build2025SeedNodes();
        variants.push({
          id: "preset_2025",
          name: "Штатное расписание 2025",
          description: "Штатная расстановка на 31.12.2025 (128 сотрудников, 123 ставки)",
          savedAt: "2025-12-31T00:00:00.000Z",
          nodes: nodes2025,
          interactions: [],
          positionOverrides: {},
          collapsedInChartIds: computeInitialCollapsed(nodes2025),
          themeId: DEFAULT_THEME_ID,
          chartZoom: 1,
          chartScrollLeft: 0,
          chartScrollTop: 0,
          taxParams: DEFAULT_TAX_PARAMS,
        });
        return variants;
      })(),
      currentVariantId: "preset_2023",
      isDirty: false,

      selectNode: (id) => set({ selectedId: id }),

      toggleExpand: (id) =>
        set((s) => ({
          expandedIds: s.expandedIds.includes(id)
            ? s.expandedIds.filter((x) => x !== id)
            : [...s.expandedIds, id],
        })),

      expandAll: () =>
        set((s) => ({
          expandedIds: s.nodes
            .filter((n) => n.type !== "employee")
            .map((n) => n.id),
        })),

      collapseAll: () => set({ expandedIds: [] }),

      addDepartment: (parentId, name) => {
        if (get().viewMode === "view") return null;
        const trimmed = name.trim();
        if (!trimmed) return null;
        const id = makeId("dept");
        const node: OrgNode = {
          id,
          type: "department",
          name: trimmed,
          parentId,
          collapsed: false,
        };
        set((s) => ({
          nodes: [...s.nodes, node],
          expandedIds: s.expandedIds.includes(parentId)
            ? s.expandedIds
            : [...s.expandedIds, parentId],
          selectedId: id,
          isDirty: true,
        }));
        return id;
      },

      addPosition: (parentId, data) => {
        if (get().viewMode === "view") return null;
        if (!data.name.trim()) return null;
        const id = makeId("pos");
        const node: OrgNode = {
          id,
          type: "position",
          name: data.name.trim(),
          parentId,
          plannedRate: Number(data.plannedRate) || 1,
          salary: Number(data.salary) || 0,
          allowances: Number(data.allowances) || 0,
          collapsed: false,
        };
        set((s) => ({
          nodes: [...s.nodes, node],
          expandedIds: s.expandedIds.includes(parentId)
            ? s.expandedIds
            : [...s.expandedIds, parentId],
          selectedId: id,
          isDirty: true,
        }));
        // Если плановая ставка > 0 и нет сотрудников — создаём вакансию
        if (node.plannedRate && node.plannedRate > 0) {
          const vacancyId = makeId("vac");
          const vacancy: OrgNode = {
            id: vacancyId,
            type: "employee",
            name: "Вакансия",
            parentId: id,
            rate: node.plannedRate,
            status: "vacant",
            isVacancy: true,
          };
          set((s) => ({ nodes: [...s.nodes, vacancy] }));
        }
        return id;
      },

      updatePosition: (id, patch) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id && n.type === "position" ? { ...n, ...patch } : n,
          ),
          isDirty: true,
        }));
      },

      addEmployee: (parentId, data) => {
        if (get().viewMode === "view") return null;
        if (!data.name.trim()) return null;
        const id = makeId("emp");
        const node: OrgNode = {
          id,
          type: "employee",
          name: data.name.trim(),
          parentId,
          rate: Number(data.rate) || 1,
          status: data.status ?? "active",
          customFields: [],
        };
        // При добавлении сотрудника — уменьшаем ставку вакансии (или удаляем её)
        set((s) => {
          const siblings = s.nodes.filter(
            (n) => n.parentId === parentId && n.type === "employee",
          );
          // Ищем вакансию с подходящей ставкой
          const vacancy = siblings.find(
            (n) => n.isVacancy && (n.rate ?? 0) >= (node.rate ?? 0),
          );
          let newNodes = [...s.nodes, node];
          if (vacancy) {
            const newVacancyRate = (vacancy.rate ?? 0) - (node.rate ?? 0);
            if (newVacancyRate > 0.001) {
              newNodes = newNodes.map((n) =>
                n.id === vacancy.id ? { ...n, rate: newVacancyRate } : n,
              );
            } else {
              // Ставка полностью занята — удаляем вакансию
              newNodes = newNodes.filter((n) => n.id !== vacancy.id);
            }
          }
          return {
            nodes: newNodes,
            expandedIds: s.expandedIds.includes(parentId)
              ? s.expandedIds
              : [...s.expandedIds, parentId],
            selectedId: id,
            isDirty: true,
          };
        });
        return id;
      },

      removeEmployeeToVacancy: (employeeId) => {
        if (get().viewMode === "view") return;
        set((s) => {
          const emp = s.nodes.find((n) => n.id === employeeId);
          if (!emp || emp.type !== "employee") return s;
          // Создаём вакансию с освобождённой ставкой
          const vacancyId = makeId("vac");
          const vacancy: OrgNode = {
            id: vacancyId,
            type: "employee",
            name: "Вакансия",
            parentId: emp.parentId,
            rate: emp.rate ?? 1,
            status: "vacant",
            isVacancy: true,
          };
          // Объединяем с существующей вакансией, если есть
          const existingVacancy = s.nodes.find(
            (n) =>
              n.parentId === emp.parentId &&
              n.isVacancy &&
              n.id !== employeeId,
          );
          let newNodes: OrgNode[];
          if (existingVacancy) {
            newNodes = s.nodes
              .filter((n) => n.id !== employeeId)
              .map((n) =>
                n.id === existingVacancy.id
                  ? {
                      ...n,
                      rate: (n.rate ?? 0) + (emp.rate ?? 0),
                    }
                  : n,
              );
          } else {
            newNodes = [...s.nodes.filter((n) => n.id !== employeeId), vacancy];
          }
          return {
            nodes: newNodes,
            selectedId: emp.parentId,
            isDirty: true,
          };
        });
      },

      fillVacancy: (vacancyId, data) => {
        if (get().viewMode === "view") return;
        set((s) => {
          const vac = s.nodes.find((n) => n.id === vacancyId);
          if (!vac || !vac.isVacancy) return s;
          const newRate = data.rate ?? vac.rate ?? 1;
          const remainingRate = (vac.rate ?? 0) - newRate;
          const employeeNode: OrgNode = {
            ...vac,
            id: makeId("emp"),
            name: data.name.trim(),
            rate: newRate,
            status: data.status ?? "active",
            isVacancy: false,
          };
          let newNodes: OrgNode[];
          if (remainingRate > 0.001) {
            // Оставляем вакансию с остатком ставки
            newNodes = [
              ...s.nodes.filter((n) => n.id !== vacancyId),
              { ...vac, rate: remainingRate },
              employeeNode,
            ];
          } else {
            // Вакансия полностью заполнена
            newNodes = [
              ...s.nodes.filter((n) => n.id !== vacancyId),
              employeeNode,
            ];
          }
          return {
            nodes: newNodes,
            selectedId: employeeNode.id,
            isDirty: true,
          };
        });
      },

      updateEmployee: (id, patch) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id && n.type === "employee" ? { ...n, ...patch } : n,
          ),
          isDirty: true,
        }));
      },

      updateDepartment: (id, patch) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id && (n.type === "department" || n.type === "company")
              ? { ...n, ...patch }
              : n,
          ),
          isDirty: true,
        }));
      },

      removeNode: (id) => {
        if (get().viewMode === "view") return;
        set((s) => {
          const node = s.nodes.find((n) => n.id === id);
          if (!node || node.type === "company") return s;
          const newNodes = removeNodeAndDescendants(s.nodes, id);
          const newInteractions = s.interactions.filter(
            (i) => i.fromId !== id && i.toId !== id,
          );
          // Чистим positionOverrides и collapsedInChartIds от удалённых id
          const removedIds = new Set(
            s.nodes.filter((n) => !newNodes.includes(n)).map((n) => n.id),
          );
          const newPositionOverrides: Record<string, PositionOverride> = {};
          for (const [k, v] of Object.entries(s.positionOverrides)) {
            if (!removedIds.has(k)) newPositionOverrides[k] = v;
          }
          const newCollapsedInChart = s.collapsedInChartIds.filter(
            (cid) => !removedIds.has(cid),
          );
          let newSelected = s.selectedId;
          if (s.selectedId === id) {
            newSelected = node.parentId;
          }
          return {
            nodes: newNodes,
            interactions: newInteractions,
            selectedId: newSelected,
            positionOverrides: newPositionOverrides,
            collapsedInChartIds: newCollapsedInChart,
            isDirty: true,
          };
        });
      },

      /**
       * Переместить узел под другого родителя.
       * Защиты:
       *  - нельзя переместить company;
       *  - нельзя переместить узел в самого себя или своего потомка (цикл);
       *  - соблюдает иерархию типов:
       *      department → company | department
       *      position   → department | company
       *      employee   → position | department.
       *  После перемещения раскрывает нового родителя и его предков,
       *  чтобы узел был виден в дереве. Выбор остаётся на перемещённом узле.
       */
      moveNode: (id, newParentId) => {
        if (get().viewMode === "view") return;
        set((s) => {
          if (id === newParentId) return s;
          const node = s.nodes.find((n) => n.id === id);
          if (!node || node.type === "company") return s;
          const parent = s.nodes.find((n) => n.id === newParentId);
          if (!parent) return s;

          // Иерархия: куда какой тип узла может быть перемещён
          const allowedParents: Record<NodeType, NodeType[]> = {
            company: [],
            department: ["company", "department"],
            position: ["department", "company"],
            employee: ["position", "department"],
          };
          const allowed = allowedParents[node.type] ?? [];
          if (!allowed.includes(parent.type)) return s;

          // Защита от циклов: новый родитель не может быть потомком узла
          const descendants = new Set<string>([id]);
          let queue = [id];
          while (queue.length) {
            const cur = queue.shift()!;
            for (const c of s.nodes) {
              if (c.parentId === cur && !descendants.has(c.id)) {
                descendants.add(c.id);
                queue.push(c.id);
              }
            }
          }
          if (descendants.has(newParentId)) return s;

          // Раскрываем нового родителя и всех его предков,
          // чтобы перемещённый узел был сразу виден в дереве
          const expanded = new Set(s.expandedIds);
          expanded.add(newParentId);
          let ancestorId: string | null = parent.parentId ?? null;
          while (ancestorId) {
            expanded.add(ancestorId);
            const anc: OrgNode | undefined = s.nodes.find(
              (n) => n.id === ancestorId,
            );
            ancestorId = anc?.parentId ?? null;
          }

          return {
            nodes: s.nodes.map((n) =>
              n.id === id ? { ...n, parentId: newParentId } : n,
            ),
            expandedIds: Array.from(expanded),
            isDirty: true,
          };
        });
      },

      setNodeColor: (id, color) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id
              ? { ...n, color: color === null ? undefined : color }
              : n,
          ),
          isDirty: true,
        }));
      },

      addCustomField: (nodeId, key, value) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === nodeId
              ? {
                  ...n,
                  customFields: [
                    ...(n.customFields ?? []),
                    { id: makeId("cf"), key: key.trim(), value: value.trim() },
                  ],
                }
              : n,
          ),
          isDirty: true,
        }));
      },

      updateCustomField: (nodeId, fieldId, patch) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === nodeId
              ? {
                  ...n,
                  customFields: (n.customFields ?? []).map((cf) =>
                    cf.id === fieldId ? { ...cf, ...patch } : cf,
                  ),
                }
              : n,
          ),
          isDirty: true,
        }));
      },

      removeCustomField: (nodeId, fieldId) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === nodeId
              ? {
                  ...n,
                  customFields: (n.customFields ?? []).filter(
                    (cf) => cf.id !== fieldId,
                  ),
                }
              : n,
          ),
          isDirty: true,
        }));
      },

      addInteraction: (fromId, toId, kind, note) => {
        if (get().viewMode === "view") return;
        set((s) => {
          if (fromId === toId) return s;
          const exists = s.interactions.some(
            (i) => i.fromId === fromId && i.toId === toId && i.kind === kind,
          );
          if (exists) return s;
          const interaction: Interaction = {
            id: makeId("int"),
            fromId,
            toId,
            kind,
            note: note?.trim(),
          };
          return { interactions: [...s.interactions, interaction], isDirty: true };
        });
      },

      removeInteraction: (id) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          interactions: s.interactions.filter((i) => i.id !== id),
          isDirty: true,
        }));
      },

      setPositionOverride: (nodeId, pos) => {
        if (get().viewMode === "view") return;
        set((s) => ({
          positionOverrides: { ...s.positionOverrides, [nodeId]: pos },
          isDirty: true,
        }));
      },

      resetPositions: () => {
        if (get().viewMode === "view") return;
        set((s) => ({
          positionOverrides: {},
          isDirty: s.isDirty || Object.keys(s.positionOverrides).length > 0,
        }));
      },

      setCollapsedInChart: (ids) =>
        set({ collapsedInChartIds: ids }),

      toggleCollapsedInChart: (id) =>
        set((s) => ({
          collapsedInChartIds: s.collapsedInChartIds.includes(id)
            ? s.collapsedInChartIds.filter((x) => x !== id)
            : [...s.collapsedInChartIds, id],
        })),

      setViewMode: (mode) => set({ viewMode: mode }),

      // === ВАРИАНТЫ ===
      saveCurrentAsVariant: (name, description) => {
        const s = get();
        const id = makeId("variant");
        const variant: SavedVariant = {
          id,
          name: name.trim() || `Вариант ${s.savedVariants.length + 1}`,
          description: description?.trim() || undefined,
          savedAt: new Date().toISOString(),
          nodes: s.nodes,
          interactions: s.interactions,
          positionOverrides: s.positionOverrides,
          collapsedInChartIds: s.collapsedInChartIds,
          themeId: s.currentThemeId,
          chartZoom: s.chartZoom,
          chartScrollLeft: s.chartScrollLeft,
          chartScrollTop: s.chartScrollTop,
          taxParams: s.taxParams,
        };
        set((st) => ({
          savedVariants: [...st.savedVariants, variant],
          currentVariantId: id,
          isDirty: false,
        }));
        return id;
      },

      updateVariant: (id) => {
        const s = get();
        set((st) => ({
          savedVariants: st.savedVariants.map((v) =>
            v.id === id
              ? {
                  ...v,
                  nodes: s.nodes,
                  interactions: s.interactions,
                  positionOverrides: s.positionOverrides,
                  collapsedInChartIds: s.collapsedInChartIds,
                  themeId: s.currentThemeId,
                  chartZoom: s.chartZoom,
                  chartScrollLeft: s.chartScrollLeft,
                  chartScrollTop: s.chartScrollTop,
                  taxParams: s.taxParams,
                  savedAt: new Date().toISOString(),
                }
              : v,
          ),
          currentVariantId: id,
          isDirty: false,
        }));
      },

      loadVariant: (id) => {
        const variant = get().savedVariants.find((v) => v.id === id);
        if (!variant) return;
        set({
          nodes: variant.nodes,
          interactions: variant.interactions,
          positionOverrides: variant.positionOverrides,
          // Поддержка старых вариантов: поле могло называться collapsedIds
          collapsedInChartIds:
            variant.collapsedInChartIds ?? variant.collapsedIds ?? [],
          currentThemeId: variant.themeId,
          chartZoom: variant.chartZoom ?? 1,
          chartScrollLeft: variant.chartScrollLeft ?? 0,
          chartScrollTop: variant.chartScrollTop ?? 0,
          taxParams: variant.taxParams ?? DEFAULT_TAX_PARAMS,
          selectedId:
            variant.nodes.find((n) => n.type === "company")?.id ??
            variant.nodes[0]?.id ??
            null,
          expandedIds: variant.nodes
            .filter((n) => n.type === "company" || n.type === "department")
            .map((n) => n.id),
          currentVariantId: id,
          isDirty: false,
        });
      },

      deleteVariant: (id) =>
        set((s) => ({
          savedVariants: s.savedVariants.filter((v) => v.id !== id),
          currentVariantId:
            s.currentVariantId === id ? null : s.currentVariantId,
        })),

      renameVariant: (id, name) =>
        set((s) => ({
          savedVariants: s.savedVariants.map((v) =>
            v.id === id ? { ...v, name: name.trim() || v.name } : v,
          ),
        })),

      load2025Seed: () => {
        const freshNodes = build2025SeedNodes();
        set({
          nodes: freshNodes,
          interactions: [],
          selectedId: freshNodes[0]?.id ?? null,
          expandedIds: freshNodes
            .filter((n) => n.type === "company" || n.type === "department")
            .map((n) => n.id),
          positionOverrides: {},
          collapsedInChartIds: computeInitialCollapsed(freshNodes),
          currentThemeId: DEFAULT_THEME_ID,
          taxParams: DEFAULT_TAX_PARAMS,
          chartZoom: 1,
          chartScrollLeft: 0,
          chartScrollTop: 0,
          currentVariantId: null,
          isDirty: true,
        });
      },

      resetToSeed: () => {
        const freshNodes = buildSeedNodes();
        set({
          nodes: freshNodes,
          interactions: buildSeedInteractions(freshNodes).map((i) => ({
            id: makeId("int"),
            ...i,
          })),
          selectedId: freshNodes[0]?.id ?? null,
          expandedIds: freshNodes
            .filter((n) => n.type === "company" || n.type === "department")
            .map((n) => n.id),
          positionOverrides: {},
          collapsedInChartIds: computeInitialCollapsed(freshNodes),
          currentThemeId: DEFAULT_THEME_ID,
          taxParams: DEFAULT_TAX_PARAMS,
          chartZoom: 1,
          chartScrollLeft: 0,
          chartScrollTop: 0,
          currentVariantId: null,
          isDirty: false,
        });
      },

      importData: (data) => {
        const freshNodes = data.nodes;
        set({
          nodes: freshNodes,
          interactions: data.interactions,
          selectedId: freshNodes[0]?.id ?? null,
          expandedIds: freshNodes
            .filter((n) => n.type !== "employee")
            .map((n) => n.id),
          positionOverrides: {},
          collapsedInChartIds: computeInitialCollapsed(freshNodes),
          currentThemeId: DEFAULT_THEME_ID,
          taxParams: data.taxParams ?? DEFAULT_TAX_PARAMS,
          chartZoom: 1,
          chartScrollLeft: 0,
          chartScrollTop: 0,
          currentVariantId: null,
          isDirty: true,
        });
      },
    }),
    {
      name: "org-fot-store-v2",
      version: 5,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Partial<OrgState> | undefined;
        if (!state || !Array.isArray(state.nodes)) {
          return persistedState as OrgState;
        }

        // Версия 5: добавляем предустановленные варианты, если их нет
        if (version < 5) {
          const savedVariants = state.savedVariants ?? [];
          const has2023 = savedVariants.some(
            (v) => v.id === "preset_2023",
          );
          const has2025 = savedVariants.some(
            (v) => v.id === "preset_2025",
          );
          if (!has2023 || !has2025) {
            const newVariants = [...savedVariants];
            if (!has2023) {
              newVariants.push({
                id: "preset_2023",
                name: "Штатное расписание 2023",
                description:
                  "Штатная расстановка на 31.12.2023 (212 сотрудников, 200.73 ставок)",
                savedAt: "2023-12-31T00:00:00.000Z",
                nodes: buildSeedNodes(),
                interactions: buildSeedInteractions(buildSeedNodes()).map(
                  (i) => ({ id: makeId("int"), ...i }),
                ),
                positionOverrides: {},
                collapsedInChartIds: computeInitialCollapsed(buildSeedNodes()),
                themeId: DEFAULT_THEME_ID,
                chartZoom: 1,
                chartScrollLeft: 0,
                chartScrollTop: 0,
                taxParams: DEFAULT_TAX_PARAMS,
              });
            }
            if (!has2025) {
              const nodes2025 = build2025SeedNodes();
              newVariants.push({
                id: "preset_2025",
                name: "Штатное расписание 2025",
                description:
                  "Штатная расстановка на 31.12.2025 (128 сотрудников, 123 ставки)",
                savedAt: "2025-12-31T00:00:00.000Z",
                nodes: nodes2025,
                interactions: [],
                positionOverrides: {},
                collapsedInChartIds: computeInitialCollapsed(nodes2025),
                themeId: DEFAULT_THEME_ID,
                chartZoom: 1,
                chartScrollLeft: 0,
                chartScrollTop: 0,
                taxParams: DEFAULT_TAX_PARAMS,
              });
            }
            (state as OrgState).savedVariants = newVariants;
          }
        }

        // Если уже есть position-узлы версии 4+ — миграция структуры не нужна
        const hasPositions = state.nodes.some((n) => n.type === "position");
        if (hasPositions && version >= 4) {
          return state as OrgState;
        }
        // Если есть position-узлы, но версия < 4 — обновим оклады из Т-3
        if (hasPositions) {
          // Обновляем salary для position-узлов из реальных данных Т-3
          // (нужно, т.к. в версии 3 оклады были придуманные)
          const updatedNodes = state.nodes.map((n) => {
            if (n.type === "position" && n.parentId) {
              const dept = state.nodes!.find((d) => d.id === n.parentId);
              if (dept) {
                const realSalary = getRealSalary(dept.name, n.name);
                if (realSalary > 0) {
                  return { ...n, salary: realSalary };
                }
              }
            }
            return n;
          });
          return { ...state, nodes: updatedNodes } as OrgState;
        }

        // Миграция: для каждого employee с полем `position` и parentId === department,
        // создаём position-узел и перемещаем employee под него
        const oldNodes = state.nodes as OrgNode[];
        const newNodes: OrgNode[] = [];
        // Map: departmentId + positionName → positionId
        const positionMap = new Map<string, string>();

        // Сначала копируем все не-employee узлы
        for (const n of oldNodes) {
          if (n.type !== "employee") {
            newNodes.push(n);
          }
        }

        // Затем обрабатываем employees
        for (const emp of oldNodes) {
          if (emp.type !== "employee") continue;
          // Проверяем, есть ли у сотрудника поле `position` (старый формат)
          // и его родитель — department или company (не position)
          const parent = newNodes.find((n) => n.id === emp.parentId);
          const oldPositionName = (emp as OrgNode & { position?: string }).position;

          if (oldPositionName && parent && (parent.type === "department" || parent.type === "company")) {
            // Старый формат → создаём position-узел
            const mapKey = `${emp.parentId}|${oldPositionName}`;
            let positionId = positionMap.get(mapKey);
            if (!positionId) {
              positionId = makeId("pos");
              const salary = emp.salary ?? 0;
              const allowances = emp.allowances ?? 0;
              newNodes.push({
                id: positionId,
                type: "position",
                name: oldPositionName,
                parentId: emp.parentId,
                plannedRate: 0, // будет вычислен ниже
                salary,
                allowances,
                collapsed: false,
              });
              positionMap.set(mapKey, positionId);
            }
            // Добавляем employee под position
            newNodes.push({
              id: emp.id,
              type: "employee",
              name: emp.name,
              parentId: positionId,
              rate: emp.rate ?? 1,
              status: emp.status,
              isVacancy: emp.isVacancy,
              customFields: emp.customFields,
              color: emp.color,
              collapsed: emp.collapsed,
            });
          } else if (parent && parent.type === "position") {
            // Уже новая структура — просто копируем
            newNodes.push(emp);
          } else {
            // Неизвестный формат — копируем как есть
            newNodes.push(emp);
          }
        }

        // Вычисляем plannedRate для position как сумму ставок employees
        for (const pos of newNodes) {
          if (pos.type === "position") {
            const empChildren = newNodes.filter(
              (n) => n.parentId === pos.id && n.type === "employee",
            );
            pos.plannedRate = empChildren.reduce((sum, e) => sum + (e.rate ?? 0), 0);
          }
        }

        return {
          ...state,
          nodes: newNodes,
        } as OrgState;
      },
    },
  ),
);

/** Экспортировать данные в JSON */
export function exportOrgData(): string {
  const state = useOrgStore.getState();
  return JSON.stringify(
    {
      nodes: state.nodes,
      interactions: state.interactions,
      positionOverrides: state.positionOverrides,
      currentThemeId: state.currentThemeId,
      taxParams: state.taxParams,
      currentVariantId: state.currentVariantId,
      savedVariants: state.savedVariants,
      exportedAt: new Date().toISOString(),
    },
    null,
    2,
  );
}
