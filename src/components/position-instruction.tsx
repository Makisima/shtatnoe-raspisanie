"use client";

import { useState } from "react";
// ИСПРАВЛЕНО: импортируем из новых мест, не из @/lib/store
import { useUIStore } from "@/lib/ui-store";
import { useUpdateNode } from "@/lib/api-hooks";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Save, X, Pencil, BookOpen } from "lucide-react";
import type { OrgNode } from "@/lib/types";

interface Props {
  node: OrgNode;
}

export function PositionInstruction({ node }: Props) {
  // ИСПРАВЛЕНО: useUpdateNode() вместо useOrgStore(s => s.updatePosition)
  const updateNode = useUpdateNode();
  const viewMode = useUIStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [editing, setEditing] = useState(false);
  const [shortDesc, setShortDesc] = useState(node.instructionShort ?? "");
  const [fullInstruction, setFullInstruction] = useState(
    node.instructionFull ?? "",
  );

  const handleSave = () => {
    // ИСПРАВЛЕНО: updateNode.mutate({ id, ...patch }) вместо updatePosition(id, patch)
    updateNode.mutate(
      {
        id: node.id,
        instructionShort: shortDesc.trim(),
        instructionFull: fullInstruction.trim(),
      },
      {
        onSuccess: () => setEditing(false),
      }
    );
  };

  const handleCancel = () => {
    setShortDesc(node.instructionShort ?? "");
    setFullInstruction(node.instructionFull ?? "");
    setEditing(false);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="h-4 w-4 text-primary" />
                Должностная инструкция
              </CardTitle>
              <CardDescription className="mt-1">
                Должностные обязанности, права и ответственность для должности «{node.name}».
              </CardDescription>
            </div>
            {/* isViewMode уже было — проверка корректная */}
            {!isViewMode && !editing && (
              <Button size="sm" onClick={() => setEditing(true)}>
                <Pencil className="mr-1 h-3.5 w-3.5" /> Редактировать
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {editing ? (
            <>
              <div>
                <Label className="text-xs">
                  Краткое описание обязанностей
                </Label>
                <Textarea
                  value={shortDesc}
                  onChange={(e) => setShortDesc(e.target.value)}
                  rows={3}
                  placeholder="Например: Руководство производственным цехом, организация работ, контроль качества, управление персоналом."
                  className="text-sm"
                />
              </div>
              <div>
                <Label className="text-xs">Полная должностная инструкция</Label>
                <Textarea
                  value={fullInstruction}
                  onChange={(e) => setFullInstruction(e.target.value)}
                  rows={20}
                  placeholder="Полный текст должностной инструкции: общие положения, должностные обязанности, права, ответственность..."
                  className="text-sm"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={updateNode.isPending}
                >
                  <Save className="mr-1 h-3.5 w-3.5" /> Сохранить
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleCancel}
                >
                  <X className="mr-1 h-3.5 w-3.5" /> Отмена
                </Button>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Краткое описание обязанностей
                </div>
                <div className="rounded-md border bg-muted/20 p-3 text-sm">
                  {node.instructionShort ? (
                    node.instructionShort
                  ) : (
                    <span className="text-muted-foreground italic">
                      Краткое описание не заполнено.
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Полная должностная инструкция
                </div>
                <div className="rounded-md border bg-muted/20 p-3">
                  {node.instructionFull ? (
                    <pre className="whitespace-pre-wrap break-words font-sans text-sm">
                      {node.instructionFull}
                    </pre>
                  ) : (
                    <span className="text-sm text-muted-foreground italic">
                      Полная должностная инструкция не заполнена.
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
