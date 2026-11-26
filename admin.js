// Админ-панель: группы и их мастера, выдача доступов, массовая загрузка
let { db, user } = requireRole('admin');

function refresh() {
  db = loadDb();
  const teachers = db.users.filter(u => u.role === 'teacher').sort((a, b) => a.name.localeCompare(b.name));
  const teacherOpts = '<option value="">— не назначен —</option>' +
    teachers.map(t => `<option value="${esc(t.login)}">${esc(t.name)}</option>`).join('');
  document.querySelectorAll('.teacherSelect').forEach(s => { const v = s.value; s.innerHTML = teacherOpts; s.value = v; });
  document.querySelectorAll('.groupSelect').forEach(s => {
    const v = s.value;
    s.innerHTML = groupsOf(db).map(g => `<option>${esc(g)}</option>`).join('');
    if (v) s.value = v;
  });
  renderGroups(teacherOpts);
  renderUsers();
}

function showNotice(html) {
  document.getElementById('notice').innerHTML = `<div class="card notice">${html}</div>`;
}

function credsHtml(u, password) {
  return `Логин: <b>${esc(u.login)}</b> &nbsp; Пароль: <b>${esc(password)}</b>
          <div class="meta">Передайте эти данные пользователю. Пароль больше не будет показан.</div>`;
}

// ---------- Группы ----------
function renderGroups(teacherOpts) {
  document.getElementById('groupList').innerHTML = db.groups
    .slice().sort((a, b) => a.name.localeCompare(b.name))
    .map(g => {
      const students = groupStudents(db, g.name);
      const lessons = db.schedule.filter(l => l.group === g.name).length;
      const hwIds = new Set(hwOfGroup(db, g.name).map(h => h.id));
      const waiting = db.submissions.filter(s => hwIds.has(s.hwId) && !s.grade).length;
      return `
        <div class="card">
          <div class="hw-head">
            <div><b style="font-size:18px">Группа ${esc(g.name)}</b>
              ${g.teacher ? '' : '<span class="badge live">Нет мастера</span>'}</div>
            <button class="danger small" data-del-group="${esc(g.name)}">Удалить</button>
          </div>
          <div class="group-row">
            <label>Мастер:
              <select data-group-teacher="${esc(g.name)}">${teacherOpts}</select>
            </label>
            <span class="meta">Учеников: <b>${students.length}</b> · уроков в неделю: <b>${lessons}</b> ·
              заданий: <b>${hwIds.size}</b> · ждут проверки: <b>${waiting}</b></span>
          </div>
          <div class="meta">${students.map(s => esc(s.name)).join(', ') || 'Учеников пока нет'}</div>
        </div>`;
    }).join('') || '<div class="empty">Групп пока нет</div>';

  db.groups.forEach(g => {
    const sel = document.querySelector(`[data-group-teacher="${CSS.escape(g.name)}"]`);
    if (sel) sel.value = g.teacher || '';
  });

  document.querySelectorAll('[data-group-teacher]').forEach(sel => sel.onchange = () => {
    db = loadDb();
    findGroup(db, sel.dataset.groupTeacher).teacher = sel.value;
    saveDb(db);
    refresh();
  });

  document.querySelectorAll('[data-del-group]').forEach(b => b.onclick = () => {
    const name = b.dataset.delGroup;
    if (groupStudents(db, name).length) return alert('В группе есть ученики. Сначала переведите их в другую группу или удалите.');
    if (!confirm(`Удалить группу ${name} вместе с её уроками и заданиями?`)) return;
    db = loadDb();
    const hwIds = new Set(hwOfGroup(db, name).map(h => h.id));
    db.groups = db.groups.filter(g => g.name !== name);
    db.schedule = db.schedule.filter(l => l.group !== name);
    db.homework = db.homework.filter(h => h.group !== name);
    db.submissions = db.submissions.filter(s => !hwIds.has(s.hwId));
    saveDb(db);
    refresh();
  });
}

