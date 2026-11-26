// Кабинет преподавателя: назначает уроки, выдаёт и проверяет домашние задания
let { db, user } = requireRole('teacher');

function refresh() {
  db = loadDb();
  renderLists();
  renderLessons();
  renderHomework();
  renderReview();
}

function renderLists() {
  document.getElementById('groupsList').innerHTML =
    groupsOf(db).map(g => `<option value="${esc(g)}">`).join('');
  const subjects = new Set([...db.schedule, ...db.homework].map(x => x.subject));
  document.getElementById('subjectsList').innerHTML =
    [...subjects].sort().map(s => `<option value="${esc(s)}">`).join('');
}

document.getElementById('daySelect').innerHTML =
  DAYS.slice(1).map((d, i) => `<option value="${i + 1}">${d}</option>`).join('');

// ---------- Уроки ----------
function renderLessons() {
  const mine = sortLessons(db.schedule.filter(l => l.teacher === user.login));
  document.getElementById('lessonList').innerHTML = mine.map(l => `
    <div class="card row">
      <div>
        <b>${DAYS[l.day]}, ${esc(l.start)}–${esc(l.end)}</b> · ${esc(l.subject)}
        <span class="badge soon">${esc(l.group)}</span>
        <div class="meta"><a href="${esc(roomUrl(l))}" target="_blank" rel="noopener">Ссылка на видеоурок</a></div>
      </div>
      <button class="danger small" data-del-lesson="${l.id}">Удалить</button>
    </div>`).join('') || '<div class="empty">Вы ещё не назначили ни одного урока</div>';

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
  if (f.start >= f.end) return alert('Время окончания должно быть позже начала');
  db = loadDb();
  db.schedule.push({
    id: uid(), group: f.group.trim(), day: Number(f.day), start: f.start, end: f.end,
    subject: f.subject.trim(), teacher: user.login, videoUrl: f.videoUrl.trim(),
  });
  saveDb(db);
  e.target.subject.value = '';
  e.target.videoUrl.value = '';
  refresh();
};

// ---------- Домашние задания ----------
function renderHomework() {
  const mine = db.homework.filter(h => h.teacher === user.login)
    .sort((a, b) => b.deadline.localeCompare(a.deadline));

  document.getElementById('hwList').innerHTML = mine.map(hw => {
    const total = db.users.filter(u => u.role === 'student' && u.group === hw.group).length;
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
  }).join('') || '<div class="empty">Вы ещё не выдали ни одного задания</div>';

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
  db = loadDb();
  db.homework.push({
    id: uid(), group: f.group.trim(), subject: f.subject.trim(), teacher: user.login,
    title: f.title.trim(), description: f.description.trim(), deadline: f.deadline,
  });
  saveDb(db);
  e.target.reset();
  refresh();
};

// ---------- Проверка ----------
function renderReview() {
  const myHw = new Map(db.homework.filter(h => h.teacher === user.login).map(h => [h.id, h]));
  const all = db.submissions.filter(s => myHw.has(s.hwId));
  const unchecked = all.filter(s => !s.grade);
  document.getElementById('reviewCount').textContent = unchecked.length || '';

  const onlyNew = document.getElementById('onlyNew').checked;
  const list = (onlyNew ? unchecked : all).sort((a, b) => a.at - b.at);

  document.getElementById('reviewList').innerHTML = list.map(s => {
    const hw = myHw.get(s.hwId);
    const st = findUser(db, s.student);
    return `
      <div class="card">
        <div class="hw-head">
          <div><b>${esc(st?.name || s.student)}</b> <span class="badge soon">${esc(hw.group)}</span>
            ${s.grade ? `<span class="badge done">Оценка: ${esc(s.grade)}</span>` : '<span class="badge todo">Не проверено</span>'}</div>
          <div class="hw-deadline">${fmtDateTime(s.at)}</div>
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
          <button data-grade="${s.id}">Сохранить</button>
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
    saveDb(db);
    refresh();
  });
}

document.getElementById('onlyNew').onchange = renderReview;

refresh();
