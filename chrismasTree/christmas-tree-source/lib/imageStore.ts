/**
 * 回忆相册本地持久化存储（IndexedDB）
 * 上传的照片保存在浏览器本地，刷新/下次打开仍在；
 * 注意：按浏览器 + 设备隔离，清理浏览器数据会删除照片。
 */

/** 单张持久化照片：唯一 id（同时作为对象仓键）+ 文件名 + 二进制内容 */
export interface StoredImage {
  id: string;
  name: string;
  blob: Blob;
}

const DB_NAME = 'christmas-tree';
const STORE = 'gallery';
const VERSION = 1;

// 打开（或首次创建）数据库；升级时补建对象仓库
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** 保存/覆盖一张照片（put 按 id 幂等） */
export async function saveImage(img: StoredImage): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(img);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

/** 按 id 删除照片 */
export async function deleteImage(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

/** 启动时读取全部已存照片（按插入顺序） */
export async function loadImages(): Promise<StoredImage[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => { db.close(); resolve((req.result as StoredImage[]) || []); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}
