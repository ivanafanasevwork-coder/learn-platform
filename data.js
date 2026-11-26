// Начальные (демо) данные. Загружаются в базу браузера при первом запуске.
// Чтобы применить изменения этого файла заново — нажмите «Сбросить демо-данные» в админ-панели.

// Видеоуроки: если у урока не указана своя ссылка, создаётся комната Jitsi Meet.
const VIDEO_ROOM_PREFIX = 'https://meet.jit.si/learn-platform-demo-';

const SEED = {
  // role: admin — выдаёт доступы, teacher — ведёт уроки и проверяет ДЗ, student — ученик
  users: [
    { login: 'admin',   password: 'admin123', name: 'Администратор',     role: 'admin' },

    { login: 'elena',   password: '12345', name: 'Елена Сергеевна',   role: 'teacher' },
    { login: 'viktor',  password: '12345', name: 'Виктор Николаевич', role: 'teacher' },
    { login: 'aleksey', password: '12345', name: 'Алексей Павлович',  role: 'teacher' },
    { login: 'tatiana', password: '12345', name: 'Татьяна Ивановна',  role: 'teacher' },
    { login: 'roman',   password: '12345', name: 'Роман Евгеньевич',  role: 'teacher' },
    { login: 'gennady', password: '12345', name: 'Геннадий Петрович', role: 'teacher' },
    { login: 'sergey',  password: '12345', name: 'Сергей Андреевич',  role: 'teacher' },
    { login: 'olga',    password: '12345', name: 'Ольга Викторовна',  role: 'teacher' },

    { login: 'student', password: '12345',  name: 'Иван Петров',    role: 'student', group: 'РС-1' },
    { login: 'anna',    password: 'qwerty', name: 'Анна Смирнова',  role: 'student', group: 'РС-1' },
    { login: 'pavel',   password: '12345',  name: 'Павел Кузнецов', role: 'student', group: 'РС-2' },
  ],

  // day: 1 = понедельник ... 7 = воскресенье
  schedule: [
    { group: 'РС-1', day: 1, start: '10:00', end: '11:30', subject: 'Парикмахер',                  teacher: 'elena' },
    { group: 'РС-1', day: 1, start: '12:00', end: '13:30', subject: 'Сварщик',                     teacher: 'viktor' },
    { group: 'РС-1', day: 2, start: '10:00', end: '11:30', subject: 'Электромонтажник',            teacher: 'aleksey' },
    { group: 'РС-1', day: 2, start: '12:00', end: '13:30', subject: 'Повар',                       teacher: 'tatiana' },
    { group: 'РС-1', day: 3, start: '10:00', end: '11:30', subject: 'Сварщик',                     teacher: 'viktor' },
    { group: 'РС-1', day: 3, start: '12:00', end: '13:30', subject: 'Автослесарь',                 teacher: 'roman' },
    { group: 'РС-1', day: 4, start: '10:00', end: '11:30', subject: 'Парикмахер',                  teacher: 'elena' },
    { group: 'РС-1', day: 4, start: '12:00', end: '13:30', subject: 'Сантехник',                   teacher: 'gennady' },
    { group: 'РС-1', day: 5, start: '10:00', end: '11:30', subject: 'Плиточник-отделочник',        teacher: 'sergey' },
    { group: 'РС-1', day: 5, start: '12:00', end: '13:30', subject: 'Охрана труда и безопасность', teacher: 'olga' },
    { group: 'РС-1', day: 6, start: '10:00', end: '12:00', subject: 'Практикум в мастерской',      teacher: 'viktor' },
    { group: 'РС-2', day: 2, start: '14:00', end: '15:30', subject: 'Сварщик',                     teacher: 'viktor' },
    { group: 'РС-2', day: 4, start: '14:00', end: '15:30', subject: 'Электромонтажник',            teacher: 'aleksey' },
  ],

  homework: [
    {
      group: 'РС-1', subject: 'Парикмахер', teacher: 'elena', deadline: '2026-11-25',
      title: 'Классическая мужская стрижка',
      description: 'Опишите по шагам технику стрижки «бокс»: инструменты, зоны, порядок работы. Укажите, как сделать плавный переход.',
    },
    {
      group: 'РС-1', subject: 'Сварщик', teacher: 'viktor', deadline: '2026-11-26',
      title: 'Виды сварных швов',
      description: 'Перечислите основные виды сварных швов по положению в пространстве и объясните, чем потолочный шов сложнее нижнего.',
    },
    {
      group: 'РС-1', subject: 'Электромонтажник', teacher: 'aleksey', deadline: '2026-11-27',
      title: 'Подключение розетки',
      description: 'Опишите порядок безопасной замены розетки: отключение, проверка отсутствия напряжения, подключение фазы, нуля и заземления.',
    },
    {
      group: 'РС-1', subject: 'Охрана труда и безопасность', teacher: 'olga', deadline: '2026-11-28',
      title: 'Средства индивидуальной защиты',
      description: 'Какие СИЗ обязательны при сварочных работах и почему? Назовите не менее пяти.',
    },
  ],

  submissions: [],
};
