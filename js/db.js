/* 저장소: 이 휴대폰 브라우저 안(IndexedDB)에만 저장됩니다.
   사진 1장 = photos 기록 1개 + blobs 파일 1개. 폴더에는 사진 번호만 연결(복사 없음). */
window.DB = (() => {
  const NAME = 'chueok-gallery', VER = 1;
  const STORES = ['photos', 'blobs', 'folders', 'groups', 'shares', 'music'];
  let dbp = null;

  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      STORES.forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));

  const tx = async (store, mode, fn) => {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode), s = t.objectStore(store);
      let out;
      const r = fn(s);
      if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  };

  return {
    all: store => tx(store, 'readonly', s => s.getAll()),
    get: (store, id) => tx(store, 'readonly', s => s.get(id)),
    put: (store, obj) => tx(store, 'readwrite', s => s.put(obj)),
    del: (store, id) => tx(store, 'readwrite', s => s.delete(id)),
    putMany: async (store, list) => {
      const d = await open();
      return new Promise((res, rej) => {
        const t = d.transaction(store, 'readwrite'), s = t.objectStore(store);
        list.forEach(o => s.put(o));
        t.oncomplete = () => res();
        t.onerror = () => rej(t.error);
      });
    },
    clearAll: async () => {
      const d = await open();
      return new Promise((res, rej) => {
        const t = d.transaction(STORES, 'readwrite');
        STORES.forEach(s => t.objectStore(s).clear());
        t.oncomplete = () => res();
        t.onerror = () => rej(t.error);
      });
    }
  };
})();

/* 작은 설정값은 localStorage (생년월, 나이대, 색상, 유튜브 키) */
window.Settings = (() => {
  const KEY = 'chueok-settings';
  const def = { birthY: null, birthM: null, bands: [], hidden: [], home: '', theme: { t: 'gold', c: '#e7a6a0' }, ytKey: '', autoCls: true, autoTxt: true, keepOrig: false };
  let s;
  try { s = Object.assign({}, def, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { s = Object.assign({}, def); }
  return {
    get: () => s,
    set: patch => { Object.assign(s, patch); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} return s; },
    reset: () => { s = Object.assign({}, def); try { localStorage.removeItem(KEY); } catch (e) {} }
  };
})();
