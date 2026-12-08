/**
 * 📚 팀원 자료실 중계 서버 (v1.0.0)
 * ==================================================================
 * 팀원 자료실 앱(GitHub Pages: /library.html)과 피클 미니앱이 이 웹앱을 불러
 * 글·사진·PDF·링크를 올리고, 검색하고, 댓글·연결을 답니다.
 *
 * 개인 스냅함과 완전히 분리된 시트·드라이브 폴더만 씁니다.
 *   시트   : 프라임에셋 자료실   (1uOe9xs9D0ZIFTqNfFIu1UmdUOu02wqSiEbqhlDWY_ZI)
 *   드라이브: 프라임에셋 자료실   (1ndoB9hT6c99nTHq4MFwwpctbHpYjDRGX)
 *
 * 붙이는 방법 (처음 한 번)
 *  1) 구글 시트 '프라임에셋 자료실' → 확장 프로그램 → Apps Script
 *  2) 이 파일 전체를 Code.gs 에 붙여넣고 저장
 *  3) ★ 아래 MEMBER_PASSCODE / MASTER_PASSCODE 두 줄을 본인 값으로 바꾼다
 *       - MEMBER_PASSCODE : 팀원에게 알려 줄 공용 비밀번호
 *       - MASTER_PASSCODE : 대표님만 아는 비밀번호 (수정·삭제 가능)
 *       두 값을 서로 다르게, 4자 이상으로. 이 파일은 공개 저장소에도 올라가므로
 *       실제 비밀번호는 절대 이 파일에 적어 두지 마세요(배포할 때만 입력).
 *  4) (한 번) 편집기에서 setupCheck 실행 → 권한 승인
 *  5) 배포 → 새 배포 → 유형 '웹 앱' / 실행: 나 / 액세스: 모든 사용자
 *  6) 나온 웹 앱 URL 을 앱 ⚙ 설정에 넣고, 팀원 비밀번호로 접속
 * ==================================================================
 */

var SHEET_ID = '1uOe9xs9D0ZIFTqNfFIu1UmdUOu02wqSiEbqhlDWY_ZI'; // '프라임에셋 자료실'
var INBOX_ID = '1ndoB9hT6c99nTHq4MFwwpctbHpYjDRGX';            // 드라이브 '프라임에셋 자료실'

/* ★ 배포 전에 반드시 본인 값으로 바꾸세요 (이 파일은 공개됩니다) */
var MEMBER_PASSCODE = 'CHANGE-ME-MEMBER';                       // 팀원 공용 비밀번호
var MASTER_PASSCODE = 'CHANGE-ME-MASTER';                       // 마스터(대표님) 비밀번호

var VERSION = '1.0.0';
var GEMINI_MODEL = 'gemini-2.5-flash';                          // 요약·OCR에 쓸 모델

var CATEGORIES = ['영업자료', '보상/청구', '상품/시책', '업무가이드', '기타'];

var TAB_ITEMS    = '자료';
var TAB_COMMENTS = '댓글';
var TAB_LINKS    = '연결';

var ITEM_HEADERS = ['id', '유형', '파일ID', '파일명', '제목', '작성자', '본문', '카테고리', '태그',
                    'OCR텍스트', '요약', '상세요약', '썸네일', '상태', '등록시각', '수정시각', 'URL'];
var COMMENT_HEADERS = ['id', '자료ID', '작성자', '본문', '작성시각'];
var LINK_HEADERS    = ['id', '자료ID', '대상ID', '종류', '제목', 'URL', '등록시각'];

var MAX_FILE_BYTES = 20 * 1024 * 1024;   // 20MB
var MAX_BODY_CHARS = 20000;
var MAX_OCR_CHARS  = 40000;

/* ---------------------------------------------------------------- 진입점 */

function doGet(e) {
  /* 주소창으로 열어 배포 상태만 확인하는 경우 — 아무 정보도 내보내지 않는다 */
  var p = (e && e.parameter) || {};
  if (!p.action) {
    return out({ ok: true, service: '프라임에셋 자료실', version: VERSION,
                 note: '이 주소를 자료실 앱 ⚙ 설정에 넣으세요.' });
  }
  return handle(e, 'get');
}
function doPost(e) { return handle(e, 'post'); }

function handle(e, method) {
  var p = {};
  try {
    if (e && e.parameter) for (var k in e.parameter) p[k] = e.parameter[k];
    if (method === 'post' && e && e.postData && e.postData.contents) {
      try {
        var body = JSON.parse(e.postData.contents);
        for (var k2 in body) p[k2] = body[k2];
      } catch (err) {}
    }
  } catch (err) {}

  var action = String(p.action || 'ping');

  /* 보안: 비밀번호는 POST 본문으로만 받는다(URL 로그·기록에 남지 않게) */
  if (method === 'get' && e && e.parameter && e.parameter.passcode) {
    return out({ ok: false, error: 'use_post' });
  }

  if (!configured()) {
    return out({ ok: false, error: 'not_configured',
                 message: '서버 코드의 MEMBER_PASSCODE / MASTER_PASSCODE 를 먼저 본인 값으로 바꿔 주세요.' });
  }

  /* 보안: 비밀번호 연속 실패 제한 — 1분에 8회 넘게 틀리면 잠시 차단 */
  var cache = CacheService.getScriptCache();
  var minute = Utilities.formatDate(new Date(), 'GMT', 'yyyyMMddHHmm');
  var lockKey = 'lock_' + minute;
  if (cache.get(lockKey) === 'blocked') return out({ ok: false, error: 'too_many_tries' });

  var role = roleOf(p.passcode);
  if (!role) {
    var failKey = 'fail_' + minute;
    var n = Number(cache.get(failKey) || 0) + 1;
    cache.put(failKey, String(n), 120);
    if (n >= 8) cache.put(lockKey, 'blocked', 120);
    return out({ ok: false, error: 'unauthorized' });
  }

  try {
    switch (action) {
      case 'ping':
      case 'auth':            return out(ping(role));
      case 'list':            return out(list(p, role));
      case 'detail':          return out(detail(p, role));
      case 'image':           return out(image(p));
      case 'add_post':        return out(addPost(p, role));
      case 'add_pdf':         return out(addPost(p, role));
      case 'pdf_text':        return out(pdfText(p));
      case 'add_comment':     return out(addComment(p, role));
      case 'delete_comment':  return out(deleteComment(p, role));
      case 'update_item':     return out(updateItem(p, role));
      case 'delete':          return out(del(p, role));
      case 'add_link':        return out(addLink(p, role));
      case 'link_items':      return out(linkItems(p, role));
      case 'delete_link':     return out(deleteLink(p, role));
      case 'summarize':       return out(summarize(p, role));
      case 'set_key':         return out(setKey(p, role));
      case 'key_status':      return out(keyStatus());
      default:                return out({ ok: false, error: 'unknown_action', action: action });
    }
  } catch (err) {
    return out({ ok: false, error: 'server_error', message: String((err && err.message) || err) });
  }
}

