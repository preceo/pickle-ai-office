/* =============================================================================
   보장분석 요약 — 코어 엔진 (v0.1)
   KB손해보험 보장분석 PDF에서 뽑은 텍스트 조각(pdf.js)만 받아
   ① 고객 모델(계약·담보) ② 의미 문장 ③ 규칙 판정 ④ 시즌 포커스 ⑤ 매트릭스 행을 만든다.
   — DOM·네트워크를 쓰지 않는 순수 함수만 둡니다. (node에서 단독 시험 가능)
   — 규칙은 전부 JSON(bojang/*.json). 코드에 약관 수치를 박지 않습니다.
   ============================================================================= */
(function (root) {
  'use strict';

  /* ---------------------------------------------------------------- 기본 도구 */
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\s\u00a0]/g, '')
      .replace(/[（]/g, '(').replace(/[）]/g, ')')
      .replace(/[／]/g, '/')
      .replace(/[·・ㆍ]/g, '');
  }

  /* "1억 1,500만" → 115000000 / "27만" → 270000 */
  function num(s) {
    var t = String(s == null ? '' : s).replace(/\s+/g, '').replace(/원$/, '').replace(/,/g, '');
    if (!t || t === '-' || t === '–' || t === '없음' || t === '미가입') return 0;
    t = t.replace(/^[-+]/g, '');
    if (/^\d+(\.\d+)?$/.test(t)) return Math.round(parseFloat(t)); // 단위 없는 숫자는 원 단위
    var m = t.match(/^(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)만)?(?:(\d+(?:\.\d+)?)천)?$/);
    if (!m) return 0;
    var v = 0;
    if (m[1]) v += parseFloat(m[1]) * 1e8;
    if (m[2]) v += parseFloat(m[2]) * 1e4;
    if (m[3]) v += parseFloat(m[3]) * 1e3;
    return Math.round(v);
  }

  /* 금액 문자열 — 화면·인쇄용 ("3,000만 원") */
  function won(v) {
    v = Math.round(Number(v) || 0);
    if (!v) return '0원';
    var neg = v < 0; v = Math.abs(v);
    var eok = Math.floor(v / 1e8), man = Math.round((v % 1e8) / 1e4);
    var s = '';
    if (eok) s += eok.toLocaleString('ko-KR') + '억';
    if (man || !eok) { if (s) s += ' '; s += man.toLocaleString('ko-KR') + '만'; }
    return (neg ? '-' : '') + s + ' 원';
  }
  /* 좁은 칸용 ("3,000만") */
  function wonShort(v) {
    return won(v).replace(/ 원$/, '');
  }
  function pct(a, b) {
    if (!b) return 0;
    return Math.round((a / b) * 100);
  }

  /* ---------------------------------------------------------------- 줄·칸 */
  function linesOf(items, opt) {
    opt = opt || {};
    var rows = [];
    (items || []).forEach(function (it) {
      var t = String(it && it.s != null ? it.s : '');
      if (!t.trim()) return;
      rows.push({ s: t, x: Number(it.x) || 0, y: Number(it.y) || 0, w: Number(it.w) || 0 });
    });
    rows.sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); });

    var lines = [], cur = null;
    rows.forEach(function (r) {
      if (!cur || Math.abs(cur.y - r.y) > 3.2) { cur = { y: r.y, items: [r] }; lines.push(cur); }
      else { cur.items.push(r); cur.y = (cur.y * (cur.items.length - 1) + r.y) / cur.items.length; }
    });
    lines.forEach(function (l) {
      l.items.sort(function (a, b) { return a.x - b.x; });
      var cells = [], text = '', cx = 0, cx1 = 0, prev = null;
      l.items.forEach(function (it) {
        if (prev) {
          var gap = it.x - (prev.x + prev.w);
          if (gap > 4.5 || it.x < prev.x - 1) { if (text) { cells.push({ t: text, x: cx, x1: cx1 }); text = ''; } }
          else if (gap > 0.9 && text && !/\s$/.test(text)) text += ' ';
        }
        if (!text) cx = it.x;
        text += it.s;
        cx1 = Math.max(cx1, it.x + it.w);
        prev = it;
      });
      if (text) cells.push({ t: text, x: cx, x1: cx1 });
      l.cells = cells;
      l.text = cells.map(function (c) { return c.t; }).join(' ');
    });
    return lines;
  }

  /* ---------------------------------------------------------------- 표준 37담보 */
  var GROUPS = [
    { key: 'life', title: '사망 · 장해', items: ['상해사망', '질병사망', '상해80%미만후유장해', '질병80%미만후유장해'] },
    { key: 'care', title: '치매 · 간병', items: ['장기요양간병비', '경증치매진단', '간병인/간호간병상해일당', '간병인/간호간병질병일당'] },
    { key: 'cancer', title: '암 진단', items: ['일반암', '유사암', '고액암', '고액(표적)항암치료비'] },
    { key: 'brain', title: '뇌 · 심장', items: ['뇌혈관질환', '뇌졸중', '뇌출혈', '허혈성심장질환', '급성심근경색증'] },
    { key: 'medical', title: '실손 의료비', items: ['상해입원의료비', '상해통원의료비', '질병입원의료비', '질병통원의료비', '3대비급여실손'] },
    { key: 'surgery', title: '수술 · 입원', items: ['상해수술비', '질병수술비', '암수술비', '뇌혈관질환수술비', '허혈성심장질환수술비', '상해입원일당', '질병입원일당'] },
    { key: 'driver', title: '운전자 · 기타', items: ['벌금(대인/스쿨존/대물)', '교통사고처리지원금', '변호사선임비용', '자동차사고부상', '골절진단비', '보철치료비', '가족/일상/자녀배상', '화재벌금'] }
  ];
  var COVS = [];
  GROUPS.forEach(function (g) { g.items.forEach(function (n) { COVS.push({ name: n, group: g.key, title: g.title }); }); });

  /* 요약표의 이름 → 표준 이름 (담보명이 조금 달라도 찾도록) */
  var LOOKUP = (function () {
    var m = {};
    COVS.forEach(function (c) {
      [c.name, c.name.replace(/\([^)]*\)/g, ''), c.name.replace(/80%미만/, ''), c.name.replace(/\//g, '')].forEach(function (k) {
        var n = norm(k);
        if (n && !m[n]) m[n] = c.name;
      });
    });
    var alias = {
      '간병인간호간병상해일당': '간병인/간호간병상해일당',
      '간병인간호간병질병일당': '간병인/간호간병질병일당',
      '고액표적항암치료비': '고액(표적)항암치료비',
      '고액항암치료비': '고액(표적)항암치료비',
      '표적항암치료비': '고액(표적)항암치료비',
      '벌금': '벌금(대인/스쿨존/대물)',
      '벌금대인스쿨존대물': '벌금(대인/스쿨존/대물)',
      '가족일상자녀배상': '가족/일상/자녀배상',
      '3대비급여': '3대비급여실손',
      '장기요양간병비1급': '장기요양간병비'
    };
    Object.keys(alias).forEach(function (k) { var n = norm(k); if (!m[n]) m[n] = alias[k]; });
    return m;
  })();

  /* 상세페이지의 '신정원담보명' → 37담보 (여기 없는 것은 37 밖 담보) */
  var STD_MAP = {
    '상해사망': '상해사망', '질병사망': '질병사망',
    '상해후유장해': '상해80%미만후유장해', '상해80%미만후유장해': '상해80%미만후유장해',
    '질병후유장해': '질병80%미만후유장해', '질병80%미만후유장해': '질병80%미만후유장해',
    '장기요양간병비': '장기요양간병비', '장기요양간병비(1급)': '장기요양간병비',
    '경증치매진단': '경증치매진단',
    '간병인상해입원일당': '간병인/간호간병상해일당', '상해간호·간병통합서비스사용일당': '간병인/간호간병상해일당',
    '간병인질병입원일당': '간병인/간호간병질병일당', '질병간호·간병통합서비스사용일당': '간병인/간호간병질병일당',
    '일반암': '일반암', '암진단': '일반암', '암진단(유병자)': '일반암', '암진단비': '일반암',
    '유사암': '유사암', '소액암진단(유사암진단)': '유사암', '유사암진단': '유사암',
    '고액암': '고액암', '고액암진단': '고액암',
    '고액(표적)항암치료비': '고액(표적)항암치료비',
    '뇌혈관질환': '뇌혈관질환', '뇌혈관질환진단': '뇌혈관질환',
    '뇌졸중': '뇌졸중', '뇌졸중진단': '뇌졸중',
    '뇌출혈': '뇌출혈', '뇌출혈진단': '뇌출혈',
    '허혈성심장질환': '허혈성심장질환', '급성심근경색증': '급성심근경색증',
    '상해입원의료비': '상해입원의료비', '상해통원의료비': '상해통원의료비',
    '질병입원의료비': '질병입원의료비', '질병통원의료비': '질병통원의료비',
    '3대비급여실손': '3대비급여실손',
    '상해수술': '상해수술비', '상해수술비': '상해수술비',
    '질병수술': '질병수술비', '질병수술비': '질병수술비',
    '암수술': '암수술비', '암수술비': '암수술비',
    '뇌혈관질환수술': '뇌혈관질환수술비', '뇌혈관질환수술비': '뇌혈관질환수술비',
    '허혈성심장질환수술': '허혈성심장질환수술비', '허혈성심장질환수술비': '허혈성심장질환수술비',
    '상해입원일당': '상해입원일당', '질병입원일당': '질병입원일당',
    '벌금': '벌금(대인/스쿨존/대물)', '벌금(대인/스쿨존/대물)': '벌금(대인/스쿨존/대물)',
    '교통사고처리지원금': '교통사고처리지원금', '변호사선임비용': '변호사선임비용',
    '자동차사고부상': '자동차사고부상', '골절진단': '골절진단비', '골절진단비': '골절진단비',
    '보철치료': '보철치료비', '보철치료비': '보철치료비',
    '일상생활배상책임': '가족/일상/자녀배상', '가족일상배상책임': '가족/일상/자녀배상',
    '가족/일상/자녀배상': '가족/일상/자녀배상', '화재벌금': '화재벌금'
  };
  var STDN = (function () {
    var m = {};
    Object.keys(STD_MAP).forEach(function (k) { var n = norm(k); if (!m[n]) m[n] = STD_MAP[k]; });
    return m;
  })();
  function stdOf(name) {
    var n = norm(name);
    if (STDN[n]) return STDN[n];
    if (!n) return '';
    if (LOOKUP[n]) return LOOKUP[n];
    /* 괄호 속 수식어를 걷어내고 다시 */
    var base = norm(String(name).replace(/\([^)]*\)/g, ''));
    if (STDN[base]) return STDN[base];
    if (LOOKUP[base]) return LOOKUP[base];
    /* 실손 의료비 줄: '상해(일반상해,전체상해를 의미)의료비(입원+통원)' 같은 긴 이름 */
    var flat = norm(name);
    if (flat.indexOf('의료비') >= 0) {
      var who = flat.indexOf('상해') === 0 ? '상해' : (flat.indexOf('질병') === 0 ? '질병' : '');
      if (who) {
        if (flat.indexOf('입원') >= 0 && flat.indexOf('통원') < 0) return who + '입원의료비';
        if (flat.indexOf('통원') >= 0 && flat.indexOf('입원') < 0) return who + '통원의료비';
        if (flat.indexOf('입원') >= 0 && flat.indexOf('통원') >= 0) return who + '입원의료비';
      }
    }
    return '';
  }

  /* ---------------------------------------------------------------- 페이지 종류 */
  function pageKind(lines) {
    var head = (lines[0] ? lines[0].text : '') + ' ' + (lines[1] ? lines[1].text : '');
    var t = head.replace(/\s/g, '');
    if (t.indexOf('전체보장현황') >= 0) return 'summary';
    if (t.indexOf('전체계약리스트') >= 0) return 'contracts';
    if (t.indexOf('상품별가입담보상세') >= 0) return 'detail';
    if (t.indexOf('상품별가입현황') >= 0) return 'products';
    if (t.indexOf('담보별가입현황') >= 0) return 'matrix';
    if (t.indexOf('실효/해지') >= 0 || t.indexOf('해지계약현황') >= 0) return 'lapsed';
    if (t.indexOf('전체담보진단현황') >= 0) return 'diag';
    if (t.indexOf('담보별진단현황') >= 0) return 'diagBig';
    if (t.indexOf('자동차보험조회') >= 0) return 'car';
    if (t.indexOf('상품별진단현황') >= 0) return 'diagProduct';
    return 'other';
  }

  /* ---------------------------------------------------------------- 고객 */
  function parseWho(pages) {
    var who = { name: '', age: 0, gender: '', birth: '', birthMasked: false };
    /* 생년월일 또는 주민번호 앞자리 (마스킹된 값은 쓰지 않음) */
    for (var q = 0; q < pages.length; q++) {
      var ql = pages[q].lines || [];
      for (var z = 0; z < ql.length; z++) {
        var tx = ql[z].text;
        var mb = tx.match(/(19|20)\d{2}[-.](\d{2})[-.](\d{2})/);
        if (/\d{4}[-.]\*{1,2}[-.]\*{1,2}|\d{6}-\*{7}/.test(tx)) who.birthMasked = true;
        if (mb && /생년|주민|생일/.test(tx)) who.birth = mb[1] + '-' + mb[2] + '-' + mb[3];
      }
    }
    /* 1차: '이름 (45세 ,여자)' 가 있는 줄 전체를 먼저 찾는다 */
    for (var p = 0; p < pages.length && !who.age; p++) {
      var ls = pages[p].lines || [];
      for (var i = 0; i < ls.length; i++) {
        var t = ls[i].text.replace(/\s+/g, ' ');
        var m = t.match(/([^\s(]{1,20})\s*\(\s*(\d{1,3})\s*세\s*,\s*(남자|여자|남|여)/)
          || t.replace(/\s+/g, '').match(/([^\s(]{1,20})\((\d{1,3})세,(남자|여자|남|여)/);
        if (m) {
          who.name = m[1].replace(/님$/, '');
          who.age = parseInt(m[2], 10) || 0;
          who.gender = m[3].indexOf('여') === 0 ? '여자' : '남자';
          break;
        }
      }
    }
    /* 2차: 나이 표기가 없으면 '이름님의' 로 이름만 */
    if (!who.name) {
      for (var p2 = 0; p2 < pages.length && !who.name; p2++) {
        var ls2 = pages[p2].lines || [];
        for (var k = 0; k < ls2.length; k++) {
          var m2 = ls2[k].text.match(/([^\s(]{1,20})\s*님의/);
          if (m2) { who.name = m2[1]; break; }
        }
      }
    }
    return who;
  }

  function parseAnalysisDate(pages) {
    for (var p = 0; p < pages.length; p++) {
      var ls = pages[p].lines || [];
      for (var i = 0; i < ls.length; i++) {
        var m = ls[i].text.match(/(20\d{2})[-.](\d{2})[-.](\d{2})/);
        if (m) return m[1] + '-' + m[2] + '-' + m[3];
      }
    }
    return '';
  }

  /* ---------------------------------------------------------------- 요약표 (37담보) */
  function parseSummary(pages) {
    var out = { contracts: 0, premium: 0, cov: {} };
    (pages || []).forEach(function (pg) {
      (pg.lines || []).forEach(function (l) {
        var cells = l.cells || [];
        if (!cells.length) return;
        /* 계약수 · 보험료 */
        for (var c = 0; c < cells.length; c++) {
          var t = cells[c].t.replace(/\s/g, '');
          if (/^\d{1,3}(,\d{3})+$/.test(t) && num(t) >= 10000 && !out.premium) {
            out.premium = num(t);
            for (var k = 0; k < cells.length; k++) {
              if (k === c) continue;
              var t2 = cells[k].t.replace(/\s/g, '');
              if (/^\d{1,3}$/.test(t2) && Number(t2) > 0 && Number(t2) < 30) out.contracts = Number(t2);
            }
          }
        }
        /* 담보 이름 + 금액들 */
        var hit = -1, name = '';
        for (var i = 0; i < cells.length && i < 3; i++) {
          var probe = norm(cells.slice(0, i + 1).map(function (x) { return x.t; }).join(''));
          var std = LOOKUP[probe];
          if (std) { hit = i; name = std; break; }
        }
        if (hit < 0) return;
        var rest = cells.slice(hit + 1);
        if (!rest.length) return;
        var total = num(rest[0].t), sectors = [];
        for (var s = 1; s <= 4; s++) sectors.push(rest[s] ? num(rest[s].t) : 0);
        var prev = out.cov[name];
        if (prev) { if (total > prev.total) { prev.total = total; prev.label = rest[0].t; prev.sectors = sectors; } }
        else out.cov[name] = { total: total, label: rest[0].t, sectors: sectors };
      });
    });
    return out;
  }

  /* ---------------------------------------------------------------- 진단현황 (권장 vs 보유) */
  function parseDiagnosis(pages) {
    var out = {};
    (pages || []).forEach(function (pg) {
      var ls = pg.lines || [];
      ls.forEach(function (l) {
        var cells = (l.cells || []).map(function (c) { return c.t; });
        var name = stdOf(cells[0] || '');
        if (!name) return;
        if (cells.length >= 4) {
          /* 담보명 권장 가입 차이 상태 */
          var rec = num(cells[1]), held = num(cells[2]);
          if (cells[1] && /억|만|천|^0$/.test(cells[1].replace(/\s/g, '')) && !out[name]) {
            out[name] = { recommend: rec, held: held };
          }
        }
      });
      /* 큰 글씨 페이지: '권장 2억 가입 1억 1,500만 부족 -8,500만' 형태 */
      for (var i = 0; i < ls.length; i++) {
        var cl = (ls[i].cells || []).map(function (c) { return c.t; });
        var nm = '';
        if (cl[0] === '권장' && ls[i - 1]) nm = stdOf(((ls[i - 1].cells || [])[0] || {}).t || '');
        if (cl[0] === '권장' && cl[2] === '가입' && nm) {
          out[nm] = out[nm] || {};
          out[nm].recommend = num(cl[1]);
          out[nm].held = num(cl[3]);
          out[nm].state = cl[4] || '';
        }
      }
    });
    return out;
  }

  /* ---------------------------------------------------------------- 상품별 가입담보상세 */
  function cleanName(s) {
    return String(s || '')
      .replace(/^\(맞춤_간편고지[^)]*\)/, '')
      .replace(/\s+/g, '')
      .trim();
  }
  /* 계약 블록 헤더 읽기 */
  function parseDetailPages(pages) {
    var contracts = [], rows = [];
    (pages || []).forEach(function (pg) {
      var ls = pg.lines || [], cur = null;
      ls.forEach(function (l, idx) {
        var t = l.text || '';
        /* 새 계약: '| 가입일자 : 2007-04-03 |' */
        var m = t.match(/가입일자\s*:\s*(\d{4})-(\d{2})-(\d{2})/);
        if (m) {
          var insurer = '', product = '';
          (l.cells || []).forEach(function (c) { if (!insurer && c.x < 300 && !/가입일자/.test(c.t)) insurer = c.t.replace(/\|/g, '').trim(); });
          if (!insurer && ls[idx - 1]) insurer = (ls[idx - 1].cells[0] || {}).t || '';
          if (ls[idx + 1]) product = (ls[idx + 1].cells[0] || {}).t || '';
          cur = {
            no: contracts.length + 1, insurer: insurer.replace(/\s+/g, ''), product: product.replace(/\s+/g, ''),
            startDate: m[1] + '-' + m[2] + '-' + m[3], endDate: '', payTerm: '', maturity: '', premium: 0, paidUp: false
          };
          contracts.push(cur);
          return;
        }
        if (!cur) return;
        /* 계약 요약줄: 월납/15년/80세만기 · 2007-04-03~2061-04-03 · (납입완료)76,030원 */
        if (/월납|연납|년납|일시납/.test(t)) {
          var mm = t.match(/(월납|연납|년납|일시납)\s*\/\s*([^/\s]+)\s*\/\s*([^\s/]+)만기/);
          if (mm) { cur.payTerm = mm[2]; cur.maturity = mm[3]; }
          var rng = t.match(/(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})/);
          if (rng) { cur.startDate = cur.startDate || rng[1]; cur.endDate = rng[2]; }
          if (t.indexOf('납입완료') >= 0) cur.paidUp = true;
          var pm = t.match(/([\d,]+)\s*원/);
          if (pm) cur.premium = num(pm[1]);
          return;
        }
        /* 기간·보험료 줄: '2007-04-03~2061-04-03 (납입완료) 76,030 원' */
        if (/\d{4}-\d{2}-\d{2}\s*~\s*\d{4}-\d{2}-\d{2}/.test(t)) {
          var rng2 = t.match(/(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})/);
          cur.startDate = cur.startDate || rng2[1];
          cur.endDate = rng2[2];
          if (t.indexOf('납입완료') >= 0) cur.paidUp = true;
          (l.cells || []).forEach(function (c) {
            var flat2 = String(c.t).replace(/\s/g, '');
            var pm2 = flat2.match(/^([\d,]+)원?$/);
            if (pm2 && !cur.premium) cur.premium = num(pm2[1]);
            if (!cur.premium) {
              var pm3 = flat2.match(/([\d,]{4,})원/);      /* '(납입완료)76,030원' 처럼 붙어 있는 경우 */
              if (pm3) cur.premium = num(pm3[1]);
            }
            if (/납입완료/.test(c.t)) cur.paidUp = true;
          });
          return;
        }
        /* 담보 행: 번호 | 정액/실손 | 담보명 | 신정원담보명 | 금액 */
        var numCell = null, kindCell = null, nameCell = null, stdCell = null, amtCell = null;
        (l.cells || []).forEach(function (c) {
          if (c.x < 55 && /^\d{1,3}$/.test(c.t.trim())) numCell = c;
          else if (c.x >= 55 && c.x < 88 && /정액|실손/.test(c.t)) kindCell = c;
          else if (c.x >= 88 && c.x < 350) { if (!nameCell || c.t.length > nameCell.t.length) nameCell = c; }
          else if (c.x >= 350 && c.x < 500) stdCell = c;
          else if (c.x >= 500) amtCell = c;
        });
        if (!nameCell || !amtCell) return;
        rows.push({
          contractNo: cur.no, insurer: cur.insurer, product: cur.product, startDate: cur.startDate,
          no: numCell ? Number(numCell.t) : 0,
          kind: kindCell ? kindCell.t.trim() : '정액',
          raw: cleanName(nameCell.t),
          std: stdCell ? cleanName(stdCell.t) : '',
          amount: num(amtCell.t),
          amountText: amtCell.t
        });
      });
    });
    return { contracts: contracts, rows: rows };
  }

  /* ---------------------------------------------------------------- 계약리스트 (상세페이지가 없을 때) */
  function parseContractList(pages) {
    var out = [];
    (pages || []).forEach(function (pg) {
      var ls = pg.lines || [];
      var dateRows = ls.filter(function (l) { return (l.cells || []).some(function (c) { return /^\d{4}[-.]\d{2}[-.]\d{2}$/.test(c.t.replace(/\s/g, '')); }); });
      dateRows.forEach(function (row, i) {
        var top = row.y + 11, bottom = row.y - 11;
        if (i > 0 && dateRows[i - 1].y > top) top = (dateRows[i - 1].y + row.y) / 2;
        if (i < dateRows.length - 1 && dateRows[i + 1].y < bottom) bottom = (dateRows[i + 1].y + row.y) / 2;
        var parts = [], fields = [];
        ls.forEach(function (l) {
          if (l.y > top || l.y < bottom) return;
          (l.cells || []).forEach(function (c) {
            if (c.x >= 55 && c.x < 300) parts.push({ y: l.y, x: c.x, t: c.t });
            else if (c.x >= 300) fields.push(c.t);
          });
        });
        if (!parts.length) return;
        var startDate = '', premium = 0, cycle = '', payTerm = '', maturity = '';
        fields.concat(parts.map(function (x) { return x.t; })).forEach(function (t) {
          var v = String(t || '').replace(/\s/g, '');
          if (!startDate && /^\d{4}[-.]\d{2}[-.]\d{2}$/.test(v)) startDate = v.replace(/\./g, '-');
          else if (!cycle && /^(월납|연납|년납|일시납)$/.test(v)) cycle = v;
          else if (!payTerm && /^\d{1,3}년$/.test(v)) payTerm = v;
          else if (!maturity && (/^\d{1,3}세$/.test(v) || v === '종신')) maturity = v;
          else if (!premium && /^[\d,]+원$/.test(v)) premium = num(v);
        });
        var joined = parts.sort(function (a, b) { return a.x - b.x; }).map(function (x) { return x.t.replace(/\s+/g, ''); }).join('');
        out.push({ no: out.length + 1, insurer: '', product: joined, startDate: startDate, cycle: cycle, payTerm: payTerm, maturity: maturity, premium: premium, paidUp: /납입완료/.test(row.text) });
      });
    });
    return out;
  }

  /* ---------------------------------------------------------------- 실효/해지 */
  function parseLapsed(pages) {
    var items = [];
    (pages || []).forEach(function (pg) {
      var ls = pg.lines || [];
      var rows = ls.filter(function (l) { return (l.cells || []).some(function (c) { return /^\d{4}[-.]\d{2}[-.]\d{2}$/.test(c.t.replace(/\s/g, '')); }); });
      rows.forEach(function (row, i) {
        var top = row.y + 11, bottom = row.y - 11;
        if (i > 0 && rows[i - 1].y > top) top = (rows[i - 1].y + row.y) / 2;
        if (i < rows.length - 1 && rows[i + 1].y < bottom) bottom = (rows[i + 1].y + row.y) / 2;
        var parts = [], premium = 0, date = '';
        ls.forEach(function (l) {
          if (l.y > top || l.y < bottom) return;
          (l.cells || []).forEach(function (c) {
            var v = String(c.t || '').replace(/\s/g, '');
            if (c.x >= 55 && c.x < 320) parts.push({ y: l.y, x: c.x, t: c.t });
            if (!date && /^\d{4}[-.]\d{2}[-.]\d{2}$/.test(v)) date = v.replace(/\./g, '-');
            if (!premium && /^[\d,]+원$/.test(v)) premium = num(v);
          });
        });
        if (!parts.length) return;
        var joined = parts.map(function (x) { return x.t; }).join(' ').replace(/\s+/g, ' ').trim();
        items.push({ text: joined, date: date, premium: premium });
      });
    });
    return items;
  }

  /* ---------------------------------------------------------------- 실손 세대 */
  /* 판매 시기 기준(1세대 ~2009.9 / 2세대 2009.10~2017.3 / 3세대 2017.4~2021.6 / 4세대 2021.7~2026.5.5 / 5세대 2026.5.6~) */
  function indemGen(startDate) {
    if (!startDate) return { gen: 0, label: '' };
    var y = Number(startDate.slice(0, 4)), m = Number(startDate.slice(5, 7));
    var ym = y * 100 + m;
    if (ym <= 200909) return { gen: 1, label: '1세대' };
    if (ym <= 201703) return { gen: 2, label: '2세대' };
    if (ym <= 202106) return { gen: 3, label: '3세대' };
    if (ym < 202605 || (ym === 202605 && startDate.slice(8, 10) < '06')) return { gen: 4, label: '4세대' };
    return { gen: 5, label: '5세대' };
  }

  /* ---------------------------------------------------------------- 모델 만들기 */
  function analyze(raw) {
    var pages = (raw.pages || []).map(function (p) { return { page: p.page, lines: linesOf(p.items) }; });
    var kinds = pages.map(function (p) { return { page: p.page, kind: pageKind(p.lines), lines: p.lines }; });
    var byKind = {};
    kinds.forEach(function (k) { (byKind[k.kind] = byKind[k.kind] || []).push(k); });

    var who = parseWho(pages);
    var analysisDate = parseAnalysisDate(pages) || new Date().toISOString().slice(0, 10);

    var sum = parseSummary(byKind.summary || []);
    var diag = parseDiagnosis((byKind.diag || []).concat(byKind.diagBig || []));

    var detail = parseDetailPages(byKind.detail || []);
    var contracts = detail.contracts.slice();
    if (!contracts.length) contracts = parseContractList(byKind.contracts || []);

    var rows = detail.rows;
    var lapsed = parseLapsed(byKind.lapsed || []);

    /* 37담보: 요약표 우선, 없으면 상세 행 합계 */
    var cov = {};
    COVS.forEach(function (c) {
      var s = sum.cov[c.name];
      var fromDetail = rows.filter(function (r) { return stdOf(r.std) === c.name || stdOf(r.raw) === c.name; });
      var detailTotal = fromDetail.reduce(function (a, r) { return a + r.amount; }, 0);
      var total = s ? s.total : detailTotal;
      cov[c.name] = {
        name: c.name, group: c.group, title: c.title,
        total: total,
        label: s ? s.label : (fromDetail.length ? fromDetail[0].amountText : '-'),
        sectors: s ? s.sectors : [],
        recommend: diag[c.name] ? diag[c.name].recommend : 0,
        pdfState: diag[c.name] ? diag[c.name].state : '',
        fromDetail: fromDetail.length > 0
      };
    });

    /* 계약별로 담보 묶기 */
    contracts.forEach(function (c) {
      c.items = rows.filter(function (r) { return r.contractNo === c.no; });
      c.stdCovs = {};
      c.items.forEach(function (r) {
        var s = stdOf(r.std) || stdOf(r.raw);
        if (!s) return;
        c.stdCovs[s] = (c.stdCovs[s] || 0) + r.amount;
      });
      /* 운전자·실손 여부 */
      c.hasDriver = !!(c.stdCovs['벌금(대인/스쿨존/대물)'] || c.stdCovs['교통사고처리지원금'] || c.stdCovs['변호사선임비용'] || c.stdCovs['자동차사고부상']);
      var indemRows = c.items.filter(function (r) { return r.kind === '실손' || /의료비/.test(r.raw) || /의료비/.test(r.std); });
      c.hasIndem = indemRows.length > 0;
      c.indem = indemRows.length ? indemGen(c.startDate) : null;
      c.insurerCount = 1;
    });

    var insurers = {};
    contracts.forEach(function (c) { if (c.insurer) insurers[c.insurer] = 1; });

    /* 대표 실손 계약 (가장 오래된 실손) */
    var indemContracts = contracts.filter(function (c) { return c.hasIndem; }).sort(function (a, b) { return (a.startDate || '').localeCompare(b.startDate || ''); });
    var indemMain = indemContracts[0] || null;

    var model = {
      who: who,
      analysisDate: analysisDate,
      summary: {
        contracts: sum.contracts || contracts.length,
        premium: sum.premium || contracts.reduce(function (a, c) { return a + (c.premium || 0); }, 0),
        insurers: Object.keys(insurers).length,
        lapsedCount: lapsed.length,
        lapsedPremium: lapsed.reduce(function (a, x) { return a + (x.premium || 0); }, 0)
      },
      contracts: contracts,
      coverages: COVS.map(function (c) { return cov[c.name]; }),
      detail: rows,
      lapsed: lapsed,
      indem: {
        main: indemMain,
        gen: indemMain ? indemMain.indem : null,
        all: indemContracts.map(function (c) { return { insurer: c.insurer, startDate: c.startDate, gen: c.indem, product: c.product }; })
      },
      source: { file: raw.name || '', pages: raw.numPages || pages.length, kinds: kinds.map(function (k) { return k.kind; }) }
    };
    return model;
  }

  /* ---------------------------------------------------------------- 의미 문장 */
  /* 표준담보 이름 → 그 담보를 가진 상세 행들 */
  function rowsOf(model, name) {
    return (model.detail || []).filter(function (r) { return (stdOf(r.std) || stdOf(r.raw)) === name; });
  }
  function covOf(model, name) {
    for (var i = 0; i < model.coverages.length; i++) if (model.coverages[i].name === name) return model.coverages[i];
    return null;
  }
  function amountOf(model, name) {
    var c = covOf(model, name);
    return c ? c.total : 0;
  }

  /* 실손 자기부담 문구 — meanings.json 의 세대 표를 씁니다 */
  function indemDeduct(meanings, gen) {
    var t = (meanings && meanings.실손세대) || {};
    return t[String(gen)] || null;
  }

  /* 한 담보의 '실제 받는 돈' 문장들 */
  function describe(model, meanings, name) {
    var m = meanings[name];
    var c = covOf(model, name);
    var total = c ? c.total : 0;
    var rs = rowsOf(model, name);
    var out = [];

    if (!m) {
      if (!total) return out;
      out.push({ text: name + ' ' + wonShort(total) + ' 보유', plain: true });
      return out;
    }

    if (m.단위 === '실손') {
      /* 계약별 한도 + 세대 자기부담 */
      var byContract = {};
      rs.forEach(function (r) {
        if (!byContract[r.contractNo]) byContract[r.contractNo] = { sum: 0, startDate: r.startDate, insurer: r.insurer, kind: r.kind };
        byContract[r.contractNo].sum += r.amount;
      });
      Object.keys(byContract).forEach(function (k) {
        var b = byContract[k];
        var g = indemGen(b.startDate);
        var d = indemDeduct(meanings, g.gen) || {};
        out.push({
          text: (b.insurer ? b.insurer + ' ' : '') + (m.받는말 || '병원비를') + ' ' + wonShort(b.sum) + ' 한도까지 돌려받습니다',
          note: g.label + ' 실손' + (b.startDate ? ' · ' + b.startDate.slice(0, 7) + ' 가입' : ''),
          genNote: d.문구 || '',
          gen: g.gen
        });
      });
      return out;
    }

    if (m.단위 === '일당') {
      var rowsBy = {};
      rs.forEach(function (r) { rowsBy[r.raw] = (rowsBy[r.raw] || 0) + r.amount; });
      var keys = Object.keys(rowsBy);
      if (keys.length > 1) {
        keys.forEach(function (k) {
          out.push({ text: (m.받는말 || '입원하면 1일당') + ' ' + wonShort(rowsBy[k]) + ' (' + shortLabel(k) + ')' });
        });
        out.push({ text: '합계 1일 ' + wonShort(total) + (m.조건 ? ' · ' + m.조건 : '') });
      } else if (keys.length === 1) {
        out.push({ text: (m.받는말 || '입원하면 1일당') + ' ' + wonShort(rowsBy[keys[0]]) + (m.조건 ? ' · ' + m.조건 : '') });
      } else if (total) {
        out.push({ text: (m.받는말 || '입원하면 1일당') + ' ' + wonShort(total) });
      }
      return out;
    }

    /* 정액형: 같은 담보가 여러 계약에 있으면 합계를 말하고, 내역을 덧붙임 */
    if (rs.length > 1) {
      out.push({ text: (m.받는말 || (name + ' 때')) + ' ' + wonShort(total) + (m.조건 ? ' (' + m.조건 + ')' : ''), total: total });
      var byC = {};
      rs.forEach(function (r) {
        if (!r.amount) return;
        var k = r.contractNo;
        if (!byC[k]) byC[k] = { insurer: r.insurer, startDate: r.startDate, sum: 0 };
        byC[k].sum += r.amount;
      });
      var list = Object.keys(byC).map(function (k) { return byC[k]; }).sort(function (a, b) { return b.sum - a.sum; });
      if (list.length > 1) {
        list.slice(0, 3).forEach(function (b) {
          out.push({ text: (b.insurer || '') + ' ' + wonShort(b.sum) + ' (' + (b.startDate || '').slice(0, 4) + ' 가입)', sub: true });
        });
        if (list.length > 3) out.push({ text: '외 ' + (list.length - 3) + '건', sub: true });
      }
    } else if (total) {
      out.push({ text: (m.받는말 || (name + ' 때')) + ' ' + wonShort(total) + (m.조건 ? ' · ' + m.조건 : ''), total: total });
    }
    return out;
  }

  /* 담보명에서 괄호 속 구분어만 짧게 */
  function shortLabel(raw) {
    var r = String(raw || '');
    if (/일당/.test(r)) {
      var bits = [];
      if (/간호간병/.test(r)) bits.push('간호간병통합');
      else if (/요양병원제외|요양,정신및한방병원제외/.test(r)) bits.push('일반병원');
      else if (/요양병원/.test(r)) bits.push('요양병원');
      if (/8시간/.test(r)) bits.push('8시간 이상');
      if (/181일/.test(r)) bits.push('181일 이상');
      if (/180일/.test(r)) bits.push('180일 한도');
      if (bits.length) {
        var base = /암입원/.test(r) ? '암입원일당' : (/간병인/.test(r) ? '간병인 일당' : '입원일당');
        return base + ' ' + bits.join(' ');
      }
    }
    var s = String(raw || '');
    var inner = s.match(/\(([^)]*)\)\s*\(([^)]*)\)/);
    var parts = s.match(/\([^)]*\)/g) || [];
    if (!parts.length) return cleanName(s);
    var keep = parts.map(function (p) { return p.replace(/[()]/g, ''); })
      .filter(function (p) { return !/맞춤|간편고지|연간|1회|동일질병|갱신|지급/.test(p); })
      .map(function (p) { return p.replace(/1일이상|1일당|이상|제외\(?\)?/g, '').replace(/180일한도|8시간이상/g, ''); })
      .filter(function (p) { return p.length > 1; });
    var base = cleanName(s).replace(/\([^)]*\)/g, '');
    return (base + (keep.length ? ' ' + keep.join(' ') : '')).trim();
  }

  /* 분야별 '실제 받는 것' 묶음 */
  function buildMeanings(model, meanings) {
    var order = (meanings._순서 || []).slice();
    if (!order.length) order = COVS.map(function (c) { return c.name; });
    var groups = [];
    var seen = {};
    order.forEach(function (name) {
      var c = covOf(model, name);
      if (!c || !c.total) return;
      var gkey = c.group;
      if (!seen[gkey]) { seen[gkey] = { key: gkey, title: c.title, items: [] }; groups.push(seen[gkey]); }
      var lines = describe(model, meanings, name);
      if (!lines.length) return;
      seen[gkey].items.push({ name: name, total: c.total, lines: lines });
    });
    /* 37 밖 담보(화상·암입원일당·전이암·종수술 등)도 '그 밖에'로 — 이름 기준으로 묶고, 뜻 없는 줄은 뺀다 */
    var extra = [];
    var extras = {};
    (model.detail || []).forEach(function (r) {
      var s = stdOf(r.std) || stdOf(r.raw);
      if (s) return;                       /* 37 안에 있음 */
      if (!r.amount) return;
      var label = cleanName(r.std) || cleanName(r.raw);
      if (/납입면제|납입지원/.test(label + (r.raw || ''))) return;
      var key = label;
      if (!extras[key]) extras[key] = { std: label, rows: [], sum: 0 };
      extras[key].rows.push(r);
      extras[key].sum += r.amount;
    });
    Object.keys(extras).forEach(function (k) {
      var e = extras[k];
      var amts = e.rows.map(function (r) { return r.amount; }).sort(function (a, b) { return a - b; });
      var lo = amts[0], hi = amts[amts.length - 1];
      var name = k;
      var rawAll = e.rows.map(function (r) { return r.raw || ''; }).join('|');
      function tierOf(raw) {
        var mp = String(raw).match(/\((\d)\s*종\)/);
        if (mp) return Number(mp[1]);
        var mr = String(raw).match(/(\d)\s*[-~]\s*(\d)\s*종/);
        if (mr) return Number(mr[2]);
        return 0;
      }
      var isTier = /종수술/.test(k) || e.rows.some(function (r) { return tierOf(r.raw); });
      if (isTier) {
        e.rows.sort(function (a, b) { return tierOf(a.raw) - tierOf(b.raw); });
        var tmin = tierOf(e.rows[0].raw), tmax = tierOf(e.rows[e.rows.length - 1].raw);
        name = (tmin && tmax) ? tmin + '~' + tmax + '종 수술비' : '종수술비';
      }
      if (/전이암/.test(rawAll)) name = '전이암(부위별)';
      var text = name + ' ' + (lo === hi ? wonShort(hi) : wonShort(lo) + '~' + wonShort(hi));
      if (isTier) {
        text = name + ' — ' + e.rows.map(function (r) {
          var t = tierOf(r.raw);
          return t ? t + '종 ' + wonShort(r.amount) : '';
        }).filter(Boolean).join(' · ');
      } else if (/전이암/.test(rawAll) && e.rows.length > 1) {
        text = name + ' — ' + e.rows.length + '개 부위, 각 ' + wonShort(lo) + '~' + wonShort(hi);
      }
      extra.push({ name: name, total: e.sum, lines: [{ text: text + (e.rows[0].insurer ? ' (' + e.rows[0].insurer + ')' : '') }] });
    });
    if (extra.length) groups.push({ key: 'extra', title: '그 밖에 (37개 기준 밖)', items: extra });
    return groups;
  }

  /* ---------------------------------------------------------------- 규칙 판정 */
  function condMet(model, cond) {
    var kind = cond.종류;
    if (kind === '없음') {
      var list = cond.담보 || [];
      return list.every(function (n) { return amountOf(model, n) === 0; });
    }
    if (kind === '있음') {
      var min = cond.최소 || 1;
      return (cond.담보 || []).some(function (n) { return amountOf(model, n) >= min; });
    }
    if (kind === '미달' || kind === '이상') {
      var v = amountOf(model, cond.담보);
      var cmp = cond.비교 || (kind === '미달' ? '<' : '>=');
      var target = cond.값;
      if (cond.권장대비 != null) {
        var c = covOf(model, cond.담보);
        if (!c || !c.recommend) return false;
        target = c.recommend * cond.권장대비;
      }
      if (target == null) return false;
      return cmpNum(v, cmp, target);
    }
    if (kind === '가입시기') {
      var dates = rowsOf(model, cond.담보 || '').map(function (r) { return r.startDate; }).filter(Boolean).sort();
      if (!dates.length) return false;
      var d = cond.이전 ? dates[0] : dates[dates.length - 1];
      return cond.이전 ? d < cond.이전 : (cond.이후 ? d >= cond.이후 : false);
    }
    if (kind === '담보명') {
      var has = model.detail.some(function (r) {
        var t = (r.raw || '') + '|' + (r.std || '');
        var inc = (cond.포함 || []).every(function (k) { return t.indexOf(k) >= 0; });
        var exc = (cond.제외 || []).some(function (k) { return t.indexOf(k) >= 0; });
        return inc && !exc && (!cond.최소금액 || r.amount >= cond.최소금액);
      });
      return !!has;
    }
    if (kind === '계약') {
      return model.contracts.some(function (c) {
        if (cond.가입이전 && !(c.startDate && c.startDate < cond.가입이전)) return false;
        if (cond.가입이후 && !(c.startDate && c.startDate >= cond.가입이후)) return false;
        if (cond.운전자 && !c.hasDriver) return false;
        if (cond.실손 && !c.hasIndem) return false;
        if (cond.최소보험료 && (c.premium || 0) < cond.최소보험료) return false;
        return true;
      });
    }
    if (kind === '해지') {
      return model.lapsed.length >= (cond.최소건수 || 1);
    }
    if (kind === '그룹없음') {
      return (cond.담보 || []).every(function (n) { return amountOf(model, n) === 0; });
    }
    return false;
  }
  function cmpNum(v, cmp, t) {
    switch (cmp) {
      case '<': return v < t;
      case '<=': return v <= t;
      case '>': return v > t;
      case '>=': return v >= t;
      case '=': return v === t;
      default: return false;
    }
  }
  function condLabel(model, cond) {
    var kind = cond.종류;
    if (kind === '없음') return (cond.담보 || []).join('·') + ' 없음';
    if (kind === '있음') return (cond.담보 || []).join('·') + ' 있음';
    if (kind === '미달') {
      if (cond.권장대비 != null) return cond.담보 + ' 권장의 ' + Math.round(cond.권장대비 * 100) + '% 미달';
      return cond.담보 + ' ' + (cond.값 ? wonShort(cond.값) : '') + ' 미달';
    }
    if (kind === '이상') return cond.담보 + ' ' + cmpWord(cond.비교 || '>=') + ' ' + (cond.값 ? wonShort(cond.값) : '');
    if (kind === '가입시기') return cond.담보 + ' ' + (cond.이전 ? cond.이전 + ' 이전 가입' : cond.이후 + ' 이후 가입');
    if (kind === '담보명') return '담보명 ' + (cond.포함 || []).join('+');
    if (kind === '계약') return '계약 조건';
    if (kind === '해지') return '해지 계약';
    return kind;
  }

  /* 문장 틀의 {{ }} 채우기 */
  function cmpWord(c) { return ({ '<': '미만', '<=': '이하', '>': '초과', '>=': '이상', '==': '같음' })[c] || c; }
  function fill(text, model) {
    return String(text || '').replace(/\{\{([^}]+)\}\}/g, function (_, key) {
      key = key.trim();
      if (key === '이름') return model.who.name || '고객';
      if (key === '나이') return String(model.who.age || '');
      if (key === '보험료') return won(model.summary.premium);
      if (key === '계약수') return String(model.summary.contracts);
      if (key === '보험사수') return String(model.summary.insurers);
      if (key === '해지건수') return String(model.summary.lapsedCount);
      if (key === '해지보험료') return won(model.summary.lapsedPremium);
      if (key === '분석일') return model.analysisDate;
      if (key === '실손세대') return model.indem.gen ? model.indem.gen.label : '실손 없음';
      var m;
      if ((m = key.match(/^권장:?(.+)$/))) { var c = covOf(model, m[1]); return c && c.recommend ? won(c.recommend) : '권장 없음'; }
      if ((m = key.match(/^비율:?(.+)$/))) { var c2 = covOf(model, m[1]); return c2 && c2.recommend ? pct(c2.total, c2.recommend) + '%' : '-'; }
      if ((m = key.match(/^숫자:?(.+)$/))) return String(amountOf(model, m[1]));
      if ((m = key.match(/^가입일:?(.+)$/))) {
        var ds = rowsOf(model, m[1]).map(function (r) { return r.startDate; }).filter(Boolean).sort();
        return ds.length ? ds[0] : '-';
      }
      if ((m = key.match(/^세대:?(.+)$/))) {
        var dr = rowsOf(model, m[1]).filter(function (r) { return r.startDate; }).sort(function (a, b) { return a.startDate.localeCompare(b.startDate); })[0];
        return dr ? indemGen(dr.startDate).label : '-';
      }
      return won(amountOf(model, key));   /* 담보 이름이면 금액 */
    });
  }

  function evalRules(model, rules) {
    var list = (rules && rules.규칙들) || [];
    var hits = [];
    list.forEach(function (r) {
      var ok = (r.조건 || []).every(function (c) { return condMet(model, c); });
      if (!ok) return;
      hits.push({
        id: r.id, 분야: r.분야 || '', 제목: r.제목 || '',
        분류: r.분류 || '부족',
        판단: fill(r.판단, model),
        왜: fill(r.왜, model),
        상담: fill(r.상담, model),
        질문: fill(r.질문, model),
        근거: r.근거 || [],
        확인필요: !!r.확인필요,
        우선순위: r.우선순위 || 100,
        근거조건: (r.조건 || []).map(function (c) { return condLabel(model, c); }).join(' · ')
      });
    });
    hits.sort(function (a, b) { return (a.우선순위 - b.우선순위) || a.id.localeCompare(b.id); });
    return hits;
  }
  /* 같은 분야에서 대표 하나만 (중복 문구 방지) */
  function pickFindings(hits, cat, max) {
    var out = [];
    hits.forEach(function (h) { if (h.분류 === cat && out.length < (max || 99)) out.push(h); });
    return out;
  }

  /* ---------------------------------------------------------------- 시즌·이슈 포커스 */
  function activeIssues(focus, today) {
    var d = today || new Date().toISOString().slice(0, 10);
    return ((focus && focus.이슈들) || []).filter(function (it) {
      var f = it.기간 || {};
      if (f.부터 && d < f.부터) return false;
      if (f.까지 && d > f.까지) return false;
      return true;
    });
  }
  function buildFocus(model, focus, meanings, today) {
    var issues = activeIssues(focus, today), out = [];
    issues.forEach(function (it) {
      /* 실손세대 조건이 있으면 그 세대에만 포커스를 띄운다 */
      if (it.실손세대 && it.실손세대.length) {
        var g = model.indem.gen ? model.indem.gen.gen : 0;
        if (it.실손세대.indexOf(g) < 0) return;
      }
      var have = [], miss = [];
      (it.담보 || []).forEach(function (n) {
        var c = covOf(model, n);
        if (!c) return;
        if (c.total > 0) {
          var lines = describe(model, meanings, n);
          have.push({ name: n, total: c.total, lines: lines });
        } else miss.push(n);
      });
      /* 담보명 키워드로 37 밖 특약도 찾기 */
      var extra = [];
      (it.키워드 || []).forEach(function (k) {
        (model.detail || []).forEach(function (r) {
          if (r.amount > 0 && ((r.raw || '').indexOf(k) >= 0 || (r.std || '').indexOf(k) >= 0)) {
            extra.push({ name: r.raw, amount: r.amount });
          }
        });
      });
      out.push({
        id: it.id, 제목: it.제목, 한줄: fill(it.한줄, model), 상담: fill(it.상담, model),
        have: have, miss: miss, extra: extra.slice(0, 4),
        없을때: it.없을때 || '', 근거: it.근거 || []
      });
    });
    return out;
  }

  /* ---------------------------------------------------------------- 매트릭스 행 */
  /* matrix.json 열 정의: {키, 제목, 유형:금액|숫자|텍스트, 매칭:[...], 제외:[...], 계산:'...', 기본값} */
  function matrixValue(model, col) {
    if (col.계산) {
      switch (col.계산) {
        case '실손세대': return model.indem.gen ? model.indem.gen.gen : 0;
        case '실손가입연도': return (model.indem.main && model.indem.main.startDate) ? Number(model.indem.main.startDate.slice(0, 4)) : 0;
        case '운전자가입연도': {
          var ds = model.contracts.filter(function (c) { return c.hasDriver && c.startDate; }).map(function (c) { return c.startDate; }).sort();
          return ds.length ? Number(ds[0].slice(0, 4)) : 0;
        }
        case '운전자계약수': return model.contracts.filter(function (c) { return c.hasDriver; }).length;
        case '운전자연수': {
          var ds3 = model.contracts.filter(function (c) { return c.hasDriver && c.startDate; }).map(function (c) { return c.startDate; }).sort();
          if (!ds3.length) return 0;
          return Math.max(0, Number(model.analysisDate.slice(0, 4)) - Number(ds3[0].slice(0, 4)));
        }
        case '수술종수': {
          var kinds = {};
          (model.detail || []).forEach(function (r) {
            var t = (r.raw || '') + ' ' + (r.std || '');
            var m = t.match(/(\d)\s*[-~]\s*(\d)\s*종/);
            if (m) kinds[m[1] + '-' + m[2] + '종'] = 1;
            else if (/종수술|n대|N대|119대/.test(t)) kinds['N대'] = 1;
          });
          var kk = Object.keys(kinds);
          return kk.length ? kk.join('·') : '';
        }
        case '오래된운전자': {
          var ds2 = model.contracts.filter(function (c) { return c.hasDriver && c.startDate; }).map(function (c) { return c.startDate; }).sort();
          if (!ds2.length) return 0;
          var years = Number(model.analysisDate.slice(0, 4)) - Number(ds2[0].slice(0, 4));
          return years >= 10 ? 1 : 0;
        }
        case '공백수': return 0; /* 아래에서 채움 */
        case '보험사수': return model.summary.insurers;
        case '계약수': return model.summary.contracts;
        case '월보험료': return model.summary.premium;
        default: return 0;
      }
    }
    /* 담보 합계: 37 표준 이름이면 합계, 아니면 담보명 매칭 */
    if (col.담보) return amountOf(model, col.담보);
    var inc = col.매칭 || [], exc = col.제외 || [], sum = 0;
    if (!inc.length) return 0;
    var seen = {};
    (model.detail || []).forEach(function (r) {
      var t = (r.raw || '') + '|' + (r.std || '');
      var hit = inc.some(function (k) { return t.indexOf(k) >= 0; });
      if (!hit) return;
      if (exc.some(function (k) { return t.indexOf(k) >= 0; })) return;
      if (r.amount > 0 && !seen[t + r.contractNo]) { sum += r.amount; seen[t + r.contractNo] = 1; }
    });
    return sum;
  }

  function matrixHeaders(cfg) {
    return ((cfg && cfg.열들) || []).map(function (c) { return c.제목; });
  }
  function buildMatrixRow(model, cfg) {
    var row = {};
    ((cfg && cfg.열들) || []).forEach(function (col) {
      if (col.계산 === '고객키') row[col.키] = clientKey(model);
      else if (col.계산 === '고객명') row[col.키] = model.who.name || '';
      else if (col.계산 === '나이') row[col.키] = model.who.age || 0;
      else if (col.계산 === '성별') row[col.키] = model.who.gender || '';
      else if (col.계산 === '분석일') row[col.키] = model.analysisDate;
      else row[col.키] = matrixValue(model, col);
    });
    return row;
  }

  /* 계약상세 시트 행 */
  function buildContractRows(model) {
    return (model.contracts || []).map(function (c) {
      var top = Object.keys(c.stdCovs || {}).map(function (k) { return { k: k, v: c.stdCovs[k] }; })
        .sort(function (a, b) { return b.v - a.v; }).slice(0, 4)
        .map(function (x) { return x.k + ' ' + wonShort(x.v); }).join(' · ');
      return {
        고객키: clientKey(model),
        고객명: model.who.name, 분석일: model.analysisDate,
        보험사: c.insurer, 상품명: c.product, 가입일: c.startDate, 만기: c.endDate || c.maturity,
        월보험료: c.premium || 0, 납입기간: c.payTerm || '', 납입완료: c.paidUp ? 'Y' : '',
        실손: c.hasIndem ? 'Y' : '', 실손세대: c.indem ? c.indem.gen : '',
        운전자: c.hasDriver ? 'Y' : '',
        주요담보: top
      };
    });
  }
  function clientKey(model) {
    var s = (model.who.name || '') + '|' + (model.who.birth || '') + '|' + (model.who.age || '') + '|' + (model.who.gender || '');
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return 'J' + Math.abs(h).toString(36);
  }

  /* ---------------------------------------------------------------- 요약 리포트 */
  function buildReport(model, cfg) {
    cfg = cfg || {};
    var meanings = cfg.meanings || {};
    var hits = evalRules(model, cfg.rules || {});
    var focus = buildFocus(model, cfg.focus || {}, meanings, cfg.today);
    var gaps = pickFindings(hits, '공백', 6).concat(pickFindings(hits, '부족', 4));
    var swaps = pickFindings(hits, '교체', 4).concat(pickFindings(hits, '추가', 4));
    var goods = pickFindings(hits, '양호', 4);
    var asks = hits.filter(function (h) { return h.질문; }).slice(0, 3);
    if (asks.length < 3) {
      hits.filter(function (h) { return h.질문 && asks.indexOf(h) < 0; }).slice(0, 3 - asks.length).forEach(function (h) { asks.push(h); });
    }
    var matrix = buildMatrixRow(model, cfg.matrix || {});

    /* 공백 수·요약 */
    var empty = model.coverages.filter(function (c) { return !c.total; }).map(function (c) { return c.name; });
    matrix['공백수'] = empty.length;
    matrix['공백요약'] = empty.slice(0, 12).map(shortCov).join(' · ') + (empty.length > 12 ? ' 외 ' + (empty.length - 12) : '');
    matrix['상담포인트'] = gaps.concat(swaps).slice(0, 3).map(function (h) { return h.판단; }).join(' / ');

    /* 청구이력 (cfg.claims = [{고객명,나이,청구일,보험사,유형,금액}] ) */
    var claims = (cfg.claims || []).filter(function (c) {
      return String(c.고객명 || '') === String(model.who.name || '') &&
        (!c.나이 || !model.who.age || Number(c.나이) === Number(model.who.age));
    }).sort(function (a, b) { return String(b.청구일 || '').localeCompare(String(a.청구일 || '')); });
    matrix['청구건수'] = claims.length;
    matrix['최근청구일'] = claims.length ? claims[0].청구일 : '';
    matrix['청구이력'] = claims.slice(0, 5).map(function (c) {
      return (c.청구일 || '') + ' ' + (c.보험사 || '') + ' ' + (c.유형 || '');
    }).join(' / ');

    matrix['생년월일'] = model.who.birth || '';
    matrix['가족ID'] = cfg.familyId || '';
    matrix['가족대표'] = cfg.familyHead || '';
    matrix['중복의심'] = cfg.dupeNote || '';

    return {
      who: model.who, analysisDate: model.analysisDate, summary: model.summary,
      focus: focus,
      groups: buildMeanings(model, meanings),
      gaps: gaps, swaps: swaps, goods: goods, asks: asks,
      allHits: hits,
      matrix: matrix,
      matrixHeaders: matrixHeaders(cfg.matrix || {}),
      contractRows: buildContractRows(model),
      clientKey: clientKey(model),
      empty: empty,
      source: model.source
    };
  }
  function shortCov(name) {
    return String(name)
      .replace('상해80%미만후유장해', '상해후유장해').replace('질병80%미만후유장해', '질병후유장해')
      .replace('간병인/간호간병상해일당', '간병상해일당').replace('간병인/간호간병질병일당', '간병질병일당')
      .replace('벌금(대인/스쿨존/대물)', '벌금').replace('가족/일상/자녀배상', '배상책임')
      .replace('고액(표적)항암치료비', '표적항암');
  }

  var API = {
    norm: norm, num: num, won: won, wonShort: wonShort, pct: pct,
    linesOf: linesOf, pageKind: pageKind, COVS: COVS, GROUPS: GROUPS,
    stdOf: stdOf, indemGen: indemGen, cleanName: cleanName, shortLabel: shortLabel,
    analyze: analyze, describe: describe, buildMeanings: buildMeanings,
    evalRules: evalRules, buildFocus: buildFocus, activeIssues: activeIssues,
    buildMatrixRow: buildMatrixRow, matrixHeaders: matrixHeaders, buildContractRows: buildContractRows,
    buildReport: buildReport, clientKey: clientKey, amountOf: amountOf, covOf: covOf, shortCov: shortCov
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.BojangCore = API;
})(typeof window !== 'undefined' ? window : globalThis);
