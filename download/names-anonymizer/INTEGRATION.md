# Инструкция: анонимизация ФИО в приложении

## Что внутри пакета

```
names-anonymizer/
├── names-mapping.json              ⭐ маппинг для программы (224 пары ФИО)
├── names-mapping.xlsx              ⭐ таблица для вашего просмотра
├── seed-data.ts                    модифицированный (вымышленные ФИО) — ШР 2023
├── seed-data-2025.ts               модифицированный (вымышленные ФИО) — ШР 2025
├── _summary.json                   статистика обработки
└── src/
    ├── lib/
    │   └── name-mapper.ts          утилита подмены (чистая логика)
    └── components/names/
        ├── names-context.tsx       React Context провайдер
        └── names-mapper-dialog.tsx UI: кнопка «Имена» + диалог
```

## Статистика

| Метрика | Значение |
|---|---|
| Уникальных ФИО обработано | 224 |
| Мужских | 144 |
| Женских | 80 |
| Записей в seed-data.ts (2023) | 212 |
| Записей в seed-data-2025.ts (2025) | 128 |
| Реальных ФИО осталось в модифицированных файлах | 0 |

---

## Шаг 1. Сохраните файл маппинга ВНЕ проекта

**Важно:** файл `names-mapping.json` содержит реальные ФИО и НЕ должен попадать в git или на сервер.

Скопируйте его в папку **вне проекта**, например:

```
C:\Users\W\Documents\Zavod_Ryazan\names-mapping.json
```

А НЕ в `C:\Users\W\Documents\Zavod_Ryazan\Shtatnoe_raspisanie\` — чтобы случайно не закоммитить в git.

Добавьте в `.gitignore` вашего проекта:

```gitignore
# Файлы с реальными ФИО — не коммитить!
names-mapping.json
names-mapping.xlsx
*-mapping.json
```

## Шаг 2. Замените seed-файлы в проекте

В проекте `Shtatnoe_raspisanie`:

```
src/lib/seed-data.ts         ← заменить на модифицированный
src/lib/seed-data-2025.ts    ← заменить на модифицированный
```

Скопируйте файлы из этого пакета с заменой. После этого в приложении при посеве данных будут использоваться вымышленные ФИО.

**Важно:** ваши исходные файлы с реальными ФИО лучше тоже хранить вне git — например, переместить в `C:\Users\W\Documents\Zavod_Ryazan\seed-data-REAL.ts` (как резервная копия).

## Шаг 3. Добавьте код подмены в проект

Скопируйте 3 файла из этого пакета:

| Источник | Назначение в проекте |
|---|---|
| `src/lib/name-mapper.ts` | `src/lib/name-mapper.ts` |
| `src/components/names/names-context.tsx` | `src/components/names/names-context.tsx` |
| `src/components/names/names-mapper-dialog.tsx` | `src/components/names/names-mapper-dialog.tsx` |

## Шаг 4. Оберните приложение в NamesProvider

Если у вас уже есть `src/components/providers.tsx` (как в мигрированной версии), добавьте `NamesProvider` внутрь:

```tsx
// src/components/providers.tsx
import { NamesProvider } from '@/components/names/names-context'
import { SessionProvider } from 'next-auth/react'
import { QueryClientProvider } from '@tanstack/react-query'

export function Providers({ children }) {
  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <NamesProvider>
          {children}
        </NamesProvider>
      </QueryClientProvider>
    </SessionProvider>
  )
}
```

Если вы ещё на localStorage (без NextAuth/QueryClient), просто оберните в layout.tsx:

```tsx
// src/app/layout.tsx
import { NamesProvider } from '@/components/names/names-context'

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>
        <NamesProvider>{children}</NamesProvider>
      </body>
    </html>
  )
}
```

## Шаг 5. Добавьте кнопку «Имена» в шапку

В `src/components/company-header.tsx` (или там, где у вас основные кнопки):

```tsx
import { NamesMapperDialog } from '@/components/names/names-mapper-dialog'

export function CompanyHeader() {
  return (
    <header className="...">
      {/* ваши существующие кнопки */}
      <NamesMapperDialog />
    </header>
  )
}
```

После этого в шапке появится кнопка «Имена». По клику открывается диалог:

- **Загрузить файл** — выбирает `names-mapping.json` (или `.xlsx`) с диска
- **Переключатель «Реальные ↔ Вымышленные»** — переключает режим отображения
- **Очистить маппинг** — сбрасывает, имена показываются как в БД

## Шаг 6. Подключите displayName в компонентах

Замените прямые обращения к `node.name` (для сотрудников) на вызов `displayName()`:

### Пример: `src/components/employee-card.tsx`

```tsx
// Было:
import { useStore } from '@/lib/store'

export function EmployeeCard({ employee }) {
  return <span>{employee.name}</span>
}

// Стало:
import { useDisplayName } from '@/components/names/names-context'

export function EmployeeCard({ employee }) {
  const displayName = useDisplayName()
  return <span>{displayName(employee.name)}</span>
}
```

### Пример: `src/components/org-tree.tsx` (список-дерево)

```tsx
import { useDisplayName } from '@/components/names/names-context'

