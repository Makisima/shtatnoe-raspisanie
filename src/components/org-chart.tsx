"use client";

import { useMemo, useRef, useState, useCallback, useEffect } from "react";
import { useOrgStore } from "@/lib/store";
import { getChildren, rollupNode } from "@/lib/tree-utils";
import { formatRubShort } from "@/lib/taxes";
import type { OrgNode, NodeRollup, TaxParams } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Users,
  ChevronDown,
  ChevronRight,
  Coins,
  RotateCcw,
  GripVertical,
} from "lucide-react";
import { renderNodeIcon } from "./org-helpers";
import { cn } from "@/lib/utils";

// Константы layout
const NODE_W = 200;
const NODE_H = 96;
const H_GAP = 16; // горизонтальный зазор между соседями
const V_GAP = 50; // вертикальный зазор между уровнями
const PAD = 32; // внешний padding canvas

interface LaidOutNode {
  node: OrgNode;
  x: number;
  y: number;
  children: LaidOutNode[];
  rollup: NodeRollup;
  hasDepartmentChildren: boolean;
}

/**
 * Рекурсивный расчёт координат дерева (горизонтальная ориентация).
 * - Корень слева, дети справа, выстроены вертикально.
 * - Учитываем только узлы типа company и department (сотрудников в схеме не показываем).
 * - Узел с department-детьми центрируется по вертикали относительно блока детей.
 * - Схема может сворачиваться: если id в collapsedIds, дети не разворачиваются.
 */
function layoutSubtree(
  nodes: OrgNode[],
  parentId: string,
  depth: number,
  topY: number,
  collapsedIds: Set<string>,
  taxParams: TaxParams,
): { layout: LaidOutNode | null; height: number } {
  const node = nodes.find((n) => n.id === parentId);
  if (!node) return { layout: null, height: 0 };

  const rollup = rollupNode(nodes, node.id, taxParams);

  const departmentChildren = getChildren(nodes, parentId).filter(
    (n) => n.type === "department",
  );
  const isCollapsed = collapsedIds.has(parentId);
  const hasDeptKids = departmentChildren.length > 0;

  if (isCollapsed || departmentChildren.length === 0) {
    return {
      layout: {
        node,
        x: depth * (NODE_W + H_GAP),
        y: topY,
        children: [],
        rollup,
        hasDepartmentChildren: hasDeptKids,
      },
      height: NODE_H,
    };
  }

  let cursor = topY;
  const laidOutChildren: LaidOutNode[] = [];
  let totalHeight = 0;

  for (const child of departmentChildren) {
    const { layout: childLayout, height } = layoutSubtree(
      nodes,
      child.id,
      depth + 1,
      cursor,
      collapsedIds,
      taxParams,
    );
    if (childLayout) {
      laidOutChildren.push(childLayout);
      cursor += height + V_GAP;
      totalHeight += height + V_GAP;
    }
  }
  if (totalHeight > 0) totalHeight -= V_GAP;

  const finalHeight = Math.max(NODE_H, totalHeight);
  let parentY: number;
  if (depth === 0) {
    parentY = topY;
  } else {
    const firstChild = laidOutChildren[0];
    const lastChild = laidOutChildren[laidOutChildren.length - 1];
    const childrenTop = firstChild.y;
    const childrenBottom = lastChild.y + NODE_H;
    const childrenMid = (childrenTop + childrenBottom) / 2;
    parentY = childrenMid - NODE_H / 2;
  }

  return {
    layout: {
      node,
      x: depth * (NODE_W + H_GAP),
      y: parentY,
      children: laidOutChildren,
      rollup,
      hasDepartmentChildren: hasDeptKids,
    },
    height: finalHeight,
  };
}

function flattenLayout(layout: LaidOutNode | null): LaidOutNode[] {
  if (!layout) return [];
  const result: LaidOutNode[] = [layout];
  for (const child of layout.children) {
    result.push(...flattenLayout(child));
  }
  return result;
}

interface Edge {
  from: LaidOutNode;
  to: LaidOutNode;
}

