"use client";
import { useSession } from "next-auth/react";
import { LoginForm } from "@/components/auth/login-form";
import { Skeleton } from "@/components/ui/skeleton";
import { useMemo, useState } from "react";
import { useOrgStore } from "@/lib/store";
import { useWindowStore } from "@/lib/window-store";
import { findNode, getPath } from "@/lib/tree-utils";
import { CompanyHeader } from "@/components/company-header";
import { OrgTree } from "@/components/org-tree";
import { OrgChart } from "@/components/org-chart";
import { EmployeeCard } from "@/components/employee-card";
import { DepartmentCard } from "@/components/department-card";
import { PositionCard } from "@/components/position-card";
import { InteractionsPanel } from "@/components/interactions-panel";
import { OrgActionsPanel } from "@/components/org-actions-panel";
import { FloatingWindowMenu } from "@/components/floating-window-menu";
import { ActiveScheduleBar } from "@/components/active-schedule-bar";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ChevronRight,
  Network,
  Layers,
  ListTree,
  GitBranch,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

type LeftView = "tree" | "chart";
type MobileTab = "chart" | "tree" | "details" | "interactions";
type DesktopTab = "card" | "interactions";

export default function Home() {
  const { data: session, status } = useSession();
  const nodes = useOrgStore((s) => s.nodes);
  const selectedId = useOrgStore((s) => s.selectedId);
  const selectNode = useOrgStore((s) => s.selectNode);
  const interactionsCount = useOrgStore((s) => s.interactions.length);
  const { showHeader, showChart, showCard } = useWindowStore();
  const [desktopTab, setDesktopTab] = useState<DesktopTab>("card");
  const [leftView, setLeftView] = useState<LeftView>("chart");
  const [mobileTab, setMobileTab] = useState<MobileTab>("chart");

  const selected = useMemo(
    () => (selectedId ? findNode(nodes, selectedId) : undefined),
    [nodes, selectedId],
  );

  const path = useMemo(
    () => (selected ? getPath(nodes, selected.id) : []),
    [nodes, selected],
  );

  if (status === "loading") {
    return (
      <div className="flex h-[100dvh] flex-col bg-background text-foreground">
        <Skeleton className="h-20 w-full" />
        <div className="flex-1 p-4">
          <Skeleton className="h-full w-full" />
        </div>
      </div>
    );
  }

  if (!session?.user) {
    return <LoginForm />;
  }

  const renderCard = () => {
    if (!selected) {
      return (
        <div className="flex h-full items-center justify-center p-4">
          <div className="text-center">
            <Layers className="mx-auto mb-3 h-12 w-12 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              Выберите узел в схеме или списке, чтобы увидеть его карточку с
              расчётом ФОТ.
            </p>
          </div>
        </div>
      );
    }
    if (selected.type === "employee") {
      return <EmployeeCard node={selected} />;
    }
    if (selected.type === "position") {
      return <PositionCard node={selected} />;
    }
    return <DepartmentCard node={selected} />;
  };

  return (
    <div className="flex h-[100dvh] flex-col bg-background text-foreground">
      <FloatingWindowMenu />
      {showHeader && <CompanyHeader />}

      {/* Строка активного расписания — видна всегда, даже когда шапка скрыта */}
      <ActiveScheduleBar />

      <div className="flex min-h-0 flex-1 flex-col lg:hidden">
        <div className="flex items-center gap-1 overflow-x-auto border-b bg-muted/20 px-2 py-1.5">
          <Tabs
            value={mobileTab}
            onValueChange={(v) => setMobileTab(v as MobileTab)}
            className="flex-1"
          >
            <TabsList className="h-10 w-full grid grid-cols-4">
              <TabsTrigger value="chart" className="text-[11px] gap-1 px-1 sm:text-xs">
                <GitBranch className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Схема</span>
              </TabsTrigger>
              <TabsTrigger value="tree" className="text-[11px] gap-1 px-1 sm:text-xs">
                <ListTree className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Список</span>
              </TabsTrigger>
              <TabsTrigger value="details" className="text-[11px] gap-1 px-1 sm:text-xs">
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Детали</span>
              </TabsTrigger>
              <TabsTrigger value="interactions" className="text-[11px] gap-1 px-1 sm:text-xs">
                <Network className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Связи</span>
                <span className="hidden sm:inline tabular-nums text-muted-foreground">
                  ({interactionsCount})
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {mobileTab === "details" && path.length > 0 && (
          <div className="flex items-center gap-0.5 overflow-x-auto border-b bg-muted/20 px-3 py-1.5 text-xs">
            {path.map((p, idx) => (
              <span key={p.id} className="flex shrink-0 items-center gap-0.5">
                {idx > 0 && (
                  <ChevronRight className="h-3 w-3 text-muted-foreground" />
                )}
                <button
                  onClick={() => selectNode(p.id)}
                  className={cn(
                    "shrink-0 rounded px-1 py-0.5 hover:bg-muted",
                    idx === path.length - 1 && "font-semibold",
                  )}
                >
                  {p.name}
                </button>
              </span>
            ))}
          </div>
        )}

        <OrgActionsPanel />
        <div className="min-h-0 flex-1 overflow-hidden">
          {mobileTab === "chart" && <OrgChart />}
          {mobileTab === "tree" && <OrgTree />}
          {mobileTab === "details" && (
            <div className="h-full overflow-auto p-3">{renderCard()}</div>
          )}
          {mobileTab === "interactions" && (
            <div className="h-full overflow-auto p-3">
              <InteractionsPanel />
            </div>
          )}
        </div>
      </div>

      <div className="hidden min-h-0 flex-1 lg:block">
        <ResizablePanelGroup direction="horizontal">
          {showChart && (
            <ResizablePanel defaultSize={showCard ? 40 : 100} minSize={25} maxSize={100}>
              <div className="flex h-full flex-col border-r bg-card">
                <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <Layers className="h-4 w-4 text-primary" />
                    Оргструктура
                  </div>
                  <div className="ml-auto">
                    <Tabs
                      value={leftView}
                      onValueChange={(v) => setLeftView(v as LeftView)}
                    >
                      <TabsList className="h-8">
                        <TabsTrigger value="chart" className="text-xs">
                          <GitBranch className="mr-1 h-3 w-3" />
                          Схема
                        </TabsTrigger>
                        <TabsTrigger value="tree" className="text-xs">
                          <ListTree className="mr-1 h-3 w-3" />
                          Список
                        </TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>
                </div>
                {leftView === "chart" ? (
                  <div className="min-h-0 flex-1 text-left">
                    <OrgChart />
                  </div>
                ) : (
                  <div className="min-h-0 flex-1 text-left">
                    <OrgTree />
                  </div>
                )}
              </div>
            </ResizablePanel>
          )}

          {showChart && showCard && <ResizableHandle withHandle />}

          {showCard && (
            <ResizablePanel defaultSize={showChart ? 60 : 100} minSize={30} maxSize={100}>
              <div className="flex h-full flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/20 px-4 py-2">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 overflow-hidden text-sm">
                    {path.length === 0 ? (
                      <span className="text-muted-foreground">
                        Узел не выбран
                      </span>
                    ) : (
                      path.map((p, idx) => (
                        <span key={p.id} className="flex shrink-0 items-center gap-0.5">
                          {idx > 0 && (
                            <ChevronRight className="h-3 w-3 text-muted-foreground" />
                          )}
                          <button
                            onClick={() => selectNode(p.id)}
                            className={cn(
                              "rounded px-1 py-0.5 hover:bg-muted",
                              idx === path.length - 1 && "font-semibold",
                            )}
                          >
                            {p.name}
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                  <Tabs
                    value={desktopTab}
                    onValueChange={(v) => setDesktopTab(v as DesktopTab)}
                    className="shrink-0"
                  >
                    <TabsList className="h-8">
                      <TabsTrigger value="card" className="text-xs">
                        Карточка
                      </TabsTrigger>
                      <TabsTrigger value="interactions" className="text-xs">
                        <Network className="mr-1 h-3 w-3" />
                        Связи ({interactionsCount})
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                <div className="min-h-0 flex-1 overflow-auto p-4">
                  {desktopTab === "interactions" ? (
                    <InteractionsPanel />
                  ) : (
                    renderCard()
                  )}
                </div>
              </div>
            </ResizablePanel>
          )}
        </ResizablePanelGroup>
      </div>
    </div>
  );
}