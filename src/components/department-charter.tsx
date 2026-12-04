"use client";

import { useState } from "react";
import { useOrgStore } from "@/lib/store";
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
import { Save, X, Pencil, FileText } from "lucide-react";
import type { OrgNode } from "@/lib/types";

interface Props {
  node: OrgNode;
}

export function DepartmentCharter({ node }: Props) {
  const updateDepartment = useOrgStore((s) => s.updateDepartment);
  const viewMode = useOrgStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [editing, setEditing] = useState(false);
  const [shortDesc, setShortDesc] = useState(node.shortDescription ?? "");
  const [fullCharter, setFullCharter] = useState(node.fullCharter ?? "");

  const handleSave = () => {
    updateDepartment(node.id, {
      shortDescription: shortDesc.trim(),
      fullCharter: fullCharter.trim(),
    });
    setEditing(false);
  };

  const handleCancel = () => {
    setShortDesc(node.shortDescription ?? "");
    setFullCharter(node.fullCharter ?? "");
    setEditing(false);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4 w-4 text-primary" />
                Положение об отделе
              </CardTitle>
              <CardDescription className="mt-1">
                Описание задач, функций, прав и ответственности подразделения.
              </CardDescription>
            </div>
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
                  Краткое описание (10-50 слов)
                </Label>
                <Textarea
                  value={shortDesc}
                  onChange={(e) => setShortDesc(e.target.value)}
                  rows={3}
                  placeholder="Например: Учёт финансов организации, расчёт заработной платы, налоговая отчётность, контроль движения денежных средств."
                  className="text-sm"
                />
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {shortDesc.trim().split(/\s+/).filter(Boolean).length} слов
                </div>
              </div>
              <div>
                <Label className="text-xs">Полное положение об отделе</Label>
                <Textarea
                  value={fullCharter}
                  onChange={(e) => setFullCharter(e.target.value)}
                  rows={20}
                  placeholder="Полный текст положения об отделе: общие положения, задачи, функции, права, ответственность..."
                  className="text-sm"
                />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave}>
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
                  Краткое описание
                </div>
                <div className="rounded-md border bg-muted/20 p-3 text-sm">
                  {node.shortDescription ? (
                    node.shortDescription
                  ) : (
                    <span className="text-muted-foreground italic">
                      Краткое описание не заполнено. Нажмите «Редактировать»,
                      чтобы добавить.
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Полное положение об отделе
                </div>
                <div className="rounded-md border bg-muted/20 p-3">
                  {node.fullCharter ? (
                    <pre className="whitespace-pre-wrap break-words font-sans text-sm">
                      {node.fullCharter}
                    </pre>
                  ) : (
                    <span className="text-sm text-muted-foreground italic">
                      Полное положение об отделе не заполнено.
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
