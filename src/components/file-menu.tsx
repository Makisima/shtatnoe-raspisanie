"use client";

import { useState, useRef, useEffect } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  FileText,
  Upload,
  Save,
  FileDown,
  FilePlus,
  AlertTriangle,
  Loader2,
  FolderOpen,
  Trash2,
  Download,
  History,
} from "lucide-react";
import { useOrgStore } from "@/lib/store";
import { DEFAULT_TAX_PARAMS } from "@/lib/taxes";
import {
  getLastScheduleHandle,
  setLastScheduleHandle,
  type StartIn,
} from "@/lib/last-dir";
import {
  formatVariantSummary,
  summarizeNodes,
  type VariantSummary,
} from "@/lib/variant-summary";
import { generateFictionalNames, anonymizeNodes } from "@/lib/name-generator";
import { toast } from "sonner";
import type { OrgNode } from "@/lib/types";
import { makeId } from "@/lib/seed-data_A";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// Типы
// ─────────────────────────────────────────────────────────────────────────────

/** Карточка варианта из базы (GET /api/variants) */
interface DbVariantInfo {
  id: string;
  name: string;
  description?: string | null;
  isAuto?: boolean;
  authorName?: string | null;
  createdAt?: string;
  updatedAt?: string;
  /** Состав снимка: действующие сотрудники, подразделения, вакансии (GET /api/variants) */
  summary?: VariantSummary;
}

/** Снимок активного расписания — то, что уходит в базу и в файл выгрузки */
interface SnapshotPayload {
  nodes: OrgNode[];
  interactions: { id: string; fromId: string; toId: string; kind: string; note?: string }[];
  taxParams: unknown;
  positionOverrides: Record<string, { x: number; y: number }>;
  collapsedInChartIds: string[];
  themeId: string;
  chartZoom: number;
  chartScrollLeft: number;
  chartScrollTop: number;
}

// File System Access API (выбор папки/имени файла) — есть в Chrome/Edge,
// отсутствует в Firefox/Safari (там используется обычное скачивание).
interface SavePickerTypes {
  description?: string;
  accept: Record<string, string[]>;
}
interface SavePickerOptions {
  suggestedName?: string;
  types?: SavePickerTypes[];
  /** Где открыть диалог: сохранённый handle файла/папки или известная папка */
  startIn?: StartIn;
}
/** Handle файла, выбранного через showOpenFilePicker (нам нужен только getFile) */
interface LoadFileHandle {
  getFile(): Promise<File>;
}
interface OpenPickerOptions {
  types?: SavePickerTypes[];
  multiple?: boolean;
  /** Где открыть диалог: сохранённый handle файла/папки или известная папка */
  startIn?: StartIn;
}
interface ExportWritable {
  write(data: string | Blob | BufferSource): Promise<void>;
  close(): Promise<void>;
}
interface ExportFileHandle {
  createWritable(options?: unknown): Promise<ExportWritable>;
}
type SavePickerWindow = Window & {
  showSaveFilePicker?: (options?: SavePickerOptions) => Promise<ExportFileHandle>;
};
type OpenPickerWindow = Window & {
  showOpenFilePicker?: (options?: OpenPickerOptions) => Promise<LoadFileHandle[]>;
};

// ─────────────────────────────────────────────────────────────────────────────
// Вспомогательные функции
// ─────────────────────────────────────────────────────────────────────────────

const RECENT_KEY = "shtat-recent-variants";
const RECENT_LIMIT = 10;

function readRecentIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(window.localStorage.getItem(RECENT_KEY) || "[]");
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

function writeRecentIds(ids: string[]): void {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(ids.slice(0, RECENT_LIMIT)));
  } catch {
    /* приватный режим — молча игнорируем */
  }
}

