"use client";

/**
 * store-api-sync.ts — синхронизация Zustand store с серверным API.
 *
 * Принцип:
 * 1. syncFromServer() — загружает данные из /api/org/tree → заполняет store
 * 2. initStoreApiSync() — оборачивает мутации store: сначала меняется store
 *    (UI реагирует мгновенно), затем изменение уходит на сервер.
 *
 * Store остаётся единственным источником правды для UI (как в shtatka).
 * Сервер используется для персистентности и multi-user синхронизации.
 *
 * Перемещение узлов (moveNode) сохраняется через
 * PUT /api/org/nodes/[id] с полем parentId.
 *
 * Функциональные связи (addInteraction/removeInteraction) сохраняются
 * через /api/interactions (см. пакет optional-interactions).
 * Если этот эндпоинт ещё не развёрнут — вызовы тихо игнорируются,
 * связи продолжают работать в рамках локального браузера.
 */

import { useOrgStore } from "./store";
import type { OrgNode, TaxParams, Interaction } from "./types";

/**
 * Загрузить данные с сервера → заполнить store.
 *
 * Сразу после включения VPN первые запросы к Supabase могут падать
 * (P1017 «Server has closed the connection», ошибка 10054) — соединения
 * прогреваются ~30–60 секунд. Поэтому при неудаче запрос повторяется
 * автоматически с растущей паузой, прежде чем сдаться.
 */
const SYNC_ATTEMPTS = 4;

export async function syncFromServer(): Promise<void> {
  for (let attempt = 1; attempt <= SYNC_ATTEMPTS; attempt++) {
    try {
      const res = await fetch("/api/org/tree");
      if (!res.ok) {
        console.warn(
          `[sync] /api/org/tree returned ${res.status} (попытка ${attempt}/${SYNC_ATTEMPTS})`,
        );
        if (attempt < SYNC_ATTEMPTS) {
          await new Promise((r) => setTimeout(r, 3000 * attempt));
          continue;
        }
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
        `[sync] Загружено с сервера: ${flatNodes.length} узлов, ${interactions.length} связей (попытка ${attempt})`
      );
      return;
    } catch (err) {
      console.error(
        `[sync] Ошибка загрузки с сервера (попытка ${attempt}/${SYNC_ATTEMPTS}):`,
        err
      );
      if (attempt < SYNC_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 3000 * attempt));
        continue;
      }
    }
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

/** Создать связь на сервере (эндпоинт из пакета optional-interactions) */
async function apiCreateInteraction(interaction: Interaction): Promise<void> {
  try {
    const res = await fetch("/api/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(interaction),
    });
    if (!res.ok && res.status !== 404) {
      console.warn("[sync] /api/interactions POST →", res.status);
    }
  } catch (err) {
    console.warn("[sync] Ошибка создания связи (эндпоинт недоступен):", err);
  }
}

/** Удалить связь на сервере (эндпоинт из пакета optional-interactions) */
async function apiDeleteInteraction(id: string): Promise<void> {
  try {
    const res = await fetch(`/api/interactions/${id}`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) {
      console.warn("[sync] /api/interactions DELETE →", res.status);
    }
  } catch (err) {
    console.warn("[sync] Ошибка удаления связи (эндпоинт недоступен):", err);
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
    moveNode: store.moveNode,
    setNodeColor: store.setNodeColor,
    addCustomField: store.addCustomField,
    updateCustomField: store.updateCustomField,
    removeCustomField: store.removeCustomField,
    removeEmployeeToVacancy: store.removeEmployeeToVacancy,
    fillVacancy: store.fillVacancy,
    addInteraction: store.addInteraction,
    removeInteraction: store.removeInteraction,
    setTaxParams: store.setTaxParams,
  };

  // Обёртки: store mutation + API call
  useOrgStore.setState({
    addDepartment: (parentId, name) => {
      const id = orig.addDepartment(parentId, name);
      if (id) {
        apiCreateNode({ id, type: "department", parentId, name });
      }
      return id;
    },

    addPosition: (parentId, data) => {
      const id = orig.addPosition(parentId, data);
      if (id) {
        apiCreateNode({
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
        apiCreateNode({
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
      apiUpdateNode(id, patch);
    },

    updateEmployee: (id, patch) => {
      orig.updateEmployee(id, patch);
      apiUpdateNode(id, patch);
    },

    updateDepartment: (id, patch) => {
      orig.updateDepartment(id, patch);
      apiUpdateNode(id, patch);
    },

    removeNode: (id) => {
      orig.removeNode(id);
      apiDeleteNode(id);
    },

    /**
     * Перемещение узла под другого родителя.
     * Store сам валидирует (циклы, иерархия типов) — на сервер уходит
     * только реально применённое перемещение (PUT с parentId).
     */
    moveNode: (id, newParentId) => {
      orig.moveNode(id, newParentId);
      const moved = useOrgStore
        .getState()
        .nodes.find((n) => n.id === id);
      if (moved && moved.parentId === newParentId) {
        apiUpdateNode(id, { parentId: newParentId });
      }
    },

    setNodeColor: (id, color) => {
      orig.setNodeColor(id, color);
      // color: null в store = «цвет не задан» — на сервере поле просто очищается
      apiUpdateNode(id, { color: color ?? undefined });
    },

    // Пользовательские поля: после каждой мутации отправляем на сервер
    // весь актуальный массив customFields (PUT сериализует его в JSON-строку).
    addCustomField: (nodeId, key, value) => {
      orig.addCustomField(nodeId, key, value);
      const node = useOrgStore.getState().nodes.find((n) => n.id === nodeId);
      if (node) {
        apiUpdateNode(nodeId, { customFields: node.customFields ?? [] });
      }
    },

    updateCustomField: (nodeId, fieldId, patch) => {
      orig.updateCustomField(nodeId, fieldId, patch);
      const node = useOrgStore.getState().nodes.find((n) => n.id === nodeId);
      if (node) {
        apiUpdateNode(nodeId, { customFields: node.customFields ?? [] });
      }
    },

    removeCustomField: (nodeId, fieldId) => {
      orig.removeCustomField(nodeId, fieldId);
      const node = useOrgStore.getState().nodes.find((n) => n.id === nodeId);
      if (node) {
        apiUpdateNode(nodeId, { customFields: node.customFields ?? [] });
      }
    },

    removeEmployeeToVacancy: (employeeId) => {
      orig.removeEmployeeToVacancy(employeeId);
      apiUpdateNode(employeeId, {
        name: "Вакансия",
        isVacancy: true,
        status: "vacant",
      });
    },

    fillVacancy: (vacancyId, data) => {
      orig.fillVacancy(vacancyId, data);
      apiUpdateNode(vacancyId, {
        name: data.name,
        rate: data.rate,
        isVacancy: false,
        status: "active",
      });
    },

    addInteraction: (fromId, toId, kind, note) => {
      orig.addInteraction(fromId, toId, kind, note);
      // Находим созданную связь (store отбраковывает дубликаты)
      const created = useOrgStore
        .getState()
        .interactions.find(
          (i) => i.fromId === fromId && i.toId === toId && i.kind === kind,
        );
      if (created) {
        apiCreateInteraction(created);
      }
    },

    removeInteraction: (id) => {
      orig.removeInteraction(id);
      apiDeleteInteraction(id);
    },

    setTaxParams: (patch) => {
      orig.setTaxParams(patch);
      const newParams = useOrgStore.getState().taxParams;
      syncTaxParams(newParams);
    },
  });

  console.log("[sync] Store API sync инициализирован");
} 