"""
extract_and_anonymize.py

Извлекает все реальные ФИО из seed-data.ts и seed-data-2025.ts,
определяет пол, генерирует вымышленные русские ФИО похожей структуры,
строит маппинг real↔fictional и создаёт:
  1. names-mapping.json  — для программы
  2. names-mapping.xlsx  — таблица для проверки
  3. seed-data.ts (модифицированный, вымышленные ФИО)
  4. seed-data-2025.ts (модифицированный, вымышленные ФИО)
"""

import re
import json
import random
from pathlib import Path
from collections import defaultdict

# ─────────────────────────────────────────────────────────────────────────────
# Пулы вымышленных имён (типичные русские, НЕ должны совпадать с реальными)
# ─────────────────────────────────────────────────────────────────────────────

# Мужские фамилии (стандартные окончания -ов/-ев/-ин/-ын/-ский/-ый)
MALE_SURNAMES = [
    "Абрамов", "Александров", "Андреев", "Анисимов", "Антонов", "Артемьев", "Афанасьев",
    "Баранов", "Беляев", "Богданов", "Болдырев", "Бondарев", "Борисов", "Брагин",
    "Васильев", "Виноградов", "Власов", "Воронов", "Гаврилов", "Геннадиев", "Герасимов",
    "Гончаров", "Гордеев", "Григорьев", "Гуляев", "Дмитриев", "Дроздов", "Егоров",
    "Ефимов", "Ефремов", "Жуков", "Журавлёв", "Зайцев", "Захаров", "Зиновьев",
    "Иванов", "Игнатьев", "Ильин", "Кабанов", "Казаков", "Карпов", "Киреев",
    "Киров", "Климов", "Ковалёв", "Комаров", "Коротков", "Котов", "Краев",
    "Кузьмин", "Кулаков", "Куприянов", "Лазарев", "Лебедев", "Лисицын", "Лобанов",
    "Максимов", "Мамонтов", "Марков", "Мартынов", "Маслов", "Матвеев", "Миронов",
    "Михайлов", "Морозов", "Назаров", "Никифоров", "Никитин", "Никишев", "Новиков",
    "Образцов", "Овчинников", "Орлов", "Павлов", "Парфёнов", "Петров", "Поляков",
    "Пономарёв", "Попов", "Романов", "Рудаков", "Рыбин", "Рязанцев", "Савельев",
    "Савин", "Самойлов", "Светлов", "Севостьянов", "Семёнов", "Сергеев", "Сидоров",
    "Силин", "Смирнов", "Соколов", "Соловьёв", "Сорокин", "Старостин", "Степанов",
    "Тарасов", "Терентьев", "Тимофеев", "Титов", "Третьяков", "Трифонов", "Трофимов",
    "Фёдоров", "Филимонов", "Филиппов", "Фомин", "Фролов", "Харитонов", "Хохлов",
    "Цветков", "Чернов", "Чернышёв", "Шашков", "Шестаков", "Шилов", "Ширяев",
    "Шувалов", "Щербаков", "Юрьев", "Яковлев", "Яшин",
]
# Исправляем опечатку
MALE_SURNAMES = [s.replace("Бondарев", "Бондарев") for s in MALE_SURNAMES]

# Женские фамилии (те же фамилии + -а)
FEMALE_SURNAMES = [s + "а" for s in MALE_SURNAMES]

# Мужские имена
MALE_NAMES = [
    "Александр", "Алексей", "Анатолий", "Андрей", "Антон", "Аркадий", "Артём",
    "Борис", "Вадим", "Валентин", "Валерий", "Василий", "Виктор", "Виталий",
    "Владимир", "Владислав", "Вячеслав", "Геннадий", "Георгий", "Григорий",
    "Денис", "Дмитрий", "Евгений", "Егор", "Захар", "Иван", "Игорь",
    "Илья", "Иннокентий", "Кирилл", "Константин", "Леонид", "Максим", "Марк",
    "Матвей", "Михаил", "Никита", "Николай", "Олег", "Павел", "Пётр",
    "Роман", "Руслан", "Сергей", "Станислав", "Степан", "Тимофей", "Тимур",
    "Фёдор", "Эдуард", "Юрий", "Ярослав",
]

