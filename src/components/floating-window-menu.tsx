"use client";

import { useState } from "react";
import { useWindowStore } from "@/lib/window-store";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Check, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function FloatingWindowMenu() {
  const {
    showHeader,
    showChart,
    showCard,
    setShowHeader,
    setShowChart,
    setShowCard,
    showAll,
  } = useWindowStore();
  const [open, setOpen] = useState(false);

  const items = [
    {
      key: "header",
      label: "Шапка (ФОТ, налоги, численность)",
      value: showHeader,
      setter: setShowHeader,
    },
    {
      key: "chart",
      label: "Схема организации",
      value: showChart,
      setter: setShowChart,
    },
    {
      key: "card",
      label: "Карточка узла",
      value: showCard,
      setter: setShowCard,
    },
  ];

  const hiddenCount = items.filter((i) => !i.value).length;

  return (
    <div className="fixed left-3 bottom-3 z-[100]">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className={cn(
              "h-10 w-10 rounded-full shadow-lg bg-background/95 backdrop-blur",
              "hover:bg-background",
              "border-2 border-primary/20",
              hiddenCount > 0 && "ring-2 ring-amber-500/50"
            )}
            title="Видимость окон"
          >
            <Settings2 className="h-5 w-5" />
            {hiddenCount > 0 && (
              <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-amber-500 text-[10px] font-bold text-white flex items-center justify-center">
                {hiddenCount}
              </span>
            )}
            <span className="sr-only">Видимость окон</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" side="top" className="w-72 mb-2">
          <div className="space-y-1">
            <div className="mb-2 text-sm font-semibold">Видимость окон</div>
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => item.setter(!item.value)}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-sm",
                  "hover:bg-muted transition-colors cursor-pointer",
                  !item.value && "text-muted-foreground"
                )}
              >
                <span className="flex-1 text-left">{item.label}</span>
                <div
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded border-2 transition-colors",
                    item.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-muted-foreground/40 bg-transparent"
                  )}
                >
                  {item.value && <Check className="h-3.5 w-3.5" />}
                </div>
              </button>
            ))}
            {hiddenCount > 0 && (
              <div className="pt-2 border-t mt-2">
                <button
                  type="button"
                  onClick={() => showAll()}
                  className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
                >
                  Показать все окна
                </button>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}