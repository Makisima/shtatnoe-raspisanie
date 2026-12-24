// scripts/remove-cyrillic.mjs — убирает кириллицу из имён файлов и путей импорта.
//
// Сначала сухой прогон (ничего не меняет, печатает отчёт):
//   node scripts/remove-cyrillic.mjs
// Затем применение:
//   node scripts/remove-cyrillic.mjs --apply
//
// Правила:
//   • содержимое файлов НЕ меняется — только имена файлов и пути в строках импорта;
//   • пара seed-data: настоящий файл (большой) переименовывается на латинское
//     имя seed-data_A.ts, однострочный файл-пересылка (shim) удаляется;
//   • seed-data-2025_А.ts → seed-data-2025_A.ts;
//   • прочие кириллические имена: транслитерация; если латинский двойник уже есть
//     с тем же содержимым — дубль удаляется; если содержимое различается —
//     кириллический файл сохраняется как <имя>.cyr-backup (решить вручную);
//   • пути импорта с кириллицей ('./seed-data_А') исправляются на латиницу;
//   • русский текст интерфейса внутри файлов не трогается.

import fs from 'node:fs'
import path from 'node:path'

const APPLY = process.argv.includes('--apply')
const ROOT = process.cwd()
const SKIP = new Set(['node_modules', '.next', '.git', '.turbo', 'dist', 'build', '.vercel', 'coverage'])
const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])
const CYR = /[А-Яа-яЁё]/

const MAP = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

function translit(s) {
  let out = ''
  for (const ch of s) {
    if (!CYR.test(ch)) { out += ch; continue }
    const low = ch.toLowerCase()
    const t = MAP[low] ?? ''
    out += ch === low ? t : t.charAt(0).toUpperCase() + t.slice(1)
  }
  return out
}

const plan = [] // { type: 'delete'|'rename'|'backup'|'importfix', ... }
const importFixes = new Map() // file -> Map(spec -> translit)

function planFile(dir, name) {
  if (!CYR.test(name)) return
  const full = path.join(dir, name)
  const latin = translit(name)
  const target = path.join(dir, latin)
  if (latin === name) return
  let targetExists = false
  try { targetExists = fs.existsSync(target) } catch { targetExists = false }
  if (!targetExists) {
    plan.push({ type: 'rename', from: full, to: target })
    return
  }
  let same = false
  try {
    same = fs.readFileSync(full).equals(fs.readFileSync(target))
  } catch { same = false }
  if (same) {
    plan.push({ type: 'delete', from: full, note: `дубль "${latin}"` })
  } else {
    plan.push({
      type: 'backup',
      from: full,
      to: target + '.cyr-backup',
      note: `содержимое различается с "${latin}" — проверьте вручную, какой файл правильный`,
    })
  }
}

function walk(dir) {
  let names = []
  try { names = fs.readdirSync(dir) } catch { return }
  for (const name of names) {
    const full = path.join(dir, name)
    let st
    try { st = fs.statSync(full) } catch { continue }
    if (st.isDirectory()) {
      if (SKIP.has(name)) continue
      walk(full)
      continue
    }
    // кириллические имена файлов (кроме пары seed-data в src/lib — она обработана отдельно)
    const inSrcLib = path.dirname(dir) === path.join(ROOT, 'src') && path.basename(dir) === 'lib'
    const isPairFile = /^(seed-data_).\.ts$/i.test(name) || /^(seed-data-2025_).\.ts$/i.test(name)
    if (!(inSrcLib && isPairFile)) {
      planFile(dir, name)
    }
    // пути импорта с кириллицей внутри файлов кода
    if (CODE_EXT.has(path.extname(name).toLowerCase()) && path.extname(name).toLowerCase() !== '.json') {
      let text = ''
      try { text = fs.readFileSync(full, 'utf8') } catch { continue }
      const re = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)(['"])([^'"]+)\2/g
      let m
      while ((m = re.exec(text))) {
        const spec = m[3]
        if (CYR.test(spec)) {
          if (!importFixes.has(full)) importFixes.set(full, new Map())
          importFixes.get(full).set(spec, translit(spec))
        }
      }
    }
  }
}

// ─── 1. Особая пара src/lib/seed-data_*.ts ───────────────────────────
const libDir = path.join(ROOT, 'src', 'lib')
function listLib(re) {
  try { return fs.readdirSync(libDir).filter(n => re.test(n)) } catch { return [] }
}
const sizeOf = n => { try { return fs.statSync(path.join(libDir, n)).size } catch { return 0 } }

const readLib = n => { try { return fs.readFileSync(path.join(libDir, n), 'utf8') } catch { return '' } }
// пересылка (shim) — это одна строка вида: export { ... } from "..."
const isShim = n => /^\s*export\s*\{[^}]*\}\s*from\s*['"][^'"]+['"];?\s*$/.test(readLib(n).trim())
const pairFiles = listLib(/^seed-data_.\.ts$/i)
const real = pairFiles.filter(n => !isShim(n)).sort((a, b) => sizeOf(b) - sizeOf(a))[0]
const shim = pairFiles.find(n => n !== real)