function formatDateFull(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatDateShort(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

/** Снимок активного расписания из store */
function buildSnapshot(): SnapshotPayload {
  const s = useOrgStore.getState();
  return {
    nodes: s.nodes,
    interactions: s.interactions,
    taxParams: s.taxParams,
    positionOverrides: s.positionOverrides,
    collapsedInChartIds: s.collapsedInChartIds,
    themeId: s.currentThemeId,
    chartZoom: s.chartZoom,
    chartScrollLeft: s.chartScrollLeft,
    chartScrollTop: s.chartScrollTop,
  };
}

/** Имя файла выгрузки по умолчанию: «ШР <организация> <дата>» */
function defaultExportName(): string {
  const s = useOrgStore.getState();
  const company = s.nodes.find((n) => n.type === "company")?.name ?? "Штатное расписание";
  const d = new Date();
  const pad = (x: number) => String(x).padStart(2, "0");
  return `ШР ${company} ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const CSV_STATUS_LABELS: Record<string, string> = {
  active: "Работает",
  maternity: "Декретный отпуск",
  parental_leave: "Отпуск по уходу за ребёнком",
  internal_plurality: "Внутреннее совместительство",
  external_plurality: "Внешнее совместительство",
  vacant: "Вакансия",
};

/** Подсказка бейджа сводки: полная детализация с числом ставок и должностей */
function summaryTitle(s: VariantSummary, fmt: (v: number) => string): string {
  const parts = [
    `Действующих сотрудников: ${s.employees}`,
    `ставок: ${fmt(s.totalRate)}`,
    `подразделений: ${s.departments}`,
    `должностей: ${s.positions}`,
  ];
  if (s.vacancies > 0) parts.push(`вакансий: ${s.vacancies}`);
  return parts.join(" · ");
}

const fmtNum = (v: number): string =>
  String(Math.round(v * 100) / 100).replace(".", ",");

/** Сводная таблица CSV для Excel (разделитель «;», BOM для кириллицы) */
function buildExportCsv(): string {
  const s = useOrgStore.getState();
  const byId = new Map(s.nodes.map((n) => [n.id, n]));

  const rows: string[][] = [
    [
      "Организация",
      "Подразделение",
      "Должность",
      "ФИО / вакансия",
      "Статус",
      "Ставка",
      "Оклад, руб.",
      "Надбавки, руб.",
      "ФОТ в месяц, руб.",
    ],
  ];

  for (const emp of s.nodes.filter((n) => n.type === "employee")) {
    // Поднимаемся вверх: должность отдельно, остальные предки — путь подразделений
    let pos: OrgNode | undefined;
    const chain: string[] = [];
    const visited = new Set<string>();
    let cur = emp.parentId ? byId.get(emp.parentId) : undefined;
    while (cur && !visited.has(cur.id)) {
      visited.add(cur.id);
      if (cur.type === "position" && !pos) {
        pos = cur;
      } else {
        chain.unshift(cur.name);
      }
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }

    const rate = emp.rate ?? 0;
    const salary = pos?.salary ?? 0;
    const allowances = pos?.allowances ?? 0;
    const fot = (salary + allowances) * rate;
    const statusLabel = CSV_STATUS_LABELS[emp.status ?? ""] ?? (emp.isVacancy ? "Вакансия" : "");

    rows.push([
      chain[0] ?? "",
      chain.slice(1).join(" / "),
      pos?.name ?? "",
      emp.isVacancy ? "(вакансия)" : emp.name,
      statusLabel,
      fmtNum(rate),
      fmtNum(salary),
      fmtNum(allowances),
      fmtNum(fot),
    ]);
  }

  const esc = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return "\uFEFF" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
}

const DB_MUTATION_ATTEMPTS = 4;

const dbSleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * fetch с автоповтором для изменений в базе (сохранение, замена дерева).
 *
 * «Холодный» Supabase после включения VPN: первые 30–60 секунд соединения
 * рвутся (P1017), пул переполняется (P2024). Повторяем сетевые сбои и ошибки
 * 5xx с растущей паузой — после прогрева попытка успешна. 4xx не повторяем:
 * это ошибка запроса, а не соединения.
 */
async function fetchDbRetry(url: string, init: RequestInit): Promise<Response> {
  let lastResponse: Response | null = null;
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= DB_MUTATION_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.ok || res.status < 500) return res;
      lastResponse = res;
    } catch (err) {
      lastError = err;
    }
    if (attempt < DB_MUTATION_ATTEMPTS) {
      console.warn(
        `[db-retry] ${url} — попытка ${attempt}/${DB_MUTATION_ATTEMPTS} не удалась, повтор через ${3 * attempt} с`,
      );
      await dbSleep(3000 * attempt);
    }
  }
  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error("сервер недоступен");
}

/** Заменить живое дерево на сервере (оно же — расписание для всех пользователей) */
async function replaceServerTree(
  nodes: OrgNode[],
  interactions: SnapshotPayload["interactions"],
  taxParams?: unknown,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetchDbRetry("/api/org/replace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nodes, interactions, taxParams }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      return { ok: false, error: (d as { error?: string }).error || `код ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Компонент
// ─────────────────────────────────────────────────────────────────────────────

/** Сколько раз повторять загрузку списка из базы при ошибке соединения (P1017 и т.п.) */
const DB_LIST_ATTEMPTS = 4;

export function FileMenu() {
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [anonymize, setAnonymize] = useState(true);
  const [showWarning, setShowWarning] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingFile = useRef<File | null>(null);

  const [showSaveAsDialog, setShowSaveAsDialog] = useState(false);
  const [variantName, setVariantName] = useState("");
  const [variantDescription, setVariantDescription] = useState("");
  const [savingDb, setSavingDb] = useState(false);

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [companyName, setCompanyName] = useState("");

  // Открыть из базы
  const [showOpenDialog, setShowOpenDialog] = useState(false);
  const [dbVariants, setDbVariants] = useState<DbVariantInfo[]>([]);
  const [dbLoading, setDbLoading] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  /** Статус автоматических повторов («Соединение с базой… попытка 2 из 4») */
  const [dbStatus, setDbStatus] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [confirmOpenId, setConfirmOpenId] = useState<string | null>(null);

  // Удалить из базы
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [currentDbVariantName, setCurrentDbVariantName] = useState<string | null>(null);

  // Выгрузить
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [exportFormat, setExportFormat] = useState<"json" | "csv">("json");
  const [exportFileName, setExportFileName] = useState("");
  const [exporting, setExporting] = useState(false);

  // Недавние
  const [recentIds, setRecentIds] = useState<string[]>([]);

  const currentVariantId = useOrgStore((s) => s.currentVariantId);
  const savedVariants = useOrgStore((s) => s.savedVariants);
  const updateVariant = useOrgStore((s) => s.updateVariant);
  const isDirty = useOrgStore((s) => s.isDirty);

  useEffect(() => {
    setRecentIds(readRecentIds());
  }, []);

  // Активное расписание пришло из базы (не локальный вариант и не пресет)
  const isDbVariant =
    !!currentVariantId &&
    !currentVariantId.startsWith("preset_") &&
    !savedVariants.some((v) => v.id === currentVariantId);

  const currentDbName =
    dbVariants.find((v) => v.id === currentVariantId)?.name ??
    currentDbVariantName ??
    "текущее расписание";

  function pushRecentId(id: string): void {
    const next = [id, ...readRecentIds().filter((x) => x !== id)];
    writeRecentIds(next);
    setRecentIds(next);
  }

  function removeRecentId(id: string): void {
    const next = readRecentIds().filter((x) => x !== id);
    writeRecentIds(next);
    setRecentIds(next);
  }

  // Недавние: сначала локальный порядок (с чем работали), добираем по дате сохранения
  const byIdMap = new Map(dbVariants.map((v) => [v.id, v]));
  const localRecent = recentIds
    .map((id) => byIdMap.get(id))
    .filter((v): v is DbVariantInfo => !!v);
  const restRecent = dbVariants.filter((v) => !recentIds.includes(v.id));
  const recentVariants = [...localRecent, ...restRecent].slice(0, 3);

  // ─── Список вариантов из базы ───
  // После включения VPN первые запросы к Supabase часто падают с P1017
  // («Server has closed the connection», ошибка 10054) — соединения «прогреваются»
  // ~30–60 секунд. Поэтому при ошибке делаем автоматические повторы с паузой,
  // и только если все неудачные — показываем кнопку «Повторить».
  async function refreshDbVariants(): Promise<void> {
    setDbLoading(true);
    setDbError(null);
    try {
      for (let attempt = 1; attempt <= DB_LIST_ATTEMPTS; attempt++) {
        try {
          const res = await fetch("/api/variants");
          if (!res.ok) {
            throw new Error(`код ${res.status}`);
          }
          const list = await res.json();
          setDbVariants(Array.isArray(list) ? list : []);
          setDbError(null);
          setDbStatus(null);
          return;
        } catch (err) {
          if (attempt === DB_LIST_ATTEMPTS) {
            throw err;
          }
          const waitSec = 3 * attempt;
          setDbStatus(
            `Не удалось подключиться к базе (попытка ${attempt} из ${DB_LIST_ATTEMPTS}). Повтор через ${waitSec} с…`,
          );
          await new Promise((r) => setTimeout(r, waitSec * 1000));
        }
      }
    } catch {
      setDbStatus(null);
      setDbError("Не удалось получить список из базы");
    } finally {
      setDbLoading(false);
    }
  }

  // ─── Открыть из базы ───
  async function openDbVariant(id: string): Promise<void> {
    setOpeningId(id);
    try {
      const res = await fetch(`/api/variants/${id}`);
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error((d as { error?: string }).error || "Не удалось открыть расписание");
        return;
      }
      const data = await res.json();
      const payload = data.payload || {};
      const nodes: OrgNode[] = payload.nodes || [];
      if (nodes.length === 0) {
        toast.error("Расписание пустое — открывать нечего");
        return;
      }

      // Дерево варианта становится живым (в базе и на экране)
      const rep = await replaceServerTree(
        nodes,
        payload.interactions || [],
        payload.taxParams,
      );
      if (!rep.ok) {
        toast.error(`База не обновлена: ${rep.error}`);
        return;
      }

      useOrgStore.setState({
        nodes,
        interactions: payload.interactions || [],
        taxParams: payload.taxParams || useOrgStore.getState().taxParams,
        positionOverrides: payload.positionOverrides || {},
        collapsedInChartIds: payload.collapsedInChartIds || [],
        currentThemeId: payload.themeId || useOrgStore.getState().currentThemeId,
        selectedId:
          nodes.find((n) => n.type === "company")?.id ?? nodes[0]?.id ?? null,
        expandedIds: nodes
          .filter((n) => n.type === "company" || n.type === "department")
          .map((n) => n.id),
        currentVariantId: id,
        activeVariantName: data.name ?? null,
        isDirty: false,
      });

      setCurrentDbVariantName(data.name);
      pushRecentId(id);
      toast.success(
        `Открыто: «${data.name}» — ${formatVariantSummary(summarizeNodes(nodes))}`,
      );
      setShowOpenDialog(false);
    } catch (err) {
      toast.error("Ошибка открытия: " + (err as Error).message);
    } finally {
      setOpeningId(null);
    }
  }

  function requestOpen(id: string): void {
    if (isDirty && id !== currentVariantId) {
      setConfirmOpenId(id);
      return;
    }
    void openDbVariant(id);
  }

  // ─── Удалить из базы ───
  async function handleDeleteConfirm(): Promise<void> {
    if (!isDbVariant || !currentVariantId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/variants/${currentVariantId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error((d as { error?: string }).error || "Не удалось удалить расписание");
        return;
      }
      toast.success(`Расписание «${currentDbName}» удалено из базы`);
      removeRecentId(currentVariantId);
      // На экране текущее состояние остаётся — его можно сохранить под новым именем
      useOrgStore.setState({
        currentVariantId: null,
        activeVariantName: null,
        isDirty: true,
      });
      setCurrentDbVariantName(null);
      setShowDeleteConfirm(false);
      void refreshDbVariants();
    } catch (err) {
      toast.error("Ошибка удаления: " + (err as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  // ─── Создать: новое пустое ШР ───
  const handleCreateClick = () => {
    setCompanyName("");
    setShowCreateDialog(true);
  };

  const handleCreateConfirm = async () => {
    const name = companyName.trim();
    if (!name) {
      toast.error("Введите название предприятия");
      return;
    }

    const companyNode: OrgNode = {
      id: makeId("company"),
      type: "company",
      name: name,
      parentId: null,
    };

    useOrgStore.setState({
      nodes: [companyNode],
      interactions: [],
      positionOverrides: {},
      collapsedInChartIds: [],
      expandedIds: [],
      selectedId: companyNode.id,
      taxParams: { ...DEFAULT_TAX_PARAMS },
      currentVariantId: null,
      activeVariantName: null,
      isDirty: true,
    });

    // Новое расписание становится живым деревом в базе
    const rep = await replaceServerTree([companyNode], [], { ...DEFAULT_TAX_PARAMS });
    if (!rep.ok) {
      toast.warning(`Создано локально, но база не обновлена: ${rep.error}`);
    }

    toast.success(`Создано новое расписание: «${name}»`);
    setShowCreateDialog(false);
    setCompanyName("");
  };

  // ─── Сохранить (в базу, если активное расписание из базы) ───
  const handleSave = async () => {
    if (isDbVariant && currentVariantId) {
      setSavingDb(true);
      try {
        const res = await fetchDbRetry(`/api/variants/${currentVariantId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payload: buildSnapshot() }),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          toast.error((d as { error?: string }).error || "Не удалось сохранить в базу");
          return;
        }
        useOrgStore.setState({ isDirty: false });
        pushRecentId(currentVariantId);
        toast.success("Изменения сохранены в базе");
      } catch (err) {
        toast.error("Ошибка сохранения: " + (err as Error).message);
      } finally {
        setSavingDb(false);
      }
      return;
    }

    // Локальный вариант (открыт через «Варианты» в шапке) — прежнее поведение
    if (currentVariantId) {
      updateVariant(currentVariantId);
      toast.success("Изменения сохранены в текущем варианте");
      return;
    }

    // Варианта нет — предлагаем сохранить как новый
    setVariantName("");
    setVariantDescription("");
    setShowSaveAsDialog(true);
  };

  // ─── Сохранить как (новое расписание в базе) ───
  const handleSaveAsClick = () => {
    setVariantName("");
    setVariantDescription("");
    setShowSaveAsDialog(true);
  };

  const handleSaveAsConfirm = async () => {
    const name = variantName.trim();
    if (!name) {
      toast.error("Введите название расписания");
      return;
    }
    setSavingDb(true);
    try {
      const res = await fetchDbRetry("/api/variants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: variantDescription.trim() || undefined,
          payload: buildSnapshot(),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error((d as { error?: string }).error || "Не удалось сохранить в базу");
        return;
      }
      const created = await res.json();
      useOrgStore.setState({
        currentVariantId: created.id,
        activeVariantName: created.name ?? name,
        isDirty: false,
      });
      setCurrentDbVariantName(created.name);
      pushRecentId(created.id);
      toast.success(`Сохранено в базе: «${created.name}»`);
      setShowSaveAsDialog(false);
      setVariantName("");
      setVariantDescription("");
      void refreshDbVariants();
    } catch (err) {
      toast.error("Ошибка сохранения: " + (err as Error).message);
    } finally {
      setSavingDb(false);
    }
  };

  // ─── Выгрузить на локальный компьютер ───
  async function doExport(): Promise<void> {
    setExporting(true);
    try {
      const isJson = exportFormat === "json";
      const ext = isJson ? "json" : "csv";
      const mime = isJson ? "application/json" : "text/csv";
      const content = isJson
        ? JSON.stringify(
            {
              app: "shtat-fot",
              exportedAt: new Date().toISOString(),
              variantId: useOrgStore.getState().currentVariantId,
              ...buildSnapshot(),
            },
            null,
            2,
          )
        : buildExportCsv();

      const base = (exportFileName.trim() || defaultExportName()).replace(
        /[<>:"/\\|?*]+/g,
        "_",
      );
      const name = `${base.replace(/\.(json|csv)$/i, "")}.${ext}`;

      // Выбор папки и имени (Chrome/Edge)
      const picker = (window as unknown as SavePickerWindow).showSaveFilePicker;
      if (picker) {
        const saveVia = async (opts: SavePickerOptions): Promise<void> => {
          const handle = await picker(opts);
          const writable = await handle.createWritable();
          await writable.write(content);
          await writable.close();
          // Запоминаем папку сохранения — следующие «Выгрузить…» и
          // «Загрузить из файла…» откроются в ней же
          await setLastScheduleHandle(handle);
          toast.success(`Файл сохранён: ${name}`);
          setShowExportDialog(false);
        };

        // Диалог откроется там, где в последний раз сохраняли/загружали расписание
        const last = await getLastScheduleHandle();
        const baseOpts: SavePickerOptions = {
          suggestedName: name,
          types: [
            {
              description: isJson ? "Файл выгрузки (.json)" : "Таблица (.csv)",
              accept: { [mime]: [`.${ext}`] },
            },
          ],
        };
        try {
          await saveVia(
            last ? { ...baseOpts, startIn: last } : { ...baseOpts, startIn: "downloads" },
          );
          return;
        } catch (err) {
          if ((err as Error)?.name === "AbortError") return; // отмена — не ошибка
          try {
            // handle мог «осиреть» (папку переехали/удалили) — повтор без startIn
            await saveVia(baseOpts);
            return;
          } catch (err2) {
            if ((err2 as Error)?.name === "AbortError") return;
            // остальные ошибки — обычное скачивание ниже
          }
        }
      }

      // Обычное скачивание (Firefox/Safari): папку выбирает браузер
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Файл выгружен: ${name}`);
      setShowExportDialog(false);
    } finally {
      setExporting(false);
    }
  }

  // ─── Загрузить из файла ───
  const handleLoadClick = () => {
    setShowLoadDialog(true);
  };

  const processFile = async (file: File, doAnonymize: boolean) => {
    setLoading(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const nodes: OrgNode[] = data.nodes || data.tree || [];

      if (nodes.length === 0) {
        toast.error("В файле нет данных о штатном расписании");
        return;
      }

      let finalNodes = nodes;

      if (doAnonymize) {
        const employeeNames = nodes
          .filter((n) => n.type === "employee" && n.name)
          .map((n) => n.name);

        if (employeeNames.length > 0) {
          const mapping = generateFictionalNames([...new Set(employeeNames)]);
          finalNodes = anonymizeNodes(nodes, mapping);

          const mappingBlob = new Blob([JSON.stringify(mapping, null, 2)], {
            type: "application/json",
          });
          const mappingUrl = URL.createObjectURL(mappingBlob);
          const mappingA = document.createElement("a");
          mappingA.href = mappingUrl;
          mappingA.download = `names-mapping-${new Date().toISOString().slice(0, 10)}.json`;
          mappingA.click();
          URL.revokeObjectURL(mappingUrl);

          toast.success(
            `Загружено: ${formatVariantSummary(summarizeNodes(nodes))}, ${mapping.length} ФИО анонимизировано. Файл соответствия скачан.`
          );
        } else {
          toast.success(
            `Загружено: ${formatVariantSummary(summarizeNodes(nodes))} (нет ФИО для анонимизации)`
          );
        }
      } else {
        toast.success(
          `Загружено: ${formatVariantSummary(summarizeNodes(nodes))} (БЕЗ анонимизации!)`
        );
      }

      useOrgStore.setState({
        nodes: finalNodes,
        interactions: data.interactions || [],
        taxParams: data.taxParams || useOrgStore.getState().taxParams,
        isDirty: true,
        currentVariantId: null,
        activeVariantName: null,
      });

      // Загруженное из файла становится живым деревом в базе
      const rep = await replaceServerTree(
        finalNodes,
        data.interactions || [],
        data.taxParams,
      );
      if (!rep.ok) {
        toast.warning(`Файл открыт, но база не обновлена: ${rep.error}`);
      }
    } catch (err) {
      toast.error("Ошибка чтения файла: " + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    pendingFile.current = file;

    if (anonymize) {
      processFile(file, true);
      setShowLoadDialog(false);
    } else {
      setShowWarning(true);
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /**
   * Выбор файла расписания.
   * Chrome/Edge — через showOpenFilePicker с параметром startIn: диалог
   * откроется в папке, где пользователь в последний раз сохранял или из
   * которой загружал расписание. Firefox/Safari — обычный <input type="file">
   * (там папку выбирает браузер, задать её нельзя).
   */
  const handlePickFile = async (): Promise<void> => {
    const openPicker = (window as unknown as OpenPickerWindow).showOpenFilePicker;
    if (!openPicker) {
      fileInputRef.current?.click(); // Firefox/Safari — обычный выбор файла
      return;
    }

    const baseOpts: OpenPickerOptions = {
      multiple: false,
      types: [
        {
          description: "Файл штатного расписания (.json)",
          accept: { "application/json": [".json"] },
        },
      ],
    };
    /** [] — пользователь отменил, null — picker не сработал */
    const open = async (
      opts: OpenPickerOptions,
    ): Promise<LoadFileHandle[] | null> => {
      try {
        return await openPicker(opts);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return [];
        return null;
      }
    };

    try {
      const last = await getLastScheduleHandle();
      let picked = await open(
        last ? { ...baseOpts, startIn: last } : { ...baseOpts, startIn: "downloads" },
      );
      if (picked === null) {
        // сохранённый handle мог устареть — повтор без startIn
        picked = await open(baseOpts);
      }
      if (picked === null) {
        fileInputRef.current?.click(); // picker не открылся — обычный input
        return;
      }
      if (picked.length === 0) return; // отмена

      const handle = picked[0];
      await setLastScheduleHandle(handle);
      const file = await handle.getFile();
      pendingFile.current = file;

      if (anonymize) {
        processFile(file, true);
        setShowLoadDialog(false);
      } else {
        setShowWarning(true);
      }
    } catch {
      // не удалось прочитать выбранный файл — запасной путь через input
      fileInputRef.current?.click();
    }
  };

  const confirmLoadWithoutAnonymize = () => {
    setShowWarning(false);
    setShowLoadDialog(false);
    if (pendingFile.current) {
      processFile(pendingFile.current, false);
    }
  };

  return (
    <>
      <DropdownMenu
        onOpenChange={(open) => {
          if (open) void refreshDbVariants();
        }}
      >
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className="h-8 px-2 sm:px-3 gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Файл</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <DropdownMenuLabel>Файл</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleCreateClick}>
            <FilePlus className="mr-2 h-4 w-4" />
            Создать…
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleLoadClick}>
            <Upload className="mr-2 h-4 w-4" />
            Загрузить из файла…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setShowOpenDialog(true)}>
            <FolderOpen className="mr-2 h-4 w-4" />
            Открыть из базы…
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!isDbVariant}
            title={
              isDbVariant
                ? undefined
                : "Активное расписание не сохранено в базе (создано или загружено из файла)"
            }
            onClick={() => setShowDeleteConfirm(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Удалить из базы…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSave}>
            <Save className="mr-2 h-4 w-4" />
            Сохранить
            {savingDb && <Loader2 className="ml-2 h-3 w-3 animate-spin" />}
            {isDirty && !savingDb && (
              <span
                className="ml-auto h-2 w-2 rounded-full bg-amber-500"
                title="Есть несохранённые изменения"
              />
            )}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleSaveAsClick}>
            <FileDown className="mr-2 h-4 w-4" />
            Сохранить как…
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              setExportFormat("json");
              setExportFileName(defaultExportName());
              setShowExportDialog(true);
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Выгрузить…
          </DropdownMenuItem>

          {/* Недавние расписания */}
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="flex items-center gap-1.5">
            <History className="h-3.5 w-3.5" />
            Недавние расписания
          </DropdownMenuLabel>
          {recentVariants.length === 0 ? (
            <div className="px-2 py-1.5 text-xs text-muted-foreground">
              {dbLoading
                ? "Загрузка списка…"
                : "Пока нет сохранённых расписаний"}
            </div>
          ) : (
            recentVariants.map((v) => (
              <DropdownMenuItem
                key={v.id}
                disabled={openingId !== null}
                onClick={() => requestOpen(v.id)}
              >
                {openingId === v.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="mr-2 h-4 w-4 shrink-0" />
                )}
                <span className="truncate">{v.name}</span>
                <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">
                  {v.id === currentVariantId ? "текущее" : formatDateShort(v.updatedAt)}
                </span>
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Диалог «Создать» */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FilePlus className="h-5 w-5 text-primary" />
              Создать новое штатное расписание
            </DialogTitle>
            <DialogDescription>
              Создаётся пустое расписание с одним корневым узлом — организацией.
              Налоги и выплаты устанавливаются по умолчанию (2025 год).
              Затем вы сможете добавить подразделения и должности.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="company-name">Название предприятия *</Label>
              <Input
                id="company-name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder='Например: АО «Мой завод»'
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && companyName.trim()) {
                    handleCreateConfirm();
                  }
                }}
              />
            </div>
            <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
              <div className="font-medium text-foreground mb-1">Будут установлены по умолчанию:</div>
              <ul className="ml-4 list-disc space-y-0.5">
                <li>НДФЛ: 13% (до 5 млн ₽), 15% (свыше)</li>
                <li>ПФР: 22% (до 2 759 000 ₽), 10% (свыше)</li>
                <li>ФФОМС: 5,1% (без предела)</li>
                <li>ФСС: 2,9% (до 2 220 000 ₽), 0% (свыше)</li>
                <li>Травматизм: 0,2%</li>
              </ul>
              <div className="mt-2">Изменить ставки можно в кнопке «Налоги и выплаты».</div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Отмена
            </Button>
            <Button
              onClick={handleCreateConfirm}
              disabled={!companyName.trim()}
            >
              <FilePlus className="h-4 w-4 mr-2" />
              Создать
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Диалог «Сохранить как» (в базу) */}
      <Dialog open={showSaveAsDialog} onOpenChange={setShowSaveAsDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Сохранить как новое расписание</DialogTitle>
            <DialogDescription>
              Текущее штатное расписание будет сохранено в базе приложения.
              Его можно будет открыть через «Файл → Открыть из базы…» —
              оно также появится в списке недавних.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="variant-name">Название расписания *</Label>
              <Input
                id="variant-name"
                value={variantName}
                onChange={(e) => setVariantName(e.target.value)}
                placeholder="Например: ШР на 2026 год, План расширения и т.д."
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && variantName.trim()) {
                    handleSaveAsConfirm();
                  }
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="variant-description">Описание (необязательно)</Label>
              <Textarea
                id="variant-description"
                value={variantDescription}
                onChange={(e) => setVariantDescription(e.target.value)}
                placeholder="Краткое описание расписания…"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveAsDialog(false)}>
              Отмена
            </Button>
            <Button
              onClick={handleSaveAsConfirm}
              disabled={!variantName.trim() || savingDb}
            >
              {savingDb ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Сохранить в базе
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Диалог «Открыть из базы» */}
      <Dialog open={showOpenDialog} onOpenChange={setShowOpenDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderOpen className="h-5 w-5 text-primary" />
              Открыть штатное расписание из базы
            </DialogTitle>
            <DialogDescription>
              Выбранное расписание будет открыто в приложении и станет текущим
              для всех пользователей. Несохранённые изменения в активном
              расписании будут потеряны. Другие сохранённые
              варианты при этом не изменяются.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            {dbLoading && dbVariants.length === 0 ? (
              <div className="flex items-center justify-center gap-2 rounded-md border border-dashed p-8 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {dbStatus ?? "Загрузка списка из базы…"}
              </div>
            ) : dbError ? (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm">
                <div>{dbError}. Проверьте подключение и попробуйте ещё раз.</div>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  disabled={dbLoading}
                  onClick={() => void refreshDbVariants()}
                >
                  {dbLoading ? (
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FolderOpen className="mr-2 h-3.5 w-3.5" />
                  )}
                  Повторить
                </Button>
              </div>
            ) : dbVariants.length === 0 ? (
              <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                В базе пока нет сохранённых расписаний.
                <br />
                Сохраните текущее через «Файл → Сохранить как…»
              </div>
            ) : (
              <div className="max-h-[55vh] space-y-2 overflow-auto pr-1">
                {dbVariants.map((v) => {
                  const isCurrent = v.id === currentVariantId;
                  return (
                    <div
                      key={v.id}
                      className={cn(
                        "rounded-md border p-3 transition-colors",
                        isCurrent ? "border-primary bg-primary/5" : "border-border",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{v.name}</span>
                            {isCurrent && (
                              <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">
                                Текущее
                              </span>
                            )}
                          {v.summary && (
                            <span
                              className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                              title={summaryTitle(v.summary, fmtNum)}
                            >
                              {formatVariantSummary(v.summary)}
                            </span>
                          )}
                          </div>
                          {v.description && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {v.description}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            {v.updatedAt && (
                              <span>Изменено: {formatDateFull(v.updatedAt)}</span>
                            )}
                            {v.authorName && (
                              <>
                                <span>·</span>
                                <span>{v.authorName}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant={isCurrent ? "secondary" : "default"}
                          disabled={openingId !== null}
                          onClick={() => requestOpen(v.id)}
                        >
                          {openingId === v.id ? (
                            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FolderOpen className="mr-1 h-3.5 w-3.5" />
                          )}
                          Открыть
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOpenDialog(false)}>
              Закрыть
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Подтверждение открытия при несохранённых изменениях */}
      <Dialog
        open={confirmOpenId !== null}
        onOpenChange={(o) => !o && setConfirmOpenId(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Открыть другое расписание?
            </DialogTitle>
            <DialogDescription>
              В активном расписании есть несохранённые изменения. При открытии
              другого расписания они будут потеряны. Сначала сохраните текущее
              состояние, если изменения нужны.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpenId(null)}>
              Отмена
            </Button>
            <Button
              onClick={() => {
                if (confirmOpenId) void openDbVariant(confirmOpenId);
                setConfirmOpenId(null);
              }}
            >
              Открыть без сохранения
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Подтверждение удаления из базы */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <Trash2 className="h-5 w-5" />
              Удалить расписание из базы?
            </DialogTitle>
            <DialogDescription>
              Расписание «{currentDbName}» будет безвозвратно удалено из базы.
              Текущее состояние останется на экране — при необходимости
              сохраните его под новым именем.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
            Действие необратимо. Продолжить?
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>
              Отмена
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deleting}
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Да, удалить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Диалог «Выгрузить» */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-primary" />
              Выгрузить штатное расписание
            </DialogTitle>
            <DialogDescription>
              Активное расписание будет сохранено на ваш компьютер.
              Выгрузка не изменяет данные в базе.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExportFormat("json")}
                className={cn(
                  "rounded-md border p-3 text-left text-sm transition-colors",
                  exportFormat === "json"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/40",
                )}
              >
                <div className="font-medium">Полная копия (.json)</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Структура, связи, налоги, схема. Можно загрузить обратно через
                  «Загрузить из файла…»
                </div>
              </button>
              <button
                type="button"
                onClick={() => setExportFormat("csv")}
                className={cn(
                  "rounded-md border p-3 text-left text-sm transition-colors",
                  exportFormat === "csv"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/40",
                )}
              >
                <div className="font-medium">Таблица (.csv)</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Сводная таблица для Excel: подразделения, должности, ставки,
                  оклады, ФОТ
                </div>
              </button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-name">Имя файла</Label>
              <Input
                id="export-name"
                value={exportFileName}
                onChange={(e) => setExportFileName(e.target.value)}
                placeholder={defaultExportName()}
              />
            </div>

            <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
              В открывшемся диалоге выберите папку для сохранения.
              Если браузер не поддерживает выбор папки (Firefox, Safari),
              файл будет сохранён в стандартную папку загрузок.
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExportDialog(false)}>
              Отмена
            </Button>
            <Button onClick={doExport} disabled={exporting}>
              {exporting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Сохранить файл
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Диалог загрузки из файла */}
      <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Загрузить штатное расписание из файла</DialogTitle>
            <DialogDescription>
              Выберите файл (.json) с штатным расписанием на локальном диске.
              Загруженное расписание станет текущим и в базе.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-md border p-3 bg-muted/20">
              <Checkbox
                id="anonymize"
                checked={anonymize}
                onCheckedChange={(checked) => setAnonymize(checked === true)}
              />
              <Label htmlFor="anonymize" className="text-sm cursor-pointer">
                Анонимизировать ФИО
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Заменить реальные ФИО на вымышленные. Файл соответствия (names-mapping.json) будет скачан автоматически.
                </span>
              </Label>
            </div>

            {!anonymize && (
              <div className="flex items-start gap-2 rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Внимание!</strong> Реальные ФИО будут загружены в онлайн-приложение без анонимизации. Это может нарушить 152-ФЗ.
                </span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileSelect}
              className="hidden"
              id="file-load-input"
            />
            <Button
              variant="outline"
              className="w-full"
              disabled={loading}
              onClick={handlePickFile}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Выбрать файл
            </Button>
            <p className="text-xs text-muted-foreground">
              Диалог откроется в папке, куда вы в последний раз сохраняли
              расписание («Выгрузить…») или из которой загружали файл.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Предупреждение при загрузке без анонимизации */}
      <Dialog open={showWarning} onOpenChange={setShowWarning}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Подтверждение
            </DialogTitle>
            <DialogDescription>
              Вы собираетесь загрузить данные <strong>без анонимизации</strong>.
              Реальные ФИО сотрудников будут переданы на сервер и станут доступны
              всем пользователям онлайн-приложения.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
            Это может нарушить Федеральный закон № 152-ФЗ
            «О персональных данных». Продолжить?
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWarning(false)}>
              Отмена
            </Button>
            <Button variant="destructive" onClick={confirmLoadWithoutAnonymize}>
              Загрузить без анонимизации
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