document.getElementById('groupForm').onsubmit = (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const name = f.name.trim().toUpperCase();
  db = loadDb();
  if (findGroup(db, name)) return alert('Такая группа уже есть');
  db.groups.push({ name, teacher: f.teacher });
  saveDb(db);
  e.target.reset();
  refresh();
};

// ---------- Создание аккаунта ----------
const roleSelect = document.getElementById('roleSelect');
roleSelect.onchange = () => {
  document.getElementById('groupField').style.display = roleSelect.value === 'student' ? '' : 'none';
};

document.getElementById('userForm').onsubmit = (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  db = loadDb();

  const login = (f.login.trim() || genLogin(db, f.name)).toLowerCase();
  if (!/^[a-z0-9._-]+$/.test(login)) return alert('Логин: только латиница, цифры, точка, дефис');
  if (findUser(db, login)) return alert('Такой логин уже занят');
  if (f.role === 'student' && !f.group) return alert('Сначала создайте группу на вкладке «Группы»');

  const password = f.password.trim() || genPassword();
  const u = { login, password, name: f.name.trim(), role: f.role, blocked: false };
  if (f.role === 'student') u.group = f.group;
  db.users.push(u);
  saveDb(db);

  const extra = u.group ? ` · группа ${esc(u.group)}, мастер: ${esc(teacherName(db, groupTeacher(db, u.group)))}` : '';
  showNotice(`✅ Создан аккаунт: ${esc(u.name)} (${ROLES[u.role]})${extra}<br>${credsHtml(u, password)}`);
  e.target.name.value = e.target.login.value = e.target.password.value = '';
  refresh();
};

