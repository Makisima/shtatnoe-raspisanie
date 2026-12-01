"use client";

import { useUIStore } from "@/lib/ui-store";
import { Eye, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function ViewModeToggle() {
  const viewMode = useUIStore((s) => s.viewMode);
  const setViewMode = useUIStore((s) => s.setViewMode);

  const isViewMode = viewMode === "view";

  const handleToggle = () => {
    setViewMode(isViewMode ? "edit" : "view");
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleToggle}
      className={cn(
        "flex items-center gap-2",
        isViewMode && "bg-muted"
      )}
    >
      {isViewMode ? (
        <>
          <Eye className="h-4 w-4" />
          <span className="hidden sm:inline">Режим просмотра</span>
        </>
      ) : (
        <>
          <Pencil className="h-4 w-4" />
          <span className="hidden sm:inline">Режим редактирования</span>
        </>
      )}
    </Button>
  );
}