# Женские имена
FEMALE_NAMES = [
    "Александра", "Алёна", "Алина", "Алла", "Анастасия", "Ангелина", "Анна",
    "Антонина", "Валентина", "Валерия", "Варвара", "Вера", "Виктория", "Галина",
    "Дарья", "Диана", "Ева", "Евгения", "Екатерина", "Елена", "Елизавета",
    "Зинаида", "Зоя", "Ирина", "Карина", "Клавдия", "Ксения", "Лариса",
    "Лидия", "Любовь", "Людмила", "Маргарита", "Марина", "Мария", "Надежда",
    "Наталья", "Нина", "Оксана", "Ольга", "Полина", "Раиса", "Регина",
    "Светлана", "Софья", "Таисия", "Тамара", "Татьяна", "Ульяна", "Юлия",
]

# Мужские отчества (от мужских имен)
MALE_PATRONYMICS = []
for name in MALE_NAMES:
    if name.endswith("й"):
        # Дмитрий → Дмитриевич, Андрей → Андреевич
        MALE_PATRONYMICS.append(name[:-1] + "евич")
    elif name.endswith("а"):
        # Никита → Никитич, Илья → Ильич
        MALE_PATRONYMICS.append(name[:-1] + "ич")
    elif name == "Лев":
        MALE_PATRONYMICS.append("Львович")
    elif name == "Павел":
        MALE_PATRONYMICS.append("Павлович")
    elif name == "Пётр":
        MALE_PATRONYMICS.append("Петрович")
    elif name == "Фёдор":
        MALE_PATRONYMICS.append("Фёдорович")
    elif name == "Захар":
        MALE_PATRONYMICS.append("Захарович")
    elif name == "Степан":
        MALE_PATRONYMICS.append("Степанович")
    elif name == "Марк":
        MALE_PATRONYMICS.append("Маркович")
    elif name == "Тимур":
        MALE_PATRONYMICS.append("Тимурович")
    elif name == "Егор":
        MALE_PATRONYMICS.append("Егорович")
    elif name == "Артём":
        MALE_PATRONYMICS.append("Артёмович")
    elif name == "Денис":
        MALE_PATRONYMICS.append("Денисович")
    elif name == "Матвей":
        MALE_PATRONYMICS.append("Матвеевич")
    elif name == "Борис":
        MALE_PATRONYMICS.append("Борисович")
    elif name == "Олег":
        MALE_PATRONYMICS.append("Олегович")
    elif name == "Игорь":
        MALE_PATRONYMICS.append("Игоревич")
    elif name == "Глеб":
        MALE_PATRONYMICS.append("Глебович")
    elif name == "Кирилл":
        MALE_PATRONYMICS.append("Кириллович")
    elif name == "Лев":
        MALE_PATRONYMICS.append("Львович")
    else:
        # Общее правило: согласная + ович
        MALE_PATRONYMICS.append(name + "ович")

