"""Замена intercross.pro → interkross.pro во всех файлах пакета и sandbox-БД."""
import sqlite3
from pathlib import Path

DIRS = [
    Path("/home/z/my-project/src"),
    Path("/home/z/my-project/download/shtat-fot-server"),
]
EXTRA_FILES = [
    Path("/home/z/my-project/download/shtat-fot-server/.env.example"),
]

OLD = "intercross.pro"
NEW = "interkross.pro"

def collect():
    files = list(EXTRA_FILES)
    for d in DIRS:
        if d.exists():
            for f in d.rglob("*"):
                if f.is_file():
                    files.append(f)
    seen, unique = set(), []
    for f in files:
        rp = str(f.resolve())
        if rp not in seen:
            seen.add(rp); unique.append(f)
    return unique

def process(path):
    try:
        content = path.read_text(encoding="utf-8")
    except Exception:
        return 0
    if OLD not in content:
        return 0
    n = content.count(OLD)
    content = content.replace(OLD, NEW)
    path.write_text(content, encoding="utf-8")
    return n

def main():
    print(f"▶ Замена {OLD} → {NEW}\n")
    files = collect()
    total, changed = 0, []
    for f in files:
        n = process(f)
        if n > 0:
            changed.append((f, n))
            total += n
    print(f"Изменено файлов: {len(changed)}, замен: {total}\n")
    for f, n in sorted(changed, key=lambda x: str(x[0])):
        rel = f.relative_to("/home/z/my-project") if str(f).startswith("/home/z/my-project") else f
        print(f"  {rel}  ({n})")

    # Обновить sandbox-БД
    print("\n▶ Обновление sandbox-БД...")
    db = Path("/home/z/my-project/db/custom.db")
    if db.exists():
        conn = sqlite3.connect(str(db))
        cur = conn.cursor()
        cur.execute("SELECT id, email FROM User WHERE email = ?", (OLD,))
        row = cur.fetchone()
        if row:
            cur.execute("UPDATE User SET email = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?", (NEW, row[0]))
            conn.commit()
            print(f"✓ Пользователь переименован: {OLD} → {NEW}")
        else:
            # может уже переименован или есть другой admin
            cur.execute("SELECT id, email FROM User WHERE role = 'ADMIN'")
            admins = cur.fetchall()
            print("Текущие админы:")
            for a in admins:
                print(f"  id={a[0]}, email={a[1]}")
        conn.close()

    # Проверка остатков
    print("\n▶ Проверка остатков...")
    leftover = 0
    for f in files:
        try:
            content = f.read_text(encoding="utf-8")
        except Exception:
            continue
        if OLD in content:
            leftover += content.count(OLD)
            print(f"  ⚠️ {f}: ещё есть '{OLD}'")
    if leftover == 0:
        print("  ✓ Все замены выполнены.")
    else:
        print(f"  ⚠️ Осталось {leftover} вхождений.")

if __name__ == "__main__":
    main()
