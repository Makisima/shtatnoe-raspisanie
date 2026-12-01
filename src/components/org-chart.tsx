"use client";

import { useMemo, useRef, useState, useCallback, useEffect } from "react";
import { useUIStore } from "@/lib/ui-store";
import { useOrgTree, useUpdateNode } from "@/lib/api-hooks";
import { getChildren, rollupNode } from "@/lib/tree-utils";
import { formatRubShort } from "@/lib/taxes";
import type { OrgNode, NodeRollup, TaxParams } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ZoomIn, ZoomOut, Maximize2, Users, Building2, Briefcase } from "lucide-react";

interface Props {
  onSelectNode?: (node: OrgNode) => void;
  selectedNodeId?: string | null;
}

export function OrgChart({ onSelectNode, selectedNodeId }: Props) {
  const treeQuery = useOrgTree();
  const updateNode = useUpdateNode();
  const viewMode = useUIStore((s) => s.viewMode);
  const zoom = useUIStore((s) => s.zoom);
  const setZoom = useUIStore((s) => s.setZoom);

  const containerRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Находим корневой узел (company)
  const rootNode = useMemo(() => {
    if (!treeQuery.data) return null;
    return treeQuery.data.nodes.find((n) => n.type === "company");
  }, [treeQuery.data]);

  // Обработчики зума
  const handleZoomIn = () => setZoom(Math.min(zoom * 1.2, 3));
  const handleZoomOut = () => setZoom(Math.max(zoom / 1.2, 0.3));
  const handleZoomReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Обработчики панорамирования
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPan({
      x: e.clientX - panStart.x,
      y: e.clientY - panStart.y,
    });
  };

  const handleMouseUp = () => setIsPanning(false);

  // Обработчик колёсика мыши для зума
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setZoom(Math.max(0.3, Math.min(3, zoom * delta)));
    },
    [zoom, setZoom]
  );

  if (treeQuery.isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Загрузка схемы…</p>
      </div>
    );
  }

  if (treeQuery.isError) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-destructive">Ошибка загрузки: {treeQuery.error.message}</p>
      </div>
    );
  }

  if (!rootNode) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Нет данных. Инициализируйте ШР через API.</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden border rounded-lg bg-muted/10">
      {/* Панель зума */}
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <Button size="icon" variant="outline" onClick={handleZoomIn}>
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="outline" onClick={handleZoomOut}>
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="outline" onClick={handleZoomReset}>
          <Maximize2 className="h-4 w-4" />
        </Button>
      </div>

      {/* Инфо-панель */}
      <div className="absolute top-4 left-4 z-10 bg-background/80 backdrop-blur-sm rounded-md p-3 border">
        <div className="text-sm font-semibold">{rootNode.name}</div>
        <div className="text-xs text-muted-foreground">
          Зум: {(zoom * 100).toFixed(0)}%
        </div>
      </div>

      {/* Область схемы */}
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "0 0",
          }}
          className="min-w-[800px] min-h-[600px] p-8"
        >
          <OrgNodeCard
            node={rootNode}
            nodes={treeQuery.data!.nodes}
            taxParams={treeQuery.data!.taxParams}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
            viewMode={viewMode}
            depth={0}
          />
        </div>
      </div>
    </div>
  );
}

// Рекурсивная карточка узла
interface NodeCardProps {
  node: OrgNode;
  nodes: OrgNode[];
  taxParams: TaxParams;
  selectedNodeId?: string | null;
  onSelectNode?: (node: OrgNode) => void;
  viewMode: "view" | "edit";
  depth: number;
}

function OrgNodeCard({
  node,
  nodes,
  taxParams,
  selectedNodeId,
  onSelectNode,
  viewMode,
  depth,
}: NodeCardProps) {
  const updateNode = useUpdateNode();

  // ИСПРАВЛЕНО: порядок аргументов — nodes первым, node.id вторым
  const children = useMemo(() => getChildren(nodes, node.id), [nodes, node.id]);

  // ИСПРАВЛЕНО: rollupNode(nodes, node.id, taxParams) — было nodes.id вместо node.id
  const rollup = useMemo(
    () => rollupNode(nodes, node.id, taxParams),
    [nodes, node.id, taxParams]
  );

  const isSelected = selectedNodeId === node.id;

  const getIcon = () => {
    switch (node.type) {
      case "company":
        return <Building2 className="h-4 w-4" />;
      case "department":
        return <Users className="h-4 w-4" />;
      case "position":
        return <Briefcase className="h-4 w-4" />;
      default:
        return null;
    }
  };

  const getBorderColor = () => {
    if (isSelected) return "border-primary border-2";
    switch (node.type) {
      case "company":
        return "border-blue-500";
      case "department":
        return "border-green-500";
      case "position":
        return "border-orange-500";
      default:
        return "border-gray-300";
    }
  };

  return (
    <div className="flex flex-col items-center">
      {/* Карточка узла */}
      <Card
        className={`w-64 cursor-pointer transition-all hover:shadow-lg ${getBorderColor()}`}
        onClick={() => onSelectNode?.(node)}
      >
        <CardContent className="p-3">
          <div className="flex items-center gap-2 mb-2">
            {getIcon()}
            <div className="font-semibold text-sm truncate">{node.name}</div>
          </div>

          {node.type === "company" || node.type === "department" ? (
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Подразделений:</span>
                <span>{children.filter((c) => c.type === "department").length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Должностей:</span>
                <span>{children.filter((c) => c.type === "position").length}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>ФОТ/мес:</span>
                <span>{formatRubShort(rollup.monthlyFot)}</span>
              </div>
              <div className="flex justify-between">
                <span>ФОТ/год:</span>
                <span>{formatRubShort(rollup.annualFot)}</span>
              </div>
            </div>
          ) : node.type === "position" ? (
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Оклад:</span>
                <span>{formatRubShort(node.salary ?? 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Сотрудников:</span>
                <span>{children.length}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>ФОТ/мес:</span>
                <span>{formatRubShort(rollup.monthlyFot)}</span>
              </div>
            </div>
          ) : null}

          {node.isVacancy && (
            <Badge variant="outline" className="mt-2">
              Вакансия
            </Badge>
          )}
        </CardContent>
      </Card>

      {/* Дочерние узлы */}
      {children.length > 0 && (
        <div className="mt-8 flex gap-4 items-start justify-center">
          {children.map((child) => (
            <div key={child.id} className="flex flex-col items-center">
              {/* Линия связи */}
              <div className="w-px h-4 bg-border" />
              <OrgNodeCard
                node={child}
                nodes={nodes}
                taxParams={taxParams}
                selectedNodeId={selectedNodeId}
                onSelectNode={onSelectNode}
                viewMode={viewMode}
                depth={depth + 1}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}