function out(obj) {
  obj.version = obj.version || VERSION;
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------------------------------------------------------------- 권한 */

function configured() {
  return !!MEMBER_PASSCODE && !!MASTER_PASSCODE &&
         MEMBER_PASSCODE !== 'CHANGE-ME-MEMBER' && MASTER_PASSCODE !== 'CHANGE-ME-MASTER' &&
         MEMBER_PASSCODE !== MASTER_PASSCODE && String(MEMBER_PASSCODE).length >= 4 &&
         String(MASTER_PASSCODE).length >= 4;
}

/** 비밀번호 → 'master' | 'member' | '' */
function roleOf(passcode) {
  var s = String(passcode == null ? '' : passcode);
  if (!s) return '';
  if (s === String(MASTER_PASSCODE)) return 'master';
  if (s === String(MEMBER_PASSCODE)) return 'member';
  return '';
}

/** 마스터만 할 수 있는 일 — 수정·삭제·댓글 삭제·키 변경 */
function masterOnly(role) {
  if (role === 'master') return null;
  return { ok: false, error: 'forbidden',
           message: '마스터 모드에서만 할 수 있습니다(팀원 모드는 수정·삭제가 막혀 있습니다).' };
}

/* ---------------------------------------------------------------- 시트 유틸 */

function ss() { return SpreadsheetApp.openById(SHEET_ID); }

function sheetOf(name, headers) {
  var s = ss().getSheetByName(name);
  if (!s) { s = ss().insertSheet(name); s.appendRow(headers); return s; }
  if (s.getLastRow() === 0) s.appendRow(headers);
  return s;
}

function itemsSheet()    { var s = sheetOf(TAB_ITEMS, ITEM_HEADERS); ensureHeaders(s, ITEM_HEADERS); return s; }
function commentsSheet() { var s = sheetOf(TAB_COMMENTS, COMMENT_HEADERS); ensureHeaders(s, COMMENT_HEADERS); return s; }
function linksSheet()    { var s = sheetOf(TAB_LINKS, LINK_HEADERS); ensureHeaders(s, LINK_HEADERS); return s; }

function colMap(sheet) {
  var last = Math.max(sheet.getLastColumn(), 1);
  var head = sheet.getRange(1, 1, 1, last).getValues()[0];
  var map = {};
  for (var i = 0; i < head.length; i++) map[String(head[i]).trim()] = i + 1;
  return map;
}

/** 새 버전에서 열이 늘었을 때 기존 시트 맨 끝에 헤더만 덧붙인다(기존 열 순서 불변). */
function ensureHeaders(sheet, headers) {
  var last = Math.max(sheet.getLastColumn(), 1);
  var head = sheet.getRange(1, 1, 1, last).getValues()[0].map(function (x) { return String(x).trim(); });
  var have = {}, lastUsed = 0;
  for (var i = 0; i < head.length; i++) {
    if (!head[i]) continue;
    have[head[i]] = 1;
    lastUsed = i + 1;
  }
  var missing = [];
  for (var j = 0; j < headers.length; j++) if (!have[headers[j]]) missing.push(headers[j]);
  if (!missing.length || !lastUsed) return false;
  sheet.getRange(1, lastUsed + 1, 1, missing.length).setValues([missing]);
  return true;
}

function cell(rowArr, map, key) {
  var c = map[key];
  if (!c) return '';
  var v = rowArr[c - 1];
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return fmtDate(v);
  return String(v);
}

function fmtDate(d) {
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
}
function nowStr() { return fmtDate(new Date()); }
function todayStr() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }

function tableOf(sheet, idCol) {
  var last = sheet.getLastRow();
  if (last < 2) return { map: colMap(sheet), rows: [] };
  var map = colMap(sheet);
  var values = sheet.getRange(2, 1, last - 1, Math.max(sheet.getLastColumn(), 1)).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    if (!cell(values[i], map, idCol)) continue;
    rows.push({ row: i + 2, v: values[i] });
  }
  return { map: map, rows: rows };
}

function readItems()    { var t = tableOf(itemsSheet(), 'id'); return { map: t.map, items: t.rows }; }
function readComments() { return tableOf(commentsSheet(), 'id'); }
function readLinks()    { return tableOf(linksSheet(), 'id'); }

