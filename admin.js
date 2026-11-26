// Админ-панель: выдача доступов, блокировка, сброс паролей, массовая загрузка
let { db, user } = requireRole('admin');

function refresh() {
  db = loadDb();
  document.getElementById('groupsList').innerHTML =
    groupsOf(db).map(g => `<option value="${esc(g)}">`).join('');
  renderUsers();
}

function showNotice(html) {
  document.getElementById('notice').innerHTML = `<div class="card notice">${html}</div>`;
}

function credsHtml(u, password) {
  return `Логин: <b>${esc(u.login)}</b> &nbsp; Пароль: <b>${esc(password)}</b>
          <div class="meta">Передайте эти данные пользователю. Пароль больше не будет показан.</div>`;
}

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
  if (f.role === 'student' && !f.group.trim()) return alert('Укажите группу ученика');

  const password = f.password.trim() || genPassword();
  const u = { login, password, name: f.name.trim(), role: f.role, blocked: false };
  if (f.role === 'student') u.group = f.group.trim();
  db.users.push(u);
  saveDb(db);

  showNotice(`✅ Создан аккаунт: ${esc(u.name)} (${ROLES[u.role]})<br>${credsHtml(u, password)}`);
  e.target.name.value = e.target.login.value = e.target.password.value = '';
  refresh();
};

// ---------- Список пользователей ----------
function renderUsers() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  const role = document.getElementById('roleFilter').value;
  const order = { admin: 0, teacher: 1, student: 2 };

  const list = db.users
    .filter(u => !role || u.role === role)
    .filter(u => !q || [u.name, u.login, u.group].some(v => (v || '').toLowerCase().includes(q)))
    .sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name));

  document.getElementById('userCount').textContent = `(${db.users.length})`;
  document.getElementById('userTable').innerHTML = list.map(u => {
    const self = u.login === user.login;
    return `
      <tr class="${u.blocked ? 'blocked' : ''}">
        <td>${esc(u.name)}</td>
        <td><code>${esc(u.login)}</code></td>
        <td>${ROLES[u.role]}</td>
        <td>${esc(u.group || '—')}</td>
        <td>${u.blocked ? '<span class="badge live">Заблокирован</span>' : '<span class="badge done">Активен</span>'}</td>
        <td class="actions">
          <button class="secondary small" data-reset="${esc(u.login)}">Новый пароль</button>
          ${self ? '' : `
            <button class="secondary small" data-block="${esc(u.login)}">${u.blocked ? 'Разблокировать' : 'Заблокировать'}</button>
            <button class="danger small" data-delete="${esc(u.login)}">Удалить</button>`}
        </td>
      </tr>`;
  }).join('') || '<tr><td colspan="6" class="empty">Никого не найдено</td></tr>';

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
    if (!confirm(`Удалить аккаунт «${u.name}»? Его ответы на задания тоже удалятся.`)) return;
    db = loadDb();
    db.users = db.users.filter(x => x.login !== u.login);
    db.submissions = db.submissions.filter(s => s.student !== u.login);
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
  const created = [], errors = [];
  lines.forEach((line, i) => {
    const [name, group] = line.split(/[;\t,]/).map(s => (s || '').trim().replace(/^"|"$/g, ''));
    if (i === 0 && /фио|имя/i.test(name)) return; // строка-заголовок
    if (!name || !group) { errors.push(`Строка ${i + 1}: нужно «ФИО;Группа» — «${line}»`); return; }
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
