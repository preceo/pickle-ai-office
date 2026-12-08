/**
 * 보장분석 매트릭스 — Apps Script 백엔드 (v0.1)
 * ------------------------------------------------------------------
 * bojang.html 이 PDF를 처리한 뒤 이 웹앱으로 한 줄을 보내면,
 * '고객데이터' 시트에 추가하거나(같은 고객·같은 분석일이면) 그 줄만 갱신합니다.
 *  - 덮어쓰기·삭제는 하지 않습니다. 추가와 갱신만.
 *  - 금액은 원 단위 숫자로 들어갑니다.
 *
 * 설치 (한 번만):
 *  1) 구글 시트 '보장분석 매트릭스'를 엽니다.  (확장 프로그램 → Apps Script)
 *  2) 아래 CONFIG 의 SHEET_ID 를 그 시트 ID로 바꿉니다. (주소의 /d/.../edit 사이 값)
 *  3) 프로젝트 설정 → 스크립트 속성에  BOJANG_KEY = 원하는 비밀번호  를 넣습니다.
 *  4) 배포 → 새 배포 → 유형 '웹 앱' / 실행 '나' / 액세스 '모든 사용자'
 *  5) 나온 /exec 주소와 3)의 비밀번호를 bojang.html 의 '시트에 저장' 칸에 넣습니다.
 * ------------------------------------------------------------------
 */

var CONFIG = {
  SHEET_ID: 'PUT_SPREADSHEET_ID_HERE',
  TAB_CUSTOMER: '고객데이터',
  TAB_CONTRACT: '계약상세',
  TAB_CLAIM: '청구이력'
};

function doPost(e) {
  var out = { ok: false };
  try {
    var body = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty('BOJANG_KEY') || '';
    if (key && body.key !== key) return json({ ok: false, error: 'unauthorized' });
    if (body.action !== 'bojang_add') return json({ ok: false, error: 'unknown action' });

    var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
    var sh = ss.getSheetByName(CONFIG.TAB_CUSTOMER);
    var values = body.values || [];
    if (!values.length) return json({ ok: false, error: 'empty row' });

    var name = String(values[1] || '');
    var date = String(values[4] || '');
    var keyCell = String(values[0] || '');

    /* 같은 고객(고객키) + 같은 분석일 → 그 줄만 갱신, 아니면 새 줄 */
    var last = sh.getLastRow();
    var target = 0;
    if (last >= 2) {
      var col = sh.getRange(2, 1, last - 1, 5).getValues();
      for (var i = 0; i < col.length; i++) {
        if (String(col[i][0]) === keyCell && String(col[i][4]) === date) { target = i + 2; break; }
      }
    }
    if (target) sh.getRange(target, 1, 1, values.length).setValues([values]);
    else {
      target = last + 1;
      sh.getRange(target, 1, 1, values.length).setValues([values]);
    }

    /* 동명이인 표시 — 이름만 같은 줄이 2건 이상이면 '중복 의심' 칸에 적는다 */
    var names = sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues();
    var same = 0;
    for (var j = 0; j < names.length; j++) if (String(names[j][0]) === name) same++;
    if (same > 1) {
      var dupCol = values.length; /* 중복의심 열 위치는 values 순서에서 찾는다 */
      var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
      for (var k = 0; k < header.length; k++) if (String(header[k]) === '중복의심') { dupCol = k + 1; break; }
      sh.getRange(target, dupCol).setValue('동명이인 ' + same + '명 — 확인 필요');
    }

    /* 계약상세 — 같은 고객·같은 분석일의 기존 줄은 지우지 않고, 새 계약만 덧붙인다 */
    var cs = ss.getSheetByName(CONFIG.TAB_CONTRACT);
    if (cs && body.contracts && body.contracts.length) {
      var hdr = cs.getRange(1, 1, 1, cs.getLastColumn()).getValues()[0];
      var rows = body.contracts.map(function (c) {
        return hdr.map(function (h) {
          var v = c[h];
          return (v === undefined || v === null) ? '' : v;
        });
      });
      cs.getRange(cs.getLastRow() + 1, 1, rows.length, hdr.length).setValues(rows);
    }
    return json({ ok: true, row: target, duplicated: same > 1 ? same : 0 });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function doGet() {
  return json({ ok: true, service: 'bojang-matrix', version: '0.1' });
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** 대시보드에서 이름으로 찾기 (메뉴) — 시트 수식이 깨졌을 때 대신 씁니다 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('보장분석')
    .addItem('이름으로 찾기', 'findByNamePrompt')
    .addToUi();
}

function findByNamePrompt() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('이름으로 찾기', '고객 이름(일부 글자 가능)', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var q = res.getResponseText().trim();
  if (!q) return;
  var sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.TAB_CUSTOMER);
  var last = sh.getLastRow();
  if (last < 2) { ui.alert('고객 데이터가 없습니다.'); return; }
  var wide = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
  var hdr = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var idx = {};
  hdr.forEach(function (h, i) { idx[String(h)] = i; });
  var hits = wide.filter(function (r) { return String(r[idx['고객명']]).indexOf(q) >= 0; });
  if (!hits.length) { ui.alert('"' + q + '" 에 해당하는 고객이 없습니다.'); return; }
  var msg = hits.map(function (r, i) {
    return (i + 1) + ') ' + r[idx['고객명']] + ' · ' + r[idx['나이']] + '세 ' + r[idx['성별']]
      + '\n   월 ' + Number(r[idx['월보험료']] || 0).toLocaleString() + '원 · 계약 ' + r[idx['계약수']] + '건 · 공백 ' + r[idx['공백수']] + '개'
      + '\n   ' + (r[idx['상담포인트']] || '') + (r[idx['중복의심']] ? '\n   ⚠ ' + r[idx['중복의심']] : '');
  }).join('\n\n');
  ui.alert('"' + q + '" 검색 결과 ' + hits.length + '명', msg, ui.ButtonSet.OK);
}
