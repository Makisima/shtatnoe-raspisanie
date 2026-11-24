# Контекст проекта для нового чата

## Что это

Next.js 16 + TypeScript + Tailwind CSS 4 + shadcn/ui приложение «Штатное расписание + ФОТ» для АО «Интеркросс». Установлено локально в `C:\Users\W\Documents\Завод Рязань\Shtatnoe_raspisanie`.

## Запуск локально

```bash
cd "C:\Users\W\Documents\Завод Рязань\Shtatnoe_raspisanie"
npm install
npm run dev
# открыть http://localhost:3000
```

Требуется Node.js 18.18+ (у пользователя v18.20.2).

ВАЖНО: в файле `.env` путь к БД должен быть локальным:
```
DATABASE_URL="file:./db/custom.db"
```
(в архиве путь от sandbox — нужно заменить)

## Структура данных

Иерархия: company → department → position → employee

- **company** — корневая организация
- **department** — подразделение (поля: shortDescription, fullCharter — положение об отделе)
- **position** — должность в штатном расписании (поля: plannedRate, salary, allowances, instructionShort, instructionFull)
- **employee** — сотрудник или вакансия (поля: rate, status, isVacancy)

Ключевое: оклад хранится на **position**, сотрудник наследует его от своей должности.
Вакансия = employee с isVacancy=true. Увольнение создаёт вакансию, заполнение — превращает вакансию в сотрудника.

## Store (Zustand + persist)

- Файл: `src/lib/store.ts`
- Ключ localStorage: `org-fot-store-v2` (версия данных: 5)
- Миграции: v3 (структура с position), v4 (оклады из Т-3), v5 (предустановленные варианты)
- В store хранится: nodes, interactions, positionOverrides, collapsedInChartIds, chartZoom/Scroll, viewMode, currentThemeId, taxParams, savedVariants, currentVariantId, isDirty

## Ключевые файлы

### lib/
- `types.ts` — OrgNode, SavedVariant, TaxParams, ViewMode, PositionOverride
- `store.ts` — Zustand store с persist и миграциями
- `taxes.ts` — расчёт ФОТ, НДФЛ, страховых взносов
- `tree-utils.ts` — getChildren, rollupNode (берёт оклад из position-родителя), getPlannedRate, getOccupiedRate, getVacantRate
- `seed-data.ts` — ШР 2023: 212 сотрудников, 25 подразделений, оклады из Т-3
- `seed-data-2025.ts` — ШР 2025: 128 сотрудников, 23 подразделения, реальные оклады
- `real-salaries.ts` — оклады из Т-3 (272 должности, 54 подразделения)
- `charters.ts` — положения об отделах (17 предзаполненных) + должностные инструкции (10 предзаполненных)
- `themes.ts` — 8 цветовых схем + applyTheme()

### components/
- `company-header.tsx` — шапка (метрики, кнопки: Налоги, Инструкции, Настройки, Просмотр/Ред., Варианты, Экспорт)
- `org-chart.tsx` — графическая схема (SVG + HTML, zoom, drag, touch, scroll)
- `org-tree.tsx` — дерево-список с контекстным меню
- `department-card.tsx` — карточка подразделения (табы: Карточка / Положение об отделе; expandable должности с сотрудниками)
- `department-charter.tsx` — вкладка «Положение об отделе»
- `position-card.tsx` — карточка должности (табы: Должность / Должностная инструкция)
- `position-instruction.tsx` — вкладка «Должностная инструкция»
- `employee-card.tsx` — карточка сотрудника (оклад readonly из должности)
- `variants-manager.tsx` — диалог управления вариантами
- `instructions-list-dialog.tsx` — список всех должностных инструкций
- `tax-settings-dialog.tsx` — редактор налоговых ставок
- `settings-dialog.tsx` — выбор цветовой схемы
- `view-mode-toggle.tsx` — переключатель Просмотр/Редактирование
- `color-picker.tsx` — выбор цвета карточки
- `org-helpers.tsx` — иконки узлов, статусы сотрудников
- `interactions-panel.tsx` — связи взаимодействия
- `theme-provider.tsx` — применение тем (forcedTheme: light)

## Что реализовано

✅ Схема оргструктуры (графическая + список) с zoom/drag/touch/scroll
✅ Разделение ШР и сотрудников: должность → сотрудник/вакансия
✅ Вакансии: уволить → вакансия → заполнить новым сотрудником
✅ Расчёт ФОТ/НДФЛ/взносов с редактируемыми ставками и предельными базами
✅ Два предустановленных расписания: 2023 (212 чел.) и 2025 (128 чел.)
✅ Варианты расписаний: сохранить/загрузить/обновить (включая позиции карточек, масштаб, тему, налоги)
✅ Положения об отделах (краткое описание + полный текст)
✅ Должностные инструкции (краткое + полный текст + список с поиском)
✅ 8 цветовых схем + индивидуальные цвета карточек
✅ Режим Просмотр/Редактирование
✅ Адаптивность: мобильные (табы), планшеты, десктоп (split-view)
✅ Совместимость со старыми браузерами (CSS fallback для oklch)
✅ Экспорт в JSON
✅ README.md + USER_GUIDE.md

## Возможные доработки

- Импорт расписаний из Excel (.xlsx) прямо в приложение
- Печать штатного расписания (форма Т-3)
- Экспорт в Excel
- Глобальный поиск по сотрудникам
- Графики и аналитика (recharts уже установлен)
