// الأعمدة: 0=السبت ... 6=الجمعة. اللاحقة: f=فارغ ، a=تنبيه ، u=غير مناسب ، بدونها=مشغول
const SEED = [
  ['8',  '|u|u|u|u|u|u'],
  ['8',  'مجد عطايا|u|u|u|u|u|u'],
  ['9',  'كريم محمد وحيد:f|فلاح ـ مشعل|حبيبة مصطفي|:f||حبيبة مصطفي|u'],
  ['10', 'رفيف دوارة|عمر|رقية مصطفي:f|الاء سليمان:f|امال وائل|رقية مصطفي:f|u'],
  ['11', 'ميراج وائل|ضياء تامر|سيف زينب محمود:f|ميراج تعويض:f|سيف زينب محمود:f|آيات تامر|u'],
  ['12', 'وليد عطايا|محمد تامر|امال وائل|محمد تامر|ضياء تامر|محمد تامر|u'],
  ['1',  'محمد وائل|مصطفي وائل|:f|يوسف صبحي|مصطفي وائل|يوسف صبحي|آيات عبد الله:u'],
  ['2',  'سيف:f|يوسف حسام|آيات تامر|فلاح ـ مشعل|وليد عطايا|فلاح ـ مشعل|u'],
  ['3',  'كنزي محمد وحيد:a|خلود وائل|رفيف دوارة|عمر|مجد عطايا|عمر|u'],
  ['4',  'زينب محمود:f|يوسف صبحي|ميراج وائل|محمد وائل|خلود وائل|ميراج وائل|u'],
  ['5',  'الاء سليمان|روى كيتول|لين محمود|روى كيتول|ادم مجدي|روى كيتول|u'],
  ['6',  'الصف الثاني الاعدادي|فاطمة احمد|آيات عبد الله|دينا عبد الله|يوسف حسام|يزن محمد|u'],
  ['7',  'يزن محمد|عائشة جمعة|الصف الثاني الاعدادي|فاطمة احمد|لين محمود|فاطمة احمد|u'],
  ['8',  'دينا عبد الله|ادم مجدي|يزن محمد|عائشة جمعة|كنزي محمد وحيد:a|عائشة جمعة|u'],
  ['9',  'ياسر محمد|u|u|ياسر 4محمد|كريم محمد وحيد:f|رفيف دوارة|u'],
  ['10', 'u|u|u|u|u|u|u']
];
const CODES = { f: 'free', a: 'alert', u: 'unavailable' };

const DEFAULT_DATA = {
  version: 1,
  times: SEED.map(([t]) => t),
  statuses: {
    unavailable: { label: 'الوقت غير مناسب', color: '#00a8e8' },
    free: { label: 'الوقت فارغ', color: '#fce28b' },
    busy: { label: 'الوقت مشغول', color: '#b8bcc2' },
    alert: { label: 'تنبيه / مميز', color: '#e00000' }
  },
  cells: {}
};
SEED.forEach(([, line], r) => line.split('|').forEach((token, c) => {
  let [text, code] = token.split(':');
  if (text === 'u') [text, code] = ['', 'u'];
  DEFAULT_DATA.cells[`${r}_${c}`] = { text, status: CODES[code] || 'busy', note: '' };
}));

// التحقق من أي بيانات قبل قبولها (من القرص أو الاستيراد أو الواجهة)
function normalize(raw) {
  if (!raw || !Array.isArray(raw.times) || !raw.times.length || typeof raw.cells !== 'object' || !raw.cells) {
    throw new Error('ملف الجدول غير صالح');
  }
  const out = { version: 1, times: raw.times.map(String), statuses: {}, cells: {} };
  for (const [key, def] of Object.entries(DEFAULT_DATA.statuses)) {
    const s = raw.statuses?.[key] || {};
    out.statuses[key] = {
      label: String(s.label || def.label),
      color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : def.color
    };
  }
  out.times.forEach((_, r) => {
    for (let c = 0; c < 7; c++) {
      const cell = raw.cells[`${r}_${c}`] || {};
      out.cells[`${r}_${c}`] = {
        text: String(cell.text || ''),
        status: Object.hasOwn(DEFAULT_DATA.statuses, cell.status) ? cell.status : 'unavailable',
        note: String(cell.note || '')
      };
    }
  });
  return out;
}
