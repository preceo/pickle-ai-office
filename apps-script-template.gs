/**
 * 헤니 AI 오피스 v2.0 — Google Apps Script 백엔드 (공개 템플릿)
 * ------------------------------------------------------------------
 * 이 파일은 공개 저장소(preceo/pickle-ai-office)에 올라가는 "빈 템플릿"입니다.
 * 실제 시트 ID와 비밀번호는 아래 두 상수에 직접 채워 넣으세요.
 *   var SHEET_ID = '여기에_시트ID';
 *   var PASSCODE = '여기에_비밀번호';
 *
 * 설치 (처음 한 번만)
 * 1) https://script.google.com → 새 프로젝트
 * 2) 코드 편집기의 Code.gs 내용을 모두 지우고 이 파일 전체를 붙여넣기
 * 3) 위 두 상수를 실제 값으로 바꾸기 (비밀번호는 아무거나 길게)
 * 4) [배포] → [새 배포] → 유형: 웹 앱
 *      - 설명: 헤니 AI 오피스
 *      - 다음 사용자로 실행: 나
 *      - 액세스 권한이 있는 사용자: 모든 사용자   ← 이게 "모든 사용자"여야 앱에서 부를 수 있습니다
 *    → [배포] → 나온 "웹 앱 URL"(.../exec)을 복사
 * 5) 오피스 앱 → ⚙️ 설정 → 실시간 연동에 URL + 비밀번호 입력 → [연결 테스트]
 *
 * 동작
 *   GET  ?action=ping&passcode=...            연결 확인
 *   GET  ?action=calendar&passcode=...        오늘부터 7일간 캘린더 일정
 *   GET  ?action=tasks&passcode=...           Pickle Desk 작업함 최근 20건
 *   GET  ?action=add_task&passcode=...&task=  작업함에 pending 행 추가
 *   POST (text/plain 로 JSON 본문)            위 action 모두 동일하게 지원
 *
 * 참고: 브라우저에서 POST application/json 을 보내면 preflight(OPTIONS)가 막혀
 *       CORS 오류가 납니다. 그래서 오피스 앱은 text/plain POST 를 먼저 시도하고
 *       실패하면 GET 으로 다시 부릅니다. 이 스크립트는 둘 다 받습니다.
 */

/* ===================== 설정 ===================== */
var SHEET_ID   = '여기에_시트ID';        // Pickle Desk 작업함 스프레드시트 ID
var PASSCODE   = '여기에_비밀번호';      // 앱에 입력할 접속 비밀번호
var TASKS_TAB  = 'Tasks';                // 작업함 탭 이름
var OFFICE_TAG = 'office';               // 오피스에서 등록한 작업의 Category 값
var MAX_DAYS   = 7;                      // 캘린더 조회 일수

/* ===================== 라우팅 ===================== */
function doGet(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  return handle(p);
}

function doPost(e) {
  var p = {};
  try {
    if (e && e.postData && e.postData.contents) p = JSON.parse(e.postData.contents) || {};
  } catch (err) {
    p = {};
  }
  if (e && e.parameter) {
    for (var k in e.parameter) {
      if (p[k] === undefined) p[k] = e.parameter[k];
    }
  }
  return handle(p);
}

