"use client";

import { useState, useEffect } from "react";
import { useUIStore } from "@/lib/ui-store";
import { useUpdateNode } from "@/lib/api-hooks";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Save, X, Pencil, FileText } from "lucide-react";
import type { OrgNode } from "@/lib/types";

interface Props {
  node: OrgNode;
}

export function DepartmentCharter({ node }: Props) {
  const updateNode = useUpdateNode();
  const viewMode = useUIStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  const [editing, setEditing] = useState(false);
  const [shortDesc, setShortDesc] = useState(node.shortDescription || "");
  const [fullCharter, setFullCharter] = useState(node.fullCharter || "");

  // Обновляем локальный стейт при смене узла
  useEffect(() => {
    setShortDesc(node.shortDescription || "");
    setFullCharter(node.fullCharter || "");
    setEditing(false);
  }, [node.id, node.shortDescription, node.fullCharter]);

  const handleSave = () => {
    updateNode.mutate({
      id: node.id,
      shortDescription: shortDesc.trim(),
      fullCharter: fullCharter.trim(),
    });
    setEditing(false);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3 flex flex-row items-start justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Положение об отделе
            </CardTitle>
            <CardDescription>
              Краткое описание и полный текст положения для «{node.name}».
            </CardDescription>
          </div>
          {!isViewMode && !editing && (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="mr-1 h-3.5 w-3.5" /> Редактировать
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {editing ? (
            <>
              <div className="space-y-2">
                <Label className="text-xs">Краткое описание (1-2 предложения)</Label>
                <Textarea
                  value={shortDesc}
                  onChange={(e) => setShortDesc(e.target.value)}
                  rows={2}
                  placeholder="Например: Учёт финансов организации, расчёт заработной платы…"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Полный текст положения</Label>
                <Textarea
                  value={fullCharter}
                  onChange={(e) => setFullCharter(e.target.value)}
                  rows={12}
                  placeholder="ПОЛОЖЕНИЕ ОБ ОТДЕЛЕ…"
                  className="font-mono text-sm"
                />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave} disabled={updateNode.isPending}>
                  <Save className="mr-1 h-3.5 w-3.5" /> Сохранить
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setShortDesc(node.shortDescription || "");
                    setFullCharter(node.fullCharter || "");
                    setEditing(false);
                  }}
                >
                  <X className="mr-1 h-3.5 w-3.5" /> Отмена
                </Button>
              </div>
            </>
          ) : (
            <>
              <div>
                <h4 className="text-xs font-medium text-muted-foreground mb-1">Краткое описание</h4>
                <p className="text-sm">
                  {node.shortDescription || <span className="text-muted-foreground italic">Не заполнено</span>}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-medium text-muted-foreground mb-1">Полный текст положения</h4>
                {node.fullCharter ? (
                  <div className="whitespace-pre-wrap text-sm border rounded-md p-3 bg-muted/20">
                    {node.fullCharter}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">Не заполнено</p>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}