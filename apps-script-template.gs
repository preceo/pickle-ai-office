/**
 * 헤니 AI 오피스 v3.0 — Google Apps Script 백엔드 (공개 템플릿)
 * ------------------------------------------------------------------
 * 이 파일은 공개 저장소(preceo/pickle-ai-office)에 올라가는 "빈 템플릿"입니다.
 * 실제 시트 ID·비밀번호·노션 토큰은 아래 상수에 직접 채워 넣으세요.
 *   var SHEET_ID       = '여기에_시트ID';
 *   var PASSCODE       = '여기에_비밀번호';
 *   var NOTION_TOKEN   = '';                    // 선택 (노션 매뉴얼 연동)
 *   var NOTION_PAGE_ID = '여기에_노션_페이지ID';  // 선택
 *
 * 설치 (처음 한 번만)
 * 1) https://script.google.com → 새 프로젝트
 * 2) 코드 편집기의 Code.gs 내용을 모두 지우고 이 파일 전체를 붙여넣기
 * 3) 위 상수를 실제 값으로 바꾸기 (비밀번호는 아무거나 길게)
 * 4) [배포] → [새 배포] → 유형: 웹 앱
 *      - 설명: 헤니 AI 오피스
 *      - 다음 사용자로 실행: 나
 *      - 액세스 권한이 있는 사용자: 모든 사용자   ← 이게 "모든 사용자"여야 앱에서 부를 수 있습니다
 *    → [배포] → 나온 "웹 앱 URL"(.../exec)을 복사
 * 5) 오피스 앱 → ⚙️ 설정 → 실시간 연동에 URL + 비밀번호 입력 → [연결 테스트]
 *
 * v2.0 → v3.0 업데이트 방법 (이미 배포한 경우)
 *  1) script.google.com 에서 기존 프로젝트 열기
 *  2) Code.gs 전체를 이 파일로 교체 (PASSCODE·SHEET_ID 는 그대로 유지)
 *  3) [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *     ← 이 단계를 빠뜨리면 앱은 계속 옛 버전을 봅니다.
 *  4) 앱에서 [연결 테스트] → 설정에 "v3.0" 이 보이면 완료
 *
 * 노션 매뉴얼 연동 (선택 · 원할 때만)
 *  1) https://www.notion.so/my-integrations → [새 통합] → 이름 입력 → 시크릿 토큰 복사
 *  2) 노션에서 '업무 매뉴얼 (GPT용)' 페이지 열기 → 오른쪽 위 ⋯ → [연결] → 방금 만든 통합 추가
 *  3) 이 파일의 NOTION_TOKEN 에 토큰, NOTION_PAGE_ID 에 페이지 ID(32자리 또는 URL) 입력
 *  4) [배포] → [배포 관리] → 수정 → 새 버전 → [배포]
 *  ※ 토큰을 비워두면 앱의 [새 매뉴얼]은 자동으로 작업함에 [매뉴얼등록]으로 넘어갑니다.
 *
 * 동작 (GET / POST text/plain JSON 모두 지원)
 *   action=ping          연결 확인 { ok, time, tz, version, notionConfigured }
 *   action=calendar      캘린더 일정 (start·end=YYYY-MM-DD 범위 / 없으면 오늘부터 7일)
 *   action=tasks         작업함 (limit=20 기본, limit=all 이면 전체)
 *   action=add_task      작업함에 pending 행 추가
 *   action=create_event  기본 캘린더에 일정 생성
 *   action=update_event  calendarId + eventId 로 제목·시간·장소·설명 수정
 *   action=delete_event  calendarId + eventId 로 삭제
 *   action=manuals       노션 '업무 매뉴얼' 페이지 하위 블록 목록
 *   action=add_manual    노션에 제목(heading_3)+본문(paragraph) 추가 (토큰 없으면 작업함으로)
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
var MANUAL_TAG = 'manual';               // 매뉴얼 등록이 작업함으로 넘어올 때 Category 값
var DEFAULT_DAYS = 7;                    // start/end 없이 부를 때 조회 일수
var MAX_EVENTS   = 600;                  // 한 번에 돌려줄 최대 일정 수

/* 노션 업무 매뉴얼 연동 (선택) */
var NOTION_TOKEN   = '';                       // notion.so/my-integrations 시크릿 토큰
var NOTION_PAGE_ID = '여기에_노션_페이지ID';    // '업무 매뉴얼 (GPT용)' 페이지 ID
var NOTION_VERSION = '2022-06-28';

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
      return out({ ok: true, time: now(), tz: tz(), version: '3.0', notionConfigured: notionOn() });
    }
    if (action === 'calendar') {
      return out({ ok: true, time: now(), events: readCalendar(p.start, p.end, Number(p.days || DEFAULT_DAYS)) });
    }
    if (action === 'tasks') {
      return out({ ok: true, time: now(), tasks: readTasks(String(p.limit || '20')) });
    }
    if (action === 'add_task') {
      return out(addTask(p));
    }
    if (action === 'create_event') {
      return out(createEvent(p));
    }
    if (action === 'update_event') {
      return out(updateEvent(p));
    }
    if (action === 'delete_event') {
      return out(deleteEvent(p));
    }
    if (action === 'manuals') {
      return out(readManuals());
    }
    if (action === 'add_manual') {
      return out(addManual(p));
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
function readCalendar(startStr, endStr, days) {
  var start, end;
  var s = parseWhen(startStr), e = parseWhen(endStr);
  if (s && e && e >= s) {
    start = new Date(s.getTime()); start.setHours(0, 0, 0, 0);
    end = new Date(e.getTime());   end.setHours(23, 59, 59, 999);
  } else {
    var n = Math.max(1, Math.min(62, days || DEFAULT_DAYS));
    start = new Date(); start.setHours(0, 0, 0, 0);
    end = new Date(start.getTime());
    end.setDate(end.getDate() + n);
  }

  var calList = CalendarApp.getAllCalendars();
  var list = [];
  for (var i = 0; i < calList.length && list.length < MAX_EVENTS; i++) {
    var cal = calList[i];
    var events = [];
    try {
      events = cal.getEvents(start, end);
    } catch (err) {
      continue; // 접근할 수 없는 캘린더는 건너뜁니다
    }
    for (var j = 0; j < events.length && list.length < MAX_EVENTS; j++) {
      var row = rowOf(events[j], cal);
      if (row) list.push(row);
    }
  }

  list.sort(function (a, b) {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return a.startMs - b.startMs;
  });
  return list;
}

/* 한 일정을 앱이 쓰는 형태로 바꿉니다 */
function rowOf(ev, cal) {
  try {
    var calName = '', calId = '', owned = true;
    try { calName = cal.getName(); } catch (e1) { calName = '캘린더'; }
    try { calId = cal.getId(); } catch (e2) { calId = ''; }
    try { owned = cal.isOwnedByMe(); } catch (e3) { owned = true; }

    var allDay = false;
    try { allDay = ev.isAllDayEvent(); } catch (e4) { allDay = false; }

    var row = {
      id: '',
      calendarId: calId,
      title: '',
      description: '',
      location: '',
      allDay: allDay,
      calendar: calName,
      calendarName: calName,
      canEdit: !isReadOnlyCal(calName),
      readOnlyHint: !owned
    };
    try { row.id = String(ev.getId() || ''); } catch (e5) { row.id = ''; }
    try { row.title = String(ev.getTitle() || '(제목 없음)'); } catch (e6) { row.title = '(제목 없음)'; }
    try { row.description = String(ev.getDescription() || ''); } catch (e7) { row.description = ''; }
    try { row.location = String(ev.getLocation() || ''); } catch (e8) { row.location = ''; }

    if (allDay) {
      var sd = ev.getAllDayStartDate();
      var ed = ev.getAllDayEndDate(); // 종일 일정의 마지막 날(포함)
      row.startMs = sd.getTime();
      row.endMs = ed.getTime();
      row.startDate = fmtDate(sd);
      row.endDate = fmtDate(ed);
      row.start = row.startDate;
      row.end = row.endDate;
    } else {
      var st = ev.getStartTime();
      var en = ev.getEndTime();
      row.startMs = st.getTime();
      row.endMs = en.getTime();
      row.startDate = fmtDate(st);
      row.endDate = fmtDate(en);
      row.start = fmtDateTime(st);
      row.end = fmtDateTime(en);
    }
    return row;
  } catch (err) {
    return null;
  }
}

/* 구독·공휴일 캘린더는 수정 불가로 표시합니다 */
function isReadOnlyCal(name) {
  return /(휴일|공휴일|holiday|기념일|Holidays)/i.test(String(name || ''));
}

function createEvent(p) {
  var title = String(p.title || '').trim();
  if (!title) return { ok: false, error: 'empty_title', message: '일정 제목을 입력해 주세요' };
  if (title.length > 500) title = title.slice(0, 500);

  var allDay = truthy(p.allDay);
  var s = parseWhen(p.start);
  if (!s) return { ok: false, error: 'bad_start', message: '시작 일시를 확인해 주세요' };
  var e = parseWhen(p.end);
  if (!e || e < s) e = new Date(s.getTime() + (allDay ? 0 : 3600000));

  var opts = {
    description: String(p.description || ''),
    location: String(p.location || '')
  };

  var cal = CalendarApp.getDefaultCalendar();
  var ev;
  try {
    ev = allDay
      ? cal.createAllDayEvent(title, s, e, opts)
      : cal.createEvent(title, s, e, opts);
  } catch (err) {
    return { ok: false, error: 'create_failed', message: '일정을 만들지 못했습니다: ' + String(err) };
  }
  return { ok: true, time: now(), event: rowOf(ev, cal) };
}

function updateEvent(p) {
  var found = locateEvent(p.calendarId, p.eventId);
  if (!found) {
    return { ok: false, error: 'event_not_found', message: '일정을 찾지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.' };
  }
  var ev = found.ev;
  var allDay = truthy(p.allDay);

  try {
    if (p.title !== undefined) {
      var title = String(p.title).trim();
      if (!title) return { ok: false, error: 'empty_title', message: '제목을 입력해 주세요' };
      ev.setTitle(title);
    }
    if (p.location !== undefined) ev.setLocation(String(p.location || ''));
    if (p.description !== undefined) ev.setDescription(String(p.description || ''));

    var s = parseWhen(p.start);
    var e = parseWhen(p.end);
    if (s) {
      if (!e || e < s) e = new Date(s.getTime() + (allDay ? 0 : 3600000));
      if (allDay) ev.setAllDayDates(s, e);
      else ev.setTime(s, e);
    }
  } catch (err) {
    return {
      ok: false,
      error: 'not_editable',
      message: '이 일정은 수정할 수 없습니다 (읽기 전용·구독 캘린더이거나 반복 일정일 수 있어요). 구글 캘린더 앱에서 직접 수정해 주세요.'
    };
  }
  SpreadsheetApp.flush();
  return { ok: true, time: now(), event: rowOf(ev, found.cal) };
}

function deleteEvent(p) {
  var found = locateEvent(p.calendarId, p.eventId);
  if (!found) {
    return { ok: false, error: 'event_not_found', message: '일정을 찾지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.' };
  }
  try {
    found.ev.deleteEvent();
  } catch (err) {
    return {
      ok: false,
      error: 'not_deletable',
      message: '이 일정은 삭제할 수 없습니다 (읽기 전용·구독 캘린더이거나 반복 일정일 수 있어요).'
    };
  }
  return { ok: true, time: now() };
}

function locateEvent(calendarId, eventId) {
  var id = String(eventId || '').trim();
  if (!id) return null;
  var cid = String(calendarId || '').trim();
  var cal = null;
  if (!cid || cid === 'primary') {
    cal = CalendarApp.getDefaultCalendar();
  } else {
    try { cal = CalendarApp.getCalendarById(cid); } catch (e1) { cal = null; }
  }
  if (!cal) return null;
  var ev = null;
  try { ev = cal.getEventById(id); } catch (e2) { ev = null; }
  if (!ev) return null;
  return { ev: ev, cal: cal };
}

/* ===================== 작업함 ===================== */
/* Tasks 탭 열 구성: A Id | B Task | C Status | D Category | E Reply | F Result | G CreatedAt | H UpdatedAt */
function readTasks(limit) {
  var sh = sheet();
  var last = sh.getLastRow();
  if (last < 2) return [];

  var all = String(limit) === 'all';
  var max = all ? 2000 : Math.max(1, Math.min(100, Number(limit) || 20));
  var startRow = all ? 2 : Math.max(2, last - max + 1);
  var count = last - startRow + 1;
  if (count < 1) return [];

  var values = sh.getRange(startRow, 1, count, 8).getValues();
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
  var category = String(p.category || OFFICE_TAG).trim() || OFFICE_TAG;
  if (category.length > 40) category = category.slice(0, 40);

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
      String(nextId), task, 'pending', category, '', '', now()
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

/* ===================== 노션 업무 매뉴얼 ===================== */
function notionOn() {
  var token = String(NOTION_TOKEN || '').trim();
  var page = String(NOTION_PAGE_ID || '').trim();
  if (!token) return false;
  if (!page) return false;
  if (page.indexOf('여기에') === 0) return false;
  return true;
}

function notionPageId() {
  var raw = String(NOTION_PAGE_ID || '').trim();
  var m = raw.match(/([0-9a-fA-F]{32})/);
  if (m) return m[1];
  return raw.replace(/-/g, '').replace(/[^0-9a-fA-F]/g, '');
}

function notionPageUrl() {
  return 'https://www.notion.so/' + notionPageId();
}

function notionReq(method, path, payload) {
  var url = 'https://api.notion.com/v1' + path;
  var opt = {
    method: method,
    headers: {
      'Authorization': 'Bearer ' + String(NOTION_TOKEN || '').trim(),
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json'
    },
    muteHttpExceptions: true
  };
  if (payload) opt.payload = JSON.stringify(payload);
  var res = UrlFetchApp.fetch(url, opt);
  var code = res.getResponseCode();
  var body = res.getContentText();
  var data = null;
  try { data = JSON.parse(body); } catch (e) { data = null; }
  return { code: code, data: data, body: body };
}

function notionErrText(r) {
  if (r && r.data && r.data.message) return ' · ' + r.data.message;
  return '';
}

function richText(arr) {
  if (!arr || !arr.length) return '';
  var out = '';
  for (var i = 0; i < arr.length; i++) {
    var t = arr[i];
    if (!t) continue;
    if (t.plain_text) out += String(t.plain_text);
    else if (t.text && t.text.content) out += String(t.text.content);
  }
  return out;
}

function rt(text) {
  var s = String(text == null ? '' : text);
  if (s.length > 1900) s = s.slice(0, 1900);
  if (!s) return [];
  return [{ type: 'text', text: { content: s } }];
}

function blockItem(b) {
  var type = String(b.type || 'paragraph');
  var data = b[type] || {};
  var text = '';
  if (type === 'child_page' || type === 'child_database') {
    text = String(data.title || '');
  } else if (type === 'image' || type === 'bookmark' || type === 'embed' || type === 'video' || type === 'file') {
    text = String(data.url || (data.external && data.external.url) || richText(data.caption) || '');
  } else if (type === 'divider') {
    text = '';
  } else {
    text = richText(data.rich_text || data.text || data.caption || []);
  }
  return {
    id: String(b.id || ''),
    type: type,
    text: text,
    checked: !!(data.checked),
    hasChildren: !!b.has_children
  };
}

function readManuals() {
  if (!notionOn()) {
    return {
      ok: true,
      time: now(),
      notionConfigured: false,
      items: [],
      note: 'NOTION_TOKEN 이 설정되지 않았습니다. 새 매뉴얼은 작업함([매뉴얼등록])으로 넘어갑니다.'
    };
  }
  var items = [];
  var cursor = null;
  for (var page = 0; page < 4; page++) {
    var path = '/blocks/' + notionPageId() + '/children?page_size=100'
      + (cursor ? ('&start_cursor=' + encodeURIComponent(cursor)) : '');
    var r = notionReq('get', path, null);
    if (r.code !== 200 || !r.data || !r.data.results) {
      return {
        ok: false,
        error: 'notion_error',
        message: '노션을 읽지 못했습니다 (HTTP ' + r.code + ')' + notionErrText(r)
      };
    }
    var results = r.data.results || [];
    for (var i = 0; i < results.length; i++) {
      items.push(blockItem(results[i]));
    }
    if (!r.data.has_more || !r.data.next_cursor) break;
    cursor = r.data.next_cursor;
  }
  return {
    ok: true,
    time: now(),
    notionConfigured: true,
    pageId: notionPageId(),
    pageUrl: notionPageUrl(),
    count: items.length,
    items: items
  };
}

function addManual(p) {
  var title = String(p.title || '').trim();
  if (!title) return { ok: false, error: 'empty_title', message: '매뉴얼 제목을 입력해 주세요' };
  if (title.length > 200) title = title.slice(0, 200);
  var category = String(p.category || '').trim();
  var body = String(p.body || '');
  var heading = category ? ('[' + category + '] ' + title) : title;
  var fallbackTask = '[매뉴얼등록] ' + heading + (body ? ('\n' + body.slice(0, 400)) : '');

  if (notionOn()) {
    var children = [{
      object: 'block',
      type: 'heading_3',
      heading_3: { rich_text: rt(heading) }
    }];
    var lines = body.split(/\r?\n/);
    var added = 0;
    for (var i = 0; i < lines.length && added < 40; i++) {
      var ln = String(lines[i]).replace(/\s+$/, '');
      if (!ln && added === 0) continue;
      children.push({
        object: 'block',
        type: 'paragraph',
        paragraph: { rich_text: rt(ln) }
      });
      added++;
    }
    if (!added) {
      children.push({ object: 'block', type: 'paragraph', paragraph: { rich_text: [] } });
    }

    var r = notionReq('patch', '/blocks/' + notionPageId() + '/children', { children: children });
    if (r.code === 200 && r.data) {
      return {
        ok: true,
        time: now(),
        mode: 'notion',
        blocks: added + 1,
        url: notionPageUrl()
      };
    }
    // 노션이 실패하면 작업함으로 안전하게 넘깁니다 (이중 안전장치)
    var fb = addTask({ task: fallbackTask, category: MANUAL_TAG });
    return {
      ok: true,
      time: now(),
      mode: 'tasks',
      fallback: true,
      id: fb.id,
      row: fb.row,
      message: '노션 등록에 실패해 작업함으로 넘겼습니다 (HTTP ' + r.code + ')' + notionErrText(r)
    };
  }

  var t = addTask({ task: fallbackTask, category: MANUAL_TAG });
  if (!t.ok) return t;
  return {
    ok: true,
    time: now(),
    mode: 'tasks',
    id: t.id,
    row: t.row,
    message: '노션 토큰이 없어 작업함에 [매뉴얼등록]으로 넘겼습니다. 5분 안에 노션에 반영됩니다.'
  };
}

/* ===================== 도우미 ===================== */
function truthy(v) {
  if (v === true) return true;
  var s = String(v == null ? '' : v).toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'y';
}

function parseWhen(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return null;
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0);
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0);
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function tz() {
  return Session.getScriptTimeZone();
}
function now() {
  return Utilities.formatDate(new Date(), tz(), 'yyyy-MM-dd HH:mm:ss');
}
function fmtDate(d) {
  return Utilities.formatDate(d, tz(), 'yyyy-MM-dd');
}
function fmtDateTime(d) {
  return Utilities.formatDate(d, tz(), 'yyyy-MM-dd HH:mm');
}
function cellTime(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, tz(), 'yyyy-MM-dd HH:mm:ss');
  return String(v);
}
function clip(s, n) {
  return s.length > n ? s.slice(0, n) + ' …' : s;
}
