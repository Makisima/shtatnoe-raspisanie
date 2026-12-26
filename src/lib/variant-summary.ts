import type { OrgNode } from "./types";

/**
 * Краткая сводка по составу штатного расписания — «человеческая» альтернатива
 * счётчику узлов. Показывается в диалоге «Файл → Открыть из базы…»,
 * в диалоге «Варианты», в строке активного расписания и в тостах.
 */
export interface VariantSummary {
  /** Действующие сотрудники (заполненные ячейки штатного расписания, без вакансий) */
  employees: number;
  /** Сумма ставок действующих сотрудников (1, 0.5, 0.18 …) */
  totalRate: number;
  /** Незаполненные ставки (вакансии) */
  vacancies: number;
  /** Подразделения */
  departments: number;
  /** Должности штатного расписания */
  positions: number;
}

const EMPTY_SUMMARY: VariantSummary = {
  employees: 0,
  totalRate: 0,
  vacancies: 0,
  departments: 0,
  positions: 0,
};

/** Русские множественные формы: plural(2, "сотрудник", "сотрудника", "сотрудников") */
export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/**
 * Посчитать состав расписания по массиву узлов.
 * Работает и с плоским массивом (store), и с вложенным деревом (children) —
 * рекурсивно обходит ветки, если они есть.
 */
export function summarizeNodes(input: OrgNode[]): VariantSummary {
  const acc: VariantSummary = { ...EMPTY_SUMMARY };

  const walk = (nodes: OrgNode[]): void => {
    for (const n of nodes) {
      if (!n) continue;
      if (n.type === "employee") {
        // Правило то же, что в rollupNode: вакансии — не сотрудники
        if (n.isVacancy || n.status === "vacant") {
          acc.vacancies += 1;
        } else {
          acc.employees += 1;
          acc.totalRate += n.rate ?? 0;
        }
      } else if (n.type === "department") {
        acc.departments += 1;
      } else if (n.type === "position") {
        acc.positions += 1;
      }
      if (Array.isArray(n.children)) walk(n.children);
    }
  };

  walk(input);
  acc.totalRate = Math.round(acc.totalRate * 100) / 100;
  return acc;
}

/** Сводка по JSON-снимку варианта из базы (payload — JSON-строка) */
export function summarizeSnapshotJson(payload: string): VariantSummary {
  try {
    const parsed = JSON.parse(payload) as { nodes?: unknown };
    if (!Array.isArray(parsed.nodes)) return { ...EMPTY_SUMMARY };
    return summarizeNodes(parsed.nodes as OrgNode[]);
  } catch {
    return { ...EMPTY_SUMMARY };
  }
}

/** «2 сотрудника · 2 подразделения» — вакансии добавляются только при наличии */
export function formatVariantSummary(s: VariantSummary): string {
  const parts: string[] = [
    `${s.employees} ${plural(s.employees, "сотрудник", "сотрудника", "сотрудников")}`,
    `${s.departments} ${plural(
      s.departments,
      "подразделение",
      "подразделения",
      "подразделений",
    )}`,
  ];
  if (s.vacancies > 0) {
    parts.push(`${s.vacancies} ${plural(s.vacancies, "вакансия", "вакансии", "вакансий")}`);
  }
  return parts.join(" · ");
}
