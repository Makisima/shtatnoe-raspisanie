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
import { FileText, Upload, Save, FileDown, FilePlus, AlertTriangle, Loader2 } from "lucide-react";
import { useOrgStore } from "@/lib/store";
import { DEFAULT_TAX_PARAMS } from "@/lib/taxes";
import { generateFictionalNames, anonymizeNodes } from "@/lib/name-generator";
import { toast } from "sonner";
import type { OrgNode } from "@/lib/types";
import { makeId } from "@/lib/seed-data_A";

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

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [companyName, setCompanyName] = useState("");

  const currentVariantId = useOrgStore((s) => s.currentVariantId);
  const updateVariant = useOrgStore((s) => s.updateVariant);
  const saveCurrentAsVariant = useOrgStore((s) => s.saveCurrentAsVariant);
  const isDirty = useOrgStore((s) => s.isDirty);

  // ─── Создать: новое пустое ШР ───
  const handleCreateClick = () => {
    setCompanyName("");
    setShowCreateDialog(true);
  };

  const handleCreateConfirm = () => {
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
      isDirty: true,
    });

    toast.success(`Создано новое расписание: «${name}»`);
    setShowCreateDialog(false);
    setCompanyName("");
  };

  // ─── Сохранить ───
  const handleSave = () => {
    if (!currentVariantId) {
      setVariantName("");
      setVariantDescription("");
      setShowSaveAsDialog(true);
      return;
    }
    updateVariant(currentVariantId);
    toast.success("Изменения сохранены в текущем варианте");
  };

  // ─── Сохранить как ───
  const handleSaveAsClick = () => {
    setVariantName("");
    setVariantDescription("");
    setShowSaveAsDialog(true);
  };

  const handleSaveAsConfirm = () => {
    const name = variantName.trim();
    if (!name) {
      toast.error("Введите название варианта");
      return;
    }
    saveCurrentAsVariant(name, variantDescription.trim() || undefined);
    toast.success(`Создан новый вариант: «${name}»`);
    setShowSaveAsDialog(false);
    setVariantName("");
    setVariantDescription("");
  };

  // ─── Загрузить ───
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
            `Загружено: ${nodes.length} узлов, ${mapping.length} ФИО анонимизировано. Маппинг скачан.`
          );
        } else {
          toast.success(`Загружено: ${nodes.length} узлов (нет ФИО для анонимизации)`);
        }
      } else {
        toast.success(`Загружено: ${nodes.length} узлов (БЕЗ анонимизации!)`);
      }

      useOrgStore.setState({
        nodes: finalNodes,
        interactions: data.interactions || [],
        taxParams: data.taxParams || useOrgStore.getState().taxParams,
        isDirty: true,
        currentVariantId: null,
      });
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
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuLabel>Файл</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleCreateClick}>
            <FilePlus className="mr-2 h-4 w-4" />
            Создать…
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleLoadClick}>
            <Upload className="mr-2 h-4 w-4" />
            Загрузить…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSave}>
            <Save className="mr-2 h-4 w-4" />
            Сохранить
            {isDirty && (
              <span className="ml-auto h-2 w-2 rounded-full bg-amber-500" title="Есть несохранённые изменения" />
            )}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleSaveAsClick}>
            <FileDown className="mr-2 h-4 w-4" />
            Сохранить как…
          </DropdownMenuItem>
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

      {/* Диалог «Сохранить как» */}
      <Dialog open={showSaveAsDialog} onOpenChange={setShowSaveAsDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Сохранить как новый вариант</DialogTitle>
            <DialogDescription>
              Создать новый вариант штатного расписания с текущими данными.
              Вариант будет доступен в списке вариантов (кнопка «Варианты» в шапке).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="variant-name">Название варианта *</Label>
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
                placeholder="Краткое описание варианта…"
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
              disabled={!variantName.trim()}
            >
              <Save className="h-4 w-4 mr-2" />
              Создать вариант
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
