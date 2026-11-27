/**
 * name-mapper.ts — утилита для подмены ФИО (реальные ↔ вымышленные).
 *
 * Архитектура безопасности:
 * - Реальные ФИО хранятся ТОЛЬКО в локальном файле names-mapping.json на диске пользователя
 * - В БД приложения хранятся только вымышленные ФИО
 * - Подмена происходит в памяти браузера (на клиенте) — на сервер ничего не уходит
 * - Если файл маппинга не загружен — возвращается исходное имя как есть
 */

export interface NameMapping {
  /** Реальное ФИО, например "Иванова Ирина Валентиновна" */
  real: string
  /** Вымышленное ФИО, например "Юрьева Алина Георгиевна" */
  fictional: string
}

export interface NameMappingTable {
  /** real → fictional */
  byReal: Map<string, string>
  /** fictional → real */
  byFictional: Map<string, string>
  /** Количество пар в маппинге */
  count: number
}

/**
 * Разобрать JSON-маппинг (массив объектов {real, fictional} или JSON-строка).
 * Возвращает таблицу с двумя Map для быстрого поиска в обе стороны.
 */
export function parseMapping(input: NameMapping[] | string): NameMappingTable {
  let arr: NameMapping[]
  if (typeof input === 'string') {
    arr = JSON.parse(input) as NameMapping[]
  } else {
    arr = input
  }

  if (!Array.isArray(arr)) {
    throw new Error('Маппинг должен быть массивом объектов {real, fictional}')
  }

  const byReal = new Map<string, string>()
  const byFictional = new Map<string, string>()

  for (const item of arr) {
    if (!item || typeof item.real !== 'string' || typeof item.fictional !== 'string') {
      continue
    }
    const real = item.real.trim()
    const fictional = item.fictional.trim()
    if (!real || !fictional) continue

    byReal.set(real, fictional)
    byFictional.set(fictional, real)
  }

  return { byReal, byFictional, count: byReal.size }
}

/**
 * Заменить реальное ФИО на вымышленное.
 * Если имя не найдено в маппинге — возвращается как есть.
 */
export function swapToFictional(name: string, table: NameMappingTable | null): string {
  if (!table) return name
  return table.byReal.get(name) ?? name
}

/**
 * Заменить вымышленное ФИО на реальное.
 * Если имя не найдено в маппинге — возвращается как есть.
 */
export function swapToReal(name: string, table: NameMappingTable | null): string {
  if (!table) return name
  return table.byFictional.get(name) ?? name
}

/**
 * Прочитать файл маппинга с диска (через <input type="file">).
 * Возвращает разобранную таблицу.
 *
 * Поддерживаемые форматы:
 *   - .json — массив объектов {real, fictional}
 *   - .xlsx — Excel с колонками "Реальное ФИО" и "Вымышленное ФИО" (нужна библиотека sheetjs/xlsx)
 *
 * Для xlsx-формата требуется установленная библиотека `xlsx`:
 *   npm install xlsx
 */
export async function loadMappingFromFile(file: File): Promise<NameMappingTable> {
  const filename = file.name.toLowerCase()

  if (filename.endsWith('.json')) {
    const text = await file.text()
    return parseMapping(text)
  }

  if (filename.endsWith('.xlsx') || filename.endsWith('.xls')) {
    // Динамический импорт xlsx — если библиотека не установлена, упадёт с понятной ошибкой
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      throw new Error(
        'Для загрузки .xlsx файлов установите библиотеку: npm install xlsx',
      )
    }
    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf, { type: 'array' })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })

    const mapping: NameMapping[] = rows.map((row) => ({
      real: String(row['Реальное ФИО'] ?? row['real'] ?? row['Реальное'] ?? '').trim(),
      fictional: String(row['Вымышленное ФИО'] ?? row['fictional'] ?? row['Вымышленное'] ?? '').trim(),
    })).filter((m) => m.real && m.fictional)

    return parseMapping(mapping)
  }

  throw new Error(`Неподдерживаемый формат файла: ${file.name}. Поддерживаются .json и .xlsx`)
}

/**
 * Проверить, находится ли имя в маппинге (в любой из сторон).
 */
export function isMappedName(name: string, table: NameMappingTable | null): boolean {
  if (!table) return false
  return table.byReal.has(name) || table.byFictional.has(name)
}