// ---------- Список пользователей ----------
function renderUsers() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  const role = document.getElementById('roleFilter').value;
  const order = { admin: 0, teacher: 1, student: 2 };
  const groupCell = u => u.role === 'student' ? (u.group || '—')
    : u.role === 'teacher' ? (teacherGroups(db, u.login).join(', ') || 'нет групп') : '—';

  const list = db.users
    .filter(u => !role || u.role === role)
    .filter(u => !q || [u.name, u.login, groupCell(u)].some(v => (v || '').toLowerCase().includes(q)))
    .sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name));

  const groupOpts = groupsOf(db).map(g => `<option>${esc(g)}</option>`).join('');

  document.getElementById('userCount').textContent = `(${db.users.length})`;
  document.getElementById('userTable').innerHTML = list.map(u => {
    const self = u.login === user.login;
    const group = u.role === 'student'
      ? `<select class="small-select" data-move="${esc(u.login)}">${groupOpts}</select>`
      : esc(groupCell(u));
    return `
      <tr class="${u.blocked ? 'blocked' : ''}">
        <td>${esc(u.name)}</td>
        <td><code>${esc(u.login)}</code></td>
        <td>${ROLES[u.role]}</td>
        <td>${group}</td>
        <td>${u.blocked ? '<span class="badge live">Заблокирован</span>' : '<span class="badge done">Активен</span>'}</td>
        <td class="actions">
          <button class="secondary small" data-reset="${esc(u.login)}">Новый пароль</button>
          ${self ? '' : `
            <button class="secondary small" data-block="${esc(u.login)}">${u.blocked ? 'Разблокировать' : 'Заблокировать'}</button>
            <button class="danger small" data-delete="${esc(u.login)}">Удалить</button>`}
        </td>
      </tr>`;
  }).join('') || '<tr><td colspan="6" class="empty">Никого не найдено</td></tr>';

  document.querySelectorAll('[data-move]').forEach(sel => {
    sel.value = findUser(db, sel.dataset.move).group;
    sel.onchange = () => {
      db = loadDb();
      findUser(db, sel.dataset.move).group = sel.value;
      saveDb(db);
      refresh();
    };
  });

  document.querySelectorAll('[data-reset]').forEach(b => b.onclick = () => {
    db = loadDb();
    const u = findUser(db, b.dataset.reset);
    const password = genPassword();
    u.password = password;
    saveDb(db);
    showNotice(`🔑 Новый пароль для ${esc(u.name)}<br>${credsHtml(u, password)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.querySelectorAll('[data-block]').forEach(b => b.onclick = () => {
    db = loadDb();
    const u = findUser(db, b.dataset.block);
    u.blocked = !u.blocked;
    saveDb(db);
    refresh();
  });

  document.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => {
    const u = findUser(db, b.dataset.delete);
    const groups = u.role === 'teacher' ? teacherGroups(db, u.login) : [];
    const warn = groups.length ? ` Группы ${groups.join(', ')} останутся без мастера.` : '';
    if (!confirm(`Удалить аккаунт «${u.name}»?${warn}`)) return;
    db = loadDb();
    db.users = db.users.filter(x => x.login !== u.login);
    db.submissions = db.submissions.filter(s => s.student !== u.login);
    db.groups.forEach(g => { if (g.teacher === u.login) g.teacher = ''; });
    saveDb(db);
    refresh();
  });
}

document.getElementById('search').oninput = renderUsers;
document.getElementById('roleFilter').onchange = renderUsers;

// ---------- Массовая загрузка ----------
document.getElementById('csvFile').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  let text = await file.text();
  // Excel в Windows часто сохраняет CSV в кодировке windows-1251
  if (text.includes('�')) text = new TextDecoder('windows-1251').decode(await file.arrayBuffer());
  document.getElementById('csvText').value = text.replace(/^﻿/, '');
};

document.getElementById('importBtn').onclick = () => {
  const lines = document.getElementById('csvText').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return alert('Список пустой');

  db = loadDb();
  const created = [], errors = [], newGroups = [];
  lines.forEach((line, i) => {
    const [name, rawGroup] = line.split(/[;\t,]/).map(s => (s || '').trim().replace(/^"|"$/g, ''));
    if (i === 0 && /фио|имя/i.test(name)) return; // строка-заголовок
    if (!name || !rawGroup) { errors.push(`Строка ${i + 1}: нужно «ФИО;Группа» — «${line}»`); return; }
    const group = rawGroup.toUpperCase();
    if (!findGroup(db, group)) { ensureGroup(db, group); newGroups.push(group); }
    const login = genLogin(db, name);
    const password = genPassword();
    db.users.push({ login, password, name, role: 'student', group, blocked: false });
    created.push({ name, group, login, password });
  });
  saveDb(db);
  refresh();

  const csv = 'ФИО;Группа;Логин;Пароль\n' +
    created.map(c => [c.name, c.group, c.login, c.password].join(';')).join('\n');

  document.getElementById('importResult').innerHTML = `
    <div class="card notice">
      ✅ Создано аккаунтов: <b>${created.length}</b>
      ${newGroups.length ? `<div>Новые группы: <b>${newGroups.map(esc).join(', ')}</b> — закрепите за ними мастера на вкладке «Группы».</div>` : ''}
      ${errors.length ? `<div class="error">${errors.map(esc).join('<br>')}</div>` : ''}
      ${created.length ? '<div style="margin-top:10px"><button id="downloadCsv">Скачать логины и пароли (CSV)</button></div>' : ''}
    </div>
    ${created.length ? `<div class="card table-wrap"><table>
      <thead><tr><th>ФИО</th><th>Группа</th><th>Логин</th><th>Пароль</th></tr></thead>
      <tbody>${created.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.group)}</td>
        <td><code>${esc(c.login)}</code></td><td><code>${esc(c.password)}</code></td></tr>`).join('')}</tbody>
    </table></div>` : ''}`;

  const dl = document.getElementById('downloadCsv');
  if (dl) dl.onclick = () => downloadFile('logins.csv', csv);
  document.getElementById('csvText').value = '';
};

// ---------- Настройки ----------
document.getElementById('resetBtn').onclick = () => {
  if (!confirm('Удалить все изменения и вернуть демо-данные?')) return;
  saveDb(seedDb());
  localStorage.setItem('currentUser', 'admin');
  location.reload();
};

refresh();
