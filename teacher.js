// Кабинет мастера: видит свои группы, их учеников, уроки и задания,
// проверяет всё, что сдают ученики его групп
let { db, user } = requireRole('teacher');
let myGroups = [];

function refresh() {
  db = loadDb();
  myGroups = teacherGroups(db, user.login);
  document.getElementById('userName').textContent =
    `${user.name} · Мастер` + (myGroups.length ? ` · ${myGroups.join(', ')}` : '');
  document.getElementById('noGroups').hidden = myGroups.length > 0;

  document.querySelectorAll('.groupSelect').forEach(sel => {
    const keep = sel.value;
    sel.innerHTML = myGroups.map(g => `<option ${g === keep ? 'selected' : ''}>${esc(g)}</option>`).join('');
    sel.disabled = !myGroups.length;
  });
  const subjects = new Set([...db.schedule, ...db.homework].map(x => x.subject));
  document.getElementById('subjectsList').innerHTML =
    [...subjects].sort().map(s => `<option value="${esc(s)}">`).join('');

  renderReview();
  renderJournal();
  renderLessons();
  renderHomework();
}

document.getElementById('daySelect').innerHTML =
  DAYS.slice(1).map((d, i) => `<option value="${i + 1}">${d}</option>`).join('');

// ---------- Проверка ----------
function renderReview() {
  const hwMap = new Map(db.homework.filter(h => myGroups.includes(h.group)).map(h => [h.id, h]));
  const all = db.submissions.filter(s => hwMap.has(s.hwId));
  const unchecked = all.filter(s => !s.grade);
  document.getElementById('reviewCount').textContent = unchecked.length || '';

  const onlyNew = document.getElementById('onlyNew').checked;
  const list = (onlyNew ? unchecked : all).sort((a, b) => a.at - b.at);

  document.getElementById('reviewList').innerHTML = list.map(s => {
    const hw = hwMap.get(s.hwId);
    const st = findUser(db, s.student);
    return `
      <div class="card">
        <div class="hw-head">
          <div><b>${esc(st?.name || s.student)}</b> <span class="badge soon">${esc(hw.group)}</span>
            ${s.grade ? `<span class="badge done">Оценка: ${esc(s.grade)}</span>` : '<span class="badge todo">Ждёт проверки</span>'}</div>
          <div class="hw-deadline">сдано ${fmtDateTime(s.at)}</div>
        </div>
        <div class="hw-desc"><b>${esc(hw.subject)}:</b> ${esc(hw.title)}</div>
        <div class="hw-answer">${esc(s.text)}</div>
        <div class="grade-form">
          <select id="grade_${s.id}">
            <option value="">Оценка…</option>
            ${['5', '4', '3', '2', 'Зачёт', 'Незачёт'].map(g =>
              `<option ${s.grade === g ? 'selected' : ''}>${g}</option>`).join('')}
          </select>
          <input id="comment_${s.id}" placeholder="Комментарий ученику" value="${esc(s.comment)}">
          <button data-grade="${s.id}">${s.grade ? 'Изменить' : 'Поставить оценку'}</button>
        </div>
      </div>`;
  }).join('') || `<div class="empty">${onlyNew ? 'Все работы проверены 👍' : 'Пока никто не сдал работы'}</div>`;

  document.querySelectorAll('[data-grade]').forEach(b => b.onclick = () => {
    const id = b.dataset.grade;
    const grade = document.getElementById('grade_' + id).value;
    if (!grade) return alert('Выберите оценку');
    db = loadDb();
    const s = db.submissions.find(x => x.id === id);
    s.grade = grade;
    s.comment = document.getElementById('comment_' + id).value.trim();
    s.checkedAt = Date.now();
    s.checkedBy = user.login;
    saveDb(db);
    refresh();
  });
}

document.getElementById('onlyNew').onchange = renderReview;

// ---------- Журнал: ученики × задания ----------
function cell(s) {
  if (!s) return '<span class="j-none">—</span>';
  if (!s.grade) return '<span class="badge todo">сдано</span>';
  return `<b class="j-grade">${esc(s.grade)}</b>`;
}

