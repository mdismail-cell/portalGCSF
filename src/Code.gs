const SPREADSHEET_ID = '1ZVzSdWILsPP_hZtV5_i2SbMvILW2zRbmSKOOK8HdKtk';
const COURSE = 'GCSF 2013';
const TABLES = {
  Pelajar: ['id', 'name', 'salt', 'digest', 'active', 'ic'],
  Unit: ['id', 'title', 'topics'],
  Bahan: ['id', 'unit', 'type', 'title', 'description', 'url', 'active', 'created'],
  Ujian: ['id', 'unit', 'title', 'questions', 'active', 'created'],
  Percubaan: ['student', 'quiz', 'score', 'total', 'date', 'answers', 'status', 'marks'],
  Aktiviti: ['date', 'student', 'action', 'target'],
  Latihan: ['id', 'unit', 'title', 'questions', 'active', 'created'],
  RekodLatihan: ['student', 'practice', 'score', 'total', 'date', 'answers'],
  Pentadbir: ['id', 'name', 'salt', 'digest', 'active']
};
const TEXT_COLUMNS = ['id', 'student', 'ic'];
const NUMBER_COLUMNS = ['score', 'total'];
const UNITS = [
  ['U01', 'Pengenalan kepada tubuh manusia', 'Organisasi struktur tubuh manusia'],
  ['U02', 'Sel dan tisu', 'Struktur dan fungsi sel · Pembahagian sel · Tisu'],
  ['U03', 'Sistem integumen', 'Struktur dan fungsi sistem integumen'],
  ['U04', 'Sistem endokrin', 'Struktur dan fungsi sistem endokrin'],
  ['U05', 'Sistem respiratori', 'Struktur dan fungsi sistem respiratori · Ventilasi pulmonari'],
  ['U06', 'Sistem muskuloskeletal', 'Sistem rangka · Sendi · Sistem otot'],
  ['U07', 'Sistem saraf', 'Tisu saraf · Sistem saraf pusat · Sistem saraf periferi'],
  ['U08', 'Deria khas', 'Struktur dan fungsi organ deria'],
  ['U09', 'Sistem kardiovaskular', 'Darah · Salur darah · Jantung · Pengaliran, kitaran jantung dan peredaran darah'],
  ['U10', 'Sistem limfatik', 'Struktur dan fungsi sistem limfatik'],
  ['U11', 'Sistem gastrointestinal', 'Salur pencernaan · Organ aksesori · Proses pencernaan'],
  ['U12', 'Sistem urinari', 'Struktur dan fungsi sistem urinari · Pembentukan air kencing dan miksi'],
  ['U13', 'Sistem reproduktif', 'Struktur dan fungsi sistem reproduktif lelaki dan wanita']
];

function onOpen() {
  SpreadsheetApp.getUi().createMenu(COURSE)
    .addItem('Buka persediaan portal', 'showSetup_').addToUi();
}

function showSetup_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  require_(ss && ss.getId() === SPREADSHEET_ID, 'Buka projek Apps Script daripada Google Sheet yang ditetapkan.');
  const template = HtmlService.createTemplateFromFile('Setup');
  template.nonce = token_();
  CacheService.getScriptCache().put('setup:' + template.nonce, '1', 600);
  SpreadsheetApp.getUi().showModalDialog(
    template.evaluate().setWidth(480).setHeight(480),
    'Persediaan GCSF 2013'
  );
}

