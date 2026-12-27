// بديل الويب لـ preload.js و main.js: يوفّر window.api نفسه
(() => {
  const FILE = 'schedule-data.json';
  const LOCAL = 'schedule-data';
  const canUseFolder = 'showDirectoryPicker' in window;
  const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
  const parse = (text) => normalize(JSON.parse(text.replace(/^\uFEFF/, '')));
  let dir = null;
  let queue = Promise.resolve();

  // IndexedDB تحفظ "مؤشر المجلد" فقط، وليس بيانات الجدول
  function handleStore(value) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('schedule-folder', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('h');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('h', 'readwrite');
        const request = value ? tx.objectStore('h').put(value, 'dir') : tx.objectStore('h').get('dir');
        tx.oncomplete = () => { open.result.close(); resolve(request.result); };
        tx.onerror = () => reject(tx.error);
      };
    });
  }

  async function readText(folder, name) {
    try {
      return await (await (await folder.getFileHandle(name)).getFile()).text();
    } catch (error) {
      if (error.name === 'NotFoundError') return null;
      throw error;
    }
  }

  // createWritable يكتب في ملف مؤقت ولا يستبدل الأصلي إلا عند close
  async function writeText(folder, name, text) {
    const writer = await (await folder.getFileHandle(name, { create: true })).createWritable();
    await writer.write(text);
    await writer.close();
  }

  const backupNames = async (folder) => {
    const names = [];
    for await (const name of folder.keys()) if (/^schedule-.*\.json$/.test(name)) names.push(name);
    return names.sort();
  };

  async function write(data) {
    const text = JSON.stringify(normalize(data), null, 2);
    if (!canUseFolder) return localStorage.setItem(LOCAL, text);
    const previous = await readText(dir, FILE);
    if (previous !== null) {
      const backups = await dir.getDirectoryHandle('backups', { create: true });
      await writeText(backups, `schedule-${stamp()}.json`, previous);
      for (const old of (await backupNames(backups)).slice(0, -20)) await backups.removeEntry(old);
    }
    await writeText(dir, FILE, text);
  }
  // الحفظ بالترتيب حتى لا تتداخل عمليتان
  const save = (data) => (queue = queue.catch(() => {}).then(() => write(data)));

  async function chooseFolder() {
    const saved = await handleStore().catch(() => null);
    const gate = document.getElementById('gate');
    const resume = document.getElementById('resume');
    resume.hidden = !saved;
    document.getElementById('gateText').textContent = 'اختر مجلداً على جهازك، وسيُحفظ فيه ملف schedule-data.json ومجلد backups.';
    gate.oncancel = (e) => e.preventDefault();
    gate.showModal();
    return new Promise((resolve) => {
      const use = async (getFolder) => {
        try {
          const folder = await getFolder();
          if (await folder.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
          await handleStore(folder);
          gate.close();
          resolve(folder);
        } catch (error) {
          if (error.name !== 'AbortError') document.getElementById('gateText').textContent = `تعذّر فتح المجلد: ${error.message}`;
        }
      };
      resume.onclick = () => use(async () => saved);
      document.getElementById('pick').onclick = () => use(() => window.showDirectoryPicker({ mode: 'readwrite' }));
    });
  }

  async function load() {
    if (!canUseFolder) {
      const text = localStorage.getItem(LOCAL);
      return {
        data: text ? parse(text) : DEFAULT_DATA,
        warning: 'هذا المتصفح لا يدعم الحفظ في مجلد. البيانات محفوظة داخل المتصفح، فاحتفظ بنسخة عبر "تصدير JSON".'
      };
    }
    dir = await chooseFolder();
    const text = await readText(dir, FILE);
    if (text === null) {
      await save(DEFAULT_DATA);
      return { data: DEFAULT_DATA };
    }
    try {
      return { data: parse(text) };
    } catch {
      await writeText(dir, `schedule-data.corrupt-${stamp()}.json`, text);
      const backups = await dir.getDirectoryHandle('backups', { create: true });
      for (const name of (await backupNames(backups)).reverse()) {
        try {
          const data = parse(await readText(backups, name));
          await writeText(dir, FILE, JSON.stringify(data, null, 2));
          return { data, warning: 'الملف كان تالفاً، وتم استرجاع أحدث نسخة سليمة.' };
        } catch { /* جرّب الأقدم */ }
      }
      await writeText(dir, FILE, JSON.stringify(DEFAULT_DATA, null, 2));
      return { data: DEFAULT_DATA, warning: 'الملف تالف ولا توجد نسخة سليمة، تم تحميل الجدول الأصلي.' };
    }
  }

  window.api = {
    load,
    save,
    exportJson: async (data) => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = Object.assign(document.createElement('a'), { href: url, download: 'schedule-export.json' });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    importJson: () => new Promise((resolve, reject) => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json' });
      input.onchange = () => input.files[0].text().then(parse).then(resolve, reject);
      input.oncancel = () => resolve(null);
      input.click();
    }),
    openFolder: async () => {
      if (!canUseFolder) throw new Error('المتصفح لا يدعم اختيار مجلد');
      try {
        await handleStore(await window.showDirectoryPicker({ mode: 'readwrite' }));
        location.reload();
      } catch (error) {
        if (error.name !== 'AbortError') throw error;
      }
    },
    print: async () => window.print(),
    pdf: async () => window.print()
  };

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
