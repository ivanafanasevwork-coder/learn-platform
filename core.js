// Общие функции для всех страниц: «база данных» в браузере, вход, шапка, вкладки.
// ВНИМАНИЕ: это демо. Данные хранятся в localStorage одного браузера.
// В рабочей версии эти функции заменяются запросами к серверу.

const DB_KEY = 'lp_db_v2';
const DAYS = ['', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const ROLES = { admin: 'Администратор', teacher: 'Мастер', student: 'Ученик' };
const HOME = { admin: 'admin.html', teacher: 'teacher.html', student: 'cabinet.html' };

// ---------- База данных ----------
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function seedDb() {
  const db = JSON.parse(JSON.stringify(SEED));
  ['schedule', 'homework', 'submissions'].forEach(k => db[k].forEach(x => { x.id = x.id || uid(); }));
  db.groups = db.groups || [];
  db.users.forEach(u => { u.blocked = false; });
  return db;
}

function loadDb() {
  const raw = localStorage.getItem(DB_KEY);
  if (raw) return JSON.parse(raw);
  const db = seedDb();
  saveDb(db);
  return db;
}

function saveDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function findUser(db, login) {
  return db.users.find(u => u.login === login);
}

function teacherName(db, login) {
  return findUser(db, login)?.name || 'мастер не назначен';
}

// ---------- Связи между ролями ----------
// Всё держится на группах: ученик состоит в группе, за группой закреплён мастер.
// Уроки и задания выдаются группе — значит, их видят все её ученики,
// а всё, что ученики сдают, попадает на проверку мастеру группы.

function groupsOf(db) {
  return db.groups.map(g => g.name).sort();
}

function findGroup(db, name) {
  return db.groups.find(g => g.name === name);
}

function groupTeacher(db, groupName) {
  return findGroup(db, groupName)?.teacher || '';
}

function teacherGroups(db, login) {
  return db.groups.filter(g => g.teacher === login).map(g => g.name).sort();
}

function groupStudents(db, groupName) {
  return db.users.filter(u => u.role === 'student' && u.group === groupName)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function hwOfGroup(db, groupName) {
  return db.homework.filter(h => h.group === groupName)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}

function submissionOf(db, hwId, login) {
  return db.submissions.find(s => s.hwId === hwId && s.student === login);
}

function ensureGroup(db, name) {
  if (!findGroup(db, name)) db.groups.push({ name, teacher: '' });
}

// ---------- Вход ----------
function currentUser(db) {
  const u = findUser(db, localStorage.getItem('currentUser'));
  return u && !u.blocked ? u : null;
}

// Пускает на страницу только нужную роль, остальных отправляет «домой»
function requireRole(role) {
  const db = loadDb();
  const user = currentUser(db);
  if (!user || user.role !== role) {
    location.href = user ? HOME[user.role] : 'index.html';
    throw new Error('Нет доступа');
  }
  setupHeader(user);
  setupTabs();
  return { db, user };
}

function setupHeader(user) {
  const extra = user.group ? ` · Группа ${user.group}`
    : user.name === ROLES[user.role] ? '' : ` · ${ROLES[user.role]}`;
  document.getElementById('userName').textContent = user.name + extra;
  document.getElementById('logout').onclick = () => {
    localStorage.removeItem('currentUser');
    location.href = 'index.html';
  };
}

function setupTabs() {
  document.querySelectorAll('nav button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    };
  });
}

// ---------- Помощники ----------
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function todayNum() {
  return new Date().getDay() || 7; // 1..7, воскресенье = 7
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function fmtDateTime(ts) {
  return new Date(ts).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

function sortLessons(list) {
  return [...list].sort((a, b) => a.day - b.day || toMinutes(a.start) - toMinutes(b.start));
}

function roomUrl(lesson) {
  if (lesson.videoUrl) return lesson.videoUrl;
  const slug = `${lesson.group}-${lesson.subject}`.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-');
  return VIDEO_ROOM_PREFIX + encodeURIComponent(slug);
}

// Пароль без похожих символов (0/O, 1/l)
function genPassword(len = 8) {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = crypto.getRandomValues(new Uint32Array(len));
  return [...arr].map(n => abc[n % abc.length]).join('');
}

// Логин из ФИО: «Петров Иван» → petrov.i (с цифрой, если занят)
function genLogin(db, fullName) {
  const map = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',
    п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya' };
  const tr = s => s.toLowerCase().split('').map(c => map[c] ?? c).join('').replace(/[^a-z0-9]/g, '');
  const parts = fullName.trim().split(/\s+/);
  let base = tr(parts[0]) + (parts[1] ? '.' + tr(parts[1])[0] : '');
  if (!base || base === '.') base = 'user';
  let login = base, n = 1;
  while (findUser(db, login)) login = base + (++n);
  return login;
}

// Скачать текст как файл (используется для выгрузки логинов)
function downloadFile(name, text) {
  const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