function renderJournal() {
  document.getElementById('journalList').innerHTML = myGroups.map(g => {
    const students = groupStudents(db, g);
    const hws = hwOfGroup(db, g);
    const head = hws.map(h => `<th title="${esc(h.title)}">${esc(h.title)}<div class="meta">до ${fmtDate(h.deadline)}</div></th>`).join('');
    const rows = students.map(st => `
      <tr><td><b>${esc(st.name)}</b></td>
        ${hws.map(h => `<td>${cell(submissionOf(db, h.id, st.login))}</td>`).join('')}</tr>`).join('');
    return `
      <h3 class="group-title">Группа ${esc(g)} <span class="muted">· учеников: ${students.length}</span></h3>
      <div class="card table-wrap"><table>
        <thead><tr><th>Ученик</th>${head}</tr></thead>
        <tbody>${rows || `<tr><td colspan="${hws.length + 1}" class="empty">В группе пока нет учеников</td></tr>`}</tbody>
      </table></div>`;
  }).join('') || '<div class="empty">Нет закреплённых групп</div>';
}

// ---------- Уроки ----------
function renderLessons() {
  const list = sortLessons(db.schedule.filter(l => myGroups.includes(l.group)));
  document.getElementById('lessonList').innerHTML = list.map(l => `
    <div class="card row">
      <div>
        <b>${DAYS[l.day]}, ${esc(l.start)}–${esc(l.end)}</b> · ${esc(l.subject)}
        <span class="badge soon">${esc(l.group)}</span>
        <div class="meta"><a href="${esc(roomUrl(l))}" target="_blank" rel="noopener">Ссылка на видеоурок</a></div>
      </div>
      <button class="danger small" data-del-lesson="${l.id}">Удалить</button>
    </div>`).join('') || '<div class="empty">Уроков пока нет</div>';

  document.querySelectorAll('[data-del-lesson]').forEach(b => b.onclick = () => {
    if (!confirm('Удалить урок из расписания?')) return;
    db = loadDb();
    db.schedule = db.schedule.filter(l => l.id !== b.dataset.delLesson);
    saveDb(db);
    refresh();
  });
}

document.getElementById('lessonForm').onsubmit = (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (!myGroups.includes(f.group)) return alert('Выберите свою группу');
  if (f.start >= f.end) return alert('Время окончания должно быть позже начала');
  db = loadDb();
  db.schedule.push({
    id: uid(), group: f.group, day: Number(f.day), start: f.start, end: f.end,
    subject: f.subject.trim(), videoUrl: f.videoUrl.trim(), createdBy: user.login,
  });
  saveDb(db);
  e.target.subject.value = '';
  e.target.videoUrl.value = '';
  refresh();
};

// ---------- Домашние задания ----------
function renderHomework() {
  const list = db.homework.filter(h => myGroups.includes(h.group))
    .sort((a, b) => b.deadline.localeCompare(a.deadline));

  document.getElementById('hwList').innerHTML = list.map(hw => {
    const total = groupStudents(db, hw.group).length;
    const subs = db.submissions.filter(s => s.hwId === hw.id);
    const checked = subs.filter(s => s.grade).length;
    return `
      <div class="card row">
        <div>
          <b>${esc(hw.subject)}:</b> ${esc(hw.title)} <span class="badge soon">${esc(hw.group)}</span>
          <div class="meta">до ${fmtDate(hw.deadline)} · сдали ${subs.length} из ${total} · проверено ${checked}</div>
        </div>
        <button class="danger small" data-del-hw="${hw.id}">Удалить</button>
      </div>`;
  }).join('') || '<div class="empty">Заданий пока нет</div>';

  document.querySelectorAll('[data-del-hw]').forEach(b => b.onclick = () => {
    if (!confirm('Удалить задание вместе со всеми ответами учеников?')) return;
    db = loadDb();
    db.homework = db.homework.filter(h => h.id !== b.dataset.delHw);
    db.submissions = db.submissions.filter(s => s.hwId !== b.dataset.delHw);
    saveDb(db);
    refresh();
  });
}

document.getElementById('hwForm').onsubmit = (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (!myGroups.includes(f.group)) return alert('Выберите свою группу');
  db = loadDb();
  db.homework.push({
    id: uid(), group: f.group, subject: f.subject.trim(), createdBy: user.login,
    title: f.title.trim(), description: f.description.trim(), deadline: f.deadline,
  });
  saveDb(db);
  e.target.reset();
  refresh();
};

refresh();