function handle(p) {
  var action = String(p.action || 'ping');
  try {
    if (String(p.passcode || '') !== PASSCODE) {
      return out({ ok: false, error: 'unauthorized' });
    }
    if (action === 'ping') {
      return out({ ok: true, time: now(), tz: tz(), version: '2.0' });
    }
    if (action === 'calendar') {
      return out({ ok: true, time: now(), events: readCalendar(Number(p.days || MAX_DAYS)) });
    }
    if (action === 'tasks') {
      return out({ ok: true, time: now(), tasks: readTasks(Number(p.limit || 20)) });
    }
    if (action === 'add_task') {
      return out(addTask(p));
    }
    return out({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return out({ ok: false, error: 'server_error', message: String(err) });
  }
}

function out(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ===================== 캘린더 ===================== */
function readCalendar(days) {
  var n = Math.max(1, Math.min(31, days || MAX_DAYS));
  var start = new Date();
  start.setHours(0, 0, 0, 0);
  var end = new Date(start.getTime());
  end.setDate(end.getDate() + n);

  var list = [];
  var cals = CalendarApp.getAllCalendars();
  for (var i = 0; i < cals.length; i++) {
    var cal = cals[i];
    var events = [];
    try {
      events = cal.getEvents(start, end);
    } catch (err) {
      continue; // 접근할 수 없는 캘린더는 건너뜁니다
    }
    var calName = '';
    try { calName = cal.getName(); } catch (err2) { calName = '캘린더'; }
    for (var j = 0; j < events.length && list.length < 300; j++) {
      var ev = events[j];
      var allDay = false;
      try { allDay = ev.isAllDayEvent(); } catch (err3) { allDay = false; }
      var row = {
        title: safeTitle(ev),
        allDay: allDay,
        calendar: calName,
        location: safeText(ev.getLocation())
      };
      if (allDay) {
        var sd = ev.getAllDayStartDate();
        var ed = ev.getAllDayEndDate(); // 종일 일정의 마지막 날(포함)
        row.startMs = sd.getTime();
        row.endMs = ed.getTime();
        row.startDate = fmtDate(sd);
        row.endDate = fmtDate(ed);
      } else {
        var st = ev.getStartTime();
        var en = ev.getEndTime();
        row.startMs = st.getTime();
        row.endMs = en.getTime();
        row.startDate = fmtDate(st);
        row.endDate = fmtDate(en);
      }
      list.push(row);
    }
  }

  list.sort(function (a, b) {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return a.startMs - b.startMs;
  });
  return list;
}

/* ===================== 작업함 ===================== */
/* Tasks 탭 열 구성: A Id | B Task | C Status | D Category | E Reply | F Result | G CreatedAt | H UpdatedAt */
function readTasks(limit) {
  var sh = sheet();
  var last = sh.getLastRow();
  if (last < 2) return [];

  var n = Math.max(1, Math.min(100, limit || 20));
  var startRow = Math.max(2, last - n + 1);
  var values = sh.getRange(startRow, 1, last - startRow + 1, 8).getValues();
  var tasks = [];

  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var task = String(r[1] || '').trim();
    if (!task) continue;
    tasks.push({
      row: startRow + i,
      id: String(r[0] || ''),
      task: task,
      status: String(r[2] || ''),
      category: String(r[3] || ''),
      reply: String(r[4] || ''),
      result: clip(String(r[5] || ''), 2000),
      createdAt: cellTime(r[6]),
      updatedAt: cellTime(r[7])
    });
  }
  tasks.reverse(); // 최신 행이 먼저
  return tasks;
}

function addTask(p) {
  var task = String(p.task || '').trim();
  if (!task) return { ok: false, error: 'empty_task' };
  if (task.length > 500) task = task.slice(0, 500);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy' };
  }
  try {
    var sh = sheet();
    var last = sh.getLastRow();
    var nextId = 1;
    if (last >= 2) {
      var ids = sh.getRange(2, 1, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        var num = Number(String(ids[i][0]).replace(/[^0-9]/g, ''));
        if (!isNaN(num) && num >= nextId) nextId = num + 1;
      }
    }
    var row = last + 1;
    sh.getRange(row, 1, 1, 7).setValues([[
      String(nextId), task, 'pending', OFFICE_TAG, '', '', now()
    ]]);
    SpreadsheetApp.flush();
    return { ok: true, id: String(nextId), row: row, time: now() };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

function sheet() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(TASKS_TAB);
  if (!sh) throw new Error('작업함 시트("' + TASKS_TAB + '")를 찾을 수 없습니다');
  return sh;
}

/* ===================== 도우미 ===================== */
function tz() {
  return Session.getScriptTimeZone();
}
function now() {
  return Utilities.formatDate(new Date(), tz(), 'yyyy-MM-dd HH:mm:ss');
}
function fmtDate(d) {
  return Utilities.formatDate(d, tz(), 'yyyy-MM-dd');
}
function cellTime(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, tz(), 'yyyy-MM-dd HH:mm:ss');
  return String(v);
}
function safeTitle(ev) {
  try { return String(ev.getTitle() || '(제목 없음)'); } catch (err) { return '(제목 없음)'; }
}
function safeText(v) {
  return v ? String(v) : '';
}
function clip(s, n) {
  return s.length > n ? s.slice(0, n) + ' …' : s;
}
