// Кабинет ученика
let { db, user } = requireRole('student');
const today = todayNum();

const myLessons = () => sortLessons(db.schedule.filter(l => l.group === user.group));
// Мастер группы: ведёт уроки и проверяет домашние задания
const master = () => teacherName(db, groupTeacher(db, user.group));

// ---------- Расписание ----------
function renderSchedule() {
  const lessons = myLessons();
  const info = `<div class="card master-card">Группа <b>${esc(user.group)}</b> · ваш мастер: <b>${esc(master())}</b></div>`;
  if (!lessons.length) {
    document.getElementById('scheduleList').innerHTML = info + '<div class="empty">Уроков пока нет</div>';
    return;
  }
  let html = info;
  for (let d = 1; d <= 7; d++) {
    const day = lessons.filter(l => l.day === d);
    if (!day.length) continue;
    html += `<div class="day ${d === today ? 'today' : ''}"><h3>${DAYS[d]}</h3>`;
    day.forEach(l => {
      html += `
        <div class="card lesson-row">
          <div class="time">${esc(l.start)}–${esc(l.end)}</div>
          <div>
            <div>${esc(l.subject)}</div>
            <div class="teacher">${esc(master())}</div>
          </div>
        </div>`;
    });
    html += '</div>';
  }
  document.getElementById('scheduleList').innerHTML = html;
}

// ---------- Видеоуроки ----------
function lessonStatus(l) {
  if (l.day !== today) return { cls: 'soon', text: DAYS[l.day] };
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  if (now >= toMinutes(l.start) - 10 && now <= toMinutes(l.end)) return { cls: 'live', text: 'Идёт сейчас' };
  if (now < toMinutes(l.start)) return { cls: 'soon', text: 'Сегодня' };
  return { cls: 'done', text: 'Завершён' };
}

function renderVideo() {
  // Сначала сегодняшние уроки, потом следующие дни недели
  const sorted = myLessons().sort((a, b) =>
    ((a.day - today + 7) % 7) - ((b.day - today + 7) % 7) || toMinutes(a.start) - toMinutes(b.start));

  document.getElementById('videoList').innerHTML = sorted.map(l => {
    const st = lessonStatus(l);
    return `
      <div class="card video-card">
        <div>
          <div><b>${esc(l.subject)}</b><span class="badge ${st.cls}">${st.text}</span></div>
          <div class="meta">${esc(l.start)}–${esc(l.end)} · ${esc(master())}</div>
        </div>
        <button data-url="${esc(roomUrl(l))}" ${st.cls === 'done' ? 'disabled' : ''}>Подключиться</button>
      </div>`;
  }).join('') || '<div class="empty">Уроков пока нет</div>';

  document.querySelectorAll('#videoList button[data-url]').forEach(b => {
    b.onclick = () => window.open(b.dataset.url, '_blank', 'noopener');
  });
}

// ---------- Домашние задания ----------
function mySubmission(hwId) {
  return db.submissions.find(s => s.hwId === hwId && s.student === user.login);
}

function renderHomework() {
  const list = db.homework
    .filter(h => h.group === user.group)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));

  document.getElementById('homeworkList').innerHTML = list.map(hw => {
    const s = mySubmission(hw.id);
    let badge = '<span class="badge todo">Не сдано</span>';
    if (s && s.grade) badge = `<span class="badge done">Оценка: ${esc(s.grade)}</span>`;
    else if (s) badge = '<span class="badge soon">На проверке</span>';

    let body;
    if (s) {
      body = `
        <div class="hw-deadline">Ваш ответ (сдано ${fmtDateTime(s.at)}):</div>
        <div class="hw-answer">${esc(s.text)}</div>
        ${s.comment ? `<div class="hw-deadline" style="margin-top:10px">Комментарий мастера:</div>
                       <div class="hw-answer teacher-comment">${esc(s.comment)}</div>` : ''}
        ${s.grade ? '' : `<div class="hw-actions" style="margin-top:10px">
           <button class="secondary" data-edit="${hw.id}">Изменить ответ</button></div>`}`;
    } else {
      body = `
        <div class="hw-form">
          <textarea id="ans_${hw.id}" placeholder="Напишите ответ…"></textarea>
          <div class="hw-actions"><button data-submit="${hw.id}">Отправить</button></div>
        </div>`;
    }
    return `
      <div class="card">
        <div class="hw-head">
          <div><b>${esc(hw.subject)}:</b> ${esc(hw.title)} ${badge}</div>
          <div class="hw-deadline">до ${fmtDate(hw.deadline)}</div>
        </div>
        <div class="hw-desc">${esc(hw.description)}</div>
        <div class="hw-deadline" style="margin-bottom:8px">Мастер: ${esc(master())} · проверит вашу работу</div>
        ${body}
      </div>`;
  }).join('') || '<div class="empty">Заданий пока нет</div>';

  document.querySelectorAll('[data-submit]').forEach(b => b.onclick = () => submitHw(b.dataset.submit));
  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editHw(b.dataset.edit));
}

function submitHw(id) {
  const text = document.getElementById('ans_' + id).value.trim();
  if (!text) return alert('Ответ пустой');
  db = loadDb();
  db.submissions = db.submissions.filter(s => !(s.hwId === id && s.student === user.login));
  db.submissions.push({ id: uid(), hwId: id, student: user.login, text, at: Date.now(), grade: '', comment: '' });
  saveDb(db);
  renderHomework();
}

function editHw(id) {
  const old = mySubmission(id).text;
  db = loadDb();
  db.submissions = db.submissions.filter(s => !(s.hwId === id && s.student === user.login));
  saveDb(db);
  renderHomework();
  document.getElementById('ans_' + id).value = old;
}

renderSchedule();
renderVideo();
renderHomework();