function flattenEdges(layout: LaidOutNode | null): Edge[] {
  if (!layout) return [];
  const edges: Edge[] = [];
  for (const child of layout.children) {
    edges.push({ from: layout, to: child });
    edges.push(...flattenEdges(child));
  }
  return edges;
}

interface PositionOverride {
  x: number;
  y: number;
}

export function OrgChart() {
  const nodes = useOrgStore((s) => s.nodes);
  const selectedId = useOrgStore((s) => s.selectedId);
  const selectNode = useOrgStore((s) => s.selectNode);
  const viewMode = useOrgStore((s) => s.viewMode);
  // Из store
  const positionOverrides = useOrgStore((s) => s.positionOverrides);
  const setPositionOverride = useOrgStore((s) => s.setPositionOverride);
  const resetPositions = useOrgStore((s) => s.resetPositions);
  const collapsedInChartIds = useOrgStore((s) => s.collapsedInChartIds);
  const setCollapsedInChart = useOrgStore((s) => s.setCollapsedInChart);
  const toggleCollapsedInChart = useOrgStore((s) => s.toggleCollapsedInChart);

  // Масштаб и прокрутка — из store (сохраняются в варианте)
  const zoom = useOrgStore((s) => s.chartZoom);
  const setChartViewport = useOrgStore((s) => s.setChartViewport);

  const isViewMode = viewMode === "view";

  // Локальное множество свёрнутых id для удобства (производное от store)
  const collapsedIds = useMemo(
    () => new Set(collapsedInChartIds),
    [collapsedInChartIds],
  );

  // Drag state для перетаскивания отдельной карточки
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const dragNodeRef = useRef<{
    nodeId: string;
    startMouseX: number;
    startMouseY: number;
    startNodeX: number;
    startNodeY: number;
    moved: boolean;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const root = useMemo(
    () => nodes.find((n) => n.type === "company"),
    [nodes],
  );

  /** Выбрать узел и автоматически раскрыть всех его предков в схеме */
  const handleNodeSelect = useCallback(
    (nodeId: string) => {
      const ancestors: string[] = [];
      let cur = nodes.find((n) => n.id === nodeId);
      while (cur && cur.parentId) {
        ancestors.push(cur.parentId);
        cur = nodes.find((n) => n.id === cur!.parentId);
      }
      if (ancestors.length > 0) {
        // Раскрываем всех предков через store
        const current = new Set(collapsedInChartIds);
        let changed = false;
        for (const aid of ancestors) {
          if (current.has(aid)) {
            current.delete(aid);
            changed = true;
          }
        }
        if (changed) {
          setCollapsedInChart(Array.from(current));
        }
      }
      selectNode(nodeId);
    },
    [nodes, selectNode, collapsedInChartIds, setCollapsedInChart],
  );

  // Layout: расчёт исходных координат дерева
  const taxParams = useOrgStore((s) => s.taxParams);
  const { layout } = useMemo(() => {
    if (!root) return { layout: null };
    const { layout } = layoutSubtree(
      nodes,
      root.id,
      0,
      0,
      collapsedIds,
      taxParams,
    );
    return { layout };
  }, [nodes, root, collapsedIds, taxParams]);

  const rawNodes = useMemo(() => flattenLayout(layout), [layout]);
  const rawEdges = useMemo(() => flattenEdges(layout), [layout]);

  // Финальные позиции (с учётом overrides)
  const finalNodes = useMemo(() => {
    return rawNodes.map((n) => {
      const ov = positionOverrides[n.node.id];
      return ov ? { ...n, x: ov.x, y: ov.y } : n;
    });
  }, [rawNodes, positionOverrides]);

  const finalEdges = useMemo(() => {
    return rawEdges.map((e) => {
      const fromOv = positionOverrides[e.from.node.id];
      const toOv = positionOverrides[e.to.node.id];
      return {
        ...e,
        from: fromOv ? { ...e.from, x: fromOv.x, y: fromOv.y } : e.from,
        to: toOv ? { ...e.to, x: toOv.x, y: toOv.y } : e.to,
      };
    });
  }, [rawEdges, positionOverrides]);

  // Размеры canvas: учитываем и layout, и overrides (если карточку утащили далеко)
  const { canvasW, canvasH } = useMemo(() => {
    if (finalNodes.length === 0) return { canvasW: 0, canvasH: 0 };
    let maxX = 0;
    let maxY = 0;
    let minX = 0;
    let minY = 0;
    for (const n of finalNodes) {
      maxX = Math.max(maxX, n.x + NODE_W);
      maxY = Math.max(maxY, n.y + NODE_H);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
    }
    return {
      canvasW: Math.max(maxX, 0) + PAD * 2 + Math.max(0, -minX),
      canvasH: Math.max(maxY, 0) + PAD * 2 + Math.max(0, -minY),
    };
  }, [finalNodes]);

  // Смещение, чтобы отрицательные координаты тоже были видны
  const offsetX = useMemo(() => {
    if (finalNodes.length === 0) return PAD;
    const minX = Math.min(0, ...finalNodes.map((n) => n.x));
    return PAD - minX;
  }, [finalNodes]);
  const offsetY = useMemo(() => {
    if (finalNodes.length === 0) return PAD;
    const minY = Math.min(0, ...finalNodes.map((n) => n.y));
    return PAD - minY;
  }, [finalNodes]);

  // Обёртка для setZoom — обновляет zoom в store
  const setZoom = useCallback(
    (z: number | ((prev: number) => number)) => {
      const prev = useOrgStore.getState().chartZoom;
      const next = typeof z === "function" ? z(prev) : z;
      const clamped = Math.max(0.3, Math.min(2.5, next));
      const sl = containerRef.current?.scrollLeft ?? 0;
      const st = containerRef.current?.scrollTop ?? 0;
      setChartViewport(clamped, sl, st);
    },
    [setChartViewport],
  );

  // При первом рендере: если в store viewport не сохранён (chartZoom=1, scroll=0)
  // и canvas широкий — подбираем zoom по ширине контейнера.
  // Если viewport сохранён (persist или loadVariant) — восстанавливаем scroll-позицию.
  const didInitialFit = useRef(false);
  useEffect(() => {
    if (!containerRef.current || canvasW === 0) return;
    if (didInitialFit.current) return;
    didInitialFit.current = true;

    const state = useOrgStore.getState();
    const hasStoredViewport =
      state.chartScrollLeft !== 0 ||
      state.chartScrollTop !== 0 ||
      Math.abs(state.chartZoom - 1) > 0.001;

    if (hasStoredViewport) {
      // Восстанавливаем scroll-позицию после mount
      requestAnimationFrame(() => {
        if (containerRef.current) {
          containerRef.current.scrollLeft = state.chartScrollLeft;
          containerRef.current.scrollTop = state.chartScrollTop;
        }
      });
    } else {
      // Первый запуск — подбираем zoom по ширине контейнера
      const cw = containerRef.current.clientWidth;
      const scaleX = (cw - 24) / canvasW;
      const newZoom = Math.max(0.5, Math.min(1, Math.min(scaleX, 1)));
      setChartViewport(newZoom, 0, 0);
    }
  }, [canvasW, setChartViewport]);

  // Сохраняем scroll-позицию при прокрутке (debounce через rAF)
  const scrollSaveScheduled = useRef(false);
  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    if (scrollSaveScheduled.current) return;
    scrollSaveScheduled.current = true;
    requestAnimationFrame(() => {
      scrollSaveScheduled.current = false;
      if (containerRef.current) {
        setChartViewport(
          useOrgStore.getState().chartZoom,
          containerRef.current.scrollLeft,
          containerRef.current.scrollTop,
        );
      }
    });
  }, [setChartViewport]);

  // ---- Zoom через колесо (с ctrl — обычный скролл страницы) ----
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return; // без ctrl — обычный скролл канваса
    e.preventDefault();
    const delta = -e.deltaY * 0.0015;
    setZoom((z) => Math.max(0.3, Math.min(2.5, z + delta)));
  }, [setZoom]);

  // ---- Drag карточки (mouse) ----
  const handleNodeMouseDown = useCallback(
    (e: React.MouseEvent, nodeId: string, layoutX: number, layoutY: number) => {
      if (isViewMode) return; // в режиме просмотра нельзя перемещать
      if (e.button !== 0) return;
      e.stopPropagation();
      const current = positionOverrides[nodeId] ?? { x: layoutX, y: layoutY };
      dragNodeRef.current = {
        nodeId,
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startNodeX: current.x,
        startNodeY: current.y,
        moved: false,
      };
      setDraggedNodeId(nodeId);
    },
    [positionOverrides, isViewMode],
  );

  const handleNodeMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragNodeRef.current) return;
      const dx = (e.clientX - dragNodeRef.current.startMouseX) / zoom;
      const dy = (e.clientY - dragNodeRef.current.startMouseY) / zoom;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        dragNodeRef.current.moved = true;
      }
      const id = dragNodeRef.current.nodeId;
      const newX = dragNodeRef.current.startNodeX + dx;
      const newY = dragNodeRef.current.startNodeY + dy;
      setPositionOverride(id, { x: newX, y: newY });
    },
    [zoom, setPositionOverride],
  );

  const handleNodeMouseUp = useCallback(() => {
    dragNodeRef.current = null;
    setDraggedNodeId(null);
  }, []);

  // ---- Drag карточки (touch) для тач-устройств ----
  const handleNodeTouchStart = useCallback(
    (
      e: React.TouchEvent,
      nodeId: string,
      layoutX: number,
      layoutY: number,
    ) => {
      if (isViewMode) return;
      if (e.touches.length !== 1) return;
      // Не запускаем drag, если касание пришлось на chevron-кнопку
      const target = e.target as HTMLElement;
      if (target.closest("button")) return;
      e.stopPropagation();
      const touch = e.touches[0];
      const current = positionOverrides[nodeId] ?? { x: layoutX, y: layoutY };
      dragNodeRef.current = {
        nodeId,
        startMouseX: touch.clientX,
        startMouseY: touch.clientY,
        startNodeX: current.x,
        startNodeY: current.y,
        moved: false,
      };
      setDraggedNodeId(nodeId);
    },
    [positionOverrides, isViewMode],
  );

  const handleNodeTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!dragNodeRef.current || e.touches.length !== 1) return;
      // Предотвращаем скролл канваса во время перетаскивания карточки
      e.preventDefault();
      const touch = e.touches[0];
      const dx = (touch.clientX - dragNodeRef.current.startMouseX) / zoom;
      const dy = (touch.clientY - dragNodeRef.current.startMouseY) / zoom;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragNodeRef.current.moved = true;
      }
      const id = dragNodeRef.current.nodeId;
      const newX = dragNodeRef.current.startNodeX + dx;
      const newY = dragNodeRef.current.startNodeY + dy;
      setPositionOverride(id, { x: newX, y: newY });
    },
    [zoom, setPositionOverride],
  );

  const handleNodeTouchEnd = useCallback(() => {
    dragNodeRef.current = null;
    setDraggedNodeId(null);
  }, []);

  const toggleCollapse = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      toggleCollapsedInChart(id);
    },
    [toggleCollapsedInChart],
  );

  const collapseAll = useCallback(() => {
    if (!root) return;
    const all = nodes.filter(
      (n) =>
        n.type === "department" &&
        getChildren(nodes, n.id).some((c) => c.type === "department"),
    );
    setCollapsedInChart(all.map((n) => n.id));
  }, [nodes, root, setCollapsedInChart]);

  const collapseToFirstLevel = useCallback(() => {
    if (!root) return;
    const topLevelDepts = nodes.filter(
      (n) => n.type === "department" && n.parentId === root.id,
    );
    const topLevelIds = new Set(topLevelDepts.map((n) => n.id));
    const toCollapse = nodes.filter(
      (n) =>
        n.type === "department" &&
        topLevelIds.has(n.id) &&
        nodes.some((c) => c.type === "department" && c.parentId === n.id),
    );
    setCollapsedInChart(toCollapse.map((n) => n.id));
  }, [nodes, root, setCollapsedInChart]);

  const expandAll = useCallback(() => {
    setCollapsedInChart([]);
  }, [setCollapsedInChart]);

  const fitToScreen = useCallback(() => {
    if (!containerRef.current || canvasW === 0) return;
    const cw = containerRef.current.clientWidth;
    const ch = containerRef.current.clientHeight;
    const scaleX = (cw - 24) / canvasW;
    const scaleY = (ch - 24) / canvasH;
    const newZoom = Math.max(0.3, Math.min(1.2, Math.min(scaleX, scaleY)));
    containerRef.current.scrollLeft = 0;
    containerRef.current.scrollTop = 0;
    setChartViewport(newZoom, 0, 0);
  }, [canvasW, canvasH, setChartViewport]);

  if (!layout) {
    return (
      <div className="p-4 text-sm text-muted-foreground">Структура пуста.</div>
    );
  }

  const hasOverrides = Object.keys(positionOverrides).length > 0;

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-2 overflow-x-auto border-b bg-muted/30 px-3 py-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <span className="shrink-0 text-sm font-medium">Схема</span>
        <span className="hidden shrink-0 text-xs text-muted-foreground md:inline">
          {finalNodes.length} узлов · клик = детали · drag = переместить
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={expandAll}
            title="Развернуть все узлы"
          >
            <ChevronDown className="h-3.5 w-3.5" /> Развернуть
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={collapseToFirstLevel}
            title="Показать корень + прямых детей"
          >
            <ChevronRight className="h-3.5 w-3.5" /> 1 уровень
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={collapseAll}
            title="Свернуть до одного корня"
          >
            <ChevronRight className="h-3.5 w-3.5" /> Только корень
          </Button>
          {hasOverrides && !isViewMode && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={resetPositions}
              title="Сбросить пользовательские позиции карточек"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Сбросить позиции
            </Button>
          )}
          <div className="mx-1 h-4 w-px bg-border" />
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2"
            onClick={() => setZoom((z) => Math.max(0.3, z - 0.15))}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="w-10 text-center text-xs tabular-nums text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2"
            onClick={() => setZoom((z) => Math.min(2.5, z + 0.15))}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2"
            onClick={fitToScreen}
            title="Уместить в экран"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Canvas со скроллбарами */}
      <div
        ref={containerRef}
        className="chart-scroll relative flex-1 overflow-auto bg-[radial-gradient(circle_at_center,_hsl(var(--border))_1px,_transparent_1px)] [background-size:20px_20px]"
        onWheel={handleWheel}
        onScroll={handleScroll}
        onMouseMove={handleNodeMouseMove}
        onMouseUp={handleNodeMouseUp}
        onMouseLeave={handleNodeMouseUp}
        onTouchMove={handleNodeTouchMove}
        onTouchEnd={handleNodeTouchEnd}
        onTouchCancel={handleNodeTouchEnd}
        style={{ cursor: draggedNodeId ? "grabbing" : "default" }}
      >
        {/* Sized wrapper: реальная ширина/высота = canvas * zoom — даёт нативные скроллбары.
            min-width:100% гарантирует, что даже маленький canvas заполняет контейнер. */}
        <div
          style={{
            width: canvasW * zoom,
            height: canvasH * zoom,
            minWidth: "100%",
            minHeight: "100%",
            position: "relative",
          }}
        >
          {/* Scaled content */}
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{
              transform: `scale(${zoom})`,
              width: canvasW,
              height: canvasH,
            }}
          >
            {/* SVG со связями */}
            <svg
              className="pointer-events-none absolute inset-0"
              width={canvasW}
              height={canvasH}
            >
              {finalEdges.map(({ from, to }, i) => {
                const x1 = from.x + offsetX + NODE_W;
                const y1 = from.y + offsetY + NODE_H / 2;
                const x2 = to.x + offsetX;
                const y2 = to.y + offsetY + NODE_H / 2;
                const midX = (x1 + x2) / 2;
                return (
                  <path
                    key={i}
                    d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    className="text-muted-foreground/60"
                  />
                );
              })}
            </svg>

            {/* HTML-узлы */}
            {finalNodes.map(({ node, x, y, rollup, hasDepartmentChildren }) => {
              const isSelected = selectedId === node.id;
              const isCollapsed = collapsedIds.has(node.id);
              const hasOverride = !!positionOverrides[node.id];
              const isDragging = draggedNodeId === node.id;
              const hasCustomColor = !!node.color;
              return (
                <div
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  className={cn(
                    "chart-node absolute flex flex-col overflow-hidden rounded-lg border bg-card shadow-sm transition-shadow",
                    "hover:shadow-md hover:border-primary/60",
                    isSelected
                      ? "border-primary ring-2 ring-primary/30 shadow-md"
                      : "border-border",
                    node.type === "company" && "ring-1 ring-primary/40",
                    isDragging && "shadow-xl ring-2 ring-primary/50 cursor-grabbing",
                    hasOverride && "border-dashed border-primary/40",
                    hasCustomColor && "ring-1 ring-primary/30",
                    isViewMode && "cursor-pointer",
                  )}
                  style={{
                    left: x + offsetX,
                    top: y + offsetY,
                    width: NODE_W,
                    height: NODE_H,
                    cursor: isDragging ? "grabbing" : isViewMode ? "pointer" : "grab",
                    // touch-action: none — карточка не скроллит канвас при drag (только в режиме редактирования)
                    touchAction: isViewMode ? "auto" : "none",
                    // Кастомный цвет фона карточки (если задан)
                    ...(node.color ? { backgroundColor: node.color } : {}),
                  }}
                  onMouseDown={(e) =>
                    handleNodeMouseDown(e, node.id, x, y)
                  }
                  onTouchStart={(e) =>
                    handleNodeTouchStart(e, node.id, x, y)
                  }
                  onClick={(e) => {
                    if (dragNodeRef.current?.moved) return;
                    e.stopPropagation();
                    handleNodeSelect(node.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleNodeSelect(node.id);
                    }
                  }}
                >
                  {/* Header */}
                  <div
                    className={cn(
                      "flex items-center gap-1.5 border-b px-2 py-1.5",
                      node.type === "company"
                        ? "bg-primary/10"
                        : "bg-muted/40",
                    )}
                  >
                    {renderNodeIcon(node)}
                    <span
                      className={cn(
                        "flex-1 truncate text-xs",
                        node.type === "company" && "font-semibold",
                        node.type === "department" && "font-medium",
                      )}
                      title={node.name}
                    >
                      {node.name}
                    </span>
                    {hasDepartmentChildren && (
                      <button
                        type="button"
                        onClick={(e) => toggleCollapse(node.id, e)}
                        className="flex h-4 w-4 items-center justify-center rounded hover:bg-background"
                        title={isCollapsed ? "Развернуть подузлы" : "Свернуть подузлы"}
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Body */}
                  <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-2 py-1">
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <Users className="h-3 w-3 shrink-0" />
                      <span className="tabular-nums truncate">{rollup.headcount} чел.</span>
                      <span className="text-muted-foreground/60 shrink-0">·</span>
                      <span className="tabular-nums truncate">{rollup.totalRate.toFixed(1)} ст.</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-bold tabular-nums text-foreground overflow-hidden whitespace-nowrap">
                      <Coins className="h-3 w-3 shrink-0 text-primary" />
                      <span className="truncate">{formatRubShort(rollup.monthlyFot)}</span>
                      <span className="text-[10px] font-normal text-muted-foreground shrink-0">
                        /мес
                      </span>
                    </div>
                    <div className="text-[10px] tabular-nums text-muted-foreground overflow-hidden whitespace-nowrap">
                      <span className="truncate inline-block max-w-full align-bottom">
                        {formatRubShort(rollup.annualFot)} /год
                      </span>
                    </div>
                  </div>

                  {/* Drag handle (визуальный индикатор) — только в режиме редактирования */}
                  {!isViewMode && (
                    <div className="absolute right-1 top-1 flex items-center text-muted-foreground/30">
                      <GripVertical className="h-3 w-3" />
                    </div>
                  )}

                  {isSelected && (
                    <div className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
