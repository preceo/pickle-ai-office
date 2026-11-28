# 헤니 AI 오피스 🥒 v3.0

프라임에셋 지사장 정진규 대표님의 **비주얼 AI 오피스** — 4개의 방에서 캐릭터들이 일하는 모습을 보면서, 오피스 전체를 한 번에 검색하고, 구글 캘린더를 월·주·일로 보고 직접 등록·수정·삭제하며, 노션 `업무 매뉴얼 (GPT용)` 페이지까지 앱 안에서 읽고 쓰는 개인용 웹앱입니다.

- 라이브: <https://preceo.github.io/pickle-ai-office/>
- 단일 파일판: `downloads/pickle-ai-office.html` (파일 하나로 열림)
- 서버 없음 · 로그인 없음 · 설치 없음 (PWA로 홈 화면 추가 가능)

---

## v3.0 새 기능

### 🔍 통합 스마트 검색
- 상단 검색창(또는 `Ctrl/⌘ + K`) 하나로 **작업함 전체 행 · 캘린더 일정 · 업무 매뉴얼 · 방별 메모 · 루틴**을 한 번에 검색합니다.
- **띄어쓰기·특수문자·대소문자를 무시**하고, 글자가 떨어져 있어도 찾아냅니다.
  - 1순위: 원문(공백 제거)에 검색어(공백 제거)가 통째로 포함 — `용종제거` → **대장용종 제거술** 즉시 매칭
  - 2순위: 검색어를 공백으로 나눈 **모든 단어**가 원문에 포함 — `보험 청구` → 고객 보험금 청구 서류
  - 3순위: 2글자 조각(바이그램)이 **2개 이상 또는 60% 이상** 매칭 — `용종제거` → 대장 용종 절제 후 제거
- 결과는 **출처 배지**(작업함 · 캘린더 · 매뉴얼 · 메모 · 루틴)와 **형광 하이라이트**로 보여주고, 배지 필터로 좁힐 수 있습니다.
- 결과를 누르면 해당 탭/방/날짜로 이동해 그 항목을 바로 열어 줍니다(일정은 상세 모달, 매뉴얼은 해당 블록으로 스크롤).

### 📅 캘린더 풀업그레이드
- **보기 3단 전환**: `월별`(7열 달력 그리드 + 날짜별 칩 + 선택 날짜 패널) · `주차별`(일~토 7일 카드) · `일자별`(시간순 상세)
- **＋ 일정 등록**: 제목·시작/종료일·종일 여부·시작/종료 시각·장소·설명 → `create_event`로 대표님 **구글 기본 캘린더에 즉시 생성** 후 재조회
- **일정 클릭 → 상세**: 제목·일시·장소·설명 수정 후 `저장` → `update_event`로 구글 캘린더에 즉시 동기화, `삭제`는 확인 창을 거쳐 `delete_event`
  - 읽기 전용·구독 캘린더는 **수정 불가 안내**를 표시하고 입력칸을 잠급니다.
- **📄 PDF 출력**: 지금 보는 월/주/일의 일정을 A4 인쇄 전용 뷰로 만들어 브라우저 인쇄 → PDF 저장. (모바일 Chrome·데스크톱 모두 동일)
- 기간을 넘기면(`‹ 오늘 ›`) 그 범위만 Apps Script에서 다시 받아옵니다.

### 📚 업무 매뉴얼 탭 (노션 연동)
- 노션 `업무 매뉴얼 (GPT용)` 페이지의 하위 블록을 실시간으로 읽어 표시하고, 매뉴얼 안에서 바로 검색합니다.
- **＋ 새 매뉴얼**(제목·주제·본문) → `add_manual`
  - `NOTION_TOKEN`이 설정돼 있으면 **노션 페이지에 heading_3 + 문단으로 즉시 추가**
  - 토큰이 없거나 노션이 실패하면 자동으로 `Pickle Desk 작업함`에 **`[매뉴얼등록]`** 으로 넘겨 헤니가 5분 안에 노션에 반영 (**이중 안전장치**)

### 🗺️ 그대로인 것
- 아이소메트릭 오피스 맵 · 캐릭터 9명 · 방별 메모 ↔ 작업함 피드 · 루틴 5개 토글 · 3채널 분담 원칙

| 방 | 담당 | 하는 일 |
|---|---|---|
| 🏛️ 지휘실 | 헤니 · 총괄 비서 | 아침 6:34 / 밤 10시 브리핑, 오늘 일정·틱틱 마감 요약 |
| 💼 보험·영업실 | 프라임에셋 | 매일 09:00 보험 밴드 4곳 브리핑, 약관·보상 팩트체크 |
| 🏨 양양 관리단실 | 센텀마크호텔 관리단 | 관리단 공지·예산·하이웍스 결재 체크, 시설·위탁계약 안건 |
| ⚙️ 자동화·라운지 | 무인 워치 | Pickle Desk 5분 감시, 통화녹음 15분 감시, 하트비트 |

---

## 실시간 연동 설치 (처음 한 번)

1. <https://script.google.com> → 새 프로젝트
2. `apps-script-template.gs`(또는 대표님용 `pickle_office_apps_script.txt`)를 **Code.gs**에 전체 붙여넣기
3. 맨 위 `SHEET_ID`, `PASSCODE`를 실제 값으로 바꾸기
4. **배포 → 새 배포 → 유형: 웹 앱**, 실행: `나`, 액세스: **모든 사용자** → 배포 → `웹 앱 URL`(.../exec) 복사
5. 앱 → ⚙️ 설정 → 실시간 연동에 URL·비밀번호 입력 → **연결 테스트**

