"use client";

import { useState, useRef, useEffect } from "react";
import { Palette, RotateCcw, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  /** Текущий цвет (hex) или undefined */
  color?: string;
  /** Сохранить цвет (hex) или null для сброса */
  onChange: (color: string | null) => void;
  /** Скрыть кнопку (например, в режиме просмотра) */
  disabled?: boolean;
  /** Размер кнопки */
  size?: "sm" | "default";
  /** Label кнопки */
  label?: string;
}

const PRESET_COLORS = [
  "#ffffff", // белый (по умолчанию)
  "#fef3c7", // светло-жёлтый
  "#fee2e2", // светло-красный
  "#dbeafe", // светло-синий
  "#dcfce7", // светло-зелёный
  "#f3e8ff", // светло-фиолетовый
  "#fce7f3", // светло-розовый
  "#fed7aa", // оранжевый
  "#cffafe", // голубой
  "#d1fae5", // мятный
  "#e9d5ff", // лавандовый
  "#fde68a", // золотой
];

export function ColorPicker({
  color,
  onChange,
  disabled,
  size = "sm",
  label = "Цвет",
}: Props) {
  const [open, setOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Закрытие попапа при клике вне
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  if (disabled) return null;

  const handleCustomColor = (hex: string) => {
    onChange(hex);
  };

  return (
    <div className="relative inline-block" ref={popRef}>
      <Button
        type="button"
        variant="outline"
        size={size}
        className="gap-1.5"
        onClick={() => setOpen(!open)}
        title="Изменить цвет карточки"
      >
        <Palette className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{label}</span>
        {color && (
          <span
            className="ml-0.5 inline-block h-3 w-3 rounded border border-border"
            style={{ background: color }}
          />
        )}
      </Button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-56 rounded-md border bg-popover p-3 text-popover-foreground shadow-lg">
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Цвет карточки
          </div>

          {/* Preset swatches */}
          <div className="mb-3 grid grid-cols-6 gap-1.5">
            {PRESET_COLORS.map((c) => {
              const isCurrent = (color ?? "#ffffff").toLowerCase() === c.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleCustomColor(c)}
                  className={cn(
                    "relative h-7 w-7 rounded-md border transition-transform hover:scale-110",
                    isCurrent && "ring-2 ring-primary ring-offset-1",
                  )}
                  style={{
                    background: c,
                    borderColor: "var(--border)",
                  }}
                  title={c}
                >
                  {isCurrent && (
                    <Check className="absolute inset-0 m-auto h-3.5 w-3.5 text-foreground" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Custom color input */}
          <div className="mb-2 flex items-center gap-2">
            <input
              ref={inputRef}
              type="color"
              value={color ?? "#ffffff"}
              onChange={(e) => handleCustomColor(e.target.value)}
              className="h-8 w-12 cursor-pointer rounded border border-border bg-transparent p-0.5"
              title="Свой цвет"
            />
            <input
              type="text"
              value={color ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                if (/^#[0-9a-fA-F]{0,6}$/.test(v)) {
                  if (v.length === 7) handleCustomColor(v);
                }
              }}
              placeholder="#ffffff"
              className="h-8 flex-1 rounded border border-input bg-background px-2 text-sm text-foreground"
            />
          </div>

          {/* Reset */}
          {color && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-xs"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              <RotateCcw className="mr-1 h-3 w-3" />
              Сбросить (по умолчанию)
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
