"use client";

import { useState } from "react";
import { useOrgStore } from "@/lib/store";
import { PRESET_THEMES, getThemeById } from "@/lib/themes";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, Palette } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: Props) {
  const currentThemeId = useOrgStore((s) => s.currentThemeId);
  const setTheme = useOrgStore((s) => s.setTheme);

  const [previewThemeId, setPreviewThemeId] = useState<string | null>(null);

  const activeThemeId = previewThemeId ?? currentThemeId;
  const activeTheme = getThemeById(activeThemeId);

  const handleSelect = (id: string) => {
    // Превью без сохранения — пользователь видит, как будет выглядеть
    setPreviewThemeId(id);
    setTheme(id);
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
            Выберите цветовую гамму приложения — фон, карточки, акценты.
            Индивидуальные цвета отдельных карточек можно задать в их карточке
            (кнопка «Цвет»). Текущая схема сохраняется вместе с вариантом
            штатного расписания.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Preview block — превью выбранной темы */}
          <div
            className="rounded-lg border p-4 transition-colors"
            style={{
              background: activeTheme.colors.background,
              borderColor: activeTheme.colors.border,
              color: activeTheme.colors.foreground,
            }}
          >
            <div
              className="mb-2 text-xs uppercase tracking-wide"
              style={{ color: activeTheme.colors.mutedForeground }}
            >
              Превью темы «{activeTheme.name}»
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div
                className="rounded-md border p-3"
                style={{
                  background: activeTheme.colors.card,
                  borderColor: activeTheme.colors.border,
                  color: activeTheme.colors.cardForeground,
                }}
              >
                <div className="text-[10px] uppercase opacity-70">Карточка</div>
                <div className="mt-0.5 text-sm font-semibold">
                  АО «Интеркросс»
                </div>
                <div className="text-xs opacity-70">212 сотрудников</div>
                <div
                  className="mt-1.5 inline-block rounded px-1.5 py-0.5 text-xs font-semibold"
                  style={{
                    background: activeTheme.colors.primary,
                    color: activeTheme.colors.primaryForeground,
                  }}
                >
                  21.2 млн ₽
                </div>
              </div>
              <div
                className="rounded-md border p-3"
                style={{
                  background: activeTheme.colors.muted,
                  borderColor: activeTheme.colors.border,
                  color: activeTheme.colors.mutedForeground,
                }}
              >
                <div className="text-[10px] uppercase opacity-70">Muted фон</div>
                <div className="mt-0.5 text-sm">
                  Текст на приглушённом фоне
                </div>
              </div>
              <div
                className="rounded-md border p-3"
                style={{
                  background: activeTheme.colors.accent,
                  borderColor: activeTheme.colors.border,
                  color: activeTheme.colors.accentForeground,
                }}
              >
                <div className="text-[10px] uppercase opacity-70">Accent</div>
                <div className="mt-0.5 text-sm">Выделение</div>
              </div>
            </div>
          </div>

          {/* Themes grid */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PRESET_THEMES.map((theme) => {
              const isSelected = currentThemeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleSelect(theme.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border p-3 text-left transition-all hover:shadow-md",
                    isSelected
                      ? "border-primary ring-2 ring-primary/30"
                      : "border-border hover:border-primary/40",
                  )}
                  style={{
                    background: theme.colors.card,
                    color: theme.colors.cardForeground,
                    borderColor: isSelected
                      ? theme.colors.primary
                      : theme.colors.border,
                  }}
                >
                  {/* Swatch */}
                  <div className="flex shrink-0 flex-col gap-1">
                    <div
                      className="h-7 w-7 rounded-md border"
                      style={{
                        background: theme.swatch.bg,
                        borderColor: theme.colors.border,
                      }}
                      title="Фон"
                    />
                    <div className="flex gap-1">
                      <div
                        className="h-3 w-3 rounded"
                        style={{ background: theme.swatch.card }}
                        title="Карточка"
                      />
                      <div
                        className="h-3 w-3 rounded"
                        style={{ background: theme.swatch.accent }}
                        title="Акцент"
                      />
                    </div>
                  </div>

                  {/* Name + description */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">
                        {theme.name}
                      </span>
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: theme.colors.primary }}
                        />
                      )}
                    </div>
                    <div
                      className="truncate text-xs"
                      style={{ color: theme.colors.mutedForeground }}
                    >
                      {theme.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Hint */}
          <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
            <strong className="text-foreground">Подсказка:</strong> Чтобы
            изменить цвет отдельной карточки, откройте её (клик по узлу) и
            нажмите кнопку «Цвет» в карточке подразделения или сотрудника.
            Цвета отдельных карточек сохраняются в варианте штатного расписания
            вместе с цветовой схемой.
          </div>
        </div>

        <div className="flex justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
