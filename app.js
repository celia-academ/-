const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
const $ = (id) => document.getElementById(id);
let data;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function showMessage(text, isError = false) {
  $('message').textContent = text;
  $('message').className = isError ? 'error' : '';
}

// ينفّذ أي عملية ويعرض الخطأ للمستخدم إن فشلت
async function run(task, done) {
  try {
    const result = await task();
    if (done && result !== false) showMessage(done);
  } catch (error) {
    showMessage(`تعذّر تنفيذ العملية: ${error.message}`, true);
  }
}
const save = () => run(() => window.api.save(data), 'تم الحفظ');

function applyColors() {
  for (const [key, { color }] of Object.entries(data.statuses)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const style = document.documentElement.style;
    style.setProperty(`--${key}`, color);
    style.setProperty(`--${key}-fg`, r * 0.299 + g * 0.587 + b * 0.114 > 110 ? '#000' : '#fff');
  }
}

function renderLegend() {
  $('legend').replaceChildren(...Object.values(data.statuses).map((s) => {
    const dot = el('i');
    dot.style.background = s.color;
    const color = el('input', { type: 'color', value: s.color, title: 'تغيير اللون' });
    color.oninput = () => { s.color = color.value; dot.style.background = s.color; applyColors(); };
    color.onchange = save;
    const label = el('input', { value: s.label, title: 'تغيير الاسم' });
    label.onchange = () => { s.label = label.value.trim() || s.label; renderLegend(); save(); };
    return el('span', { className: 'key' }, dot, color, label);
  }));
}

function renderTable() {
  const head = el('tr', {}, ...['الساعة', ...DAYS].map((d) => el('th', { textContent: d })));
  const rows = data.times.map((time, r) => {
    const timeButton = el('button', { textContent: time, onclick: () => editRow(r) });
    const cells = DAYS.map((_, c) => {
      const cell = data.cells[`${r}_${c}`];
      const button = el('button', {
        textContent: cell.text,
        title: cell.note || data.statuses[cell.status].label,
        className: cell.note ? 'noted' : '',
        onclick: () => editCell(r, c)
      });
      button.setAttribute('aria-label', `${DAYS[c]} ${time} ${cell.text || data.statuses[cell.status].label}`);
      const td = el('td', { className: cell.status }, button);
      td.dataset.search = normalizeText(`${cell.text} ${cell.note}`);
      return td;
    });
    return el('tr', {}, el('th', {}, timeButton), ...cells);
  });
  $('table').replaceChildren(el('thead', {}, head), el('tbody', {}, ...rows));
  search();
}

const normalizeText = (text) => text.toLowerCase()
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim();

function search() {
  const query = normalizeText($('search').value);
  let found = 0;
  document.querySelectorAll('td').forEach((td) => {
    const match = query !== '' && td.dataset.search.includes(query);
    td.classList.toggle('match', match);
    td.classList.toggle('dim', query !== '' && !match);
    if (match) found++;
  });
  $('count').textContent = query ? `النتائج: ${found}` : '';
}

function openDialog(dialog, onClose) {
  dialog.returnValue = '';
  dialog.onclose = () => onClose(dialog.returnValue);
  dialog.showModal();
}

function editCell(r, c) {
  const cell = data.cells[`${r}_${c}`];
  $('cellTitle').textContent = `${DAYS[c]}، الساعة ${data.times[r]}`;
  $('status').replaceChildren(...Object.entries(data.statuses).map(([value, s]) => new Option(s.label, value)));
  $('text').value = cell.text;
  $('status').value = cell.status;
  $('note').value = cell.note;
  openDialog($('cellDialog'), (action) => {
    if (action !== 'save') return;
    Object.assign(cell, { text: $('text').value.trim(), status: $('status').value, note: $('note').value.trim() });
    renderTable();
    save();
  });
}

// يعيد ترقيم مفاتيح rowIndex_colIndex بعد إضافة أو حذف صف
function changeRows(change) {
  const rows = data.times.map((time, r) => ({ time, cells: DAYS.map((_, c) => data.cells[`${r}_${c}`]) }));
  change(rows);
  data.times = rows.map((row) => row.time);
  data.cells = {};
  rows.forEach((row, r) => row.cells.forEach((cell, c) => { data.cells[`${r}_${c}`] = cell; }));
}

function editRow(r) {
  const remove = $('delete');
  remove.textContent = 'حذف الصف';
  remove.disabled = data.times.length === 1;
  remove.onclick = () => {
    if (remove.textContent === 'حذف الصف') { remove.textContent = 'اضغط مرة أخرى للتأكيد'; return; }
    $('rowDialog').close('delete');
  };
  $('time').value = data.times[r];
  openDialog($('rowDialog'), (action) => {
    if (!action) return;
    changeRows((rows) => {
      if (action === 'delete') return rows.splice(r, 1);
      rows[r].time = $('time').value.trim() || rows[r].time;
      if (action === 'add') {
        rows.splice(r + 1, 0, { time: rows[r].time, cells: DAYS.map(() => ({ text: '', status: 'free', note: '' })) });
      }
    });
    renderTable();
    save();
  });
}

function renderAll() {
  applyColors();
  renderLegend();
  renderTable();
}

async function start() {
  const result = await window.api.load();
  data = result.data;
  renderAll();
  if (result.warning) showMessage(result.warning, true);

  $('search').oninput = search;
  $('export').onclick = () => run(() => window.api.exportJson(data), 'تم التصدير');
  $('folder').onclick = () => run(() => window.api.openFolder());
  $('print').onclick = () => run(() => window.api.print());
  $('pdf').onclick = () => run(() => window.api.pdf(), 'تم حفظ ملف PDF');
  $('import').onclick = () => run(async () => {
    const imported = await window.api.importJson();
    if (!imported) return false;
    await window.api.save(imported);
    data = imported;
    renderAll();
  }, 'تم الاستيراد، والجدول السابق محفوظ في النسخ الاحتياطية');
}

start().catch((error) => showMessage(`تعذّر تحميل البيانات: ${error.message}`, true));