function rowOfId(sheet, map, id) {
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var idCol = map['id'] || 1;
  var values = sheet.getRange(2, idCol, last - 1, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

function blankRow(map) {
  var row = [];
  for (var key in map) row[map[key] - 1] = '';
  return row;
}

function splitTags(s) {
  if (!s) return [];
  return String(s).split(/[\s,]+/).map(function (t) { return t.replace(/^#/, '').trim(); })
    .filter(function (t) { return t.length > 0; });
}

function normCategory(c) {
  var s = String(c || '').trim();
  if (!s) return '기타';
  if (CATEGORIES.indexOf(s) >= 0) return s;
  /* 흔한 표기 흔들림을 바로잡는다 */
  var flat = s.replace(/\s+/g, '');
  if (flat === '보상청구' || flat === '보상' || flat === '청구' || flat === '보상/청구') return '보상/청구';
  if (flat === '상품시책' || flat === '상품' || flat === '시책') return '상품/시책';
  if (flat === '업무가이드' || flat === '가이드' || flat === '매뉴얼') return '업무가이드';
  if (flat === '영업자료' || flat === '영업' || flat === '자료') return '영업자료';
  return '기타';
}

/* ---------------------------------------------------------------- ping */

function ping(role) {
  var sh = itemsSheet();
  return {
    ok: true, version: VERSION, role: role, sheetTitle: ss().getName(),
    items: Math.max(0, sh.getLastRow() - 1),
    categories: CATEGORIES,
    hasKey: !!getKey(), model: GEMINI_MODEL
  };
}

/* ---------------------------------------------------------------- 목록 */

function list(p) {
  var page = Math.max(0, parseInt(p.page || '0', 10) || 0);
  var size = Math.min(50, Math.max(1, parseInt(p.size || '15', 10) || 15));
  var q = String(p.q || '').trim().toLowerCase();
  var category = normCategoryIfGiven(p.category);
  var tag = String(p.tag || '').trim().replace(/^#/, '');
  var typeWant = String(p.type || '').trim();
  var author = String(p.author || '').trim().toLowerCase();
  var withThumbs = String(p.thumbs || '1') !== '0';

  var data = readItems(), map = data.map;
  var cmts = readComments(), cMap = cmts.map;
  var links = readLinks(), lMap = links.map;

  var cBy = {}, lBy = {};
  for (var i = 0; i < cmts.rows.length; i++) {
    var cid = cell(cmts.rows[i].v, cMap, '자료ID');
    var at = cell(cmts.rows[i].v, cMap, '작성시각');
    var body = cell(cmts.rows[i].v, cMap, '본문');
    if (!cBy[cid]) cBy[cid] = { n: 0, last: '', lastAt: '' };
    cBy[cid].n++;
    if (!cBy[cid].lastAt || at >= cBy[cid].lastAt) { cBy[cid].lastAt = at; cBy[cid].last = body; }
  }
  for (var j = 0; j < links.rows.length; j++) {
    var a = cell(links.rows[j].v, lMap, '자료ID');
    var b = cell(links.rows[j].v, lMap, '대상ID');
    if (a) lBy[a] = (lBy[a] || 0) + 1;
    if (b) lBy[b] = (lBy[b] || 0) + 1;
  }

  var all = [], catCount = {}, tCount = {}, typeCount = {}, authors = {};

  for (var k = 0; k < data.items.length; k++) {
    var v = data.items[k].v;
    var id = cell(v, map, 'id');
    var fname = cell(v, map, '파일명');
    var fid = cell(v, map, '파일ID');
    var linkUrl = cell(v, map, 'URL');
    var cat = normCategory(cell(v, map, '카테고리'));
    var it = {
      id: id,
      type: itemType(cell(v, map, '유형'), fid, fname, linkUrl),
      url: linkUrl,
      domain: linkUrl ? hostOf(linkUrl) : '',
      title: cell(v, map, '제목') || fname || '(제목 없음)',
      author: cell(v, map, '작성자'),
      category: cat,
      tags: splitTags(cell(v, map, '태그')),
      summary: cell(v, map, '요약'),
      status: cell(v, map, '상태'),
      created: cell(v, map, '등록시각'),
      updated: cell(v, map, '수정시각'),
      thumbId: cell(v, map, '썸네일'),
      bodyChars: String(cell(v, map, '본문')).length,
      comments: { n: (cBy[id] || { n: 0 }).n, last: (cBy[id] || {}).last || '' },
      links: lBy[id] || 0
    };
    it.when = it.created;
    typeCount[it.type] = (typeCount[it.type] || 0) + 1;
    if (it.author) authors[it.author] = (authors[it.author] || 0) + 1;

    if (category && it.category !== category) continue;
    if (typeWant && it.type !== typeWant) continue;
    if (tag && it.tags.indexOf(tag) < 0) continue;
    if (author && String(it.author).toLowerCase() !== author) continue;
    if (q) {
      var hay = (it.title + ' ' + it.summary + ' ' + it.author + ' ' + it.category + ' ' +
                 it.tags.join(' ') + ' ' + fname + ' ' + linkUrl + ' ' +
                 cell(v, map, '본문') + ' ' + cell(v, map, '상세요약') + ' ' + cell(v, map, 'OCR텍스트')).toLowerCase();
      if (hay.indexOf(q) < 0) continue;
    }
    all.push(it);
  }

  /* 사이드 패널 개수는 걸러진 결과 기준으로 센다(하나를 고르면 나머지 후보가 줄어드는 탐색) */
  for (var m = 0; m < all.length; m++) {
    var itc = all[m];
    catCount[itc.category] = (catCount[itc.category] || 0) + 1;
    var seen = {};
    for (var t = 0; t < itc.tags.length; t++) {
      if (seen[itc.tags[t]]) continue;
      seen[itc.tags[t]] = 1;
      tCount[itc.tags[t]] = (tCount[itc.tags[t]] || 0) + 1;
    }
  }

  all.sort(function (x, y) { return String(y.when).localeCompare(String(x.when)); });

  var start = page * size;
  var slice = all.slice(start, start + size);
  for (var s = 0; s < slice.length; s++) {
    /* 목록은 작은 썸네일(320px)만 — 15건을 한 번에 받아도 가볍게 */
    if (withThumbs && slice[s].thumbId) slice[s].thumb = thumbData(slice[s].thumbId, 320);
    delete slice[s].thumbId;
  }

  return {
    ok: true, total: all.length, page: page, size: size,
    hasMore: start + size < all.length, items: slice,
    categories: catCount, tags: tCount, types: typeCount, authors: authors,
    categoryOrder: CATEGORIES, today: todayStr()
  };
}

function normCategoryIfGiven(c) {
  var s = String(c || '').trim();
  if (!s) return '';
  return normCategory(s);
}

/* ---------------------------------------------------------------- 상세 */

function findItem(id) {
  var data = readItems(), map = data.map;
  for (var i = 0; i < data.items.length; i++) {
    if (cell(data.items[i].v, map, 'id') === String(id)) return { data: data, hit: data.items[i] };
  }
  return null;
}

function detail(p) {
  var id = String(p.id || '');
  if (!id) return { ok: false, error: 'no_id' };
  var found = findItem(id);
  if (!found) return { ok: false, error: 'not_found' };
  var map = found.data.map, v = found.hit.v;
  var fileId = cell(v, map, '파일ID');
  var linkUrl = cell(v, map, 'URL');
  var type = itemType(cell(v, map, '유형'), fileId, cell(v, map, '파일명'), linkUrl);
  var it = {
    id: id,
    type: type,
    url: linkUrl,
    domain: linkUrl ? hostOf(linkUrl) : '',
    title: cell(v, map, '제목') || cell(v, map, '파일명') || '(제목 없음)',
    author: cell(v, map, '작성자'),
    body: cell(v, map, '본문'),
    fileName: cell(v, map, '파일명'),
    fileId: fileId,
    category: normCategory(cell(v, map, '카테고리')),
    tags: splitTags(cell(v, map, '태그')),
    summary: cell(v, map, '요약'),
    detail: cell(v, map, '상세요약'),
    ocr: cell(v, map, 'OCR텍스트'),
    status: cell(v, map, '상태'),
    created: cell(v, map, '등록시각'),
    updated: cell(v, map, '수정시각'),
    driveLink: fileId ? 'https://drive.google.com/file/d/' + fileId + '/view' : '',
    thumb: (type !== '이미지' && String(p.withThumb || '1') !== '0') ? thumbData(cell(v, map, '썸네일')) : ''
  };
  it.comments = commentsOf(id);
  it.links = linksOf(id, found.data);
  return { ok: true, item: it };
}

function commentsOf(id) {
  var cmts = readComments(), map = cmts.map, out2 = [];
  for (var i = 0; i < cmts.rows.length; i++) {
    if (cell(cmts.rows[i].v, map, '자료ID') !== id) continue;
    out2.push({
      id: cell(cmts.rows[i].v, map, 'id'),
      author: cell(cmts.rows[i].v, map, '작성자'),
      body: cell(cmts.rows[i].v, map, '본문'),
      at: cell(cmts.rows[i].v, map, '작성시각')
    });
  }
  out2.sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); });
  return out2;
}

function linksOf(id, itemsData) {
  var data = itemsData || readItems();
  var map = data.map, titleById = {};
  for (var i = 0; i < data.items.length; i++) {
    titleById[cell(data.items[i].v, map, 'id')] =
      cell(data.items[i].v, map, '제목') || cell(data.items[i].v, map, '파일명');
  }
  var links = readLinks(), lMap = links.map, rel = [], urls = [];
  for (var j = 0; j < links.rows.length; j++) {
    var a = cell(links.rows[j].v, lMap, '자료ID');
    var b = cell(links.rows[j].v, lMap, '대상ID');
    var kind = cell(links.rows[j].v, lMap, '종류') || '자료';
    if (kind === '링크') {
      if (a === id) {
        urls.push({ id: cell(links.rows[j].v, lMap, 'id'),
                    title: cell(links.rows[j].v, lMap, '제목'),
                    url: cell(links.rows[j].v, lMap, 'URL') });
      }
      continue;
    }
    if (a === id && b) rel.push({ id: cell(links.rows[j].v, lMap, 'id'), targetId: b,
                                  title: titleById[b] || '(정리된 자료)' });
    else if (b === id && a) rel.push({ id: cell(links.rows[j].v, lMap, 'id'), targetId: a,
                                       title: titleById[a] || '(정리된 자료)' });
  }
  return { related: rel, urls: urls };
}

/* ---------------------------------------------------------------- 이미지 */

function thumbData(fileId, w) {
  if (!fileId) return '';
  if (w) { var smallThumb = driveThumbData(fileId, w); if (smallThumb) return smallThumb; }
  try {
    var blob = DriveApp.getFileById(fileId).getBlob();
    var bytes = blob.getBytes();
    var cap = w ? 120 * 1024 : 350 * 1024;
    if (bytes.length > cap) {
      var small = driveThumbData(fileId, w || 540);
      if (small) return small;
      if (w) return '';
    }
    return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(bytes);
  } catch (e) { return ''; }
}

function driveThumbData(fileId, w) {
  try {
    var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + fileId +
      '?fields=thumbnailLink&supportsAllDrives=true',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return '';
    var link = JSON.parse(res.getContentText()).thumbnailLink || '';
    if (!link) return '';
    var img = UrlFetchApp.fetch(link.replace(/=s\d+(-c)?$/, '=w' + (w || 540)),
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (img.getResponseCode() !== 200) return '';
    var b = img.getBlob();
    return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
  } catch (e) { return ''; }
}

/** 원본 바이트 그대로 (재압축 없음) */
function image(p) {
  var id = String(p.id || '');
  var found = findItem(id);
  if (!found) return { ok: false, error: 'not_found' };
  var fileId = cell(found.hit.v, found.data.map, '파일ID');
  if (!fileId) return { ok: false, error: 'no_file' };
  var f = DriveApp.getFileById(fileId);
  var blob = f.getBlob();
  var bytes = blob.getBytes();
  return {
    ok: true, name: f.getName(), mime: blob.getContentType(), bytes: bytes.length,
    dataUrl: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(bytes)
  };
}

/* ---------------------------------------------------------------- 삭제 */

function del(p, role) {
  var deny = masterOnly(role); if (deny) return deny;
  var id = String(p.id || '');
  if (!id) return { ok: false, error: 'no_id' };
  var items = itemsSheet(), map = colMap(items);
  var row = rowOfId(items, map, id);
  if (row < 0) return { ok: false, error: 'not_found' };

  var v = items.getRange(row, 1, 1, Math.max(items.getLastColumn(), 1)).getValues()[0];
  var fileId = cell(v, map, '파일ID');
  var thumbId = cell(v, map, '썸네일');
  var report = { ok: true, id: id, file: 'none', thumb: 'none', comments: 0, links: 0 };

  var cmts = readComments(), cMap = cmts.map;
  for (var i = cmts.rows.length - 1; i >= 0; i--) {
    if (cell(cmts.rows[i].v, cMap, '자료ID') === id) { commentsSheet().deleteRow(cmts.rows[i].row); report.comments++; }
  }
  var lk = readLinks(), lMap = lk.map;
  for (var j = lk.rows.length - 1; j >= 0; j--) {
    var a = cell(lk.rows[j].v, lMap, '자료ID'), b = cell(lk.rows[j].v, lMap, '대상ID');
    if (a === id || b === id) { linksSheet().deleteRow(lk.rows[j].row); report.links++; }
  }

  if (thumbId) report.thumb = hardDelete(thumbId);
  if (fileId) report.file = hardDelete(fileId);
  items.deleteRow(rowOfId(items, map, id));
  return report;
}

/** 완전 삭제(휴지통 거치지 않음). 실패하면 휴지통으로. */
function hardDelete(fileId) {
  try {
    var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId), {
      method: 'delete',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true
    });
    var code = res.getResponseCode();
    if (code === 204 || code === 200) return 'permanent';
  } catch (e) {}
  try { DriveApp.getFileById(fileId).setTrashed(true); return 'trash'; }
  catch (e2) { return 'failed'; }
}

/* ---------------------------------------------------------------- 댓글 */

function cleanAuthor(v, role) {
  var a = String(v || '').trim().slice(0, 40);
  if (!a) a = role === 'master' ? '대표님' : '팀원';
  return a;
}

function addComment(p, role) {
  var id = String(p.id || '');
  var body = String(p.body || '').trim();
  if (!id || !body) return { ok: false, error: 'empty' };
  if (!findItem(id)) return { ok: false, error: 'not_found' };
  var sh = commentsSheet(), map = colMap(sh);
  var cid = 'c_' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  var at = nowStr();
  var row = blankRow(map);
  row[map['id'] - 1] = cid;
  row[map['자료ID'] - 1] = id;
  row[map['작성자'] - 1] = cleanAuthor(p.author, role);
  row[map['본문'] - 1] = body.slice(0, 2000);
  row[map['작성시각'] - 1] = at;
  sh.appendRow(row);
  return { ok: true, comment: { id: cid, author: row[map['작성자'] - 1], body: body.slice(0, 2000), at: at } };
}

function deleteComment(p, role) {
  var deny = masterOnly(role); if (deny) return deny;
  var cid = String(p.cid || '');
  if (!cid) return { ok: false, error: 'no_id' };
  var sh = commentsSheet(), map = colMap(sh);
  var row = rowOfId(sh, map, cid);
  if (row < 0) return { ok: false, error: 'not_found' };
  sh.deleteRow(row);
  return { ok: true, cid: cid };
}

/* ---------------------------------------------------------------- 수정 */

function updateItem(p, role) {
  var deny = masterOnly(role); if (deny) return deny;
  var id = String(p.id || '');
  if (!id) return { ok: false, error: 'no_id' };
  var sh = itemsSheet(), map = colMap(sh);
  var row = rowOfId(sh, map, id);
  if (row < 0) return { ok: false, error: 'not_found' };
  var fields = {
    'title': '제목', 'body': '본문', 'author': '작성자', 'summary': '요약',
    'detail': '상세요약', 'category': '카테고리', 'tags': '태그'
  };
  var changed = [];
  for (var key in fields) {
    if (p[key] === undefined) continue;
    var val = String(p[key] === null ? '' : p[key]).trim();
    var col = fields[key];
    if (col === '카테고리') val = normCategory(val);
    if (col === '태그' && val) {
      val = val.split(/[\s,]+/).filter(String).map(function (t) { return '#' + t.replace(/^#/, ''); }).join(' ');
    }
    if (col === '본문') val = val.slice(0, MAX_BODY_CHARS);
    if (col === '제목') val = val.slice(0, 200);
    if (col === '작성자') val = val.slice(0, 40);
    sh.getRange(row, map[col]).setValue(val);
    changed.push(col);
  }
  if (changed.length && map['수정시각']) sh.getRange(row, map['수정시각']).setValue(nowStr());
  return { ok: true, id: id, changed: changed };
}

/* ---------------------------------------------------------------- 연결 */

function addLink(p) {
  var id = String(p.id || '');
  var url = String(p.url || '').trim();
  if (!id || !url) return { ok: false, error: 'empty' };
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  var title = String(p.title || '').trim() || hostOf(url);
  var sh = linksSheet(), map = colMap(sh);
  var lid = 'l_' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  var row = blankRow(map);
  row[map['id'] - 1] = lid;
  row[map['자료ID'] - 1] = id;
  row[map['대상ID'] - 1] = '';
  row[map['종류'] - 1] = '링크';
  row[map['제목'] - 1] = title.slice(0, 200);
  row[map['URL'] - 1] = url;
  row[map['등록시각'] - 1] = nowStr();
  sh.appendRow(row);
  return { ok: true, link: { id: lid, title: title, url: url } };
}

function hostOf(url) {
  var m = String(url).match(/^https?:\/\/([^\/]+)/i);
  return m ? m[1].replace(/^www\./, '') : url;
}

function deleteLink(p) {
  var lid = String(p.lid || '');
  if (!lid) return { ok: false, error: 'no_id' };
  var sh = linksSheet(), map = colMap(sh);
  var row = rowOfId(sh, map, lid);
  if (row < 0) return { ok: false, error: 'not_found' };
  sh.deleteRow(row);
  return { ok: true, lid: lid };
}

function linkItems(p) {
  var id = String(p.id || ''), target = String(p.targetId || '');
  if (!id || !target || id === target) return { ok: false, error: 'empty' };
  var sh = linksSheet(), map = colMap(sh);
  var lk = readLinks(), lMap = lk.map;
  for (var i = 0; i < lk.rows.length; i++) {
    var a = cell(lk.rows[i].v, lMap, '자료ID'), b = cell(lk.rows[i].v, lMap, '대상ID');
    if ((a === id && b === target) || (a === target && b === id)) return { ok: true, already: true };
  }
  var lid = 'l_' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  var row = blankRow(map);
  row[map['id'] - 1] = lid;
  row[map['자료ID'] - 1] = id;
  row[map['대상ID'] - 1] = target;
  row[map['종류'] - 1] = '자료';
  row[map['등록시각'] - 1] = nowStr();
  sh.appendRow(row);
  return { ok: true, link: { id: lid, targetId: target } };
}

/* ---------------------------------------------------------------- 유형 */

function itemType(declared, fileId, fileName, url) {
  var t = String(declared || '').trim();
  if (t) return t;
  if (fileId) return /\.pdf$/i.test(String(fileName || '')) ? 'PDF' : '이미지';
  if (url) return '링크';
  return '글';
}

/* ---------------------------------------------------------------- 새 자료 등록
 * 글 · 사진 · PDF · 링크를 한 입구로 받는다.
 *  - 글   : title, body, author, category
 *  - 사진 : image(base64), thumb(base64, 선택), name, mime
 *  - PDF  : pdf(base64), name, text(PDF.js가 읽은 본문), thumb
 *  - 링크 : url  (og 미리보기를 읽어 카드로)
 * 작성자·카테고리는 필수는 아니지만 넣는 것을 권장한다.
 */
function addPost(p, role) {
  var author = cleanAuthor(p.author, role);
  var title = String(p.title || '').trim().slice(0, 200);
  var body = String(p.body || '').trim().slice(0, MAX_BODY_CHARS);
  var category = normCategory(p.category);
  var url = String(p.url || '').trim();
  var tagsGiven = splitTags(p.tags);
  var b64img = String(p.image || '');
  var b64pdf = String(p.pdf || '');
  var text = String(p.text || '').trim();
  var name = String(p.name || '').trim();
  var mime = String(p.mime || 'image/jpeg');

  /* ① PDF */
  if (b64pdf || (b64img && (/pdf/i.test(mime) || /\.pdf$/i.test(name)))) {
    return addPdfPost(p, role, b64pdf || b64img, name, text);
  }

  /* ② 사진 */
  if (b64img) return addImagePost(p, role, b64img, name, mime, title, body, category, author, tagsGiven);

  /* ③ 링크 */
  if (url && !title && !body) return addUrlPost(p, role, url, category, author);

  /* ④ 글 */
  if (!title && !body) return { ok: false, error: 'empty' };

  var now = nowStr();
  var id = 'p_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  var ai = null;
  if (getKey()) {
    try { ai = geminiAnalyzeText([title && ('제목: ' + title), body].join('\n')); } catch (e) { ai = null; }
  }
  var m = (ai && ai.ok && ai.data) || {};
  if (!title && m.title) title = String(m.title).slice(0, 200);
  var summary = String(m.summary || '').slice(0, 300) || firstLine(body, 90);
  var detail = String(m.detail || '');
  var tags = tagsGiven.length ? tagsGiven : (m.tags || []);
  if (!p.category && m.category) category = normCategory(m.category);

  var sh = itemsSheet(), map = colMap(sh);
  var row = blankRow(map);
  row[map['id'] - 1] = id;
  row[map['유형'] - 1] = '글';
  row[map['제목'] - 1] = title || firstLine(body, 60) || '(제목 없음)';
  row[map['작성자'] - 1] = author;
  row[map['본문'] - 1] = body;
  row[map['카테고리'] - 1] = category;
  row[map['태그'] - 1] = tags.map(function (t) { return '#' + String(t).replace(/^#/, ''); }).join(' ');
  row[map['요약'] - 1] = summary;
  row[map['상세요약'] - 1] = detail;
  row[map['상태'] - 1] = getKey() ? (ai && ai.ok ? '정상' : '요약 안 됨') : '요약 안 됨';
  row[map['등록시각'] - 1] = now;
  row[map['수정시각'] - 1] = now;
  sh.appendRow(row);
  return { ok: true, id: id, type: '글', title: row[map['제목'] - 1], status: row[map['상태'] - 1] };
}

function firstLine(s, n) {
  var t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n) + '…' : t;
}

function addImagePost(p, role, b64, name, mime, title, body, category, author, tagsGiven) {
  b64 = String(b64).replace(/^data:[^,]+,/, '');
  var bytes;
  try { bytes = Utilities.base64Decode(b64); } catch (e) { return { ok: false, error: 'bad_base64' }; }
  if (!bytes.length) return { ok: false, error: 'empty' };
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, error: 'too_large' };
  if (!name) name = '자료_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss') + '.jpg';
  var blob = Utilities.newBlob(bytes, mime || 'image/jpeg', name);
  var file = DriveApp.getFolderById(INBOX_ID).createFile(blob);
  var fid = file.getId();

  var now = nowStr();
  var id = 'p_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  var thumbId = '';
  if (p.thumb) { try { thumbId = saveB64Image(id, p.thumb); } catch (e) {} }
  if (!thumbId) { try { thumbId = makeThumbFile(fid, id); } catch (e2) {} }

  var ai = null, status = '정상', ocr = '';
  if (getKey()) {
    try { ai = geminiAnalyze(fid); } catch (e) { ai = null; }
    if (ai && ai.ok) {
      var m = ai.data || {};
      ocr = String(m.ocr || '');
      status = String(m.confidence) === 'low' ? '글자 흐림' : (m.hasText === false ? '텍스트 없음' : '정상');
      if (!title && m.title) title = String(m.title).slice(0, 200);
      if (!body && m.detail) body = String(m.detail || '');
      var mm = m;
      return finishImageRow(p, role, id, fid, name, now, thumbId, ocr, status, title, body, category, author,
                            tagsGiven, mm.summary, mm.detail, mm.tags, mm.category);
    }
  }
  status = getKey() ? '요약 실패' : '요약 안 됨';
  return finishImageRow(p, role, id, fid, name, now, thumbId, ocr, status, title, body, category, author,
                        tagsGiven, '', '', [], '');
}

function finishImageRow(p, role, id, fid, name, now, thumbId, ocr, status, title, body, category, author,
                       tagsGiven, aiSummary, aiDetail, aiTags, aiCategory) {
  var sh = itemsSheet(), map = colMap(sh);
  var row = blankRow(map);
  var tags = tagsGiven.length ? tagsGiven : (aiTags || []);
  row[map['id'] - 1] = id;
  row[map['유형'] - 1] = '이미지';
  row[map['파일ID'] - 1] = fid;
  row[map['파일명'] - 1] = name;
  row[map['제목'] - 1] = (title || name.replace(/\.[^.]+$/, '')).slice(0, 200);
  row[map['작성자'] - 1] = author;
  row[map['본문'] - 1] = body;
  row[map['카테고리'] - 1] = (!p.category && aiCategory) ? normCategory(aiCategory) : category;
  row[map['태그'] - 1] = tags.map(function (t) { return '#' + String(t).replace(/^#/, ''); }).join(' ');
  row[map['OCR텍스트'] - 1] = String(ocr || '').slice(0, MAX_OCR_CHARS);
  row[map['요약'] - 1] = String(aiSummary || firstLine(body, 90) || '').slice(0, 300);
  row[map['상세요약'] - 1] = String(aiDetail || '');
  row[map['썸네일'] - 1] = thumbId || '';
  row[map['상태'] - 1] = status;
  row[map['등록시각'] - 1] = now;
  row[map['수정시각'] - 1] = now;
  sh.appendRow(row);
  return { ok: true, id: id, type: '이미지', title: row[map['제목'] - 1], status: status, thumb: !!thumbId };
}

function addPdfPost(p, role, b64, name, text) {
  b64 = String(b64).replace(/^data:[^,]+,/, '');
  var bytes;
  try { bytes = Utilities.base64Decode(b64); } catch (e) { return { ok: false, error: 'bad_base64' }; }
  if (!bytes.length) return { ok: false, error: 'empty' };
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, error: 'too_large' };
  name = String(name || '').trim() || ('자료_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss') + '.pdf');
  if (!/\.pdf$/i.test(name)) name += '.pdf';

  var file = DriveApp.getFolderById(INBOX_ID).createFile(Utilities.newBlob(bytes, 'application/pdf', name));
  var fid = file.getId();
  var now = nowStr();
  var id = 'p_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  var thumbId = '';
  if (p.thumb) { try { thumbId = saveB64Image(id, p.thumb); } catch (e) {} }
  if (!thumbId) { try { thumbId = makeThumbFile(fid, id); } catch (e2) {} }

  var ocr = String(text || '').trim();
  var status = ocr.length >= 20 ? '정상' : '텍스트 없음(스캔본)';
  var title = String(p.title || '').trim() || name.replace(/\.pdf$/i, '');
  var body = String(p.body || '').trim().slice(0, MAX_BODY_CHARS);
  var summary = '', detail = '', tags = splitTags(p.tags), category = normCategory(p.category);

  if (ocr.length >= 20 && getKey()) {
    var ai = geminiAnalyzeText(ocr);
    if (ai.ok) {
      var m = ai.data || {};
      if (!String(p.title || '').trim() && m.title) title = String(m.title).slice(0, 200);
      summary = String(m.summary || '').slice(0, 300);
      detail = String(m.detail || '');
      if (!tags.length && m.tags) tags = m.tags;
      if (!p.category && m.category) category = normCategory(m.category);
    } else status = '요약 실패';
  } else if (ocr.length >= 20) {
    status = '요약 안 됨';
  }

  var sh = itemsSheet(), map = colMap(sh);
  var row = blankRow(map);
  row[map['id'] - 1] = id;
  row[map['유형'] - 1] = 'PDF';
  row[map['파일ID'] - 1] = fid;
  row[map['파일명'] - 1] = name;
  row[map['제목'] - 1] = title.slice(0, 200);
  row[map['작성자'] - 1] = cleanAuthor(p.author, role);
  row[map['본문'] - 1] = body;
  row[map['카테고리'] - 1] = category;
  row[map['태그'] - 1] = tags.map(function (t) { return '#' + String(t).replace(/^#/, ''); }).join(' ');
  row[map['OCR텍스트'] - 1] = ocr.slice(0, MAX_OCR_CHARS);
  row[map['요약'] - 1] = summary;
  row[map['상세요약'] - 1] = detail;
  row[map['썸네일'] - 1] = thumbId || '';
  row[map['상태'] - 1] = status;
  row[map['등록시각'] - 1] = now;
  row[map['수정시각'] - 1] = now;
  sh.appendRow(row);
  return { ok: true, id: id, type: 'PDF', title: title, status: status, summary: summary, thumb: !!thumbId };
}

function addUrlPost(p, role, rawUrl, category, author) {
  var chk = normalizeUrl(rawUrl);
  if (!chk.ok) return { ok: false, error: chk.error };
  var key = urlKey(chk.url);
  var dup = findItemByUrl(key);
  if (dup && !p.force) {
    return { ok: true, duplicate: true, existing: { id: dup.id, title: dup.title, url: chk.url },
             note: '이미 올라온 링크입니다.' };
  }
  var pv = previewOf(chk.url);
  var now = nowStr();
  var id = 'p_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  var finalUrl = pv.finalUrl || chk.url;
  var title = String(p.title || '').trim() || pv.title || hostOf(finalUrl);
  var thumbId = '';
  if (pv.image) { try { thumbId = saveImageFromUrl(id, pv.image); } catch (e) {} }

  var tags = splitTags(p.tags), cat = category;
  var summary = pv.description || '', detail = '';
  if (pv.ok && getKey()) {
    try {
      var ai = geminiAnalyzeText(['URL: ' + finalUrl, '제목: ' + (pv.title || ''),
                                  '사이트: ' + (pv.siteName || pv.domain || ''),
                                  '설명: ' + (pv.description || '')].join('\n'));
      if (ai.ok) {
        var m = ai.data || {};
        if (!tags.length && m.tags) tags = m.tags;
        if (!p.category && m.category) cat = normCategory(m.category);
        if (m.detail) detail = m.detail;
        if (m.summary) summary = m.summary;
      }
    } catch (e2) {}
  }

  var sh = itemsSheet(), map = colMap(sh);
  var row = blankRow(map);
  row[map['id'] - 1] = id;
  row[map['유형'] - 1] = '링크';
  row[map['URL'] - 1] = finalUrl;
  row[map['제목'] - 1] = title.slice(0, 200);
  row[map['작성자'] - 1] = author;
  row[map['본문'] - 1] = String(p.body || '').slice(0, MAX_BODY_CHARS);
  row[map['카테고리'] - 1] = cat;
  row[map['태그'] - 1] = tags.map(function (t) { return '#' + String(t).replace(/^#/, ''); }).join(' ');
  row[map['요약'] - 1] = String(summary || '').slice(0, 300);
  row[map['상세요약'] - 1] = detail;
  row[map['썸네일'] - 1] = thumbId;
  row[map['상태'] - 1] = pv.ok ? '정상' : '미리보기 없음';
  row[map['등록시각'] - 1] = now;
  row[map['수정시각'] - 1] = now;
  sh.appendRow(row);
  return { ok: true, id: id, type: '링크', title: title, url: finalUrl, status: row[map['상태'] - 1], thumb: !!thumbId };
}

/** 브라우저가 PDF.js로 읽은 본문 글자를 받아 OCR 칸을 채우고 요약을 만든다. */
function pdfText(p) {
  var id = String(p.id || '');
  var found = findItem(id);
  if (!found) return { ok: false, error: 'not_found' };
  var sh = itemsSheet(), map = colMap(sh), row = found.hit.row;
  var text = String(p.text || '').trim();

  if (p.thumb) {
    var tid = saveB64Image(id, p.thumb);
    if (tid) sh.getRange(row, map['썸네일']).setValue(tid);
  }
  if (!text || text.length < 20) {
    sh.getRange(row, map['OCR텍스트']).setValue('');
    sh.getRange(row, map['상태']).setValue('텍스트 없음(스캔본)');
    return { ok: true, id: id, status: '텍스트 없음(스캔본)', chars: text.length };
  }
  sh.getRange(row, map['OCR텍스트']).setValue(text.slice(0, MAX_OCR_CHARS));
  if (!getKey()) {
    sh.getRange(row, map['상태']).setValue('요약 안 됨');
    return { ok: true, id: id, status: '요약 안 됨', chars: text.length };
  }
  var ai = geminiAnalyzeText(text);
  if (!ai.ok) {
    sh.getRange(row, map['상태']).setValue('요약 실패');
    return { ok: true, id: id, status: '요약 실패', chars: text.length };
  }
  var m = ai.data || {};
  if (m.title && !cell(found.hit.v, map, '제목')) sh.getRange(row, map['제목']).setValue(String(m.title).slice(0, 200));
  if (m.summary) sh.getRange(row, map['요약']).setValue(String(m.summary).slice(0, 300));
  if (m.detail) sh.getRange(row, map['상세요약']).setValue(String(m.detail));
  if (m.tags && m.tags.length && !cell(found.hit.v, map, '태그')) {
    sh.getRange(row, map['태그']).setValue(m.tags.map(function (t) { return '#' + String(t).replace(/^#/, ''); }).join(' '));
  }
  if (m.category && !cell(found.hit.v, map, '카테고리')) sh.getRange(row, map['카테고리']).setValue(normCategory(m.category));
  sh.getRange(row, map['상태']).setValue('정상');
  return { ok: true, id: id, status: '정상', summary: m.summary || '', chars: text.length };
}

/** AI 요약·태그 다시 만들기 (팀원도 실행 가능) */
function summarize(p, role) {
  var id = String(p.id || '');
  var found = findItem(id);
  if (!found) return { ok: false, error: 'not_found' };
  if (!getKey()) return { ok: false, error: 'no_key' };
  var map = found.data.map, v = found.hit.v, row = found.hit.row;
  var sh = itemsSheet();
  var fileId = cell(v, map, '파일ID');
  var ocr = cell(v, map, 'OCR텍스트');
  var body = cell(v, map, '본문');
  var m = {}, ok = false;

  if (ocr && ocr.trim().length >= 20) {
    var a1 = geminiAnalyzeText(ocr + '\n' + body);
    if (a1.ok) { m = a1.data || {}; ok = true; }
  } else if (fileId && /^image\//.test(String(DriveApp.getFileById(fileId).getMimeType()))) {
    var a2 = geminiAnalyze(fileId);
    if (a2.ok) { m = a2.data || {}; ok = true; }
  } else if (body.trim().length >= 10) {
    var a3 = geminiAnalyzeText(body);
    if (a3.ok) { m = a3.data || {}; ok = true; }
  }
  if (!ok) {
    sh.getRange(row, map['상태']).setValue('요약 실패');
    return { ok: false, error: 'ai_failed' };
  }
  if (m.summary) sh.getRange(row, map['요약']).setValue(String(m.summary).slice(0, 300));
  if (m.detail) sh.getRange(row, map['상세요약']).setValue(String(m.detail));
  if (m.tags && m.tags.length) {
    sh.getRange(row, map['태그']).setValue(m.tags.map(function (t) { return '#' + String(t).replace(/^#/, ''); }).join(' '));
  }
  if (m.category) sh.getRange(row, map['카테고리']).setValue(normCategory(m.category));
  if (m.ocr && !ocr) sh.getRange(row, map['OCR텍스트']).setValue(String(m.ocr).slice(0, MAX_OCR_CHARS));
  sh.getRange(row, map['상태']).setValue('정상');
  if (map['수정시각']) sh.getRange(row, map['수정시각']).setValue(nowStr());
  return { ok: true, id: id, summary: m.summary || '', tags: m.tags || [] };
}

/* ---------------------------------------------------------------- 파일 저장 도우미 */

function saveB64Image(itemId, b64) {
  try {
    var s = String(b64 || '').replace(/^data:[^,]+,/, '');
    if (!s) return '';
    var bytes = Utilities.base64Decode(s);
    if (!bytes.length || bytes.length > 3 * 1024 * 1024) return '';
    var head = String(b64).slice(0, 30).toLowerCase();
    var mime = head.indexOf('image/png') > 0 ? 'image/png' : 'image/jpeg';
    var ext = mime === 'image/png' ? '.png' : '.jpg';
    var blob = Utilities.newBlob(bytes, mime, itemId + ext);
    return DriveApp.getFolderById(INBOX_ID).createFile(blob).getId();
  } catch (e) { return ''; }
}

function makeThumbFile(fileId, rowId) {
  var blob = null;
  try {
    var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + fileId +
      '?fields=thumbnailLink&supportsAllDrives=true',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      var link = JSON.parse(res.getContentText()).thumbnailLink || '';
      if (link) {
        var img = UrlFetchApp.fetch(link.replace(/=s\d+(-c)?$/, '=w540'),
          { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
        if (img.getResponseCode() === 200) blob = img.getBlob();
      }
    }
  } catch (e) {}
  if (!blob) { try { blob = DriveApp.getFileById(fileId).getThumbnail(); } catch (e2) { blob = null; } }
  if (!blob) return '';
  try { return DriveApp.getFolderById(INBOX_ID).createFile(blob.setName(rowId + '_t.jpg')).getId(); }
  catch (e3) { return ''; }
}

function saveImageFromUrl(itemId, imageUrl) {
  var chk = normalizeUrl(imageUrl);
  if (!chk.ok) return '';
  var res = fetchLimited(chk.url, 'image/*,*/*;q=0.5', 3 * 1024 * 1024, 3);
  if (!res.ok) return '';
  if (res.mime && res.mime.indexOf('image/') !== 0) return '';
  var ext = res.mime.indexOf('png') >= 0 ? '.png' : (res.mime.indexOf('webp') >= 0 ? '.webp' : '.jpg');
  try { return DriveApp.getFolderById(INBOX_ID).createFile(res.blob.setName(itemId + ext)).getId(); }
  catch (e) { return ''; }
}

/* ---------------------------------------------------------------- 링크 미리보기 (SSRF 방어 포함) */
var PREVIEW_MAX_BYTES     = 5 * 1024 * 1024;
var PREVIEW_IMAGE_MAX     = 3 * 1024 * 1024;
var PREVIEW_MAX_REDIRECT  = 3;

function isPrivateHost(host) {
  var h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!h) return true;
  if (h === 'localhost' || h === '::1' || h === '0.0.0.0' || h === '::') return true;
  if (/\.(local|internal|localhost|home|lan|corp|intranet)$/.test(h)) return true;
  if (/^\d+$/.test(h)) return true;
  if (/^0x[0-9a-f]+$/i.test(h)) return true;
  var m4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m4) {
    var a = Number(m4[1]), b = Number(m4[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (h.indexOf(':') >= 0) {
    if (/^(fc|fd|fe80)/.test(h)) return true;
    var mapped = h.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
    if (mapped) return isPrivateHost(mapped[1]);
  }
  if (h.indexOf('.') < 0) return true;
  return false;
}

function normalizeUrl(raw) {
  var s = String(raw || '').trim();
  if (!s) return { ok: false, error: 'empty' };
  if (/^(javascript|data|file|vbscript|blob|about|ftp|chrome|intent):/i.test(s)) {
    return { ok: false, error: 'bad_scheme' };
  }
  if (!/^https?:\/\//i.test(s)) {
    if (/^[\w.-]+\.[a-z]{2,}(?:[\/?#]|$)/i.test(s)) s = 'https://' + s;
    else return { ok: false, error: 'bad_scheme' };
  }
  var m = s.match(/^(https?):\/\/([^\/?#]+)([^#]*)/i);
  if (!m) return { ok: false, error: 'bad_url' };
  var proto = m[1].toLowerCase();
  var authority = m[2];
  if (authority.indexOf('@') >= 0) return { ok: false, error: 'bad_url' };
  var host = authority.replace(/:\d+$/, '').toLowerCase();
  if (!host) return { ok: false, error: 'bad_url' };
  if (isPrivateHost(host)) return { ok: false, error: 'private_host' };
  var rest = m[3] || '';
  if (rest && rest.charAt(0) !== '/') rest = '/' + rest;
  return { ok: true, url: proto + '://' + authority + rest };
}

function resolveUrl(rel, base) {
  var r = String(rel || '').trim();
  if (!r) return '';
  if (/^https?:\/\//i.test(r)) return r;
  if (/^\/\//.test(r)) return (String(base).match(/^https?:/i) || ['https:'])[0] + r;
  var mb = String(base).match(/^(https?:\/\/[^\/]+)([^?#]*)/i);
  if (!mb) return r;
  if (r.charAt(0) === '/') return mb[1] + r;
  var path = mb[2] || '/';
  var dir = path.replace(/[^\/]*$/, '');
  return mb[1] + dir + r;
}

function decodeEntities(s) {
  return String(s == null ? '' : s)
    .replace(/&#x([0-9a-f]+);/gi, function (_, h) { try { return String.fromCharCode(parseInt(h, 16)); } catch (e) { return ''; } })
    .replace(/&#(\d+);/g, function (_, d) { try { return String.fromCharCode(parseInt(d, 10)); } catch (e) { return ''; } })
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function clip(s, n) {
  var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n) + '…' : t;
}

function parseHtmlMeta(html) {
  var out2 = { title: '', description: '', image: '', siteName: '', pageTitle: '' };
  var body = String(html || '').slice(0, 400000);
  var tags = body.match(/<meta\b[^>]*>/gi) || [];
  for (var i = 0; i < tags.length; i++) {
    var a = {}, re = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g, m;
    while ((m = re.exec(tags[i])) !== null) {
      a[m[1].toLowerCase()] = decodeEntities(m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : m[5]));
    }
    var key = String(a.property || a.name || '').toLowerCase();
    var val = a.content || '';
    if (!key || !val) continue;
    if (key === 'og:title' && !out2.title) out2.title = val;
    else if (key === 'og:description' && !out2.description) out2.description = val;
    else if ((key === 'og:image' || key === 'og:image:url' || key === 'og:image:secure_url') && !out2.image) out2.image = val;
    else if (key === 'og:site_name' && !out2.siteName) out2.siteName = val;
    else if (key === 'twitter:title' && !out2.title) out2.title = val;
    else if (key === 'twitter:description' && !out2.description) out2.description = val;
    else if (key === 'twitter:image' && !out2.image) out2.image = val;
    else if (key === 'description' && !out2.description) out2.description = val;
  }
  var t = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (t) out2.pageTitle = clip(decodeEntities(t[1]), 200);
  out2.title = clip(decodeEntities(out2.title), 200);
  out2.description = clip(decodeEntities(out2.description), 600);
  out2.siteName = clip(decodeEntities(out2.siteName), 60);
  return out2;
}

function fetchLimited(url, accept, maxBytes, maxRedirects) {
  var cur = url, hops = 0;
  while (true) {
    var res;
    try {
      res = UrlFetchApp.fetch(cur, {
        method: 'get',
        headers: { 'Accept': accept, 'Accept-Language': 'ko-KR,ko;q=0.9' },
        followRedirects: false,
        muteHttpExceptions: true,
        validateHttpsCertificates: true
      });
    } catch (e) {
      return { ok: false, error: 'fetch_failed', message: String((e && e.message) || e).slice(0, 120) };
    }
    var code = res.getResponseCode();
    if (code >= 300 && code < 400) {
      var loc = '';
      try { var hs = res.getHeaders(); loc = hs['Location'] || hs['location'] || ''; } catch (e2) {}
      if (!loc) return { ok: false, error: 'redirect_no_location' };
      hops++;
      if (hops > maxRedirects) return { ok: false, error: 'too_many_redirects' };
      var chk = normalizeUrl(resolveUrl(loc, cur));
      if (!chk.ok) return { ok: false, error: 'redirect_blocked' };
      cur = chk.url;
      continue;
    }
    if (code !== 200) return { ok: false, error: 'http_' + code };
    var len = 0;
    try { var h2 = res.getHeaders(); len = Number(h2['Content-Length'] || h2['content-length'] || 0) || 0; } catch (e3) {}
    if (len && len > maxBytes) return { ok: false, error: 'too_large' };
    var blob, bytes;
    try { blob = res.getBlob(); bytes = blob.getBytes(); } catch (e4) { return { ok: false, error: 'read_failed' }; }
    if (bytes.length > maxBytes) return { ok: false, error: 'too_large' };
    var text = '';
    if (maxBytes !== PREVIEW_IMAGE_MAX) {
      try { text = blob.getDataAsString('UTF-8'); } catch (e5) { text = res.getContentText(); }
    }
    return { ok: true, code: code, url: cur, mime: String(blob.getContentType() || '').toLowerCase(), text: text, blob: blob, bytes: bytes };
  }
}

var YT_ID_RE = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
function youtubeId(u) { var m = String(u || '').match(YT_ID_RE); return m ? m[1] : ''; }

function previewYouTube(vid) {
  var watch = 'https://www.youtube.com/watch?v=' + vid;
  var p = { ok: false, url: watch, finalUrl: watch, domain: 'youtube.com', title: '', description: '',
            image: '', siteName: 'YouTube', error: '' };
  var res = fetchLimited('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(watch),
                         'application/json', 256 * 1024, 1);
  if (res.ok) {
    try {
      var j = JSON.parse(res.text);
      p.title = clip(j.title || '', 200);
      p.description = j.author_name ? (clip(j.author_name, 80) + ' · YouTube 영상') : 'YouTube 영상';
      if (j.thumbnail_url) { var chk = normalizeUrl(j.thumbnail_url); p.image = chk.ok ? chk.url : ''; }
    } catch (e) {}
  }
  if (!p.image) p.image = 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg';
  p.ok = !!(p.title || p.image);
  if (!p.ok) p.error = res.ok ? 'no_meta' : res.error;
  return p;
}

function previewOf(rawUrl) {
  var chk = normalizeUrl(rawUrl);
  var p = { ok: false, url: String(rawUrl || '').trim(), finalUrl: '', domain: '', title: '', description: '',
            image: '', siteName: '', error: '' };
  if (!chk.ok) { p.error = chk.error; return p; }
  var vid = youtubeId(chk.url);
  if (vid) return previewYouTube(vid);
  p.url = chk.url; p.finalUrl = chk.url; p.domain = hostOf(chk.url);
  var res = fetchLimited(chk.url, 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8', PREVIEW_MAX_BYTES, PREVIEW_MAX_REDIRECT);
  if (!res.ok) { p.error = res.error; return p; }
  p.finalUrl = res.url;
  p.domain = hostOf(res.url) || p.domain;
  if (res.mime && res.mime.indexOf('html') < 0 && res.mime.indexOf('xml') < 0) { p.error = 'not_html'; return p; }
  var meta = parseHtmlMeta(res.text);
  p.title = meta.title || meta.pageTitle || '';
  p.description = meta.description || '';
  p.siteName = meta.siteName || '';
  if (meta.image) {
    var img = resolveUrl(meta.image, res.url);
    var ichk = normalizeUrl(img);
    p.image = ichk.ok ? ichk.url : '';
  }
  p.ok = !!(p.title || p.description || p.image);
  if (!p.ok) p.error = 'no_meta';
  return p;
}

function urlKey(raw) {
  var s = String(raw || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  var m = s.match(/^(https?):\/\/([^\/?#]+)([^?#]*)/i);
  if (!m) return s.toLowerCase();
  var host = m[2].toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '');
  var path = m[3] || '/';
  var q = '';
  var qm = s.match(/\?([^#]*)/);
  if (qm) {
    var keep = [];
    var parts = qm[1].split('&');
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      var k = decodeURIComponent(kv[0] || '').toLowerCase();
      if (/^(utm_|fbclid|gclid|igshid|si|spm|ref|ref_src|share|sharer)/.test(k)) continue;
      keep.push(kv[0] + (kv.length > 1 ? '=' + kv[1] : ''));
    }
    q = keep.join('&');
  }
  if (host === 'youtu.be') { var v = path.replace(/^\//, ''); host = 'youtube.com'; path = '/watch'; q = 'v=' + v; }
  if (host === 'm.youtube.com') host = 'youtube.com';
  if (path.length > 1 && path.charAt(path.length - 1) === '/') path = path.slice(0, -1);
  return host + path + (q ? '?' + q : '');
}

function findItemByUrl(key) {
  if (!key) return null;
  var data = readItems(), map = data.map;
  for (var i = 0; i < data.items.length; i++) {
    var u = cell(data.items[i].v, map, 'URL');
    if (u && urlKey(u) === key) {
      return { id: cell(data.items[i].v, map, 'id'),
               title: cell(data.items[i].v, map, '제목') || u };
    }
  }
  return null;
}

/* ---------------------------------------------------------------- Gemini 키 */
function getKey() {
  return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '';
}

function setKey(p, role) {
  var deny = masterOnly(role); if (deny) return deny;
  var key = String(p.key || '').trim();
  if (!key) {
    PropertiesService.getScriptProperties().deleteProperty('GEMINI_API_KEY');
    return { ok: true, hasKey: false };
  }
  if (key.length < 20) return { ok: false, error: 'bad_key' };
  PropertiesService.getScriptProperties().setProperty('GEMINI_API_KEY', key);
  return { ok: true, hasKey: true, model: GEMINI_MODEL };
}

function keyStatus() { return { ok: true, hasKey: !!getKey(), model: GEMINI_MODEL }; }

/* ---------------------------------------------------------------- Gemini 호출 */
var PROMPT_TEXT = [
  '아래 글자는 보험설계사 팀이 함께 쓰는 자료실에 올린 자료(본문·PDF에서 읽은 글자)다.',
  '팀원이 나중에 다시 찾아 볼 수 있게 정리한다. 아래 형식의 JSON만 출력하라. 설명·코드블록 없이 JSON 하나만.',
  '{',
  '  "title": "게시글 제목(30자 안팎)",',
  '  "summary": "핵심 한 줄(50자 안팎)",',
  '  "detail": "수치·조건·예외·주의사항 중심으로 3~8줄",',
  '  "tags": ["태그", "..."],',
  '  "category": "영업자료|보상/청구|상품/시책|업무가이드|기타",',
  '  "makeDate": "YYYY-MM-DD 또는 빈 문자열"',
  '}',
  '규칙:',
  '- 글자에 없는 내용을 만들지 않는다. 확실하지 않으면 빈 문자열로 두거나 "확인 필요"라고 쓴다.',
  '- summary는 한 문장. 광고문구·추임새 없이 사실만.',
  '- detail은 보장·기간·금액·면책·서류처럼 나중에 다시 볼 숫자와 조건을 위주로.',
  '- category는 반드시 위 다섯 중 하나만 고른다.',
  '- 고객의 주민번호·계좌번호는 옮기지 말고 [민감정보]로 가린다.'
].join('\n');

function geminiCall(payload) {
  var key = getKey();
  if (!key) return { ok: false, error: 'no_key' };
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
            GEMINI_MODEL + ':generateContent?key=' + encodeURIComponent(key);
  var res = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  var outText = res.getContentText();
  if (code !== 200) return { ok: false, error: 'gemini_' + code, message: outText.slice(0, 300) };
  var data;
  try { data = JSON.parse(outText); } catch (e) { return { ok: false, error: 'bad_json' }; }
  var json = '';
  try { json = data.candidates[0].content.parts.map(function (x) { return x.text || ''; }).join(''); }
  catch (e2) { return { ok: false, error: 'no_candidate' }; }
  json = json.replace(/^```(json)?/i, '').replace(/```$/, '').trim();
  try { return { ok: true, data: JSON.parse(json) }; }
  catch (e3) { return { ok: false, error: 'parse_failed', message: json.slice(0, 300) }; }
}

function geminiAnalyzeText(text) {
  var body = String(text || '').trim();
  if (body.length < 10) return { ok: false, error: 'too_short' };
  if (body.length > 16000) body = body.slice(0, 16000);
  return geminiCall({
    contents: [{ parts: [{ text: PROMPT_TEXT + '\n----\n' + body }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
  });
}

var PROMPT_IMAGE = [
  '이미지 한 장을 보험설계사 팀의 자료실에 올리려 한다.',
  '아래 형식의 JSON만 출력하라. 설명·코드블록 없이 JSON 하나만.',
  '{',
  '  "hasText": true/false,',
  '  "ocr": "화면에 보이는 글자를 위→아래 순서로 그대로 옮긴다",',
  '  "title": "게시글 제목(25자 안팎)",',
  '  "summary": "핵심 한 줄(45자 안팎)",',
  '  "detail": "수치·조건·예외·주의사항 중심으로 3~8줄",',
  '  "tags": ["태그", "..."],',
  '  "category": "영업자료|보상/청구|상품/시책|업무가이드|기타",',
  '  "confidence": "high|low"',
  '}',
  '규칙:',
  '- ocr에는 보이는 글자만. 없는 문장을 만들지 않는다. 가려지거나 흐려서 읽기 어려운 곳은 [?]로 표시하고 confidence를 low로 한다.',
  '- 글자가 거의 없는 사진이면 hasText를 false로, ocr를 빈 문자열로.',
  '- summary는 한 문장. 광고문구·추임새 없이 사실만.',
  '- category는 반드시 위 다섯 중 하나만 고른다.',
  '- 고객의 주민번호·계좌번호는 옮기지 말고 [민감정보]로 가린다.'
].join('\n');

function geminiAnalyze(fileId) {
  var file = DriveApp.getFileById(fileId);
  var blob = file.getBlob();
  var mime = blob.getContentType() || 'image/jpeg';
  var bytes = blob.getBytes();
  if (bytes.length > 18 * 1024 * 1024) return { ok: false, error: 'too_large' };
  return geminiCall({
    contents: [{ parts: [
      { text: PROMPT_IMAGE },
      { inline_data: { mime_type: mime, data: Utilities.base64Encode(bytes) } }
    ] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
  });
}

/* ---------------------------------------------------------------- 진단용 */
function setupCheck() {
  var sh = itemsSheet(); commentsSheet(); linksSheet();
  var out2 = [];
  out2.push('시트: ' + ss().getName());
  out2.push('드라이브 폴더: ' + DriveApp.getFolderById(INBOX_ID).getName());
  out2.push('자료 행: ' + Math.max(0, sh.getLastRow() - 1));
  out2.push('카테고리: ' + CATEGORIES.join(' · '));
  out2.push('Gemini 키: ' + (getKey() ? '있음' : '없음'));
  out2.push('비밀번호 설정: ' + (configured() ? 'OK (팀원·마스터 분리됨)' : '★ 아직 안 됨 — MEMBER_PASSCODE / MASTER_PASSCODE 를 본인 값으로 바꾸세요'));
  out2.push('버전 ' + VERSION);
  Logger.log(out2.join('\n'));
  return out2.join('\n');
}
