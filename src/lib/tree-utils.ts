import type { OrgNode, NodeRollup, Interaction } from "./types";
import {
  calcEmployeeFot,
  addInsurance,
  EMPTY_INSURANCE,
  DEFAULT_TAX_PARAMS,
  type TaxParams,
} from "./taxes";
import type { InsuranceBreakdown } from "./types";

/** Дочерние узлы одного уровня */
export function getChildren(nodes: OrgNode[], parentId: string | null): OrgNode[] {
  return nodes
    .filter((n) => n.parentId === parentId)
    .sort((a, b) => {
      // Сортировка: company → department → position → employee
      const order = (t: string) =>
        t === "company" ? 0 : t === "department" ? 1 : t === "position" ? 2 : 3;
      const oa = order(a.type);
      const ob = order(b.type);
      if (oa !== ob) return oa - ob;
      // Вакансии — в конец списка
      if (a.isVacancy !== b.isVacancy) return a.isVacancy ? 1 : -1;
      return a.name.localeCompare(b.name, "ru");
    });
}

/** Все потомки (рекурсивно) */
export function getDescendants(nodes: OrgNode[], id: string): OrgNode[] {
  const children = nodes.filter((n) => n.parentId === id);
  const result: OrgNode[] = [...children];
  for (const child of children) {
    result.push(...getDescendants(nodes, child.id));
  }
  return result;
}

/** Все сотрудники в поддереве */
export function getEmployeesInSubtree(nodes: OrgNode[], id: string): OrgNode[] {
  const all = [nodes.find((n) => n.id === id), ...getDescendants(nodes, id)].filter(
    Boolean,
  ) as OrgNode[];
  return all.filter((n) => n.type === "employee");
}

/** Все должности (position) в поддереве */
export function getPositionsInSubtree(nodes: OrgNode[], id: string): OrgNode[] {
  const all = [nodes.find((n) => n.id === id), ...getDescendants(nodes, id)].filter(
    Boolean,
  ) as OrgNode[];
  return all.filter((n) => n.type === "position");
}

/** Прямые подчинённые (один уровень) */
export function getDirectChildrenCount(nodes: OrgNode[], id: string): number {
  return nodes.filter((n) => n.parentId === id).length;
}

/**
 * Получить оклад и надбавки для сотрудника.
 * Сотрудник наследует оклад от своей должности (position-родителя).
 */
function getEmployeeSalaryData(nodes: OrgNode[], emp: OrgNode): {
  salary: number;
  allowances: number;
} {
  if (emp.type !== "employee") return { salary: 0, allowances: 0 };
  const position = emp.parentId
    ? nodes.find((n) => n.id === emp.parentId && n.type === "position")
    : undefined;
  return {
    salary: position?.salary ?? 0,
    allowances: position?.allowances ?? 0,
  };
}

/** Roll-up: рекурсивно считает ФОТ и налоги по поддереву */
export function rollupNode(
  nodes: OrgNode[],
  id: string,
  taxParams: TaxParams = DEFAULT_TAX_PARAMS,
): NodeRollup {
  const employees = getEmployeesInSubtree(nodes, id);

  let monthlyFot = 0;
  let annualFot = 0;
  let ndflAnnual = 0;
  let insuranceMonthly: InsuranceBreakdown = { ...EMPTY_INSURANCE };
  let insuranceAnnual: InsuranceBreakdown = { ...EMPTY_INSURANCE };
  let headcount = 0;
  let totalRate = 0;
  let vacantRate = 0; // сумма ставок вакансий

  for (const emp of employees) {
    // Вакансии учитываем отдельно — они в plannedRate, но не в ФОТ
    if (emp.isVacancy) {
      vacantRate += emp.rate ?? 0;
      continue;
    }
    if (emp.status === "vacant") continue;
    const { salary, allowances } = getEmployeeSalaryData(nodes, emp);
    const rate = emp.rate ?? 1;
    const r = calcEmployeeFot(salary, allowances, rate, taxParams);
    monthlyFot += r.monthlyFot;
    annualFot += r.annualFot;
    ndflAnnual += r.ndflAnnual;
    insuranceMonthly = addInsurance(insuranceMonthly, r.insuranceMonthly);
    insuranceAnnual = addInsurance(insuranceAnnual, r.insuranceAnnual);
    headcount += 1;
    totalRate += rate;
  }

  return {
    nodeId: id,
    headcount,
    totalRate: Math.round(totalRate * 100) / 100,
	vacantRate: Math.round(vacantRate * 100) / 100,
    monthlyFot,
    annualFot,vacantRate
    insuranceMonthly,
    insuranceAnnual,
    ndflAnnual,
    directChildren: getDirectChildrenCount(nodes, id),
  };
}

/** Получить плановое количество ставок для узла (рекурсивно) */
export function getPlannedRate(nodes: OrgNode[], id: string): number {
  const positions = getPositionsInSubtree(nodes, id);
  return positions.reduce((sum, p) => sum + (p.plannedRate ?? 0), 0);
}

/** Получить занятое количество ставок (без вакансий) для поддерева */
export function getOccupiedRate(nodes: OrgNode[], id: string): number {
  const employees = getEmployeesInSubtree(nodes, id);
  return employees
    .filter((e) => !e.isVacancy && e.status !== "vacant")
    .reduce((sum, e) => sum + (e.rate ?? 0), 0);
}

/** Получить количество вакансий для поддерева */
export function getVacantRate(nodes: OrgNode[], id: string): number {
  const employees = getEmployeesInSubtree(nodes, id);
  return employees
    .filter((e) => e.isVacancy || e.status === "vacant")
    .reduce((sum, e) => sum + (e.rate ?? 0), 0);
}

/** Все взаимодействия, в которых участвует узел */
export function getInteractionsForNode(
  interactions: Interaction[],
  nodeId: string,
): Interaction[] {
  return interactions.filter((i) => i.fromId === nodeId || i.toId === nodeId);
}

/** Найти узел по id */
export function findNode(nodes: OrgNode[], id: string): OrgNode | undefined {
  return nodes.find((n) => n.id === id);
}

/** Путь от корня до узла (для breadcrumb) */
export function getPath(nodes: OrgNode[], id: string): OrgNode[] {
  const path: OrgNode[] = [];
  let current = findNode(nodes, id);
  while (current) {
    path.unshift(current);
    current = current.parentId ? findNode(nodes, current.parentId) : undefined;
  }
  return path;
}

/** Удалить узел и всех его потомков */
export function removeNodeAndDescendants(
  nodes: OrgNode[],
  id: string,
): OrgNode[] {
  const toRemove = new Set<string>([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of nodes) {
      if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
        toRemove.add(n.id);
        changed = true;
      }
    }
  }
  return nodes.filter((n) => !toRemove.has(n.id));
}

/** Проверить, является ли узел предком другого (защита от циклов при перемещении) */
export function isAncestor(nodes: OrgNode[], ancestorId: string, descendantId: string): boolean {
  let current = findNode(nodes, descendantId);
  while (current && current.parentId) {
    if (current.parentId === ancestorId) return true;
    current = findNode(nodes, current.parentId);
  }
  return false;
}
