"use client";

import { useState } from "react";
import { useOrgStore } from "@/lib/store";
import { useWindowStore } from "@/lib/window-store";
import { exportOrgData } from "@/lib/store";
import { PRESET_THEMES, getThemeById } from "@/lib/themes";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Check, Palette, Eye, Download, PanelTop, PanelLeft, PanelRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: Props) {
  const currentThemeId = useOrgStore((s) => s.currentThemeId);
  const setTheme = useOrgStore((s) => s.setTheme);

  const { showHeader, showChart, showCard, toggle } = useWindowStore();

  const [previewThemeId, setPreviewThemeId] = useState<string | null>(null);
  const activeThemeId = previewThemeId ?? currentThemeId;
  const activeTheme = getThemeById(activeThemeId);

  const handleSelect = (id: string) => {
    setPreviewThemeId(id);
    setTheme(id);
  };

  const handleExport = () => {
    const data = exportOrgData();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shtatnoe-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Файл сохранён");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-primary" />
            Настройки
          </DialogTitle>
          <DialogDescription>
            Цветовая гамма, видимость окон и экспорт данных.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="colors" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="colors" className="gap-1.5">
              <Palette className="h-3.5 w-3.5" />
              Цветовая гамма
            </TabsTrigger>
            <TabsTrigger value="windows" className="gap-1.5">
              <Eye className="h-3.5 w-3.5" />
              Видимость окон
            </TabsTrigger>
            <TabsTrigger value="export" className="gap-1.5">
              <Download className="h-3.5 w-3.5" />
              Экспорт
            </TabsTrigger>
          </TabsList>

          {/* ─── Вкладка 1: Цветовая гамма ─── */}
          <TabsContent value="colors" className="mt-4">
            <p className="mb-3 text-sm text-muted-foreground">
              Выберите цветовую гамму — фон, карточки, акценты. Схема сохраняется
              вместе с вариантом штатного расписания.
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PRESET_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => handleSelect(theme.id)}
                  className={cn(
                    "group relative rounded-lg border-2 p-3 text-left transition-all hover:shadow-md",
                    activeThemeId === theme.id
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-border"
                  )}
                >
                  {/* Превью цветов */}
                  <div className="mb-2 flex gap-1">
                    <div
                      className="h-6 w-6 rounded"
                      style={{ background: theme.swatch.bg }}
                    />
                    <div
                      className="h-6 w-6 rounded"
                      style={{ background: theme.swatch.card }}
                    />
                    <div
                      className="h-6 w-6 rounded"
                      style={{ background: theme.swatch.accent }}
                    />
                  </div>
                  <div className="text-sm font-medium">{theme.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {theme.description}
                  </div>
                  {activeThemeId === theme.id && (
                    <Check className="absolute right-2 top-2 h-4 w-4 text-primary" />
                  )}
                </button>
              ))}
            </div>
          </TabsContent>

          {/* ─── Вкладка 2: Видимость окон ─── */}
          <TabsContent value="windows" className="mt-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              Управляйте видимостью окон приложения. Скройте ненужные панели,
              чтобы сосредоточиться на нужной информации.
            </p>

            <div className="space-y-2">
              <WindowToggle
                icon={<PanelTop className="h-4 w-4" />}
                label="Шапка с метриками"
                description="Сотрудники, ФОТ, налоги, топ-3 подразделения"
                checked={showHeader}
                onChange={() => toggle("showHeader")}
              />
              <WindowToggle
                icon={<PanelLeft className="h-4 w-4" />}
                label="Оргструктура (схема/список)"
                description="Графическая SVG-схема или дерево-список"
                checked={showChart}
                onChange={() => toggle("showChart")}
              />
              <WindowToggle
                icon={<PanelRight className="h-4 w-4" />}
                label="Карточка узла"
                description="Детальная информация: карточка подразделения, должности или сотрудника"
                checked={showCard}
                onChange={() => toggle("showCard")}
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => useWindowStore.getState().setAll({ showHeader: true, showChart: true, showCard: true })}
              >
                Показать все
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => useWindowStore.getState().setAll({ showHeader: false, showChart: true, showCard: false })}
              >
                Только схема
              </Button>
            </div>
          </TabsContent>

          {/* ─── Вкладка 3: Экспорт ─── */}
          <TabsContent value="export" className="mt-4 space-y-4">
            <div className="rounded-md border p-4 bg-muted/20">
              <div className="flex items-start gap-3">
                <Download className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-sm">Экспорт штатного расписания</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Выгрузить текущее состояние приложения в JSON-файл. Файл содержит
                    структуру штатного расписания, налоговые параметры, связи и настройки.
                    В файле только вымышленные ФИО — безопасно для передачи.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1 text-sm">
              <div className="font-medium">Содержимое файла:</div>
              <ul className="ml-4 list-disc text-xs text-muted-foreground space-y-0.5">
                <li>Все узлы (компания, подразделения, должности, сотрудники)</li>
                <li>Связи взаимодействия</li>
                <li>Налоговые ставки и предельные базы</li>
                <li>Позиции карточек на схеме</li>
                <li>Цветовая схема</li>
                <li>Сохранённые варианты ШР</li>
                <li>Дата экспорта</li>
              </ul>
            </div>

            <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
              ✅ Файл содержит <strong>только вымышленные ФИО</strong> — данные берутся
              из памяти приложения. Реальные ФИО не попадают в экспорт.
            </div>

            <Button onClick={handleExport} className="w-full">
              <Download className="h-4 w-4 mr-2" />
              Скачать JSON
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function WindowToggle({
  icon,
  label,
  description,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-md border p-3 transition-colors cursor-pointer",
        checked ? "bg-muted/20" : "bg-muted/5 opacity-60"
      )}
      onClick={onChange}
    >
      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <Checkbox checked={checked} />
    </div>
  );
}