function setupFromEditor(input) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  require_(ss && ss.getId() === SPREADSHEET_ID, 'Buka persediaan daripada menu Google Sheet.');
  return locked_(() => {
    const cache = CacheService.getScriptCache();
    require_(validToken_(input.nonce) && cache.get('setup:' + input.nonce), 'Buka semula dialog persediaan daripada Google Sheet.');
    const p = PropertiesService.getScriptProperties();
    const id = adminId_(input.id);
    const name = field_(input.name, 120);
    const password = adminPassword_(input.password);
    Object.keys(TABLES).forEach(key => {
      const sheet = ss.getSheetByName('GCSF_' + key);
      if (sheet && sheet.getLastRow()) checkHeader_(sheet, key);
    });
    Object.keys(TABLES).forEach(key => {
      const sheet = ss.getSheetByName('GCSF_' + key) || ss.insertSheet('GCSF_' + key);
      if (!sheet.getLastRow()) {
        sheet.getRange(1, 1, 1, TABLES[key].length).setValues([TABLES[key]])
          .setBackground('#15394f').setFontColor('#ffffff').setFontWeight('bold');
        sheet.setFrozenRows(1);
      }
    });
    const ctx = context_();
    const existingUnits = new Set(read_(ctx, 'Unit').map(row => row.id));
    const missing = UNITS.filter(unit => !existingUnits.has(unit[0]));
    if (missing.length) append_(ctx, 'Unit', missing);
    require_(!read_(ctx, 'Pelajar').some(row => String(row.id) === id), 'ID ini sudah digunakan oleh pelajar.');
    if (!p.getProperty('pepper')) p.setProperty('pepper', token_());
    migrateAdmin_(ctx);
    const salt = token_();
    const digest = digest_(id, salt, password);
    const existing = read_(ctx, 'Pentadbir').find(row => String(row.id) === id);
    if (existing) {
      const range = sheet_(ctx, 'Pentadbir').getRange(existing.row, 2, 1, 4);
      range.setNumberFormat('@');
      range.setValues([[safe_(name), salt, digest, true]]);
    } else {
      append_(ctx, 'Pentadbir', [[id, name, salt, digest, true]]);
    }
    cache.remove('setup:' + input.nonce);
    return existing
      ? 'Akaun pentadbir ' + id + ' dikemas kini. Pentadbir lain tidak terjejas.'
      : 'Pentadbir ' + id + ' ditambah. Pentadbir sedia ada tidak terjejas.';
  });
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('Portal GCSF 2013')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Pintu masuk untuk aplikasi PWA (GitHub Pages). Badan permintaan: {"action", "token", "input"} sebagai text/plain.
// Jawapan: {"ok": true, "data": ...} atau {"ok": false, "error": "mesej"}.
function doPost(e) {
  let out;
  try {
    const raw = e && e.postData && typeof e.postData.contents === 'string' ? e.postData.contents : '';
    require_(raw && raw.length <= 12 * 1024 * 1024, 'Permintaan tidak sah.');
    const body = JSON.parse(raw);
    require_(body && typeof body.action === 'string', 'Permintaan tidak sah.');
    out = {ok: true, data: api(body.action, typeof body.token === 'string' ? body.token : '', body.input)};
  } catch (error) {
    out = {ok: false, error: String((error && error.message) || error || 'Tindakan gagal.')};
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function api(action, token, input) {
  input = input || {};
  const ctx = context_();
  switch (action) {
    case 'login': return locked_(() => login_(ctx, input));
    case 'logout': {
      if (validToken_(token)) CacheService.getScriptCache().remove('auth:' + token);
      return true;
    }
    case 'dashboard': return dashboard_(ctx, user_(ctx, token));
    case 'openMaterial':
    case 'completeMaterial':
    case 'startQuiz':
    case 'submitQuiz':
      return locked_(() => {
        const user = user_(ctx, token, 'student');
        return studentAction_(ctx, user, action, input);
      });
    case 'startPractice':
    case 'submitPractice':
      return locked_(() => {
        const user = user_(ctx, token, 'student');
        return practiceAction_(ctx, user, action, input);
      });
    case 'saveMaterial':
    case 'saveQuiz':
    case 'savePractice':
    case 'deleteMaterial':
    case 'deleteDraft':
    case 'manageAdmin':
    case 'attemptDetail':
    case 'markAttempt':
    case 'setVisibility':
    case 'addStudents':
    case 'manageStudent':
      return locked_(() => {
        const user = user_(ctx, token, 'admin');
        return adminAction_(ctx, user, action, input);
      });
    default: throw new Error('Tindakan tidak dikenali.');
  }
}

function login_(ctx, input) {
  migrateAdmin_(ctx);
  const admins = read_(ctx, 'Pentadbir');
  require_(admins.length, 'Pentadbir perlu melengkapkan persediaan portal.');
  const id = id_(input.id);
  const wantAdmin = input.role === 'admin';
  const password = String(input.password || '');
  require_(password && password.length <= 128, 'Semak ID dan kata laluan.');
  const cache = CacheService.getScriptCache();
  const key = 'fail:' + id;
  const failures = Number(cache.get(key) || 0);
  require_(failures < 8, 'Terlalu banyak percubaan. Cuba lagi dalam 15 minit.');
  const adminRow = admins.find(row => String(row.id) === id);
  const record = wantAdmin
    ? (adminRow && active_(adminRow) ? adminRow : null)
    : (adminRow ? null : read_(ctx, 'Pelajar').find(row => String(row.id) === id && active_(row)));
  const digest = digest_(id, record ? record.salt : 'unknown', password);
  if (!same_(digest, record ? record.digest : '0'.repeat(64))) {
    cache.put(key, String(failures + 1), 900);
    throw new Error('ID atau kata laluan tidak sah.');
  }
  const token = token_();
  const user = {id, name: record.name, role: wantAdmin ? 'admin' : 'student'};
  if (!wantAdmin) activity_(ctx, id, 'LOGIN', '');
  cache.put('auth:' + token, JSON.stringify({id, role: user.role, stamp: record.digest}), 7200);
  cache.remove(key);
  return {token, user};
}

function user_(ctx, token, role) {
  require_(validToken_(token), 'Sesi tamat. Sila log masuk semula.');
  const entry = JSON.parse(CacheService.getScriptCache().get('auth:' + token) || 'null');
  require_(entry, 'Sesi tamat. Sila log masuk semula.');
  require_(!role || entry.role === role, 'Akses tidak dibenarkan.');
  const record = entry.role === 'admin'
    ? adminRecord_(ctx, entry.id) : read_(ctx, 'Pelajar').find(row => String(row.id) === entry.id && active_(row));
  require_(record && String(record.id) === entry.id && same_(record.digest, entry.stamp), 'Sesi tamat. Sila log masuk semula.');
  return {id: String(record.id), name: record.name, role: entry.role};
}

function dashboard_(ctx, user) {
  const admin = user.role === 'admin';
  const units = read_(ctx, 'Unit');
  const allMaterials = read_(ctx, 'Bahan');
  const allQuizzes = read_(ctx, 'Ujian');
  const allPractices = read_(ctx, 'Latihan');
  const materials = admin ? allMaterials : allMaterials.filter(active_).map(({url, ...item}) => item);
  const brief = item => {
    const list = JSON.parse(item.questions);
    return {
      id: item.id, unit: item.unit, title: item.title, active: item.active,
      count: list.length, meq: list.filter(q => q.type === 'meq').length
    };
  };
  const quizzes = (admin ? allQuizzes : allQuizzes.filter(active_)).map(brief);
  const practices = (admin ? allPractices : allPractices.filter(active_)).map(brief);
  const events = read_(ctx, 'Aktiviti');
  const attempts = read_(ctx, 'Percubaan').map(({answers, marks, ...attempt}) => attempt);
  const practiceRows = read_(ctx, 'RekodLatihan').map(({answers, ...attempt}) => attempt);
  if (!admin) {
    const completed = events.filter(row => row.student === user.id && row.action === 'COMPLETE').map(row => row.target);
    const ownAttempts = attempts.filter(item => item.student === user.id).map(({row, ...attempt}) => ({
      ...attempt, title: allQuizzes.find(quiz => quiz.id === attempt.quiz)?.title || attempt.quiz
    }));
    const practiceAttempts = practiceRows.filter(item => item.student === user.id).map(({row, ...attempt}) => ({
      ...attempt, title: allPractices.find(p => p.id === attempt.practice)?.title || attempt.practice
    }));
    return {user, units, materials, quizzes, practices, completed, attempts: ownAttempts, practiceAttempts};
  }
  const reports = new Map(read_(ctx, 'Pelajar').map(({id, name, active, ic}) => [
    id, {id, name, active, ic: String(ic || ''), logins: 0, lastLogin: '', lastActivity: '', opened: [], completed: [], attempts: [], practice: []}
  ]));
  events.forEach(event => {
    const report = reports.get(event.student);
    if (!report) return;
    report.lastActivity = event.date;
    if (event.action === 'LOGIN') {
      report.logins++;
      report.lastLogin = event.date;
    }
    if (event.action === 'OPEN' && !report.opened.includes(event.target)) report.opened.push(event.target);
    if (event.action === 'COMPLETE' && !report.completed.includes(event.target)) report.completed.push(event.target);
  });
  attempts.forEach(item => {
    const report = reports.get(item.student);
    if (report) {
      report.attempts.push(item);
      if (item.date > report.lastActivity) report.lastActivity = item.date;
    }
  });
  practiceRows.forEach(item => {
    const report = reports.get(item.student);
    if (report) {
      report.practice.push(item);
      if (item.date > report.lastActivity) report.lastActivity = item.date;
    }
  });
  const adminList = admins_(ctx).map(({id, name, active}) => ({id: String(id), name, active}));
  return {user, units, materials, quizzes, practices, students: [...reports.values()], admins: adminList, events: events.slice(-100).reverse()};
}

function studentAction_(ctx, user, action, input) {
  if (action === 'openMaterial' || action === 'completeMaterial') {
    const item = lookup_(ctx, 'Bahan', input.id, true);
    if (action === 'openMaterial') {
      const url = url_(item.url);
      activity_(ctx, user.id, 'OPEN', item.id);
      return {url};
    }
    const events = read_(ctx, 'Aktiviti').filter(row => row.student === user.id && row.target === item.id);
    require_(events.some(row => row.action === 'OPEN'), 'Buka bahan ini dahulu.');
    if (!events.some(row => row.action === 'COMPLETE')) activity_(ctx, user.id, 'COMPLETE', item.id);
    return true;
  }
  const quiz = lookup_(ctx, 'Ujian', input.id, false);
  const previous = read_(ctx, 'Percubaan').find(row => row.student === user.id && row.quiz === quiz.id);
  if (previous) {
    const {answers, marks, row, ...result} = previous;
    return {result};
  }
  require_(active_(quiz), 'Ujian ini tidak tersedia.');
  const questions = JSON.parse(quiz.questions);
  if (action === 'startQuiz') {
    return {quiz: {id: quiz.id, title: quiz.title, questions: questions.map(publicQuestion_)}};
  }
  const graded = grade_(questions, input.answers);
  const answersJson = JSON.stringify(graded.clean);
  require_(answersJson.length < 45000, 'Jawapan terlalu panjang. Ringkaskan jawapan MEQ.');
  const status = graded.hasMeq ? 'pending' : 'final';
  const result = {student: user.id, quiz: quiz.id, score: graded.score, total: graded.total, date: new Date().toISOString(), status};
  append_(ctx, 'Percubaan', [[result.student, result.quiz, result.score, result.total, result.date, answersJson, status, '']]);
  return {result};
}

function practiceAction_(ctx, user, action, input) {
  const practice = lookup_(ctx, 'Latihan', input.id, true);
  const questions = JSON.parse(practice.questions);
  if (action === 'startPractice') {
    return {quiz: {id: practice.id, title: practice.title, questions: questions.map(publicQuestion_)}};
  }
  const graded = grade_(questions, input.answers);
  const answersJson = JSON.stringify(graded.clean);
  require_(answersJson.length < 45000, 'Jawapan terlalu panjang. Ringkaskan jawapan MEQ.');
  const result = {student: user.id, practice: practice.id, score: graded.score, total: graded.total, date: new Date().toISOString()};
  append_(ctx, 'RekodLatihan', [[result.student, result.practice, result.score, result.total, result.date, answersJson]]);
  return {
    result,
    correct: questions.map(q => q.type === 'meq' ? null : q.answer),
    model: questions.map(q => q.type === 'meq' ? q.parts.map(p => p.answer) : null)
  };
}

function adminAction_(ctx, user, action, input) {
  if (action === 'attemptDetail' || action === 'markAttempt') return attemptAction_(ctx, action, input);
  if (action === 'saveMaterial') return saveMaterial_(ctx, input);
  if (action === 'manageAdmin') return manageAdmin_(ctx, user, input);
  if (action === 'deleteMaterial') return deleteMaterial_(ctx, input);
  if (action === 'deleteDraft') return deleteDraft_(ctx, input);
  if (action === 'saveQuiz') return saveQuiz_(ctx, input, 'Ujian');
  if (action === 'savePractice') return saveQuiz_(ctx, input, 'Latihan');
  if (action === 'addStudents') return addStudents_(ctx, user, input);
  if (action === 'manageStudent') {
    const student = lookup_(ctx, 'Pelajar', id_(input.id), false);
    const sheet = sheet_(ctx, 'Pelajar');
    if (input.mode === 'update') {
      const name = field_(input.name, 120);
      const ic = ic_(input.ic);
      const salt = token_();
      sheet.getRange(student.row, 2).setNumberFormat('@').setValue(safe_(name));
      sheet.getRange(student.row, 3, 1, 2).setValues([[salt, digest_(String(student.id), salt, ic.slice(-4))]]);
      sheet.getRange(student.row, 6).setNumberFormat('@').setValue(ic);
      return true;
    }
    require_(typeof input.active === 'boolean', 'Status akaun tidak sah.');
    sheet.getRange(student.row, 5).setValue(input.active);
    return true;
  }
  const key = {material: 'Bahan', quiz: 'Ujian', practice: 'Latihan'}[input.kind];
  require_(key, 'Jenis rekod tidak sah.');
  require_(typeof input.active === 'boolean', 'Status penerbitan tidak sah.');
  const row = lookup_(ctx, key, input.id, false);
  sheet_(ctx, key).getRange(row.row, TABLES[key].indexOf('active') + 1).setValue(input.active);
  return true;
}

function addStudents_(ctx, user, input) {
  require_(Array.isArray(input.students) && input.students.length > 0 && input.students.length <= 100, 'Masukkan 1 hingga 100 pelajar sekali kemasukan.');
  const used = new Set([user.id, ...admins_(ctx).map(row => String(row.id)), ...read_(ctx, 'Pelajar').map(row => String(row.id))]);
  const added = [];
  const skipped = [];
  const rows = [];
  const students = input.students.map(item => ({id: matric_(item.id), name: field_(item.name, 120), ic: ic_(item.ic)}));
  students.forEach(({id, name, ic}) => {
    if (used.has(id)) {
      skipped.push(id);
      return;
    }
    used.add(id);
    const salt = token_();
    rows.push([id, name, salt, digest_(id, salt, ic.slice(-4)), true, ic]);
    added.push({id, name});
  });
  if (rows.length) append_(ctx, 'Pelajar', rows);
  return {added, skipped};
}

function deleteMaterial_(ctx, input) {
  const item = lookup_(ctx, 'Bahan', input.id, false);
  require_(!active_(item), 'Hanya draf boleh dipadam. Sembunyikan bahan ini dahulu.');
  sheet_(ctx, 'Bahan').deleteRow(item.row);
  return {trashed: trashOwnedFile_(item.url)};
}

function deleteDraft_(ctx, input) {
  const cfg = {quiz: ['Ujian', 'Percubaan', 'quiz'], practice: ['Latihan', 'RekodLatihan', 'practice']}[input.kind];
  require_(cfg, 'Jenis rekod tidak sah.');
  const item = lookup_(ctx, cfg[0], input.id, false);
  require_(!active_(item), 'Hanya draf boleh dipadam. Sembunyikan rekod ini dahulu.');
  require_(!read_(ctx, cfg[1]).some(row => String(row[cfg[2]]) === String(item.id)),
    'Sudah ada rekod penghantaran pelajar. Kekalkan sebagai draf supaya rekod itu tidak hilang.');
  sheet_(ctx, cfg[0]).deleteRow(item.row);
  return true;
}

function trashOwnedFile_(url) {
  try {
    const folderId = PropertiesService.getScriptProperties().getProperty('folder');
    const match = String(url).match(/\/d\/([A-Za-z0-9_-]+)/) || String(url).match(/[?&]id=([A-Za-z0-9_-]+)/);
    if (!folderId || !match) return false;
    const file = DriveApp.getFileById(match[1]);
    const parents = file.getParents();
    while (parents.hasNext()) {
      if (parents.next().getId() === folderId) {
        file.setTrashed(true);
        return true;
      }
    }
  } catch (error) { /* fail kekal jika tidak boleh dipadam; rekod tetap dibuang */ }
  return false;
}

function saveMaterial_(ctx, input) {
  const unit = lookup_(ctx, 'Unit', input.unit, false).id;
  const title = field_(input.title, 160);
  const description = field_(input.description, 1000, true);
  const type = input.type;
  require_(['PowerPoint', 'Nota', 'Pautan'].includes(type), 'Jenis bahan tidak sah.');
  const id = requestId_(input.requestId);
  const existing = read_(ctx, 'Bahan').find(row => row.id === id);
  if (existing) return {id, url: existing.url};
  let file;
  let url;
  if (input.file) {
    const name = field_(input.file.name, 200);
    const extension = name.toLowerCase().split('.').pop();
    const mime = {
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      txt: 'text/plain'
    }[extension];
    require_(typeof mime === 'string', 'Format fail tidak disokong.');
    const data = String(input.file.data || '');
    require_(data.length && data.length <= Math.ceil(8 * 1024 * 1024 / 3) * 4, 'Saiz fail maksimum ialah 8 MB.');
    const bytes = Utilities.base64Decode(data);
    require_(bytes.length && bytes.length <= 8 * 1024 * 1024, 'Saiz fail maksimum ialah 8 MB.');
    const properties = PropertiesService.getScriptProperties();
    const folderId = properties.getProperty('folder');
    const folder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.createFolder('GCSF 2013 - Bahan Pembelajaran');
    if (!folderId) properties.setProperty('folder', folder.getId());
    file = folder.createFile(Utilities.newBlob(bytes, mime, name));
    url = file.getUrl();
  } else {
    url = url_(input.url);
  }
  try {
    append_(ctx, 'Bahan', [[id, unit, type, title, description, url, false, new Date().toISOString()]]);
    SpreadsheetApp.flush();
  } catch (error) {
    if (file && !read_(ctx, 'Bahan').some(row => row.id === id)) file.setTrashed(true);
    throw error;
  }
  return {id, url};
}

function saveQuiz_(ctx, input, key) {
  key = key || 'Ujian';
  const unit = lookup_(ctx, 'Unit', input.unit, false).id;
  const title = field_(input.title, 160);
  const questions = normalizeQuestions_(input.questions);
  const id = requestId_(input.requestId);
  if (!read_(ctx, key).some(row => row.id === id)) {
    const json = JSON.stringify(questions);
    require_(json.length < 50000, 'Kandungan melebihi had Google Sheets (50,000 aksara). Kurangkan bilangan soalan atau ringkaskan skema jawapan.');
    append_(ctx, key, [[id, unit, title, json, false, new Date().toISOString()]]);
  }
  return {id};
}

function normalizeQuestions_(list) {
  require_(Array.isArray(list) && list.length >= 1 && list.length <= 50, 'Soalan mestilah 1 hingga 50.');
  return list.map(item => {
    require_(item && typeof item === 'object', 'Soalan tidak sah.');
    if (item.type === 'meq') {
      require_(Array.isArray(item.parts) && item.parts.length >= 1 && item.parts.length <= 10, 'Setiap soalan MEQ mesti ada 1 hingga 10 bahagian.');
      const parts = item.parts.map(part => {
        const marks = Number(part.marks);
        require_(isFinite(marks) && marks > 0 && marks <= 50 && Number.isInteger(marks * 2), 'Markah bahagian MEQ mesti gandaan 0.5 antara 0.5 dan 50.');
        return {text: field_(part.text, 600), marks, answer: field_(part.answer, 3000, true)};
      });
      return {type: 'meq', text: field_(item.text, 1500, true), parts};
    }
    require_(Array.isArray(item.options) && item.options.length === 4, 'Masukkan empat pilihan bagi setiap soalan.');
    require_(Number.isInteger(item.answer) && item.answer >= 0 && item.answer < 4, 'Pilih jawapan betul.');
    const options = item.options.map(option => field_(option, 200));
    require_(new Set(options.map(option => option.toLowerCase())).size === 4, 'Setiap pilihan jawapan mesti berbeza.');
    return {type: 'mcq', text: field_(item.text, 500), options, answer: item.answer};
  });
}

function publicQuestion_(q) {
  if (q.type === 'meq') {
    return {type: 'meq', text: q.text, parts: q.parts.map(part => ({text: part.text, marks: part.marks}))};
  }
  return {type: 'mcq', text: q.text, options: q.options};
}

function grade_(questions, answers) {
  require_(Array.isArray(answers) && answers.length === questions.length, 'Jawab semua soalan.');
  let score = 0;
  let total = 0;
  let meqMax = 0;
  const clean = questions.map((question, i) => {
    const answer = answers[i];
    if (question.type === 'meq') {
      require_(Array.isArray(answer) && answer.length === question.parts.length, 'Jawapan MEQ tidak sah.');
      question.parts.forEach(part => { meqMax += part.marks; });
      return answer.map(text => {
        require_(typeof text === 'string' && text.length <= 3000, 'Jawapan MEQ tidak sah atau terlalu panjang (maksimum 3000 aksara).');
        return text.trim();
      });
    }
    require_(Number.isInteger(answer) && answer >= 0 && answer < question.options.length, 'Jawapan tidak sah.');
    total++;
    if (answer === question.answer) score++;
    return answer;
  });
  return {score, total, meqMax, hasMeq: meqMax > 0, clean};
}

function attemptAction_(ctx, action, input) {
  const practice = input.kind === 'practice';
  require_(practice || input.kind === 'quiz', 'Jenis rekod tidak sah.');
  const table = practice ? 'RekodLatihan' : 'Percubaan';
  const field = practice ? 'practice' : 'quiz';
  const rowNo = Number(input.row);
  const attempt = read_(ctx, table).find(item => item.row === rowNo && String(item.student) === String(input.student));
  require_(attempt, 'Rekod tidak dijumpai.');
  const target = lookup_(ctx, practice ? 'Latihan' : 'Ujian', attempt[field], false);
  const questions = JSON.parse(target.questions);
  let answers = [];
  try { answers = JSON.parse(attempt.answers || '[]'); } catch (e) { answers = []; }
  const student = read_(ctx, 'Pelajar').find(item => String(item.id) === String(attempt.student));
  if (action === 'attemptDetail') {
    let marks = [];
    try { marks = JSON.parse(attempt.marks || '[]'); } catch (e) { marks = []; }
    return {
      kind: input.kind, title: target.title, student: student ? student.name : String(attempt.student), studentId: String(attempt.student),
      questions, answers, marks, status: attempt.status || 'final', date: attempt.date, score: attempt.score, total: attempt.total
    };
  }
  require_(!practice, 'Hanya ujian boleh dimarkahkan.');
  require_(Array.isArray(input.marks) && input.marks.length === questions.length, 'Markah tidak sah.');
  let score = 0;
  let total = 0;
  const marks = questions.map((question, i) => {
    if (question.type === 'meq') {
      const given = input.marks[i];
      require_(Array.isArray(given) && given.length === question.parts.length, 'Markah MEQ tidak sah.');
      return question.parts.map((part, j) => {
        const value = Number(given[j]);
        require_(isFinite(value) && value >= 0 && value <= part.marks && Number.isInteger(value * 2), 'Markah mesti antara 0 dan ' + part.marks + ' (gandaan 0.5).');
        score += value;
        total += part.marks;
        return value;
      });
    }
    total++;
    if (answers[i] === question.answer) score++;
    return null;
  });
  const sheet = sheet_(ctx, 'Percubaan');
  sheet.getRange(attempt.row, 3, 1, 2).setValues([[score, total]]);
  sheet.getRange(attempt.row, TABLES.Percubaan.indexOf('status') + 1, 1, 2).setValues([['final', JSON.stringify(marks)]]);
  return {score, total};
}

function activity_(ctx, id, action, target) {
  append_(ctx, 'Aktiviti', [[new Date().toISOString(), id, action, target]]);
}

function context_() {
  return {ss: SpreadsheetApp.openById(SPREADSHEET_ID), sheets: {}};
}

function sheet_(ctx, key) {
  if (!ctx.sheets[key]) {
    const name = 'GCSF_' + key;
    let sheet = ctx.ss.getSheetByName(name);
    if (!sheet && ['Latihan', 'RekodLatihan', 'Pentadbir'].includes(key) && portalReady_()) {
      try {
        sheet = ctx.ss.insertSheet(name);
        sheet.getRange(1, 1, 1, TABLES[key].length).setValues([TABLES[key]])
          .setBackground('#15394f').setFontColor('#ffffff').setFontWeight('bold');
        sheet.setFrozenRows(1);
      } catch (e) { sheet = ctx.ss.getSheetByName(name); }
    }
    require_(sheet, 'Pentadbir perlu melengkapkan persediaan portal.');
    checkHeader_(sheet, key);
    ctx.sheets[key] = sheet;
  }
  return ctx.sheets[key];
}

function checkHeader_(sheet, key) {
  const headers = TABLES[key];
  if (sheet.getMaxColumns() < headers.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
  const actual = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
  let prefix = true;
  headers.forEach((header, i) => {
    if (!prefix || actual[i] === header) return;
    if (actual[i] === '' && i > 0) {
      sheet.getRange(1, i + 1).setValue(header).setBackground('#15394f').setFontColor('#ffffff').setFontWeight('bold');
      actual[i] = header;
    } else {
      prefix = false;
    }
  });
  require_(headers.every((header, i) => actual[i] === header), 'Semak tajuk lajur dalam tab ' + sheet.getName() + '.');
}

function read_(ctx, key) {
  const sheet = sheet_(ctx, key);
  const count = sheet.getLastRow() - 1;
  if (count <= 0) return [];
  const columns = TABLES[key];
  return sheet.getRange(2, 1, count, columns.length).getValues().flatMap((values, i) => {
    if (values[0] === '') return [];
    const row = {row: i + 2};
    columns.forEach((column, j) => {
      const value = values[j];
      if (value instanceof Date) row[column] = value.toISOString();
      else if (typeof value === 'number' && TEXT_COLUMNS.includes(column)) row[column] = String(value);
      else if (NUMBER_COLUMNS.includes(column) && value !== '') row[column] = Number(value);
      else row[column] = value;
    });
    return [row];
  });
}

function append_(ctx, key, rows) {
  const sheet = sheet_(ctx, key);
  const first = sheet.getLastRow() + 1;
  const last = first + rows.length - 1;
  if (last > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(last - sheet.getMaxRows(), 250));
  const range = sheet.getRange(first, 1, rows.length, TABLES[key].length);
  range.setNumberFormat('@');
  range.setValues(rows.map(row => row.map(safe_)));
}

function lookup_(ctx, key, id, onlyActive) {
  const row = read_(ctx, key).find(item => String(item.id) === String(id) && (!onlyActive || active_(item)));
  require_(row, 'Rekod ini tidak tersedia.');
  return row;
}

function active_(row) {
  return row.active === true || String(row.active).toLowerCase() === 'true';
}

function legacyAdmin_() {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty('admin') || 'null');
}

function portalReady_() {
  return !!PropertiesService.getScriptProperties().getProperty('pepper');
}

// Pindahkan admin tunggal lama (Script Properties) ke tab GCSF_Pentadbir. Hanya dipanggil dalam kunci.
function migrateAdmin_(ctx) {
  const old = legacyAdmin_();
  if (!old) return;
  if (!read_(ctx, 'Pentadbir').some(row => String(row.id) === String(old.id))) {
    append_(ctx, 'Pentadbir', [[old.id, old.name, old.salt, old.digest, true]]);
  }
  PropertiesService.getScriptProperties().deleteProperty('admin');
}

// Senarai admin; termasuk admin lama yang belum dipindahkan (untuk panggilan tanpa kunci).
function admins_(ctx) {
  const rows = read_(ctx, 'Pentadbir');
  const old = legacyAdmin_();
  if (old && !rows.some(row => String(row.id) === String(old.id))) rows.push({...old, active: true});
  return rows;
}

function adminRecord_(ctx, id) {
  const row = admins_(ctx).find(item => String(item.id) === String(id));
  return row && active_(row) ? row : null;
}

function manageAdmin_(ctx, user, input) {
  migrateAdmin_(ctx);
  const sheet = sheet_(ctx, 'Pentadbir');
  if (input.mode === 'add') {
    const id = adminId_(input.id);
    const name = field_(input.name, 120);
    const password = adminPassword_(input.password);
    require_(!read_(ctx, 'Pentadbir').some(row => String(row.id) === id) && !read_(ctx, 'Pelajar').some(row => String(row.id) === id), 'ID ini sudah digunakan.');
    const salt = token_();
    append_(ctx, 'Pentadbir', [[id, name, salt, digest_(id, salt, password), true]]);
    return {id};
  }
  const id = adminId_(input.id);
  const target = read_(ctx, 'Pentadbir').find(row => String(row.id) === id);
  require_(target, 'Pentadbir tidak dijumpai.');
  if (input.mode === 'reset') {
    const password = adminPassword_(input.password);
    const salt = token_();
    const range = sheet.getRange(target.row, 3, 1, 2);
    range.setNumberFormat('@');
    range.setValues([[salt, digest_(id, salt, password)]]);
    return {self: id === user.id};
  }
  require_(input.mode === 'active' && typeof input.active === 'boolean', 'Tindakan tidak sah.');
  require_(id !== user.id || input.active, 'Anda tidak boleh menyahaktifkan akaun sendiri.');
  sheet.getRange(target.row, 5).setValue(input.active);
  return true;
}

function validToken_(token) {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
}

function token_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
}

function requestId_(value) {
  require_(typeof value === 'string' && /^[a-f0-9]{32}$/.test(value), 'Muat semula borang dan cuba lagi.');
  return value;
}

function digest_(id, salt, password) {
  const pepper = PropertiesService.getScriptProperties().getProperty('pepper');
  return Utilities.computeHmacSha256Signature(JSON.stringify([id, salt, password]), pepper)
    .map(byte => ('0' + ((byte + 256) % 256).toString(16)).slice(-2)).join('');
}

function same_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function normId_(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toUpperCase().replace(/^DPMT\s*(?=\d)/, 'DPMT ');
}

function id_(value) {
  const id = normId_(value);
  require_(/^[A-Z0-9][A-Z0-9 ._\/()-]{0,39}$/.test(id), 'ID tidak sah.');
  return id;
}

function adminId_(value) {
  const id = String(value || '').trim().toUpperCase();
  require_(/^[A-Z0-9]{6,12}$/.test(id), 'ID pentadbir mesti 6 hingga 12 aksara (huruf dan/atau nombor sahaja).');
  return id;
}

function adminPassword_(value) {
  const password = String(value || '');
  require_(password.length >= 6 && password.length <= 12, 'Kata laluan pentadbir mesti 6 hingga 12 aksara.');
  return password;
}

function matric_(value) {
  const id = normId_(value);
  require_(/^DPMT \d+\/\d{4}\(\d+\)-\d+$/.test(id), 'No. matriks mesti mengikut format DPMT 1/2026(14)-0003.');
  return id;
}

function ic_(value) {
  const ic = String(value || '').replace(/[\s-]/g, '');
  require_(/^[0-9]{12}$/.test(ic), 'No. kad pengenalan mesti 12 digit.');
  return ic;
}

function safe_(value) {
  return typeof value === 'string' && /^[\s]*[=+\-@']/.test(value) ? "'" + value : value;
}

function field_(value, max, optional) {
  const text = typeof value === 'string' ? value.trim() : '';
  require_((optional || text) && text.length <= max, 'Semak ruangan wajib dan had aksara (' + max + ').');
  return text;
}

function url_(value) {
  const url = field_(value, 2000);
  require_(/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?(?:[/?#][^\s\\]*)?$/i.test(url), 'Masukkan pautan HTTPS yang sah.');
  return url;
}

function require_(condition, message) {
  if (!condition) throw new Error(message);
}

function locked_(action) {
  const lock = LockService.getScriptLock();
  require_(lock.tryLock(15000), 'Portal sedang sibuk. Cuba lagi seketika.');
  try {
    const result = action();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}