### v2.0 → v3.0 업데이트
`배포 → 배포 관리 → 연필(수정) → 버전: 새 버전 → 배포` 순서를 지켜야 앱에 반영됩니다.

### 노션 매뉴얼 연동 (선택)
1. <https://www.notion.so/my-integrations> → 새 통합 → 시크릿 토큰 복사
2. 노션 `업무 매뉴얼 (GPT용)` 페이지 → ⋯ → **연결** → 만든 통합 추가
3. Apps Script의 `NOTION_TOKEN`, `NOTION_PAGE_ID` 채우고 **새 버전으로 재배포**

### Apps Script API (`doGet` / `doPost` 공통)

| action | 하는 일 |
|---|---|
| `ping` | 연결 확인 `{ ok, time, tz, version, notionConfigured }` |
| `calendar` | 일정 조회 — `start`·`end`(YYYY-MM-DD) 범위, 없으면 오늘부터 7일. 각 일정에 `id`·`calendarId`·`title`·`description`·`location`·`start`·`end`·`allDay`·`calendarName`·`canEdit` |
| `create_event` | 기본 캘린더에 일정 생성(종일/시간, 장소, 설명) |
| `update_event` | `calendarId`+`eventId`로 제목·시간·장소·설명 수정 (권한 없으면 `not_editable` 안내) |
| `delete_event` | `calendarId`+`eventId`로 삭제 |
| `tasks` | Tasks 탭 — 기본 최근 20건, `limit=all`이면 전체 행(통합 검색용, `Result` 포함) |
| `add_task` | Tasks 탭에 `pending` 행 추가 |
| `manuals` | 노션 페이지 하위 블록 목록(최대 400블록). 토큰 없으면 `{ ok:true, notionConfigured:false, items:[] }` |
| `add_manual` | 노션에 `heading_3`+`paragraph` 추가. 토큰 없으면 Tasks에 `[매뉴얼등록]` 행 추가 |

- 비밀번호가 다르면 `{ ok: false, error: "unauthorized" }`.
- 브라우저에서 `POST application/json`은 preflight(OPTIONS)가 막히므로, 앱은 **`text/plain` POST → 실패 시 GET** 순서로 부릅니다. 스크립트는 둘 다 받습니다.

---

## 개인정보 원칙

이 페이지는 **공개 GitHub Pages**입니다.

- 고객 실명, 전화번호, 주민등록번호, 증권번호, 계좌·금액, API 토큰, 비밀번호, 시트 ID, **노션 페이지 ID·토큰**을 **코드에 넣지 않았습니다.** (모두 `여기에_...` 플레이스홀더)
- 실데이터는 대표님이 설정에 입력한 **Apps Script 웹앱 URL·비밀번호**로만 런타임에 가져오고, 브라우저 `localStorage`에만 저장합니다.
- `apps-script-template.gs`는 시트 ID·비밀번호·노션 토큰·페이지 ID가 **플레이스홀더**인 빈 템플릿입니다.
- 미연동 상태의 메모는 이 브라우저에만 저장되고 어떤 서버로도 전송되지 않습니다.
- 연동 시 방에 남긴 지시는 **대표님의 작업함 시트로만**, 매뉴얼 등록은 **대표님 노션 페이지로만** 전송됩니다.

---

## 파일 구성

```
pickle-ai-office/
├── index.html                  # 앱 본체 (HTML + CSS + JS, 외부 라이브러리 없음)
├── apps-script-template.gs     # Apps Script 백엔드 템플릿 (플레이스홀더)
├── manifest.json               # PWA 매니페스트
├── sw.js                       # 오프라인 셸 캐시 서비스워커
├── icon.svg                    # 앱 아이콘 (ㄴ 피클)
├── icon-192.png                # PWA 아이콘
├── icon-512.png                # PWA 아이콘
└── icon-512-maskable.png       # 마스크용 아이콘
```

의존성: 없음 (Google Fonts만 선택적으로 사용, 실패해도 시스템 폰트로 표시)

---

## 배포 (GitHub Pages)

```bash
git clone https://github.com/preceo/pickle-ai-office.git
cd pickle-ai-office
# index.html 등 수정 후
git add -A && git commit -m "update" && git push
```

Pages 설정: Settings → Pages → Source `Deploy from a branch` → Branch `main` / `/ (root)`

### 로컬에서 보기
`index.html`을 브라우저로 열면 됩니다. 단, 서비스워커·매니페스트는 `http(s)`에서만 동작하므로 앱 설치는 배포 주소에서 하세요.

---

## 커스터마이즈

`index.html` 안의 `ROOMS` 배열에서 방 이름·문구·캐릭터를, `ROUTINES`에서 루틴을 바꿀 수 있습니다.

```js
var ROOMS = [
  { id:'hq', emoji:'🏛️', name:'지휘실', tag:'헤니 · 총괄 비서', ... }
];
```

캐릭터 종류: `henny` (연두 ㄴ 피클) · `star` (주황 별) · `cube` (보라 코딩 큐브) · `acorn` (갈색 다람쥐)

> 방 이름을 바꾸면 작업함 접두어도 `[오피스-새이름]`으로 함께 바뀝니다. 접두어는 `roomByName()`이 방 이름·id로 매칭하므로 특수문자(`·`)가 있어도 됩니다.

### 검증용 훅
배포 후 자동 검증을 위해 `window.__hennyTest`(검색 매칭 함수·캘린더 렌더러)를 노출합니다. 비밀 정보는 없으며 화면 동작에는 영향이 없습니다.
