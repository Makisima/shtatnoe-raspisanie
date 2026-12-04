"use client";

import { useOrgStore } from "@/lib/store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RotateCcw, Calculator } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Парсит число из input. Если пусто/невалидно — возвращает 0 */
function parseNumber(value: string): number {
  const cleaned = value.replace(/[^\d.,-]/g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/** Преобразует долю в проценты для отображения (0.13 -> 13) */
function toPercent(rate: number): string {
  return (rate * 100).toString();
}

/** Преобразует проценты в долю (13 -> 0.13) */
function fromPercent(value: string): number {
  return parseNumber(value) / 100;
}

/** Форматирует рубли для отображения в полях (без символа ₽) */
function formatInput(value: number): string {
  return value.toLocaleString("ru-RU");
}

export function TaxSettingsDialog({ open, onOpenChange }: Props) {
  const taxParams = useOrgStore((s) => s.taxParams);
  const setTaxParams = useOrgStore((s) => s.setTaxParams);
  const resetTaxParams = useOrgStore((s) => s.resetTaxParams);

  const handleReset = () => {
    if (
      confirm(
        "Сбросить все налоговые параметры к значениям по умолчанию (2025 год)?",
      )
    ) {
      resetTaxParams();
    }
  };

  // Хелпер для обновления ставки в группе rates / ratesOverLimit / ndfl
  const updateRate = (
    group: "rates" | "ratesOverLimit" | "ndfl",
    key: string,
    value: number,
  ) => {
    useOrgStore.getState().setTaxRate(group, key, value);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-primary" />
            Налоги и выплаты
          </DialogTitle>
          <DialogDescription>
            Редактируйте ставки и предельные базы для расчёта ФОТ, НДФЛ и
            страховых взносов. Изменения применяются мгновенно ко всем
            расчётам. Налоговые параметры сохраняются вместе с вариантом
            штатного расписания — можно хранить разные сценарии (например,
            «2024» и «2025»).
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="ndfl" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="ndfl">НДФЛ</TabsTrigger>
            <TabsTrigger value="insurance">Страховые взносы</TabsTrigger>
          </TabsList>

          {/* === НДФЛ === */}
          <TabsContent value="ndfl" className="space-y-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Налог на доходы физических лиц (НДФЛ)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Базовая ставка (%)" hint="Применяется до порога">
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={toPercent(taxParams.ndfl.baseRate)}
                      onChange={(e) =>
                        updateRate("ndfl", "baseRate", fromPercent(e.target.value))
                      }
                    />
                  </Field>
                  <Field label="Порог (₽/год)" hint="Сумма годового дохода">
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={formatInput(taxParams.ndfl.threshold)}
                      onChange={(e) =>
                        setTaxParams({
                          ndfl: {
                            ...taxParams.ndfl,
                            threshold: parseNumber(e.target.value),
                          },
                        })
                      }
                    />
                  </Field>
                  <Field label="Ставка сверх порога (%)" hint="Прогрессивная шкала">
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={toPercent(taxParams.ndfl.overRate)}
                      onChange={(e) =>
                        updateRate("ndfl", "overRate", fromPercent(e.target.value))
                      }
                    />
                  </Field>
                </div>
                <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
                  <strong className="text-foreground">Пример:</strong> при доходе
                  6 000 000 ₽/год НДФЛ ={" "}
                  {formatInput(taxParams.ndfl.threshold)} ×{" "}
                  {toPercent(taxParams.ndfl.baseRate)}% +{" "}
                  {formatInput(6_000_000 - taxParams.ndfl.threshold)} ×{" "}
                  {toPercent(taxParams.ndfl.overRate)}% ={" "}
                  <strong className="text-foreground">
                    {formatInput(
                      taxParams.ndfl.threshold * taxParams.ndfl.baseRate +
                        (6_000_000 - taxParams.ndfl.threshold) *
                          taxParams.ndfl.overRate,
                    )}{" "}
                    ₽
                  </strong>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* === Страховые взносы === */}
          <TabsContent value="insurance" className="space-y-3">
            {/* ПФР */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  ПФР — пенсионные взносы
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Ставка до предельной базы (%)"
                    hint="Стандарт — 22%"
                  >
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={toPercent(taxParams.rates.pension)}
                      onChange={(e) =>
                        updateRate(
                          "rates",
                          "pension",
                          fromPercent(e.target.value),
                        )
                      }
                    />
                  </Field>
                  <Field
                    label="Предельная база (₽/год)"
                    hint="2025: 2 759 000 ₽"
                  >
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={formatInput(taxParams.pensionLimit)}
                      onChange={(e) =>
                        setTaxParams({
                          pensionLimit: parseNumber(e.target.value),
                        })
                      }
                    />
                  </Field>
                  <Field
                    label="Ставка сверх предельной базы (%)"
                    hint="Стандарт — 10%"
                  >
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={toPercent(taxParams.ratesOverLimit.pension)}
                      onChange={(e) =>
                        updateRate(
                          "ratesOverLimit",
                          "pension",
                          fromPercent(e.target.value),
                        )
                      }
                    />
                  </Field>
                </div>
              </CardContent>
            </Card>

            {/* ФФОМС */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  ФФОМС — медицинские взносы
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Field
                  label="Ставка (%)"
                  hint="Без предельной базы. Стандарт — 5,1%"
                >
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={toPercent(taxParams.rates.medical)}
                    onChange={(e) =>
                      updateRate(
                        "rates",
                        "medical",
                        fromPercent(e.target.value),
                      )
                    }
                  />
                </Field>
              </CardContent>
            </Card>

            {/* ФСС */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  ФСС — социальные взносы (ВНиМ)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Ставка до предельной базы (%)"
                    hint="Стандарт — 2,9%"
                  >
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={toPercent(taxParams.rates.social)}
                      onChange={(e) =>
                        updateRate(
                          "rates",
                          "social",
                          fromPercent(e.target.value),
                        )
                      }
                    />
                  </Field>
                  <Field
                    label="Предельная база (₽/год)"
                    hint="2025: 2 220 000 ₽"
                  >
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={formatInput(taxParams.socialLimit)}
                      onChange={(e) =>
                        setTaxParams({
                          socialLimit: parseNumber(e.target.value),
                        })
                      }
                    />
                  </Field>
                </div>
              </CardContent>
            </Card>

            {/* Травматизм */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Травматизм (от несчастных случаев)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Field
                  label="Ставка (%)"
                  hint="Зависит от класса проф. риска. Минимум — 0,2%"
                >
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={toPercent(taxParams.rates.injury)}
                    onChange={(e) =>
                      updateRate(
                        "rates",
                        "injury",
                        fromPercent(e.target.value),
                      )
                    }
                  />
                </Field>
              </CardContent>
            </Card>

            <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Суммарная ставка</strong> до
              предельных баз:{" "}
              <strong className="text-foreground">
                {(
                  (taxParams.rates.pension +
                    taxParams.rates.medical +
                    taxParams.rates.social +
                    taxParams.rates.injury) *
                  100
                ).toFixed(2)}
                %
              </strong>{" "}
              (ПФР {toPercent(taxParams.rates.pension)}% + ФФОМС{" "}
              {toPercent(taxParams.rates.medical)}% + ФСС{" "}
              {toPercent(taxParams.rates.social)}% + травматизм{" "}
              {toPercent(taxParams.rates.injury)}%)
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex items-center justify-between gap-2 border-t pt-3">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" />
            Сбросить к 2025
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      {children}
      {hint && (
        <div className="text-[10px] text-muted-foreground">{hint}</div>
      )}
    </div>
  );
}