# Женские отчества (от тех же имен)
FEMALE_PATRONYMICS = []
for name in MALE_NAMES:
    if name.endswith("й"):
        FEMALE_PATRONYMICS.append(name[:-1] + "евна")
    elif name.endswith("а"):
        FEMALE_PATRONYMICS.append(name[:-1] + "ична")
    elif name == "Лев":
        FEMALE_PATRONYMICS.append("Львовна")
    elif name == "Павел":
        FEMALE_PATRONYMICS.append("Павловна")
    elif name == "Пётр":
        FEMALE_PATRONYMICS.append("Петровна")
    elif name == "Фёдор":
        FEMALE_PATRONYMICS.append("Фёдоровна")
    elif name == "Захар":
        FEMALE_PATRONYMICS.append("Захаровна")
    elif name == "Степан":
        FEMALE_PATRONYMICS.append("Степановна")
    elif name == "Марк":
        FEMALE_PATRONYMICS.append("Марковна")
    elif name == "Тимур":
        FEMALE_PATRONYMICS.append("Тимуровна")
    elif name == "Егор":
        FEMALE_PATRONYMICS.append("Егоровна")
    elif name == "Артём":
        FEMALE_PATRONYMICS.append("Артёмовна")
    elif name == "Денис":
        FEMALE_PATRONYMICS.append("Денисовна")
    elif name == "Матвей":
        FEMALE_PATRONYMICS.append("Матвеевна")
    elif name == "Борис":
        FEMALE_PATRONYMICS.append("Борисовна")
    elif name == "Олег":
        FEMALE_PATRONYMICS.append("Олеговна")
    elif name == "Игорь":
        FEMALE_PATRONYMICS.append("Игоревна")
    elif name == "Глеб":
        FEMALE_PATRONYMICS.append("Глебовна")
    elif name == "Кирилл":
        FEMALE_PATRONYMICS.append("Кирилловна")
    elif name == "Лев":
        FEMALE_PATRONYMICS.append("Львовна")
    else:
        FEMALE_PATRONYMICS.append(name + "овна")


# ─────────────────────────────────────────────────────────────────────────────
# Определение пола по ФИО
# ─────────────────────────────────────────────────────────────────────────────

def detect_gender(full_name: str) -> str:
    """Возвращает 'male' или 'female' по ФИО."""
    parts = full_name.split()
    if len(parts) < 2:
        return "male"
    surname = parts[0]
    first_name = parts[1]
    patronymic = parts[2] if len(parts) >= 3 else ""

    # По отчеству (самый надёжный способ)
    if patronymic:
        if patronymic.endswith("вна") or patronymic.endswith("чна"):
            return "female"
        if patronymic.endswith("ч") and not patronymic.endswith("вна"):
            # -ович, -евич, -ич
            return "male"

    # По фамилии
    if surname.endswith("ова") or surname.endswith("ева") or surname.endswith("ина"):
        return "female"
    if surname.endswith("ская") or surname.endswith("цкая") or surname.endswith("ая"):
        return "female"
    if surname.endswith("ов") or surname.endswith("ев") or surname.endswith("ин"):
        return "male"
    if surname.endswith("ский") or surname.endswith("цкий") or surname.endswith("ый"):
        return "male"

    # По имени
    female_endings = ["а", "я", "ь"]
    if first_name.endswith("а") or first_name.endswith("я"):
        # Но есть мужские имена на -а/-я: Никита, Илья, Данила, Кузьма
        male_a_names = {"Никита", "Илья", "Данила", "Кузьма", "Добрыня"}
        if first_name in male_a_names:
            return "male"
        return "female"
    if first_name.endswith("ь"):
        # Любовь, Анастасия - нет, Любовь это женское
        female_soft = {"Любовь", "Аэлита", "Нинель"}
        if first_name in female_soft:
            return "female"
        return "male"

    return "male"  # default


# ─────────────────────────────────────────────────────────────────────────────
# Извлечение ФИО из исходников
# ─────────────────────────────────────────────────────────────────────────────

# Паттерн: name: "...", — захватывает всё, что в кавычках после name:
NAME_PATTERN = re.compile(r'name:\s*"([^"]+)"')

# Паттерн для определения позиции и отдела (для xlsx)
# dept name идёт раньше в структуре
DEPT_PATTERN = re.compile(r'name:\s*"([^"]+)",\s*employees:\s*\[')

