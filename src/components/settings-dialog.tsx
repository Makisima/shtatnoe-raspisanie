"use client";

import { useState, useEffect } from "react";
import { useUIStore } from "@/lib/ui-store";
import { useTaxSettings, useUpdateTaxSettings } from "@/lib/api-hooks";
import { PRESET_THEMES } from "@/lib/themes";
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
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Settings,
  Save,
  X,
  Palette,
  Percent,
  Eye,
  EyeOff,
  Calendar,
  TrendingUp,
  TrendingDown,
  Calculator,
} from "lucide-react";
import type { TaxParams } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const RATE_LABELS: Record<string, string> = {
  pension: "ПФР",
  medical: "ФФОМС",
  social: "ФСС",
  injury: "Травматизм",
};

const NDFL_LABELS: Record<string, string> = {
  baseRate: "Базовая ставка (%)",
  threshold: "Порог (₽)",
  overRate: "Ставка сверх порога (%)",
};

export function SettingsDialog({ open, onOpenChange }: Props) {
  const taxQuery = useTaxSettings();
  const updateTax = useUpdateTaxSettings();
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const viewMode = useUIStore((s) => s.viewMode);
  const setViewMode = useUIStore((s) => s.setViewMode);

  const [editing, setEditing] = useState(false);
  const [taxParams, setTaxParams] = useState<TaxParams | null>(null);

  useEffect(() => {
    if (taxQuery.data) {
      setTaxParams(taxQuery.data);
      setEditing(false);
    }
  }, [taxQuery.data]);

  const handleSave = () => {
    if (!taxParams) return;
    updateTax.mutate(taxParams, {
      onSuccess: () => setEditing(false),
    });
  };

  const handleCancel = () => {
    if (taxQuery.data) {
      setTaxParams(taxQuery.data);
    }
    setEditing(false);
  };

  const handleThemeChange = (themeId: string) => {
    setTheme(themeId);
  };

  const handleViewModeToggle = () => {
    setViewMode(viewMode === "view" ? "edit" : "view");
  };

  // Хелперы для обновления вложенных объектов
  const handleRateChange = (
    group: "rates" | "ratesOverLimit",
    key: string,
    value: number
  ) => {
    if (!taxParams) return;
    setTaxParams({
      ...taxParams,
      [group]: {
        ...(taxParams[group] as Record<string, number>),
        [key]: value,
      },
    });
  };

  const handleNdflChange = (key: string, value: number) => {
    if (!taxParams) return;
    setTaxParams({
      ...taxParams,
      ndfl: {
        ...taxParams.ndfl,
        [key]: value,
      },
    });
  };

  const handleLimitChange = (field: "pensionLimit" | "socialLimit", value: number) => {
    if (!taxParams) return;
    setTaxParams({ ...taxParams, [field]: value });
  };

  if (taxQuery.isLoading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Настройки</DialogTitle>
          </DialogHeader>
          <div className="py-8 text-center text-muted-foreground">
            Загрузка настроек…
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (taxQuery.isError) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Настройки</DialogTitle>
          </DialogHeader>
          <div className="py-8 text-center text-destructive">
            Ошибка загрузки: {taxQuery.error.message}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-primary" />
            Настройки
          </DialogTitle>
          <DialogDescription>
            Налоговые ставки, лимиты, цветовая тема и режим просмотра.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2">
          {/* Год и Лимиты */}
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
              <Calendar className="h-4 w-4" />
              Год и предельные базы (лимиты)
            </h3>

            {taxParams && (
              <div className="space-y-3">
                {editing ? (
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Расчётный год</Label>
                      <Input type="number" value={taxParams.year} disabled />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Лимит ПФР (₽)</Label>
                      <Input
                        type="number"
                        step="1000"
                        value={taxParams.pensionLimit}
                        onChange={(e) =>
                          handleLimitChange(
                            "pensionLimit",
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Лимит ФСС (₽)</Label>
                      <Input
                        type="number"
                        step="1000"
                        value={taxParams.socialLimit}
                        onChange={(e) =>
                          handleLimitChange(
                            "socialLimit",
                            parseFloat(e.target.value) || 0
                          )
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-muted-foreground">Год</div>
                      <div className="font-medium">{taxParams.year}</div>
                    </div>
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-muted-foreground">
                        Лимит ПФР
                      </div>
                      <div className="font-medium">
                        {taxParams.pensionLimit.toLocaleString("ru-RU")} ₽
                      </div>
                    </div>
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-muted-foreground">
                        Лимит ФСС
                      </div>
                      <div className="font-medium">
                        {taxParams.socialLimit.toLocaleString("ru-RU")} ₽
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <Separator />

          {/* Базовые ставки */}
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
              <TrendingUp className="h-4 w-4" />
              Ставки в пределах лимита
            </h3>

            {taxParams && (
              <div className="space-y-3">
                {editing ? (
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(taxParams.rates).map(([key, value]) => (
                      <div key={key} className="space-y-2">
                        <Label className="text-xs">
                          {RATE_LABELS[key] ?? key} (%)
                        </Label>
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          value={value}
                          onChange={(e) =>
                            handleRateChange(
                              "rates",
                              key,
                              parseFloat(e.target.value) || 0
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {Object.entries(taxParams.rates).map(([key, value]) => (
                      <div key={key} className="border rounded-md p-3">
                        <div className="text-xs text-muted-foreground">
                          {RATE_LABELS[key] ?? key}
                        </div>
                        <div className="font-medium">{value}%</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <Separator />

          {/* Ставки сверх лимита */}
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
              <TrendingDown className="h-4 w-4" />
              Ставки сверх лимита
            </h3>

            {taxParams && (
              <div className="space-y-3">
                {editing ? (
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(taxParams.ratesOverLimit).map(
                      ([key, value]) => (
                        <div key={key} className="space-y-2">
                          <Label className="text-xs">
                            {RATE_LABELS[key] ?? key} (%)
                          </Label>
                          <Input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={value}
                            onChange={(e) =>
                              handleRateChange(
                                "ratesOverLimit",
                                key,
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {Object.entries(taxParams.ratesOverLimit).map(
                      ([key, value]) => (
                        <div key={key} className="border rounded-md p-3">
                          <div className="text-xs text-muted-foreground">
                            {RATE_LABELS[key] ?? key}
                          </div>
                          <div className="font-medium">{value}%</div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <Separator />

          {/* НДФЛ */}
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
              <Calculator className="h-4 w-4" />
              НДФЛ
            </h3>

            {taxParams && (
              <div className="space-y-3">
                {editing ? (
                  <div className="grid grid-cols-3 gap-3">
                    {Object.entries(taxParams.ndfl).map(([key, value]) => (
                      <div key={key} className="space-y-2">
                        <Label className="text-xs">
                          {NDFL_LABELS[key] ?? key}
                        </Label>
                        <Input
                          type="number"
                          step={key === "threshold" ? "1000" : "0.1"}
                          min="0"
                          value={value}
                          onChange={(e) =>
                            handleNdflChange(
                              key,
                              parseFloat(e.target.value) || 0
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-muted-foreground">
                        Базовая ставка
                      </div>
                      <div className="font-medium">
                        {taxParams.ndfl.baseRate}%
                      </div>
                    </div>
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-muted-foreground">
                        Порог
                      </div>
                      <div className="font-medium">
                        {taxParams.ndfl.threshold.toLocaleString("ru-RU")} ₽
                      </div>
                    </div>
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-muted-foreground">
                        Сверх порога
                      </div>
                      <div className="font-medium">
                        {taxParams.ndfl.overRate}%
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <Separator />

          {/* Кнопки редактирования налогов */}
          {editing ? (
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleSave}
                disabled={updateTax.isPending}
              >
                <Save className="mr-1 h-3.5 w-3.5" /> Сохранить налоги
              </Button>
              <Button size="sm" variant="ghost" onClick={handleCancel}>
                <X className="mr-1 h-3.5 w-3.5" /> Отмена
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              Редактировать налоги и лимиты
            </Button>
          )}

          <Separator />

          {/* Цветовая тема */}
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
              <Palette className="h-4 w-4" />
              Цветовая тема
            </h3>

            <Select value={theme} onValueChange={handleThemeChange}>
              <SelectTrigger>
                <SelectValue placeholder="Выберите тему" />
              </SelectTrigger>
              <SelectContent>
                {PRESET_THEMES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Separator />

          {/* Режим просмотра */}
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
              {viewMode === "view" ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
              Режим просмотра
            </h3>

            <Button
              variant="outline"
              onClick={handleViewModeToggle}
              className="w-full"
            >
              {viewMode === "view" ? (
                <>
                  <EyeOff className="mr-2 h-4 w-4" />
                  Переключить в режим редактирования
                </>
              ) : (
                <>
                  <Eye className="mr-2 h-4 w-4" />
                  Переключить в режим просмотра (только чтение)
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}