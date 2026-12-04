"use client";

import { useOrgStore } from "@/lib/store";
import { Eye, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

export function ViewModeToggle() {
  const viewMode = useOrgStore((s) => s.viewMode);
  const setViewMode = useOrgStore((s) => s.setViewMode);

  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-md border bg-muted/40 p-0.5",
      )}
      role="radiogroup"
      aria-label="Режим работы"
    >
      <button
        type="button"
        role="radio"
        aria-checked={viewMode === "view"}
        onClick={() => setViewMode("view")}
        className={cn(
          "flex h-7 items-center gap-1 rounded px-2 text-xs transition-colors",
          viewMode === "view"
            ? "bg-background shadow-sm font-medium"
            : "text-muted-foreground hover:text-foreground",
        )}
        title="Только просмотр — нельзя редактировать структуру и перемещать карточки"
      >
        <Eye className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Просмотр</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={viewMode === "edit"}
        onClick={() => setViewMode("edit")}
        className={cn(
          "flex h-7 items-center gap-1 rounded px-2 text-xs transition-colors",
          viewMode === "edit"
            ? "bg-background shadow-sm font-medium"
            : "text-muted-foreground hover:text-foreground",
        )}
        title="Редактирование — можно добавлять/удалять узлы, перемещать карточки"
      >
        <Pencil className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Редактирование</span>
      </button>
    </div>
  );
}