# Паттерны для сотрудника — два варианта порядка полей:
# 2025: { name: "X", position: "Y", ... }
# 2023: { position: "Y", name: "X", ... }
EMP_PATTERN_NAME_FIRST = re.compile(
    r'\{\s*name:\s*"([^"]+)"\s*,\s*position:\s*"([^"]+)"'
)
EMP_PATTERN_POS_FIRST = re.compile(
    r'\{\s*position:\s*"([^"]+)"\s*,\s*name:\s*"([^"]+)"'
)

# Статусные суффиксы, которые нужно убрать из ФИО
SUFFIX_RE = re.compile(
    r'\s*\((?:вн\.\s*совм\.|декрет|совместитель|ОУР до 3-х л|'
    r'\d+(?:-вс)?|'
    r'1|2|3|4|5'  # номера (1), (2)
    r')\)\s*',
    re.IGNORECASE,
)

def clean_name(name: str) -> str:
    """Убирает служебные суффиксы из ФИО."""
    cleaned = SUFFIX_RE.sub('', name)
    return re.sub(r'\s+', ' ', cleaned).strip()


def is_full_name(s: str) -> bool:
    """Проверяет, похожа ли строка на ФИО (≥ 2 слова)."""
    parts = s.split()
    if len(parts) < 2:
        return False
    # Отсеиваем явно не-ФИО строки (названия должностей, отделов и т.п.)
    # ФИО: каждое слово начинается с заглавной, обычно 2-3 слова
    if len(parts) > 4:
        return False
    for p in parts:
        if not p[0].isupper():
            return False
        # Должно быть кириллицей
        if not all(c.isalpha() and (c.isupper() or c.islower()) for c in p):
            # Допускаем дефис (Смирнова-Петрова)
            if not all(c.isalpha() or c == '-' for c in p):
                return False
    return True


def parse_file(path: Path) -> list[tuple[str, str, str]]:
    """
    Парсит файл, возвращает список (clean_name, position, department).
    """
    content = path.read_text(encoding="utf-8")
    # Убираем комментарии
    content_no_comments = re.sub(r'//.*$', '', content, flags=re.MULTILINE)
    content_no_comments = re.sub(r'/\*.*?\*/', '', content_no_comments, flags=re.DOTALL)

    results = []

    # Проходим по структуре: ищем отделы и их сотрудников
    # Паттерн: { name: "DEPT", ... employees: [ { name: "EMP", position: "POS", ... }, ... ] }
    # Или внутри sub

    # Универсальный подход: находим все вхождения сотрудника
    # Сначала найдём все отделы через name: "X", employees:
    dept_positions = []
    for m in re.finditer(r'name:\s*"([^"]+)"\s*,\s*employees:\s*\[', content_no_comments):
        dept_positions.append((m.start(), m.group(1)))

    # Собираем матчи из обоих вариантов порядка полей
    emp_matches = []
    for m in EMP_PATTERN_NAME_FIRST.finditer(content_no_comments):
        emp_matches.append((m.start(), m.group(1), m.group(2)))
    for m in EMP_PATTERN_POS_FIRST.finditer(content_no_comments):
        emp_matches.append((m.start(), m.group(2), m.group(1)))

    # Сортируем по позиции в файле
    emp_matches.sort(key=lambda x: x[0])

    for emp_pos, emp_name, emp_position in emp_matches:
        # Найти ближайший отдел, который начинается до этой позиции
        best_dept = "—"
        best_pos = -1
        for dp_pos, dp_name in dept_positions:
            if dp_pos < emp_pos and dp_pos > best_pos:
                best_pos = dp_pos
                best_dept = dp_name
        results.append((emp_name, emp_position, best_dept))

    return results


# ─────────────────────────────────────────────────────────────────────────────
# Генерация вымышленных ФИО
# ─────────────────────────────────────────────────────────────────────────────

