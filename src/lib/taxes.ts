import type {
  TaxParams,
  InsuranceBreakdown,
  EmployeeFot,
} from "./types";

/**
 * Налоговые параметры на 2025 год (РФ).
 * Предельные базы:
 *  - ПФР (пенсионные): 2 759 000 ₽
 *  - ФСС (социальные/ВНиМ): 2 220 000 ₽
 *  - ФФОМС: без предела
 * Ставки:
 *  - ПФР: 22% до предела, 10% сверх
 *  - ФФОМС: 5,1% всегда
 *  - ФСС: 2,9% до предела, 0% сверх
 *  - Травматизм: 0,2% (минимальный класс)
 */
export const DEFAULT_TAX_PARAMS: TaxParams = {
  year: 2025,
  pensionLimit: 2_759_000,
  socialLimit: 2_220_000,
  rates: {
    pension: 0.22,
    medical: 0.051,
    social: 0.029,
    injury: 0.002,
  },
  ratesOverLimit: {
    pension: 0.10,
    medical: 0.051,
    social: 0,
    injury: 0.002,
  },
  ndfl: {
    baseRate: 0.13,
    threshold: 5_000_000,
    overRate: 0.15,
  },
};

const rub = (v: number) => Math.round(v);

/** Расчёт страховых взносов работодателя на годовую зарплату сотрудника */
export function calcInsuranceAnnual(
  annualGross: number,
  params: TaxParams = DEFAULT_TAX_PARAMS,
): InsuranceBreakdown {
  if (annualGross <= 0) {
    return { pension: 0, medical: 0, social: 0, injury: 0, total: 0 };
  }
  // ПФР: 22% до предела, 10% свыше
  const pensionBase = Math.min(annualGross, params.pensionLimit);
  const pensionOver = Math.max(0, annualGross - params.pensionLimit);
  const pension = rub(
    pensionBase * params.rates.pension +
      pensionOver * params.ratesOverLimit.pension,
  );
  // ФФОМС: 5,1% всегда
  const medical = rub(annualGross * params.rates.medical);
  // ФСС: 2,9% до предела, 0% свыше
  const socialBase = Math.min(annualGross, params.socialLimit);
  const social = rub(socialBase * params.rates.social);
  // Травматизм: 0,2%
  const injury = rub(annualGross * params.rates.injury);

  return {
    pension,
    medical,
    social,
    injury,
    total: pension + medical + social + injury,
  };
}

/** Расчёт НДФЛ за год (прогрессивная шкала: 13% до 5 млн, 15% свыше) */
export function calcNdflAnnual(
  annualGross: number,
  params: TaxParams = DEFAULT_TAX_PARAMS,
): number {
  if (annualGross <= 0) return 0;
  const base = Math.min(annualGross, params.ndfl.threshold);
  const over = Math.max(0, annualGross - params.ndfl.threshold);
  return rub(base * params.ndfl.baseRate + over * params.ndfl.overRate);
}

/**
 * Полный расчёт ФОТ сотрудника.
 * monthlyFot = (salary + allowances) * rate
 * annualFot  = monthlyFot * 12
 */
export function calcEmployeeFot(
  salary: number,
  allowances: number,
  rate: number,
  params: TaxParams = DEFAULT_TAX_PARAMS,
): EmployeeFot {
  const r = rate > 0 ? rate : 0;
  const monthlyFot = rub((salary + allowances) * r);
  const annualFot = monthlyFot * 12;
  const ndflAnnual = calcNdflAnnual(annualFot, params);
  const ndflMonthly = Math.round(ndflAnnual / 12);
  const insuranceAnnual = calcInsuranceAnnual(annualFot, params);
  const insuranceMonthly: InsuranceBreakdown = {
    pension: Math.round(insuranceAnnual.pension / 12),
    medical: Math.round(insuranceAnnual.medical / 12),
    social: Math.round(insuranceAnnual.social / 12),
    injury: Math.round(insuranceAnnual.injury / 12),
    total: Math.round(insuranceAnnual.total / 12),
  };
  const netMonthly = monthlyFot - ndflMonthly;
  return {
    nodeId: "",
    monthlyFot,
    annualFot,
    ndflMonthly,
    ndflAnnual,
    insuranceMonthly,
    insuranceAnnual,
    netMonthly,
  };
}

/** Утилита форматирования рублей */
export function formatRub(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) return "0 ₽";
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

/** Компактный формат для шапок */
export function formatRubShort(value: number): string {
  // ИСПРАВЛЕНО: защита от NaN/Infinity — как в formatRub
  if (!Number.isFinite(value)) return "0 ₽";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)} млрд ₽`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} млн ₽`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)} тыс ₽`;
  return `${Math.round(value)} ₽`;
}

/** Сложить два InsuranceBreakdown */
export function addInsurance(
  a: InsuranceBreakdown,
  b: InsuranceBreakdown,
): InsuranceBreakdown {
  return {
    pension: a.pension + b.pension,
    medical: a.medical + b.medical,
    social: a.social + b.social,
    injury: a.injury + b.injury,
    total: a.total + b.total,
  };
}

export const EMPTY_INSURANCE: InsuranceBreakdown = {
  pension: 0,
  medical: 0,
  social: 0,
  injury: 0,
  total: 0,
};
