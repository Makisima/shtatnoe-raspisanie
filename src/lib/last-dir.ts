/**
 * Запоминаем, где пользователь в последний раз работал с файлами расписаний.
 *
 * Диалоги File System Access API (showOpenFilePicker / showSaveFilePicker)
 * принимают параметр startIn — handle папки или файла, с которого откроется
 * диалог. Такие handle можно сохранять в IndexedDB: сохраняете расписание в
 * свою папку — и все последующие «Загрузить из файла…» и «Выгрузить…»
 * открываются в ней же, а не в папке по умолчанию.
 *
 * В браузерах без File System Access API (Firefox, Safari) функции не
 * вызываются — путь по-прежнему выбирает браузер, это не ошибка.
 */

const DB_NAME = "shtat-fs-handles";
const STORE = "handles";
const KEY = "lastScheduleDir";

/**
 * Откуда открывать диалог выбора файла.
 * object — это FileSystemHandle, сохранённый ранее (тип общий,
 * чтобы не зависеть от версии lib.dom).
 */
export type StartIn =
  | "desktop"
  | "documents"
  | "downloads"
  | "music"
  | "pictures"
  | "videos"
  | object;

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, 1);
    } catch {
      resolve(null); // нет IndexedDB (приватный режим и т.п.)
      return;
    }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
}

/** Handle файла/папки последнего «сохранить/загрузить расписание» (или null) */
export async function getLastScheduleHandle(): Promise<StartIn | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    return await new Promise<StartIn | null>((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve((req.result as StartIn) ?? null);
      req.onerror = () => resolve(null);
    });
  } finally {
    db.close();
  }
}

/** Сохранить handle файла, с которым только что работали (ошибки игнорируем) */
export async function setLastScheduleHandle(handle: unknown): Promise<void> {
  if (!handle) return;
  const db = await openDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(handle, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } finally {
    db.close();
  }
}