def build_mapping(unique_names_with_gender: list[tuple[str, str]]) -> dict[str, str]:
    """
    Принимает список [(clean_name, gender), ...], возвращает {real: fictional}.
    Детерминированно: сортируем по real_name, назначаем по индексу.
    """
    # Сортируем для детерминизма
    sorted_names = sorted(unique_names_with_gender, key=lambda x: x[0])

    # Разделяем по полу
    male_names = [n for n, g in sorted_names if g == "male"]
    female_names = [n for n, g in sorted_names if g == "female"]

    # Готовим пулы (с запасом)
    rng = random.Random(42)  # детерминированный seed
    male_surnames_pool = list(MALE_SURNAMES)
    female_surnames_pool = list(FEMALE_SURNAMES)
    male_names_pool = list(MALE_NAMES)
    female_names_pool = list(FEMALE_NAMES)
    male_patr_pool = list(MALE_PATRONYMICS)
    female_patr_pool = list(FEMALE_PATRONYMICS)

    rng.shuffle(male_surnames_pool)
    rng.shuffle(female_surnames_pool)
    rng.shuffle(male_names_pool)
    rng.shuffle(female_names_pool)
    rng.shuffle(male_patr_pool)
    rng.shuffle(female_patr_pool)

    # Убираем из пулов те, что встречаются в реальных данных
    real_set = {n for n, _ in sorted_names}
    male_surnames_pool = [s for s in male_surnames_pool if s not in real_set]
    female_surnames_pool = [s for s in female_surnames_pool if s not in real_set]

    # Комбинируем — для каждого имени генерируем surname+firstname+patronymic
    # Используем уникальные тройки
    def generate_unique_combos(surnames, names, patronymics, count):
        used = set()
        result = []
        # Циклически комбинируем
        for i in range(count):
            # Пробуем найти уникальную комбинацию
            attempts = 0
            while attempts < 100:
                s = surnames[i % len(surnames)]
                n = names[(i * 7 + attempts) % len(names)]
                p = patronymics[(i * 13 + attempts * 3) % len(patronymics)]
                combo = f"{s} {n} {p}"
                if combo not in used and combo not in real_set:
                    used.add(combo)
                    result.append(combo)
                    break
                attempts += 1
            else:
                # Если не нашли уникальную — берём с индексом
                s = surnames[i % len(surnames)]
                n = names[i % len(names)]
                p = patronymics[i % len(patronymics)]
                combo = f"{s} {n} {p}"
                while combo in used:
                    combo += " (доп)"
                used.add(combo)
                result.append(combo)
        return result

    male_fictional = generate_unique_combos(
        male_surnames_pool, male_names_pool, male_patr_pool, len(male_names)
    )
    female_fictional = generate_unique_combos(
        female_surnames_pool, female_names_pool, female_patr_pool, len(female_names)
    )

    # Собираем маппинг
    mapping = {}
    mi = 0
    fi = 0
    for real_name, gender in sorted_names:
        if gender == "male":
            mapping[real_name] = male_fictional[mi]
            mi += 1
        else:
            mapping[real_name] = female_fictional[fi]
            fi += 1

    return mapping


# ─────────────────────────────────────────────────────────────────────────────
# Применение маппинга к исходникам
# ─────────────────────────────────────────────────────────────────────────────

def apply_mapping_to_source(content: str, mapping: dict[str, str]) -> str:
    """
    Заменяет все real ФИО на fictional в исходном коде.
    Заменяем только в кавычках (после name: " или просто "), чтобы не задеть
    места, где ФИО встречается в комментариях или как часть других строк.
    """
    # Сортируем по длине real_name DESC — чтобы сначала заменить длинные
    # (избежать частичных совпадений, когда одна фамилия — префикс другой)
    pairs = sorted(mapping.items(), key=lambda x: -len(x[0]))

    # Заменяем только внутри кавычек
    # Простая стратегия: ищем "name": "..." или name: "..." — заменяем внутри
    for real, fictional in pairs:
        # Экранируем спецсимволы в реальном имени для использования в regex
        escaped = re.escape(real)
        # Заменяем real на fictional только если real — это значение в кавычках
        # Т.е. "real" → "fictional" (внутри строкового литерала)
        content = re.sub(
            r'"(' + escaped + r')"',
            f'"{fictional}"',
            content,
        )

    return content


