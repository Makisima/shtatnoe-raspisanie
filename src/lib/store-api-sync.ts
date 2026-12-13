"use client";
/**
 * store-api-sync.ts — синхронизация Zustand store с серверным API.
 * Принцип:
 * syncFromServer() — загружает данные из /api/org/tree → заполняет store
 * syncToServer*() — обёртки для мутаций: обновляют store + отправляют на сервер
 * Store остаётся единственным источником правды для UI (как в shtatka).
 * Сервер используется для персистентности и multi-user синхронизации.
 */
import { useOrgStore } from "./store";
import type { OrgNode, TaxParams, Interaction } from "./types";

/** Загрузить данные с сервера → заполнить store */
export async function syncFromServer(): Promise<void> {
  try {
    const res = await fetch("/api/org/tree");
    if (!res.ok) {
      console.warn("[sync] /api/org/tree returned", res.status);
      return;
    }
    const data = await res.json();
    // Нормализация: сервер может вернуть tree или nodes
    const rawNodes = data.nodes || data.tree || [];
    // Flatten вложенного дерева в плоский массив (сервер возвращает nested)
    const flatNodes = flattenTree(rawNodes);
    const taxParams = data.taxParams;
    const interactions = data.interactions || [];

    // Заполняем store данными с сервера
    useOrgStore.setState({
      nodes: flatNodes,
      taxParams: taxParams || useOrgStore.getState().taxParams,
      interactions,
    });
    console.log(
      `[sync] Загружено с сервера: ${flatNodes.length} узлов, ${interactions.length} связей`
    );
  } catch (err) {
    console.error("[sync] Ошибка загрузки с сервера:", err);
  }
}

/** Плоское дерево из вложенного */
function flattenTree(nodes: any[]): OrgNode[] {
  const result: OrgNode[] = [];
  for (const node of nodes) {
    const { children, ...rest } = node;
    result.push(rest as OrgNode);
    if (children && children.length > 0) {
      result.push(...flattenTree(children));
    }
  }
  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Обёртки для мутаций — обновляют store + отправляют на сервер
// ─────────────────────────────────────────────────────────────────────────────

/** Создать узел на сервере */
async function apiCreateNode(node: Partial<OrgNode> & { type: string; name: string }): Promise<void> {
  try {
    await fetch("/api/org/nodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(node),
    });
  } catch (err) {
    console.error("[sync] Ошибка создания узла:", err);
  }
}

/** Обновить узел на сервере */
async function apiUpdateNode(id: string, patch: Partial<OrgNode>): Promise<void> {
  try {
    await fetch(`/api/org/nodes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  } catch (err) {
    console.error("[sync] Ошибка обновления узла:", err);
  }
}

/** Удалить узел на сервере */
async function apiDeleteNode(id: string): Promise<void> {
  try {
    await fetch(`/api/org/nodes/${id}`, { method: "DELETE" });
  } catch (err) {
    console.error("[sync] Ошибка удаления узла:", err);
  }
}

/** Сохранить налоговые настройки на сервере */
export async function syncTaxParams(params: TaxParams): Promise<void> {
  try {
    await fetch("/api/tax-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
  } catch (err) {
    console.error("[sync] Ошибка сохранения налогов:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Патчим store методы — добавляем API-синхронизацию
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Инициализация: оборачивает методы store API-вызовами.
 * Вызывается один раз при загрузке приложения (в Providers).
 */
export function initStoreApiSync(): void {
  const store = useOrgStore.getState();
  // Сохраняем оригинальные методы
  const orig = {
    addDepartment: store.addDepartment,
    addPosition: store.addPosition,
    addEmployee: store.addEmployee,
    updatePosition: store.updatePosition,
    updateEmployee: store.updateEmployee,
    updateDepartment: store.updateDepartment,
    removeNode: store.removeNode,
    setNodeColor: store.setNodeColor,
    removeEmployeeToVacancy: store.removeEmployeeToVacancy,
    fillVacancy: store.fillVacancy,
    setTaxParams: store.setTaxParams,
  };

  // Обёртки: store mutation + API call
  useOrgStore.setState({
    addDepartment: (parentId, name) => {
      const id = orig.addDepartment(parentId, name);
      if (id) {
        void apiCreateNode({ id, type: "department", parentId, name });
      }
      return id;
    },
    addPosition: (parentId, data) => {
      const id = orig.addPosition(parentId, data);
      if (id) {
        void apiCreateNode({
          id,
          type: "position",
          parentId,
          name: data.name,
          plannedRate: data.plannedRate,
          salary: data.salary,
          allowances: data.allowances || 0,
        });
      }
      return id;
    },
    addEmployee: (parentId, data) => {
      const id = orig.addEmployee(parentId, data);
      if (id) {
        void apiCreateNode({
          id,
          type: "employee",
          parentId,
          name: data.name,
          rate: data.rate,
        });
      }
      return id;
    },
    updatePosition: (id, patch) => {
      orig.updatePosition(id, patch);
      void apiUpdateNode(id, patch);
    },
    updateEmployee: (id, patch) => {
      orig.updateEmployee(id, patch);
      void apiUpdateNode(id, patch);
    },
    updateDepartment: (id, patch) => {
      orig.updateDepartment(id, patch);
      void apiUpdateNode(id, patch);
    },
    removeNode: (id) => {
      orig.removeNode(id);
      void apiDeleteNode(id);
    },
    setNodeColor: (id, color) => {
      orig.setNodeColor(id, color);
      // ИСПРАВЛЕНО: используем undefined вместо null, чтобы избежать TS2322
      void apiUpdateNode(id, { color: color ?? undefined });
    },
    removeEmployeeToVacancy: (employeeId) => {
      orig.removeEmployeeToVacancy(employeeId);
      void apiUpdateNode(employeeId, {
        name: "Вакансия",
        isVacancy: true,
        status: "vacant",
      });
    },
    fillVacancy: (vacancyId, data) => {
      orig.fillVacancy(vacancyId, data);
      void apiUpdateNode(vacancyId, {
        name: data.name,
        rate: data.rate,
        isVacancy: false,
        status: "active",
      });
    },
    setTaxParams: (patch) => {
      orig.setTaxParams(patch);
      const newParams = useOrgStore.getState().taxParams;
      void syncTaxParams(newParams);
    },
  });
  console.log("[sync] Store API sync инициализирован");
}