if (real && shim) {
  plan.push({ type: 'delete', from: path.join(libDir, shim), note: `пересылка (${sizeOf(shim)} байт), её заменит настоящий файл` })
  if (real !== 'seed-data_A.ts') {
    plan.push({ type: 'rename', from: path.join(libDir, real), to: path.join(libDir, 'seed-data_A.ts'), note: 'настоящий файл получает латинское имя' })
  } else {
    console.log('src/lib: настоящий файл уже называется seed-data_A.ts — ок')
  }
} else if (real) {
  if (real !== 'seed-data_A.ts') {
    plan.push({ type: 'rename', from: path.join(libDir, real), to: path.join(libDir, 'seed-data_A.ts') })
  }
} else if (shim) {
  console.log(`src/lib: ВНИМАНИЕ — настоящий файл seed-data_?.ts не найден, есть только пересылка "${shim}".`)
  console.log('         После --apply, если ошибка останется: скопируйте seed-data_A.ts из папки files/ пакета в src/lib/.')
} else {
  console.log('src/lib: файлы seed-data_?.ts не найдены вовсе — скопируйте оба файла из папки files/ пакета в src/lib/.')
}

const f2025 = listLib(/^seed-data-2025_.\.ts$/i)
const cyr2025 = f2025.find(n => CYR.test(n))
const lat2025 = f2025.find(n => !CYR.test(n))
if (cyr2025 && !lat2025) {
  plan.push({ type: 'rename', from: path.join(libDir, cyr2025), to: path.join(libDir, 'seed-data-2025_A.ts') })
} else if (cyr2025 && lat2025) {
  const latIsShim = isShim(lat2025)
  if (latIsShim) {
    plan.push({ type: 'delete', from: path.join(libDir, lat2025), note: 'латинская пересылка, её заменит настоящий файл' })
    plan.push({ type: 'rename', from: path.join(libDir, cyr2025), to: path.join(libDir, 'seed-data-2025_A.ts') })
  } else {
    plan.push({ type: 'backup', from: path.join(libDir, cyr2025), to: path.join(libDir, 'seed-data-2025_A.ts.cyr-backup'), note: 'оба латинских варианта содержательны — решить вручную' })
  }
} else if (!lat2025) {
  console.log('src/lib: seed-data-2025_?.ts не найден вовсе — скопируйте seed-data-2025_A.ts из папки files/ пакета в src/lib/.')
}

// ─── 2. Обход всего проекта ──────────────────────────────────────────
walk(ROOT)

// ─── 3. Отчёт и применение ───────────────────────────────────────────
const renames = new Map()
const plannedDeletes = new Set(plan.filter(a => a.type === 'delete').map(a => a.from))
const mode = APPLY ? 'ПРИМЕНЕНИЕ' : 'СУХОЙ ПРОГОН (ничего не изменено; для применения добавьте --apply)'
console.log(`\n── Удаление кириллицы: ${mode} ──────────────────`)
let n = 0
for (const a of plan) {
  n++
  const rel = p => path.relative(ROOT, p)
  if (a.type === 'delete') console.log(`  ${n}. УДАЛИТЬ дубль: ${rel(a.from)}  (${a.note ?? ''})`)
  if (a.type === 'rename') console.log(`  ${n}. ПЕРЕИМЕНОВАТЬ: ${rel(a.from)}  →  ${rel(a.to)}`)
  if (a.type === 'backup') console.log(`  ${n}. СОХРАНИТЬ КАК: ${rel(a.from)}  →  ${rel(a.to)}  (${a.note ?? ''})`)
  if (!APPLY) continue
  try {
    if (a.type === 'delete') fs.unlinkSync(a.from)
    if (a.type === 'rename' || a.type === 'backup') {
      fs.renameSync(a.from, a.to)
      renames.set(a.from, a.to)
    }
  } catch (e) {
    console.error(`  ! не удалось (${rel(a.from)}): ${e?.message ?? e}`)
  }
}

let fixes = 0
for (const [file, specs] of importFixes) {
  if (plannedDeletes.has(file)) continue // файл удаляется — импорты в нём не трогаем
  const cur = renames.get(file) ?? file
  const rel = path.relative(ROOT, cur)
  for (const [spec, t] of specs) {
    fixes++
    console.log(`  импорт: ${rel}:  "${spec}"  →  "${t}"`)
    if (!APPLY) continue
    try {
      let text = fs.readFileSync(cur, 'utf8')
      text = text.split(spec).join(t)
      fs.writeFileSync(cur, text)
    } catch (e) {
      console.error(`  ! не удалось исправить импорт (${rel}): ${e?.message ?? e}`)
    }
  }
}

console.log('')
if (plan.length === 0 && fixes === 0) {
  console.log('Кириллических имён и импортов не найдено — проект уже чистый.')
} else if (!APPLY) {
  console.log(`Итого запланировано: операций с файлами — ${plan.length}, исправлений импортов — ${fixes}.`)
  console.log('Проверьте список выше, затем выполните:  node scripts/remove-cyrillic.mjs --apply')
} else {
  console.log(`Готово: операций с файлами — ${plan.length}, исправлений импортов — ${fixes}.`)
  console.log('Теперь: перезапустите npm run dev. Если ошибка осталась — очистите кеш:  rm -rf .next')
  console.log('При коммите не забудьте:  git add -A  (переименования попадут в git).')
}

// ─── 4. Финальная проверка наличия латинских файлов ──────────────────
const plannedTargets = new Set(plan.filter(a => a.type === 'rename').map(a => a.to))
const need = ['seed-data_A.ts', 'seed-data-2025_A.ts']
for (const f of need) {
  const p = path.join(libDir, f)
  if (!fs.existsSync(p) && !plannedTargets.has(p)) {
    console.log(`НЕ ХВАТАЕТ: src/lib/${f} — скопируйте одноимённый файл из папки files/ пакета в src/lib/.`)
  }
}
