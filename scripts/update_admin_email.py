"""
update_admin_email.py

Заменяет admin@intercross.ru → sale@intercross.pro во всех файлах пакета миграции
и в sandbox-референсе. Также обновляет placeholder user@intercross.ru → user@intercross.pro
и URL-примеры shtat.intercross.example.ru / shtat.your-domain.ru → shtat.intercross.pro.
"""

import re
from pathlib import Path

# Директории для обработки
DIRS = [
    Path("/home/z/my-project/src"),
    Path("/home/z/my-project/download/shtat-fot-server"),
]

# Файлы на верхнем уровне
TOP_FILES = [
    Path("/home/z/my-project/download/shtat-fot-server/Dockerfile"),
    Path("/home/z/my-project/download/shtat-fot-server/docker-compose.yml"),
    Path("/home/z/my-project/download/shtat-fot-server/docker-entrypoint.sh"),
    Path("/home/z/my-project/download/shtat-fot-server/MIGRATION.md"),
    Path("/home/z/my-project/download/shtat-fot-server/README.md"),
    Path("/home/z/my-project/download/shtat-fot-server/nginx.conf"),
    Path("/home/z/my-project/download/shtat-fot-server/next.config.ts"),
    Path("/home/z/my-project/download/shtat-fot-server/package.fragment.json"),
    Path("/home/z/my-project/download/shtat-fot-server/prisma/schema.prisma"),
    Path("/home/z/my-project/download/shtat-fot-server/prisma/seed.ts"),
]

# Замены (порядок важен — сначала более длинные/специфичные)
REPLACEMENTS = [
    # Email — основная замена
    ("admin@intercross.ru", "sale@intercross.pro"),
    # Placeholder для новых пользователей в форме
    ("user@intercross.ru", "user@intercross.pro"),
    # URL-примеры → реальный домен пользователя
    ("shtat.intercross.example.ru", "shtat.intercross.pro"),
    ("shtat.your-domain.ru", "shtat.intercross.pro"),
    # В Caddy-конфиге есть просто your-domain.ru — оставляем как универсальный placeholder,
    # НО в .env-примерах обновляем
]


def collect_files() -> list[Path]:
    """Собирает все файлы для обработки."""
    files = list(TOP_FILES)
    for d in DIRS:
        if d.exists():
            for f in d.rglob("*"):
                if f.is_file() and f.suffix in (".ts", ".tsx", ".md", ".yml", ".yaml",
                                                 ".sh", ".json", ".prisma", ".conf",
                                                 ".env", ".example", ".toml"):
                    files.append(f)
    # Уникальные
    seen = set()
    unique = []
    for f in files:
        rp = str(f.resolve())
        if rp not in seen:
            seen.add(rp)
            unique.append(f)
    return unique


def process_file(path: Path) -> tuple[int, list[str]]:
    """Возвращает (кол-во замен, список найденных паттернов)."""
    try:
        content = path.read_text(encoding="utf-8")
    except Exception as e:
        return (0, [])

    original = content
    found_patterns = set()
    for old, new in REPLACEMENTS:
        if old in content:
            count = content.count(old)
            found_patterns.add(f"{old} → {new} (×{count})")
            content = content.replace(old, new)

    if content != original:
        path.write_text(content, encoding="utf-8")
        return (sum(int(p.split("×")[1].strip(") ")) for p in found_patterns), list(found_patterns))
    return (0, [])


def main():
    print("▶ Замена admin@intercross.ru → sale@intercross.pro\n")
    files = collect_files()
    total_replacements = 0
    changed_files = []

    for f in files:
        n, patterns = process_file(f)
        if n > 0:
            changed_files.append((f, n, patterns))
            total_replacements += n

    print(f"Обработано файлов: {len(files)}")
    print(f"Изменено файлов: {len(changed_files)}")
    print(f"Всего замен: {total_replacements}\n")

    for f, n, patterns in sorted(changed_files, key=lambda x: str(x[0])):
        rel = f.relative_to("/home/z/my-project") if str(f).startswith("/home/z/my-project") else f
        print(f"  {rel}  ({n} замен)")
        for p in patterns:
            print(f"      {p}")

    # Проверка: остались ли вхождения
    print("\n▶ Проверка остатков...")
    leftover = 0
    for f in files:
        try:
            content = f.read_text(encoding="utf-8")
        except Exception:
            continue
        for old, _ in REPLACEMENTS:
            if old in content:
                leftover += content.count(old)
                print(f"  ⚠️  {f}: ещё есть '{old}'")
    if leftover == 0:
        print("  ✓ Все замены выполнены, остатков нет.")
    else:
        print(f"  ⚠️  Осталось {leftover} вхождений.")


if __name__ == "__main__":
    main()
