// Корневые типы данных приложения "Штатное расписание + ФОТ"

export type NodeType = "company" | "department" | "position" | "employee";

/**
 * Узел оргструктуры.
 * Иерархия: company → department → position → employee
 *
 * - company: корневая организация
 * - department: подразделение (Бухгалтерия, Дирекция, цех и т.д.)
 * - position: должность из ШТАТНОГО РАСПИСАНИЯ (Т-3) —
 *             название, плановое количество штатных единиц (plannedRate),
 *             оклад, надбавки. Под должностью — конкретные сотрудники (или вакансии).
 * - employee: конкретный сотрудник, занимающий (часть) должности.
 *             rate — фактическая ставка сотрудника (1, 0.5, 0.18 и т.д.).
 *             Если position заполнена не полностью — остаток = вакансия.
 */
export interface OrgNode {
  id: string;
  type: NodeType;
  /** Для employee: ФИО; для department/company: наименование; для position: название должности */
  name: string;
  parentId: string | null;

  // === Только для position (штатное расписание) ===
  /** Для position: плановое количество штатных единиц (1, 0.5, 3 и т.д.) */
  plannedRate?: number;
  /** Для position: оклад (полная ставка, руб/мес) */
  salary?: number;
  /** Для position: надбавки/премии (руб/мес) */
  allowances?: number;
  /** Для position: краткое описание должностной инструкции (1-2 предложения) */
  instructionShort?: string;
  /** Для position: полный текст должностной инструкции */
  instructionFull?: string;

  // === Только для department/company ===
  /** Для department: краткое описание отдела (10-50 слов) */
  shortDescription?: string;
  /** Для department: полное положение об отделе */
  fullCharter?: string;

  // === Только для employee ===
  /** Ставка сотрудника: 1, 0.5, 0.18 и т.д. */
  rate?: number;
  /** Статус сотрудника */
  status?: EmployeeStatus;
  /** Если true — это вакансия (нет сотрудника), можно редактировать как ячейку ШР */
  isVacancy?: boolean;

  /** Произвольные пользовательские поля */
  customFields?: CustomField[];
  /** Иконка/цвет для узла (опционально) */
  /** Для employee: название должности (для UI-совместимости) */
  position?: string;
  /** Иконка/цвет для узла (опционально) */
  color?: string;
  collapsed?: boolean;
  /** Дочерние узлы (для nested-представления) */
  children?: OrgNode[];
}

export type EmployeeStatus =
  | "active" // работает
  | "maternity" // декрет
  | "parental_leave" // отпуск по уходу за ребёнком до 3 лет
  | "internal_plurality" // внутреннее совместительство
  | "external_plurality" // внешнее совместительство
  | "vacant"; // вакансия (временно освобождённая ставка)

export interface CustomField {
  id: string;
  key: string;
  value: string;
}

/** Дополнительная связь "взаимодействия" между произвольными узлами */
export interface Interaction {
  id: string;
  fromId: string;
  toId: string;
  /** Тип связи: функциональное подчинение, согласование, информирование и т.д. */
  kind: InteractionKind;
  /** Комментарий */
  note?: string;
}

/** Позиция карточки на канвасе схемы */
export interface PositionOverride {
  x: number;
  y: number;
}

/** Сохранённый вариант штатного расписания */
export interface SavedVariant {
  id: string;
  name: string;
  description?: string;
  savedAt: string; // ISO date
  nodes: OrgNode[];
  interactions: Interaction[];
  positionOverrides: Record<string, PositionOverride>;
  collapsedIds?: string[];
  /** Свёрнутые узлы в графической схеме */
  collapsedInChartIds?: string[];
  /** Id цветовой схемы (см. PRESET_THEMES) */
  themeId: string;
  /** Масштаб схемы и позиция прокрутки на момент сохранения */
  chartZoom: number;
  chartScrollLeft: number;
  chartScrollTop: number;
  /** Налоговые параметры (ставки, предельные базы) — могут отличаться между вариантами (например, 2024 vs 2025) */
  taxParams: TaxParams;
}

/** Режим работы приложения */
export type ViewMode = "view" | "edit";

export type InteractionKind =
  | "functional" // функциональное подчинение
  | "coordination" // согласование
  | "information" // информирование
  | "cooperation" // сотрудничество
  | "custom";

/** Налоговые параметры (предельные базы и ставки, год) */
export interface TaxParams {
  year: number;
  /** Предельная база ПФР (пенсионные) */
  pensionLimit: number;
  /** Предельная база ФСС (социальные) */
  socialLimit: number;
  /** Ставки ниже предельной базы */
  rates: {
    pension: number; // 0.22
    medical: number; // 0.051
    social: number; // 0.029
    injury: number; // 0.002 — травматизм (минимальный класс риска)
  };
  /** Ставки свыше предельной базы (для ПФР и ФСС) */
  ratesOverLimit: {
    pension: number; // 0.10
    medical: number; // 0.051 (без предела)
    social: number; // 0
    injury: number; // 0.002
  };
  /** НДФЛ */
  ndfl: {
    baseRate: number; // 0.13
    threshold: number; // 5 000 000 ₽
    overRate: number; // 0.15
  };
}

/** Результат расчёта по сотруднику */
export interface EmployeeFot {
  nodeId: string;
  /** Месячный ФОТ сотрудника (с учётом ставки) */
  monthlyFot: number;
  /** Годовой ФОТ сотрудника */
  annualFot: number;
  /** НДФЛ за месяц */
  ndflMonthly: number;
  /** НДФЛ за год (прогрессивный) */
  ndflAnnual: number;
  /** Страховые взносы работодателя за месяц */
  insuranceMonthly: InsuranceBreakdown;
  /** Страховые взносы работодателя за год */
  insuranceAnnual: InsuranceBreakdown;
  /** Сумма на руки за месяц */
  netMonthly: number;
}

export interface InsuranceBreakdown {
  pension: number;
  medical: number;
  social: number;
  injury: number;
  total: number;
}

/** Результат roll-up по узлу (подразделение/компания) */
export interface NodeRollup {
  nodeId: string;
  /** Сколько сотрудников в поддереве */
  headcount: number;
  /** Сумма ставок в поддереве */
  totalRate: number;
  /** Месячный ФОТ поддерева (сумма сотрудников) */
  monthlyFot: number;
  /** Годовой ФОТ поддерева */
  annualFot: number;
  /** Месячные налоги по поддереву */
  insuranceMonthly: InsuranceBreakdown;
  /** Годовые налоги по поддереву */
  insuranceAnnual: InsuranceBreakdown;
  /** НДФЛ за год */
  ndflAnnual: number;
  /** Прямые подчинённые (один уровень) */
  directChildren: number;
  vacantRate: number;
}
// ── API-layer типы ───────────────────────────────────────
export type UserRole = 'ADMIN' | 'EDITOR' | 'VIEWER';

/** Алиас OrgNode — используется в API-слое */
export type OrgNodeData = OrgNode;

/** Снимок дерева + налогов, как его отдаёт /api/org/tree */
export interface OrgTreeSnapshot {
  nodes: OrgNodeData[];
  interactions: Interaction[];
  taxParams: TaxParams;
}
