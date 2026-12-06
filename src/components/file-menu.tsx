"use client";

import { useState, useRef } from "react";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { FileText, Upload, Save, FileDown, AlertTriangle, Loader2 } from "lucide-react";
import { useOrgStore } from "@/lib/store";
import { exportOrgData } from "@/lib/store";
import { generateFictionalNames, anonymizeNodes, type NameMappingPair } from "@/lib/name-generator";
import { toast } from "sonner";
import type { OrgNode } from "@/lib/types";

export function FileMenu() {
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [anonymize, setAnonymize] = useState(true);
  const [showWarning, setShowWarning] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingFile = useRef<File | null>(null);

  // Сохранить (быстрое — стандартное имя)
  const handleSave = () => {
    const data = exportOrgData();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shtatnoe-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Файл сохранён");
  };

  // Сохранить как (с выбором имени через File System Access API или fallback)
  const handleSaveAs = async () => {
    const data = exportOrgData();
    const blob = new Blob([data], { type: "application/json" });

    // Пытаемся использовать File System Access API (Chrome/Edge)
    if ("showSaveFilePicker" in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: `shtatnoe-${new Date().toISOString().slice(0, 10)}.json`,
          types: [{ description: "JSON", accept: { "application/json": [".json"] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        toast.success("Файл сохранён");
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }

    // Fallback: обычное скачивание
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shtatnoe-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Файл сохранён");
  };

  // Загрузка — открыть диалог
  const handleLoadClick = () => {
    setShowLoadDialog(true);
  };

  // Обработка файла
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
      let mapping: NameMappingPair[] = [];

      if (doAnonymize) {
        // Извлекаем все ФИО сотрудников
        const employeeNames = nodes
          .filter((n) => n.type === "employee" && n.name)
          .map((n) => n.name);

        if (employeeNames.length > 0) {
          // Генерируем вымышленные ФИО
          mapping = generateFictionalNames([...new Set(employeeNames)]);
          // Заменяем в данных
          finalNodes = anonymizeNodes(nodes, mapping);

          // Скачиваем файл маппинга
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
            `Загружено: ${nodes.length} узлов, ${mapping.length} ФИО анонимизировано. Маппинг скачан.`
          );
        } else {
          toast.success(`Загружено: ${nodes.length} узлов (нет ФИО для анонимизации)`);
        }
      } else {
        toast.success(`Загружено: ${nodes.length} узлов (БЕЗ анонимизации!)`);
      }

      // Загружаем в store
      useOrgStore.setState({
        nodes: finalNodes,
        interactions: data.interactions || [],
        taxParams: data.taxParams || useOrgStore.getState().taxParams,
        isDirty: true,
      });

      // Отправляем на сервер через API sync
      // (store-api-sync.ts обработает мутации)
      // Для массовой загрузки — очищаем старые данные и отправляем новые
      // ВАЖНО: на сервер уходят только finalNodes (вымышленные если анонимизировано)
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
      // Анонимизация включена — сразу обрабатываем
      processFile(file, true);
      setShowLoadDialog(false);
    } else {
      // Анонимизация выключена — показываем предупреждение
      setShowWarning(true);
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className="h-8 px-2 sm:px-3 gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Файл</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          <DropdownMenuLabel>Файл</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleLoadClick}>
            <Upload className="mr-2 h-4 w-4" />
            Загрузить…
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleSave}>
            <Save className="mr-2 h-4 w-4" />
            Сохранить
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleSaveAs}>
            <FileDown className="mr-2 h-4 w-4" />
            Сохранить как…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Диалог загрузки */}
      <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Загрузить штатное расписание</DialogTitle>
            <DialogDescription>
              Выберите JSON-файл с штатным расписанием на локальном диске.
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
                  <strong>Внимание!</strong> Реальные ФИО будут загружены в онлайн-приложение без анонимизации. Это может нарушить 152-ФЗ. При подтверждении данные уйдут на сервер как есть.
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
              onClick={() => fileInputRef.current?.click()}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Выбрать файл
            </Button>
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