# ─────────────────────────────────────────────────────────────────────────────
# Создание XLSX
# ─────────────────────────────────────────────────────────────────────────────

def create_xlsx(mapping_with_meta: list[dict], out_path: Path):
    """Создаёт xlsx-таблицу соответствия."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
    from openpyxl.utils import get_column_letter

    wb = Workbook()
    wb.properties.creator = "Z.ai"
    ws = wb.active
    ws.title = "Соответствие ФИО"

    # Стили
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    header_fill = PatternFill("solid", fgColor="305496")
    header_align = Alignment(horizontal="center", vertical="center", wrap_text=True)

    cell_font = Font(name="Calibri", size=11)
    cell_align = Alignment(horizontal="left", vertical="top", wrap_text=True)

    thin_border = Border(
        left=Side(style="thin", color="B0B0B0"),
        right=Side(style="thin", color="B0B0B0"),
        top=Side(style="thin", color="B0B0B0"),
        bottom=Side(style="thin", color="B0B0B0"),
    )

    # Заголовки
    headers = ["№", "Реальное ФИО", "Вымышленное ФИО", "Пол", "Должность", "Подразделение"]
    for col, header in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_align
        cell.border = thin_border

    # Данные
    for row_idx, item in enumerate(mapping_with_meta, start=2):
        ws.cell(row=row_idx, column=1, value=row_idx - 1)
        ws.cell(row=row_idx, column=2, value=item["real"])
        ws.cell(row=row_idx, column=3, value=item["fictional"])
        ws.cell(row=row_idx, column=4, value={"male": "М", "female": "Ж"}.get(item["gender"], "?"))
        ws.cell(row=row_idx, column=5, value=item["position"])
        ws.cell(row=row_idx, column=6, value=item["department"])

        for col in range(1, 7):
            cell = ws.cell(row=row_idx, column=col)
            cell.font = cell_font
            cell.alignment = cell_align
            cell.border = thin_border

    # Ширины колонок
    widths = [5, 32, 32, 6, 50, 38]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

    # Заморозка первой строки
    ws.freeze_panes = "A2"

    # Автофильтр
    ws.auto_filter.ref = f"A1:F{len(mapping_with_meta) + 1}"

    # Высота строки заголовка
    ws.row_dimensions[1].height = 32

    wb.save(out_path)


# ─────────────────────────────────────────────────────────────────────────────
# Главный сценарий
# ─────────────────────────────────────────────────────────────────────────────

def main():
    upload_dir = Path("/home/z/my-project/upload")
    out_dir = Path("/home/z/my-project/download/names-anonymizer")
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Парсим оба файла
    print("▶ Парсинг seed-data.ts (2023)...")
    records_2023 = parse_file(upload_dir / "seed-data.ts")
    print(f"  Найдено записей: {len(records_2023)}")

    print("▶ Парсинг seed-data-2025.ts...")
    records_2025 = parse_file(upload_dir / "seed-data-2025.ts")
    print(f"  Найдено записей: {len(records_2025)}")

    all_records = records_2023 + records_2025
    print(f"  Всего записей: {len(all_records)}")

    # 2. Очищаем имена от суффиксов, определяем пол
    cleaned_records = []
    for raw_name, position, dept in all_records:
        clean = clean_name(raw_name)
        if not is_full_name(clean):
            continue
        gender = detect_gender(clean)
        cleaned_records.append({
            "raw_name": raw_name,
            "clean_name": clean,
            "gender": gender,
            "position": position,
            "department": dept,
        })

    # 3. Уникальные имена (по clean_name) + для каждого храним первую встреченную должность
    unique_names = {}
    for r in cleaned_records:
        if r["clean_name"] not in unique_names:
            unique_names[r["clean_name"]] = {
                "clean_name": r["clean_name"],
                "gender": r["gender"],
                "position": r["position"],
                "department": r["department"],
            }

    unique_list = list(unique_names.values())
    print(f"  Уникальных ФИО: {len(unique_list)}")
    male_count = sum(1 for r in unique_list if r["gender"] == "male")
    female_count = sum(1 for r in unique_list if r["gender"] == "female")
    print(f"    Мужских: {male_count}")
    print(f"    Женских: {female_count}")

    # 4. Строим маппинг
    print("▶ Генерация вымышленных ФИО...")
    mapping = build_mapping([(r["clean_name"], r["gender"]) for r in unique_list])

    # Проверка: ни одно вымышленное не должно совпадать с реальным
    real_set = set(mapping.keys())
    fictional_set = set(mapping.values())
    overlap = real_set & fictional_set
    if overlap:
        print(f"⚠️  Пересечение реальных и вымышленных имён: {overlap}")
    else:
        print(f"  ✓ Все {len(mapping)} вымышленных ФИО уникальны")

    # 5. Сохраняем JSON
    json_path = out_dir / "names-mapping.json"
    json_data = [
        {"real": real, "fictional": fictional}
        for real, fictional in sorted(mapping.items())
    ]
    json_path.write_text(
        json.dumps(json_data, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"✓ Сохранён {json_path}")

    # 6. Сохраняем XLSX
    xlsx_meta = []
    for r in unique_list:
        xlsx_meta.append({
            "real": r["clean_name"],
            "fictional": mapping[r["clean_name"]],
            "gender": r["gender"],
            "position": r["position"],
            "department": r["department"],
        })
    xlsx_meta.sort(key=lambda x: (x["department"], x["position"], x["real"]))
    xlsx_path = out_dir / "names-mapping.xlsx"
    create_xlsx(xlsx_meta, xlsx_path)
    print(f"✓ Сохранён {xlsx_path}")

    # 7. Применяем маппинг к обоим исходным файлам
    print("▶ Генерация модифицированных seed-data.ts ...")
    src_2023 = (upload_dir / "seed-data.ts").read_text(encoding="utf-8")
    mod_2023 = apply_mapping_to_source(src_2023, mapping)
    (out_dir / "seed-data.ts").write_text(mod_2023, encoding="utf-8")
    print(f"✓ Сохранён {out_dir / 'seed-data.ts'}")

    print("▶ Генерация модифицированных seed-data-2025.ts ...")
    src_2025 = (upload_dir / "seed-data-2025.ts").read_text(encoding="utf-8")
    mod_2025 = apply_mapping_to_source(src_2025, mapping)
    (out_dir / "seed-data-2025.ts").write_text(mod_2025, encoding="utf-8")
    print(f"✓ Сохранён {out_dir / 'seed-data-2025.ts'}")

    # 8. Проверка: сколько замен сделано
    replaced_2023 = sum(1 for line in mod_2023.split('\n') if 'name: "' in line)
    replaced_2025 = sum(1 for line in mod_2025.split('\n') if 'name: "' in line)
    print(f"\nИтог:")
    print(f"  Уникальных ФИО в маппинге: {len(mapping)}")
    print(f"  Строк с name в seed-data.ts: {replaced_2023}")
    print(f"  Строк с name в seed-data-2025.ts: {replaced_2025}")

    # 9. Сохраняем сводку
    summary = {
        "total_unique_names": len(mapping),
        "male_count": male_count,
        "female_count": female_count,
        "records_in_2023_file": len(records_2023),
        "records_in_2025_file": len(records_2025),
        "output_files": {
            "json": str(json_path),
            "xlsx": str(xlsx_path),
            "modified_seed_data": str(out_dir / "seed-data.ts"),
            "modified_seed_data_2025": str(out_dir / "seed-data-2025.ts"),
        },
    }
    (out_dir / "_summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"\n✓ Готово. Все файлы в {out_dir}/")


if __name__ == "__main__":
    main()
