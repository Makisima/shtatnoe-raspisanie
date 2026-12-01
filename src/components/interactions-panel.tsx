"use client";

import { useMemo, useState } from "react";
// ИСПРАВЛЕНО: импорты из новых мест
import { useOrgTree } from "@/lib/api-hooks";
import { useUIStore } from "@/lib/ui-store";
import { findNode } from "@/lib/tree-utils";
import type { Interaction, InteractionKind } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Trash2, Network, Plus, ArrowRight } from "lucide-react";
import { INTERACTION_LABELS, INTERACTION_COLORS } from "./org-helpers";
import { cn } from "@/lib/utils";

// ВНИМАНИЕ: interactions пока хранятся в локальном state компонента.
// В API нет /api/interactions — это поле не сохраняется на сервер.
// Если нужно сохранять — нужно добавить модель Interaction в Prisma + API-роуты.
// Пока это session-only: при перезагрузке страницы связи сбрасываются.

let interactionCounter = 0;
function makeInteractionId() {
  interactionCounter += 1;
  return `interaction_${Date.now().toString(36)}_${interactionCounter}`;
}

export function InteractionsPanel() {
  // ИСПРАВЛЕНО: данные из useOrgTree, UI из useUIStore
  const { data } = useOrgTree();
  const nodes = data?.nodes || [];

  const setSelectedNodeId = useUIStore((s) => s.setSelectedNodeId);
  const viewMode = useUIStore((s) => s.viewMode);
  const isViewMode = viewMode === "view";

  // Локальный state для interactions (не сохраняется на сервер)
  const [interactions, setInteractions] = useState<Interaction[]>([]);

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [kind, setKind] = useState<InteractionKind>("coordination");
  const [note, setNote] = useState("");

  const candidates = useMemo(
    () => nodes.filter((n) => n.type !== "company"),
    [nodes],
  );

  const handleAdd = () => {
    if (!fromId || !toId || fromId === toId) return;
    const newInteraction: Interaction = {
      id: makeInteractionId(),
      fromId,
      toId,
      kind,
      note: note.trim() || undefined,
    };
    setInteractions((prev) => [...prev, newInteraction]);
    setNote("");
  };

  const handleRemove = (id: string) => {
    setInteractions((prev) => prev.filter((i) => i.id !== id));
  };

  // Группировка по типам связей
  const grouped = useMemo(() => {
    const map: Record<InteractionKind, Interaction[]> = {
      functional: [],
      coordination: [],
      information: [],
      cooperation: [],
      custom: [],
    };
    for (const i of interactions) {
      map[i.kind].push(i);
    }
    return map;
  }, [interactions]);

  return (
    <div className="space-y-4">
      {!isViewMode && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Network className="h-4 w-4 text-primary" /> Связи взаимодействия
            </CardTitle>
            <CardDescription>
              Дополнительные неиерархические связи между узлами. Например, главный
              бухгалтер подчиняется гендиректору, но взаимодействует со всеми
              подразделениями по вопросам учёта.
              <br />
              <span className="text-xs text-amber-600">
                Внимание: связи хранятся только в текущей сессии браузера. При перезагрузке страницы они сбрасываются.
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label className="text-xs">От кого</Label>
              <Select value={fromId} onValueChange={setFromId}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите…" />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">К кому</Label>
              <Select value={toId} onValueChange={setToId}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите…" />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Тип связи</Label>
              <Select
                value={kind}
                onValueChange={(v) => setKind(v as InteractionKind)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(INTERACTION_LABELS) as InteractionKind[]).map(
                    (k) => (
                      <SelectItem key={k} value={k}>
                        {INTERACTION_LABELS[k]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Комментарий (необязательно)</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Опишите суть связи…"
              className="text-sm"
            />
          </div>
          <Button size="sm" onClick={handleAdd} disabled={!fromId || !toId}>
            <Plus className="mr-1 h-3.5 w-3.5" /> Добавить связь
          </Button>
        </CardContent>
      </Card>
      )}

      {(Object.keys(grouped) as InteractionKind[]).map((k) => {
        const items = grouped[k];
        if (items.length === 0) return null;
        return (
          <Card key={k}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <span
                  className={cn(
                    "inline-block h-3 w-1 rounded-full",
                    INTERACTION_COLORS[k].replace("border-l-", "bg-"),
                  )}
                />
                {INTERACTION_LABELS[k]}
                <Badge variant="secondary" className="text-[10px]">
                  {items.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {items.map((i) => {
                const from = findNode(nodes, i.fromId);
                const to = findNode(nodes, i.toId);
                return (
                  <div
                    key={i.id}
                    className={cn(
                      "flex items-start justify-between gap-2 rounded-md border border-l-4 p-2 text-sm",
                      INTERACTION_COLORS[i.kind],
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => from && setSelectedNodeId(from.id)}
                          className="font-medium hover:underline"
                        >
                          {from?.name ?? "—"}
                        </button>
                        <ArrowRight className="h-3 w-3 text-muted-foreground" />
                        <button
                          onClick={() => to && setSelectedNodeId(to.id)}
                          className="font-medium hover:underline"
                        >
                          {to?.name ?? "—"}
                        </button>
                      </div>
                      {i.note && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {i.note}
                        </p>
                      )}
                    </div>
                    {!isViewMode && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemove(i.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        );
      })}

      {interactions.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Связей пока нет. Создайте первую выше.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