export function OrgTree() {
  const displayName = useDisplayName()
  // ...
  return (
    <ul>
      {nodes.map(n => (
        <li key={n.id}>
          {n.type === 'employee' ? displayName(n.name) : n.name}
        </li>
      ))}
    </ul>
  )
}
```

### Где обязательно применить displayName

| Компонент | Где менять |
|---|---|
| `employee-card.tsx` | Поле «ФИО сотрудника» |
| `org-tree.tsx` | Список сотрудников в дереве |
| `org-chart.tsx` | Подписи на графической схеме (для employee-узлов) |
| `department-card.tsx` | Список сотрудников на должности |
| `variants-manager.tsx` | Не нужно — варианты уже в БД с вымышленными ФИО |
| `instructions-list-dialog.tsx` | Не нужно — должностные инструкции не содержат ФИО |
| `company-header.tsx` | Метрики (количество сотрудников) — не нужно, ФИО там нет |

### Минимальный чек-лист изменений

Достаточно обновить **4 компонента**: `employee-card`, `org-tree`, `org-chart`, `department-card`. Везде, где отображается `employee.name` — заменить на `displayName(employee.name)`.

## Шаг 7. (Опционально) Поддержка .xlsx в браузере

По умолчанию диалог читает `.json`. Если хотите загружать `.xlsx` напрямую, установите библиотеку:

```bash
npm install xlsx
```

После этого `.xlsx`-файл тоже можно выбирать в диалоге — `name-mapper.ts` динамически импортирует `xlsx` только при загрузке Excel-файла.

---

## Как пользоваться

### Сценарий 1: вы один работаете с приложением

1. Открываете приложение
2. Нажимаете «Имена» → «Загрузить файл» → выбираете `names-mapping.json`
3. Переключатель автоматически встаёт на «Реальные имена»
4. Видите реальные ФИО сотрудников
5. Перед тем как показать экран коллеге — переключатель на «Вымышленные имена» (или закройте вкладку — маппинг хранится только в памяти)

### Сценарий 2: несколько пользователей (после миграции на PostgreSQL)

- **В БД хранятся только вымышленные ФИО** — все VIEWER видят вымышленные имена
- **Реальные ФИО видит только тот, кто загрузил файл маппинга локально**
- Файл `names-mapping.json` хранится у вас на диске, не на сервере
- Каждый ADMIN/EDITOR при желании может иметь свою копию файла
- При закрытии вкладки маппинг сбрасывается — никаких следов в браузере

### Сценарий 3: экспорт/печать

- При экспорте в JSON / печать Т-3 в файл попадают **вымышленные ФИО** (как в БД)
- Если хотите распечатать с реальными ФИО — загрузите маппинг, переключитесь на «Реальные», потом печатайте (подмена в памяти браузера отразится и на печати)

---

## Безопасность

| Где хранятся реальные ФИО | Доступно кому |
|---|---|
| `names-mapping.json` на вашем диске | Только вам (физический доступ к ПК) |
| `names-mapping.xlsx` на вашем диске | Только вам |
| В БД приложения (PostgreSQL) | НЕТ — там только вымышленные |
| В git-репозитории | НЕТ — добавлен в `.gitignore` |
| В памяти браузера после загрузки | Только в текущей вкладке, до закрытия |
| На сервере (API) | НЕТ — подмена только клиентская |

### Что делать если файл утёк

Если `names-mapping.json` случайно попал в git или утёк:

1. Удалите файл из git: `git rm --cached names-mapping.json`
2. Сбросьте историю git (или создайте новый репозиторий)
3. Перезапустите seed в БД с другим набором вымышленных имён (запустите скрипт `extract_and_anonymize.py` ещё раз — он сгенерирует другой набор)

---

## Устранение проблем

### «Кнопка Имена есть, но имена не меняются»

Проверьте, что в компонентах используется `useDisplayName()`:
```tsx
const displayName = useDisplayName()
<span>{displayName(employee.name)}</span>
```
Если компонент выводит `employee.name` напрямую — подмена не сработает.

### «Реальные ФИО всё равно видны в БД»

Это значит, что вы загрузили в БД СТАРУЮ версию seed-data.ts (с реальными ФИО). Нужно:
1. Заменить `src/lib/seed-data.ts` и `src/lib/seed-data-2025.ts` на модифицированные версии из этого пакета
2. Очистить БД и пересоздать данные (через `/api/seed` с `mode=reset` или удалив localStorage)

### «Файл не загружается — ошибка JSON»

Проверьте, что файл `names-mapping.json` начинается с `[` и заканчивается `]`. Это массив объектов:
```json
[
  { "real": "...", "fictional": "..." },
  ...
]
```

### «После перезагрузки страницы маппинг сбрасывается»

Это **намеренное поведение**. Маппинг хранится только в памяти браузера на время сессии. Это защита от случайных следов на диске. Каждый раз при входе в приложение загружайте файл заново.

Если хотите, чтобы маппинг сохранялся между сессиями — можно заменить `useState` на `useEffect` с `sessionStorage` в `names-context.tsx`. Но это менее безопасно.

---

## Что было сделано скриптом

Python-скрипт `extract_and_anonymize.py` (в `/home/z/my-project/scripts/`):

1. Прошарсил оба seed-файла регулярками (учитывая два порядка полей: `name,position` и `position,name`)
2. Извлёк 340 записей сотрудников (212 + 128)
3. Очистил ФИО от суффиксов `(декрет)`, `(вн. совм.)`, `(1)`, `(1-вс)` и т.п.
4. Определил пол по отчеству (-ович/-евич → мужской, -овна/-евна → женский) с fallback на фамилию
5. Получил 224 уникальных ФИО (144 мужских + 80 женских)
6. Сгенерировал 224 вымышленных ФИО из пулов русских фамилий/имён/отчеств, сохранив пол
7. Проверил, что ни одно вымышленное ФИО не совпадает с реальным
8. Применил маппинг к обоим исходным файлам (замена внутри строковых литералов `"..."`)
9. Сохранил JSON-маппинг и XLSX-таблицу с колонками: № / Реальное ФИО / Вымышленное ФИО / Пол / Должность / Подразделение
