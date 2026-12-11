/**
 * JK's AI 오피스 v3.19 — Google Apps Script 백엔드 (공개 템플릿)
 * ------------------------------------------------------------------
 * 이 파일은 공개 저장소(preceo/pickle-ai-office)에 올라가는 "빈 템플릿"입니다.
 * 실제 시트 ID·비밀번호·노션 토큰은 아래 상수에 직접 채워 넣으세요.
 *   var SHEET_ID       = '여기에_시트ID';
 *   var PASSCODE       = '여기에_비밀번호';
 *   var NOTION_TOKEN   = '';                    // 선택 (노션 매뉴얼 연동)
 *   var NOTION_PAGE_ID = '여기에_노션_페이지ID';  // 선택
 *   var CRM_SHEET_ID   = '여기에_CRM_시트ID';     // 선택 (고객 CRM 탭)
 *   var TICKTICK_TOKEN = '';                    // 선택 (틱틱 직접 등록 · v3.15)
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
 * v3.4 → v3.5 업데이트 방법 (이미 배포한 경우)
 *  1) script.google.com 에서 기존 프로젝트 열기
 *  2) Code.gs 전체를 이 파일로 교체 (PASSCODE·SHEET_ID·CRM_SHEET_ID 는 그대로 유지)
 *  3) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *     ← 이 단계를 빠뜨리면 앱은 계속 옛 버전을 봅니다.
 *  4) 앱에서 [연결 테스트] → 설정에 "v3.5" 가 보이면 완료
 *
 * v3.15 → v3.16 업데이트 (🌟 가망고객 — 계약진행 앞단 파이프라인 · 하위 탭)
 *  1) Code.gs 전체를 이 파일로 교체 — ★ 붙여넣은 뒤 **PASSCODE 한 줄만** 지금 쓰는 값으로 되돌리세요
 *     (SHEET_ID·CRM_SHEET_ID·AUTO_SHEET_ID·TICKTICK_TOKEN 은 이 파일에 채워져 있습니다)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.16" 이 보이면 완료
 *  ※ 새로 승인할 권한은 없습니다. action 5개만 추가했습니다 —
 *     get_prospects · add_prospect · update_prospect · delete_prospect · promote_prospect.
 *  ※ '가망고객' 탭이 없으면 처음 읽거나 쓸 때 머리글·드롭다운과 함께 자동으로 만듭니다.
 *     A 등록일 | B 고객명 | C 유입경로 | D 관심보종 | E 관심도 | F 상태 | G 한줄메모 | H 전환일 | I 틱틱ID
 *  ※ 계약진행 탭은 건드리지 않습니다 — promote_prospect 만 계약진행에 한 행을 넣습니다.
 *
 * v3.18 → v3.19 업데이트 (🔄 오늘 할 일 치우기 — 여러 기기의 AI 오피스끼리만 맞춤)
 *  1) Code.gs 전체를 이 파일로 교체 — ★ 붙여넣은 뒤 **PASSCODE 한 줄만** 지금 쓰는 값으로 되돌리세요
 *     (SHEET_ID·CRM_SHEET_ID·AUTO_SHEET_ID·CLAIM_SHEET_ID·TICKTICK_TOKEN 은 이 파일에 채워져 있습니다)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.19" 가 보이면 완료
 *  ※ 새로 승인할 권한은 없습니다 (스크립트 속성 저장은 승인 항목이 아닙니다).
 *  ※ 틱틱·구글 캘린더로는 아무것도 보내지 않습니다 — 예전 그대로 단방향입니다.
 *     · get_dashboard 응답에 hiddenKeys(오늘 ✓로 치운 항목의 키 목록)가 붙습니다.
 *       저장된 날짜가 오늘이 아니면 빈 목록으로 돌려주므로 날이 바뀌면 자동으로 초기화됩니다.
 *     · 새 action save_dash_hide — 치운 목록을 저장합니다.
 *       keys(전체 교체) · add(추가) · remove(빼기) · clear(전부 비우기) 중 보낸 것만 반영하고
 *       최신 { date, hiddenKeys } 를 돌려줍니다.
 *     · 저장 위치는 시트가 아니라 **스크립트 속성**(DASH_HIDE_V1)입니다 — 탭이 늘지 않고,
 *       시트 읽기·쓰기 지연도 없고, 몇 초 만에 모든 기기에 같은 목록이 됩니다(하루 최대 60건).
 *
 * v3.17 → v3.18 업데이트 (🏠 대시보드 정리 — 오늘 할 일은 오늘 건만 · 포스트잇 원하는 장수 · 지시첨부)
 *  1) Code.gs 전체를 이 파일로 교체 — ★ 붙여넣은 뒤 **PASSCODE 한 줄만** 지금 쓰는 값으로 되돌리세요
 *     (SHEET_ID·CRM_SHEET_ID·AUTO_SHEET_ID·CLAIM_SHEET_ID·TICKTICK_TOKEN 은 이 파일에 채워져 있습니다)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.18" 이 보이면 완료
 *  ※ 새로 승인할 권한은 없습니다 (DriveApp·UrlFetchApp·시트는 이미 승인된 범위).
 *  ※ 바뀐 것 —
 *     · get_dashboard: 틱틱은 **오늘 마감·예정 건만** 돌려줍니다(지난 건 제외, 읽기 전용).
 *     · 포스트잇: 기본 3장 + 최대 12장. save_note 는 1~12번, 새 save_notes 는 장수까지 한 번에.
 *     · 파일 첨부: 앱이 upload_file 로 사진·PDF를 드라이브(JK_Office_Files)에 올린 뒤
 *       route_instruction 본문 끝에 [이미지: URL] / [PDF: 이름 | URL] 로 붙여 보냅니다(스크립트 변경 없음).
 *
 * v3.16 → v3.17 업데이트 (🏠 메인 대시보드 · 지시 자동 분류 · 포스트잇)
 *  1) Code.gs 전체를 이 파일로 교체 — ★ 붙여넣은 뒤 **PASSCODE 한 줄만** 지금 쓰는 값으로 되돌리세요
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.17" 이 보이면 완료
 *  ※ 새로 승인할 권한은 없습니다 (시트 읽기·UrlFetchApp 은 이미 승인된 범위).
 *  ※ action 4개를 추가했습니다 — get_dashboard · route_instruction · get_notes · save_note.
 *     전부 읽기 전용 집계이고, write 는 save_note(포스트잇 3장) 하나뿐입니다.
 *  ※ 포스트잇은 SHEET_ID(작업함) 스프레드시트에 '포스트잇' 탭을 처음 저장할 때 자동으로 만듭니다.
 *     기존 탭(작업함·상담기록·계약진행·가망고객·종합장)은 건드리지 않습니다.
 *  ※ 💰 청구 대기는 클레임메이트 시트의 '청구대기' 탭을 읽습니다 —
 *     CLAIM_SHEET_ID 상수가 채워져 있어야 하고, 비어 있으면 화면에 '–'로 표시됩니다.
 *  ※ 🚗 자동차 만기는 AUTO_SHEET_ID 의 종합장 탭, 나머지 30일 창은 DASH_DAYS 상수입니다.
 *
 * v3.14 → v3.15 업데이트 (✅ 틱틱 직접 등록 — 지메일 발송 없이 API 로 바로)
 *  1) Code.gs 전체를 이 파일로 교체 — PASSCODE·SHEET_ID·CRM_SHEET_ID·AUTO_SHEET_ID 값은 그대로 유지
 *     ★ 교체한 뒤 TICKTICK_TOKEN 한 줄만 채우세요 —
 *       틱틱 앱 → Settings → Account → API Token 에서 발급한 tp_… 값을 그대로 붙여넣습니다.
 *     (그대로 두면 앱의 '틱틱 자동 등록'만 꺼지고 나머지 기능은 다 동작합니다. 토큰이 비어 있으면
 *      등록할 때 "틱틱 토큰이 없습니다" 를 돌려줍니다.)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.15" 가 보이면 완료
 *  ※ 이 버전부터 틱틱은 MailApp(지메일 발송)을 쓰지 않습니다
 *    → 보낸메일함에 쌓이지 않고, 메일 발송 한도도 쓰지 않으며,
 *      제목 끝 (YYYY-MM-DD) 대신 **실제 마감일 필드**(종일)로 들어갑니다.
 *  ※ 새로 승인할 권한은 없습니다 (UrlFetchApp 은 v3.8 노션 연동 때 이미 승인).
 *  ※ 확인용 — 할 일을 만들지 않고 연결만 봅니다:
 *      {웹앱URL}?action=ticktick_check&passcode={비밀번호}
 *      → "틱틱 연결 OK · 보험2 프로젝트에 등록합니다"
 *
 * v3.13 → v3.14 업데이트 (📇 전화할 사람 — 내 구글 주소록 검색)
 *  1) Code.gs 전체를 이 파일로 교체 — PASSCODE·SHEET_ID·CRM_SHEET_ID·AUTO_SHEET_ID 값은 그대로 유지
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 내 구글 주소록까지 검색하려면 서비스 추가가 필요합니다(선택):
 *     편집기 왼쪽 [서비스 +] → 'Google People API' → [추가] → 저장 → 새 버전 배포
 *     ← 추가하지 않아도 앱은 그대로 동작합니다(최근 이름·고객 CRM 후보만 표시).
 *  4) 앱에서 [연결 테스트] → "v3.14" 가 보이면 완료
 *  ※ 새로 승인할 권한은 People API를 추가했을 때만 생깁니다(주소록 읽기).
 *     action 1개만 추가했습니다 — call_contacts (q 2글자 이상 → 주소록에서 최대 15건).
 *
 * v3.12 → v3.13 업데이트 (📞 전화할 사람 탭)
 *  1) Code.gs 전체를 이 파일로 교체 — PASSCODE·SHEET_ID·CRM_SHEET_ID·AUTO_SHEET_ID 값은 그대로 유지
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.13" 이 보이면 완료
 *  ※ 새로 승인할 권한은 없습니다. action 5개만 추가했습니다.
 *     call_list · call_add · call_edit · call_done · call_delete —
 *     'Pickle Desk 작업함' 시트의 '전화할사람' 탭(피클 미니앱과 같은 탭).
 *
 * v3.11 → v3.12 업데이트 (✏️ 작업함 pending 메모 수정 · 🗑️ 삭제)
 *  1) Code.gs 전체를 이 파일로 교체 — PASSCODE·SHEET_ID·CRM_SHEET_ID·AUTO_SHEET_ID 값은 그대로 유지
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.12" 가 보이면 완료
 *  ※ 새로 승인할 권한은 없습니다. action 2개만 추가했습니다.
 *     update_task · delete_task — 작업함에서 Status 가 pending 인 행만 고치거나 지웁니다.
 *
 * v3.10 → v3.11 업데이트 (🚗 자동차보험 만기 · 계약진행 서브탭)
 *  1) Code.gs 전체를 이 파일로 교체 — PASSCODE·AUTO_SHEET_ID 줄만 지금 쓰는 값으로 바꿔 두세요
 *     (SHEET_ID·CRM_SHEET_ID·NOTION 값과 AUTO_SHEET_ID 는 이 파일에 채워져 있습니다)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.11" 이 보이면 완료
 *  ※ 바뀐 점: '자동차보험  정리' 시트 종합장 탭을 읽고 진행사항을 쓰는 action 2개 추가
 *            (get_auto_renewals · update_auto_renewal). 계약진행 탭 안의 '🚗 자동차 만기' 서브탭이 씁니다.
 *
 * v3.9 → v3.10 업데이트 (📎 파일 첨부 20개 · 파일당 20MB · 긴 지시문)
 *  1) Code.gs 전체를 이 파일로 교체 — 단 PASSCODE 줄만 지금 쓰는 값으로 바꿔 두세요
 *     (SHEET_ID·CRM_SHEET_ID·NOTION 값은 이 파일에 채워져 있습니다)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.10" 이 보이면 완료
 *  ※ 바뀐 점: upload_file 파일당 상한 10MB → 20MB, add_task 글자 상한 2000 → 12000자
 *            (20개 첨부 링크가 잘리지 않게), ping 응답에 fileMaxMB 추가
 *  ※ 코드는 v3.9와 거의 같습니다 — DriveApp 권한은 v3.9에서 이미 승인했다면 그대로 동작합니다.
 *
 * v3.8 → v3.9 업데이트 (📎 방 메모에 이미지·PDF 첨부 — 구글 드라이브 업로드)
 *  1) Code.gs 전체를 이 파일로 교체 — 단 PASSCODE 줄만 지금 쓰는 값으로 바꿔 두세요
 *     (SHEET_ID·CRM_SHEET_ID·NOTION 값은 이 파일에 채워져 있습니다)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 이번 버전은 DriveApp(드라이브에 파일 만들기) 권한을 새로 씁니다
 *     → 배포·실행 시 권한 승인 화면에서 "허용" (대표님 계정으로 한 번만)
 *  4) 앱에서 [연결 테스트] → "v3.9" 가 보이면 완료
 *  ※ 바뀐 점: action=upload_file 추가 (첨부 파일을 'JK_Office_Files' 폴더에 저장하고
 *            드라이브 링크를 돌려줍니다), add_task 글자 상한 500 → 2000자
 *            (첨부 링크·설명이 잘리지 않게)
 *  ※ 이 버전이 없으면 앱은 첨부를 올리지 못하고 "Apps Script를 v3.9로 다시 배포해 주세요" 라고 안내합니다.
 *
 * v3.7 → v3.8 업데이트 (📝 계약진행 탭 — 계약진행 시트 CRUD)
 *  1) Code.gs 전체를 이 파일로 교체 (상수는 그대로 유지)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 앱에서 [연결 테스트] → "v3.8" 이 보이면 완료
 *  ※ 바뀐 점: '계약진행' 탭 A~J 10개 컬럼을 읽고 쓰는 action 4개 추가
 *            (get_contracts · add_contract · update_contract · delete_contract)
 *  ※ 계약진행 탭은 CRM_SHEET_ID 안에 있습니다 — CRM 시트 ID 를 그대로 씁니다.
 *
 * v3.6 → v3.7 업데이트 (고객 CRM 캘린더·틱틱 자동 등록)
 *  1) Code.gs 전체를 이 파일로 교체 (상수는 그대로 유지)
 *  2) [저장] → [배포] → [배포 관리] → 연필(수정) → 버전: "새 버전" → [배포]
 *  3) 이번 버전은 MailApp(메일 발송) 권한을 새로 씁니다 → 배포·실행 시 권한 승인 화면에서 "허용"
 *  4) 앱에서 [연결 테스트] → "v3.7" 이 보이면 완료
 *  ※ 바뀐 점: 종일 일정이 하루짜리(end=start)여도 실제로 만들어지도록 수정,
 *            action=add_ticktick 추가 (틱틱 메일 주소로 할 일 즉시 등록)
 *
 * 고객 CRM 연동 (선택 · v3.5에서 추가)
 *  · CRM_SHEET_ID 는 'AI BRIEF CRM 고객상담-V2' 스프레드시트의 ID 입니다.
 *  · 탭 이름은 CRM_TAB('상담기록') 이고, A~R 18개 컬럼을 그대로 씁니다.
 *      A 날짜 | B 고객명 | C 카테고리 | D 중요도 | E 키워드 | F 상담요약 | G 해야할일 | H 마감일
 *      I 체크 | J 원본입력 | K 저장시간 | L 완료 | M record_id | N 수정시간 | O 상태
 *      P 삭제여부 | Q 삭제시간 | R 삭제자
 *  · 비워두면 앱의 고객 CRM 탭은 "CRM 시트 ID를 채워 주세요" 안내만 보여줍니다.
 *
 * 전화할 사람 연동 (v3.13 · 'Pickle Desk 작업함' 시트의 '전화할사람' 탭)
 *  · 피클 미니앱 '전화할 사람'과 같은 탭을 읽고 씁니다. 컬럼 12개(1행 헤더):
 *      A id | B name | C phone | D memo | E due_at | F done | G created_at
 *      H done_at | I notified_10 | J notified_5 | K parse_note | L owner
 *  · 삭제는 행을 지우지 않고 F열에 'DELETED' 를 적습니다(미니앱과 같은 규칙 — 행 번호가 밀리지 않게).
 *  · 고객 이름·전화번호는 코드에 없습니다. 시트에서 읽어 화면에만 그립니다.
 *
 * 계약진행 연동 (선택 · v3.8에서 추가)
 *  · 같은 CRM 스프레드시트의 '계약진행' 탭(A~J 10개 컬럼)을 씁니다.
 *      A 등록일 | B 고객명 | C 보험사 | D 상품명/보종 | E 진행단계 | F 예상월납보험료
 *      G 계약예정일 | H 계약완료일 | I 다음할일 | J 메모/특이사항
 *  · record_id 열이 없어서 행 번호(rowIndex)+고객명 대조로 수정·삭제합니다.
 *    (시트에서 행이 밀리면 '행이 바뀌었습니다' 로 막고 앱이 새로고침을 권합니다)
 *
 * 노션 매뉴얼 연동 (선택 · 원할 때만)
 *  1) https://www.notion.so/my-integrations → [새 통합] → 이름 입력 → 시크릿 토큰 복사
 *  2) 노션에서 '업무 매뉴얼 (GPT용)' 페이지 열기 → 오른쪽 위 ⋯ → [연결] → 방금 만든 통합 추가
 *  3) 이 파일의 NOTION_TOKEN 에 토큰, NOTION_PAGE_ID 에 페이지 ID(32자리 또는 URL) 입력
 *  4) [배포] → [배포 관리] → 수정 → 새 버전 → [배포]
 *  ※ 토큰을 비워두면 앱의 [새 매뉴얼]은 자동으로 작업함에 [매뉴얼등록]으로 넘어갑니다.
 *
 * 동작 (GET / POST text/plain JSON 모두 지원)
 *   action=ping          연결 확인 { ok, time, tz, version, notionConfigured, crmConfigured }
 *   action=calendar      캘린더 일정 (start·end=YYYY-MM-DD 범위 / 없으면 오늘부터 7일)
 *   action=tasks         작업함 (limit=20 기본, limit=all 이면 전체)
 *   action=add_task      작업함에 pending 행 추가
 *   action=update_task   작업함의 pending 메모 내용 수정 (id 또는 row · task)
 *                        ← Status 가 pending 인 행만. 아니면 { ok:false, error:'이미 처리 중이거나 완료된 메모는 수정할 수 없습니다.' }
 *   action=delete_task   작업함의 pending 메모 행 삭제 (id 또는 row)
 *                        ← Status 가 pending 인 행만. 아니면 { ok:false, error:'이미 처리 중이거나 완료된 메모는 삭제할 수 없습니다.' }
 *   action=create_event  기본 캘린더에 일정 생성
 *   action=update_event  calendarId + eventId 로 제목·시간·장소·설명 수정
 *   action=delete_event  calendarId + eventId 로 삭제
 *   action=manuals       노션 '업무 매뉴얼' 페이지 하위 블록 목록
 *   action=add_manual    노션에 제목(heading_3)+본문(paragraph) 추가 (토큰 없으면 작업함으로)
 *   action=crm_list      상담기록 시트 목록 (삭제된 행 제외 · 최신 행이 먼저)
 *   action=crm_add       상담기록에 새 상담 1행 추가
 *   action=crm_toggle    recordId 로 찾아 체크·완료·상태·수정시간 토글
 *   action=crm_update    recordId 로 찾아 상담요약·해야할일·마감일·중요도·카테고리·상태 수정
 *   action=add_ticktick  틱틱에 할 일 즉시 등록 (v3.15 — 지메일 발송 없이 API 직접 호출)
 *                        (subject/customer+task+dueDate/body 또는 summary+todo
 *                         → { ok, via:'openapi'|'mcp', id, subject, dueDate, projectId })
 *   action=ticktick_check 틱틱 연결 확인 (읽기 전용 — 할 일을 만들지 않음)
 *                        → { ok, projects, projectId, projectName, projectFound, message }
 *   action=get_contracts    계약진행 탭 목록 (최신 행이 먼저 · 월납보험료 합계 포함)
 *   action=add_contract     계약진행에 새 계약 1행 추가
 *   action=update_contract  rowIndex 로 찾아 단계·보험사·금액·날짜·할 일·메모 수정
 *   action=delete_contract  rowIndex 행을 시트에서 삭제
 *   action=upload_file      파일(이미지·PDF)을 드라이브 'JK_Office_Files' 폴더에 저장
 *                           (fileName·mimeType·base64Data → { ok, fileId, url, name, mimeType, size })
 *   action=get_auto_renewals  자동차보험 만기 목록 ('자동차보험  정리' · 종합장 탭)
 *   action=update_auto_renewal rowIndex 로 찾아 진행사항(status)만 수정
 *                           (expectCustomer·expectPlate 로 행 밀림 확인)
 *   action=call_list     전화할 사람 목록 (삭제 DELETED 제외 · 미완료 전체 + 최근 3일 완료)
 *   action=call_add      전화할 사람 1행 추가 (id 생성 · name/phone/memo/dueAt)
 *   action=call_edit     id 로 찾아 name/phone/memo/dueAt 수정 (보낸 칸만)
 *   action=call_done     id 로 찾아 done=TRUE·done_at 기록 (undo=1 이면 되돌리기)
 *   action=call_delete   id 로 찾아 done='DELETED' 기록 (행 삭제 아님)
 *   action=call_contacts q(2글자 이상)로 내 구글 주소록(People API)에서 이름·전화번호 검색
 *                        → { ok, items:[{name, phone, source:'google'}], peopleEnabled }
 *                        ※ People API 서비스가 없으면 items:[]·peopleEnabled:false 로 조용히 돌려줍니다.
 *   action=get_dashboard    메인 화면 집계 (v3.17 · 오늘 치운 목록 hiddenKeys 포함 v3.19)
 *   action=save_dash_hide   오늘 할 일에서 ✓로 치운 목록 저장 (v3.19 · 틱틱·캘린더는 건드리지 않음)
 *                           (date·keys | add | remove | clear → { ok, date, hiddenKeys, count })
 *   action=get_prospects    가망고객 탭 목록 (v3.16 · 최신 행이 먼저)
 *   action=add_prospect     가망고객 1행 추가 (탭이 없으면 머리글·드롭다운과 함께 만듭니다)
 *   action=update_prospect  rowIndex 로 찾아 이름·유입경로·관심보종·관심도·상태·메모·틱틱ID 수정
 *   action=delete_prospect  rowIndex 행을 시트에서 삭제
 *   action=promote_prospect 계약진행에 한 행을 넣고, 같은 가망고객을 ‘계약전환’(전환일 오늘)으로
 *                        → { ok, row, item(가망), contractRow, contract(계약진행 행) }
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

/* 고객 CRM (선택 · AI BRIEF CRM 고객상담-V2) */
var CRM_SHEET_ID = '여기에_CRM_시트ID';   // CRM 스프레드시트 ID
var CRM_TAB      = '상담기록';            // CRM 탭 이름
var CRM_COLS     = 18;                    // A~R 18개 컬럼 고정

/* 자동차보험 만기 (v3.11 · 선택 · '자동차보험  정리' 시트의 종합장 탭) */
var AUTO_SHEET_ID = '여기에_자동차보험_시트ID';   // '자동차보험  정리' 스프레드시트 ID
var AUTO_TAB      = '종합장';             // 만기 목록이 있는 탭 이름

/* 대시보드 (v3.17 · 메인 화면 집계) */
var CLAIM_SHEET_ID = '여기에_클레임메이트_시트ID';   // 클레임메이트 시트 — '청구대기' 탭 (읽기 전용)
var CLAIM_TAB      = '청구대기';
var NOTE_TAB       = '포스트잇';          // SHEET_ID 스프레드시트 안에 자동으로 만듭니다
var DASH_DAYS      = 30;                  // 🚗 자동차보험 만기 타일 창(일)
var DASH_CACHE_SEC = 120;                 // 대시보드 캐시(초)
/* 오늘 할 일 치우기 (v3.19) — 시트가 아니라 스크립트 속성에 JSON 한 덩이로 저장합니다 */
var HIDE_PROP      = 'DASH_HIDE_V1';      // {"date":"YYYY-MM-DD","keys":[...]}
var HIDE_MAX       = 60;                  // 하루에 치울 수 있는 최대 건수
var HIDE_KEY_LEN   = 80;                  // 키 한 개 최대 길이
var HIDE_MAX_BYTES = 8500;                // 속성 값 한도(9KB)보다 조금 아래 — 넘으면 오래된 것부터 버립니다

/* 전화할 사람 (v3.13 · SHEET_ID 의 '전화할사람' 탭 — 피클 미니앱과 같은 탭) */
var CALL_TAB  = '전화할사람';
var CALL_COLS = 12;                       // A~L

/* 틱틱 직접 등록 (v3.15 · 선택 — TICKTICK_TOKEN 을 채우면 동작) */
var TICKTICK_TOKEN      = '';                          // 틱틱 → Settings → Account → API Token (tp_…) — 여기에 붙여넣기
var TICKTICK_PROJECT_ID = '6a40aee3ebcf5a000000006f';  // '보험2'
var TICKTICK_TZ         = 'Asia/Seoul';
var TICKTICK_TITLE_DATE = false;                       // true 면 제목 끝에 (YYYY-MM-DD) 유지

/* 내 구글 주소록 검색 (v3.14 · Google People API 서비스가 있으면 동작) */
var CONTACT_MIN_LEN = 2;                  // 이 글자 수부터 검색 (앱과 같은 값)
var CONTACT_MAX     = 15;                 // 한 번에 돌려줄 최대 인원

/* 첨부 파일 (v3.9 · 선택) — 드라이브에 이 이름의 폴더를 만들어 둡니다 */
var FILE_FOLDER  = 'JK_Office_Files';     // 없으면 내 드라이브 최상위에 새로 만듭니다
var MAX_FILE_MB  = 20;                    // 파일 1개 최대 크기(MB) — v3.10
var MAX_FILE_COUNT = 20;                  // 한 번에 첨부 최대 개수(앱과 같은 값)

/* 작업함 메모 길이 상한 (v3.12 — add_task 12000자와 같은 값) */
var TASK_MAX_LEN = 12000;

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
      return out({ ok: true, time: now(), tz: tz(), version: '3.19', notionConfigured: notionOn(), crmConfigured: crmOn(), claimConfigured: claimOn_(), contractConfigured: crmOn(), prospectConfigured: crmOn(), autoConfigured: autoOn(), callConfigured: true, fileFolder: FILE_FOLDER, fileMaxMB: MAX_FILE_MB, fileMaxCount: MAX_FILE_COUNT, ticktickConfigured: Boolean(TICKTICK_TOKEN), ticktickProject: TICKTICK_PROJECT_ID });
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
    if (action === 'update_task') {
      return out(updateTask(p));
    }
    if (action === 'delete_task') {
      return out(deleteTask(p));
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
    if (action === 'crm_list') {
      return out(crmList());
    }
    if (action === 'crm_add') {
      return out(crmAdd(p));
    }
    if (action === 'crm_toggle') {
      return out(crmToggle(p));
    }
    if (action === 'crm_update') {
      return out(crmUpdate(p));
    }
    if (action === 'add_ticktick') {
      return out(addTickTick(p));
    }
    if (action === 'ticktick_check') {
      return out(ticktickCheck());
    }
    if (action === 'get_contracts') {
      return out(ctList());
    }
    if (action === 'add_contract') {
      return out(ctAdd(p));
    }
    if (action === 'update_contract') {
      return out(ctUpdate(p));
    }
    if (action === 'delete_contract') {
      return out(ctDelete(p));
    }
    if (action === 'get_prospects') {
      return out(psList());
    }
    if (action === 'add_prospect') {
      return out(psAdd(p));
    }
    if (action === 'update_prospect') {
      return out(psUpdate(p));
    }
    if (action === 'delete_prospect') {
      return out(psDelete(p));
    }
    if (action === 'promote_prospect') {
      return out(psPromote(p));
    }
    if (action === 'upload_file') {
      return out(uploadFile(p));
    }
    /* v3.17 — 메인 대시보드 · 지시 자동 분류 · 포스트잇 */
    if (action === 'get_dashboard') {
      return out(dashBuild_(truthy(p.fresh)));
    }
    /* v3.19 — 오늘 할 일에서 ✓로 치운 목록 (기기 간 동기화 · 틱틱·캘린더는 그대로) */
    if (action === 'save_dash_hide') {
      return out(dashHideSave_(p));
    }
    if (action === 'route_instruction') {
      return out(routeInstruction(p));
    }
    if (action === 'get_notes') {
      return out(noteList_());
    }
    if (action === 'save_note') {
      return out(noteSave_(p));
    }
    if (action === 'save_notes') {
      return out(noteSaveAll_(p));
    }
    if (action === 'get_auto_renewals') {
      return out(autoList());
    }
    if (action === 'update_auto_renewal') {
      return out(autoUpdate(p));
    }
    if (action === 'call_list') {
      return out(callList());
    }
    if (action === 'call_add') {
      return out(callAdd(p));
    }
    if (action === 'call_edit') {
      return out(callEdit(p));
    }
    if (action === 'call_done') {
      return out(callDone(p));
    }
    if (action === 'call_delete') {
      return out(callDelete(p));
    }
    if (action === 'call_contacts') {
      return out(callContacts(p));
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
  if (!e) e = new Date(s.getTime() + (allDay ? 0 : 3600000));

  var opts = {
    description: String(p.description || ''),
    location: String(p.location || '')
  };

  var cal = CalendarApp.getDefaultCalendar();
  var ev;
  try {
    if (allDay) {
      /* 종일 일정은 '마지막 날'을 포함해서 주고받습니다 → 구글은 마지막 날을 포함하지 않음 */
      var span = allDaySpan(s, e);
      ev = span.days === 1
        ? cal.createAllDayEvent(title, span.start, opts)
        : cal.createAllDayEvent(title, span.start, span.end, opts);
    } else {
      if (e < s) e = new Date(s.getTime() + 3600000);
      ev = cal.createEvent(title, s, e, opts);
    }
  } catch (err) {
    return { ok: false, error: 'create_failed', message: '일정을 만들지 못했습니다: ' + String(err) };
  }
  return { ok: true, time: now(), event: rowOf(ev, cal) };
}

/* 종일 일정 범위를 구합니다.
   앱은 마지막 날을 포함(inclusive)한 날짜를 주고받지만,
   Apps Script 의 createAllDayEvent / setAllDayDates 는 마지막 날을 포함하지 않습니다(exclusive).
   → 넘길 때는 마지막 날 + 1일을 넘깁니다. (start === end 이면 하루짜리)
   이렇게 해야 end=start 인 하루 종일 일정이 '시작일과 종료일이 같다'는 오류로 실패하지 않습니다. */
function allDaySpan(start, end) {
  var s = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0);
  var last = (end && end.getTime() > s.getTime())
    ? new Date(end.getFullYear(), end.getMonth(), end.getDate(), 0, 0, 0)
    : new Date(s.getTime());
  var ex = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1, 0, 0, 0);
  var days = Math.round((ex.getTime() - s.getTime()) / 86400000);
  if (!(days >= 1)) {
    ex = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 1, 0, 0, 0);
    days = 1;
  }
  return { start: s, end: ex, days: days };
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
      if (allDay) {
        var span = allDaySpan(s, e || s);
        ev.setAllDayDates(span.start, span.end);
      } else {
        if (!e || e < s) e = new Date(s.getTime() + 3600000);
        ev.setTime(s, e);
      }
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

/* ===================== 틱틱 할 일 (v3.15 — 직접 전송) ===================== */
/* v3.15 부터는 지메일(MailApp)로 보내지 않고 틱틱 API 를 직접 부릅니다.
   1순위 Open API(POST /open/v1/task) → 실패하면 MCP(tools/call create_task) 로 자동 폴백.
   프로젝트는 TICKTICK_PROJECT_ID('보험2') 고정, 마감일은 실제 필드(종일)로 들어갑니다.
   앱 v3.7 의 고객 CRM '저장 후 틱틱 자동 등록'이 이 action 을 부릅니다. */

/* 틱틱 API 한 번 호출 — 성공/실패를 예외 없이 돌려줍니다 */
function ticktickPost(url, payload) {
  var res;
  try {
    res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'Authorization': 'Bearer ' + String(TICKTICK_TOKEN || '').trim(),
        'Accept': 'application/json'
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
  } catch (e) {
    return { ok: false, code: 0, data: null, body: String(e) };
  }
  var code = res.getResponseCode();
  var text = res.getContentText();
  var data = null;
  try { data = JSON.parse(text); } catch (e2) { data = null; }
  return { ok: code >= 200 && code < 300, code: code, data: data, body: text };
}

function ticktickErr(r) {
  if (!r) return '';
  var d = r.data;
  if (d) {
    if (typeof d.error === 'string') return d.error;
    if (d.error && d.error.message) return d.error.message;
    if (d.errorMessage) return d.errorMessage;
  }
  return String(r.body || '').slice(0, 160);
}

/* MCP 응답(content[].text)에서 JSON 조각을 꺼냅니다 */
function ticktickMcpItems(r) {
  var out = [];
  if (!r || !r.data || !r.data.result) return out;
  var c = r.data.result.content || [];
  for (var i = 0; i < c.length; i++) {
    var t = c[i] && c[i].text;
    if (!t) continue;
    try { out.push(JSON.parse(t)); } catch (e) { out.push(t); }
  }
  return out;
}

/* 제목 — API 로 넣을 때는 마감일이 실제 필드로 들어가므로 제목 끝 날짜를 뗍니다 */
function ticktickTitle(subject, due) {
  var t = String(subject || '').replace(/\s+/g, ' ').trim();
  if (!TICKTICK_TITLE_DATE) {
    t = t.replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/, '').trim();
  } else if (!/\(\d{4}-\d{2}-\d{2}\)\s*$/.test(t)) {
    t += ' (' + due + ')';
  }
  return t.slice(0, 200);
}

/* 실제 등록 — Open API 1회, 실패하면 MCP 1회 */
function ticktickCreate(title, body, due) {
  var token = String(TICKTICK_TOKEN || '').trim();
  if (!token) {
    return { ok: false, code: 'no_token', error: '틱틱 토큰이 없습니다 · Code.gs 상수 TICKTICK_TOKEN 을 채우고 새 버전으로 배포해 주세요' };
  }
  var iso = due + 'T00:00:00+0900';

  /* 1) Open API — POST /open/v1/task */
  var r1 = ticktickPost('https://api.ticktick.com/open/v1/task', {
    title: title,
    projectId: TICKTICK_PROJECT_ID,
    content: body || '',
    dueDate: iso,
    isAllDay: true,
    timeZone: TICKTICK_TZ
  });
  if (r1.ok) {
    /* 2xx 면 만들어진 것으로 봅니다 — 201 Created 처럼 본문이 비어 올 수도 있어
       여기서 폴백을 타면 같은 할 일이 두 번 생깁니다 */
    var id1 = (r1.data && r1.data.id) ? String(r1.data.id) : '';
    return { ok: true, via: 'openapi', id: id1, dueDate: iso };
  }

  /* 2) MCP — tools/call create_task (Open API 가 막혔을 때만)
        필드 이름 규칙이 서버 버전에 따라 camelCase / snake_case 두 가지라 순서대로 시도합니다 */
  var shapes = [
    { title: title, projectId: TICKTICK_PROJECT_ID, content: body || '', dueDate: iso, isAllDay: true },
    { title: title, project_id: TICKTICK_PROJECT_ID, content: body || '', due_date: iso, is_all_day: true }
  ];
  var mErr = '';
  for (var k = 0; k < shapes.length; k++) {
    var r2 = ticktickPost('https://mcp.ticktick.com', {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'create_task',
        arguments: { task: shapes[k], client_timezone: TICKTICK_TZ }
      }
    });
    var items = ticktickMcpItems(r2);
    for (var i = 0; i < items.length; i++) {
      var o = items[i];
      if (o && typeof o === 'object') {
        var id = o.id || (o.task && o.task.id);
        if (id) return { ok: true, via: 'mcp', id: String(id), dueDate: iso };
      }
    }
    mErr = r2.data && r2.data.result && r2.data.result.isError
      ? String((r2.data.result.content || [{}])[0].text || '').slice(0, 160)
      : ticktickErr(r2);
    /* 필드 이름 문제가 아니면(= 진짜 오류) 두 번째 모양은 시도하지 않습니다 */
    if (!/field required|validation error/i.test(mErr)) break;
  }
  return {
    ok: false, code: 'ticktick_failed',
    error: ('틱틱 등록 실패 · Open API ' + r1.code + ' ' + ticktickErr(r1) + ' / MCP ' + mErr).slice(0, 200),
    message: mErr
  };
}

/* 연결 확인용 — 읽기만 합니다 (할 일을 만들지 않음) */
function ticktickCheck() {
  var r = ticktickPost('https://mcp.ticktick.com', {
    jsonrpc: '2.0', id: 9, method: 'tools/call',
    params: { name: 'list_projects', arguments: { limit: 100 } }
  });
  if (!r.ok) return { ok: false, code: r.code, error: 'ticktick_unreachable', message: ticktickErr(r) };
  var items = ticktickMcpItems(r);
  var name = '';
  for (var i = 0; i < items.length; i++) {
    if (items[i] && items[i].id === TICKTICK_PROJECT_ID) name = items[i].name || '';
  }
  return {
    ok: true,
    projects: items.length,
    projectId: TICKTICK_PROJECT_ID,
    projectName: name,
    projectFound: !!name,
    message: name ? ('틱틱 연결 OK · ' + name + ' 프로젝트에 등록합니다')
                  : '틱틱은 연결됐지만 프로젝트 ID를 찾지 못했습니다'
  };
}

function pad2(n) {
  var v = Number(n);
  return (v < 10 ? '0' : '') + v;
}

/* 제목 정리 — [ ] 대괄호 접두어·'Date:'/'마감일:' 접미사를 남기지 않습니다 */
function cleanTickTitle(s) {
  var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  t = t.replace(/^(?:\[[^\]]{0,30}\]\s*)+/, '');
  t = t.replace(/\s*(?:Date|date|마감일|마감)\s*[:：]\s*\d{4}[-./]\d{1,2}[-./]\d{1,2}\s*$/, '');
  t = t.replace(/\s*\((\d{4})[-./](\d{1,2})[-./](\d{1,2})\)\s*$/, function (m, y, mo, d) {
    return ' (' + y + '-' + pad2(mo) + '-' + pad2(d) + ')';
  });
  return t.replace(/\s+/g, ' ').trim();
}

/* 마감일 — YYYY-MM-DD 로. 비어 있으면 스크립트 시간대의 오늘 */
function tickDueDate(v) {
  var s = String(v == null ? '' : v).trim();
  var m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) return m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
  var d = parseWhen(s);
  return d ? Utilities.formatDate(d, tz(), 'yyyy-MM-dd')
           : Utilities.formatDate(new Date(), tz(), 'yyyy-MM-dd');
}

/* 제목: '고객명 : 핵심 할 일 (YYYY-MM-DD)' */
function tickSubject(p) {
  var rawGiven = String(p.subject || '');
  var due = tickDueDate(p.dueDate || p.date || '');
  /* 제목에 이미 적힌 마감일(Date: 2026-12-04 / (2026-12-04))을 먼저 읽습니다 */
  if (!p.dueDate && !p.date) {
    var dm = rawGiven.match(/(?:Date|date|마감일|마감)\s*[:：]\s*(\d{4}[-./]\d{1,2}[-./]\d{1,2})/)
          || rawGiven.match(/\((\d{4}[-./]\d{1,2}[-./]\d{1,2})\)\s*$/);
    if (dm) due = tickDueDate(dm[1]);
  }
  var given = cleanTickTitle(rawGiven);
  var out;
  if (given) {
    out = given;
  } else {
    var customer = cleanTickTitle(p.customer || p.name || '');
    var task = cleanTickTitle(p.task || p.title || '');
    out = [customer, task].filter(Boolean).join(' : ') || '상담 후속';
  }
  if (!/\(\d{4}-\d{2}-\d{2}\)\s*$/.test(out)) out += ' (' + due + ')';
  return out.slice(0, 200);
}

/* 본문 — v3.15 부터는 addTickTick 이 직접 만듭니다 (아래 addTickTick 참고).
   예전 메일 방식에서 쓰던 함수라 다른 곳에서 부르지 않으면 지워도 됩니다. */
function tickBody(p, subject) {
  var body = String(p.body || '').trim();
  if (!body) {
    var parts = [];
    if (p.summary) parts.push('상담 요약\n' + String(p.summary).trim());
    if (p.todo) parts.push('해야 할 일\n' + String(p.todo).trim());
    body = parts.join('\n\n');
  }
  body = body.replace(/^\s*(?:Date|date)\s*[:：].*$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!body) body = subject || '';
  return body.slice(0, 20000);
}

/* 등록 (기존 addTickTick 자리 — 응답 모양은 예전과 같고 via·id·dueDate 가 더해집니다) */
function addTickTick(p) {
  p = p || {};
  var subject = tickSubject(p);                 /* 기존 함수 그대로 사용 */
  /* 본문 — 11/2 지시대로 메모가 없으면 비웁니다 (제목을 본문에 복사하지 않음) */
  var body = String(p.body || '').trim();
  if (!body) {
    var parts = [];
    if (p.summary) parts.push('상담 요약\n' + String(p.summary).trim());
    if (p.todo) parts.push('해야 할 일\n' + String(p.todo).trim());
    body = parts.join('\n\n').trim();
  }
  if (!subject) return { ok: false, code: 'empty_title', error: '할 일 제목을 만들지 못했어요 · 고객명이나 할 일을 적어 주세요' };
  var due = tickDueDate(p.dueDate || p.date || '');
  var title = ticktickTitle(subject, due);
  var r = ticktickCreate(title, body, due);
  if (!r.ok) return r;
  return {
    ok: true,
    time: now(),
    via: r.via,
    id: r.id,
    subject: title,
    dueDate: r.dueDate,
    projectId: TICKTICK_PROJECT_ID,
    bodyLength: body.length
  };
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
  if (task.length > 12000) task = task.slice(0, 12000);   // v3.10 — 첨부 링크 20개가 잘리지 않게 2000 → 12000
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

/* ===================== 작업함 메모 수정·삭제 (v3.12) ===================== */
/*
 * 오피스 화면의 ✏️ 수정 · 🗑️ 삭제 버튼이 부릅니다.
 * Status(C열) 가 'pending' 인 행만 손댑니다 — 5분 감시가 집어간 running/done 은 건드리지 않습니다.
 * id 를 먼저 찾고, 없으면 row 로 찾습니다. id 를 함께 줬는데 row 의 id 가 다르면
 * 그 사이 시트가 밀린 것이므로 손대지 않고 새로고침을 안내합니다.
 */
function findTaskRow(sh, p) {
  var id = String(p.id === undefined || p.id === null ? '' : p.id).replace(/^\s+|\s+$/g, '');
  var rowNum = Number(String(p.row === undefined || p.row === null ? '' : p.row).replace(/[^0-9]/g, ''));
  var last = sh.getLastRow();

  if (id && last >= 2) {
    var ids = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).replace(/^\s+|\s+$/g, '') === id) return 2 + i;
    }
    return 0;                                   // id 를 줬는데 못 찾음 → 새로고침 안내
  }
  if (rowNum >= 2 && rowNum <= last) return rowNum;
  return 0;
}

function taskStatusAt(sh, r) {
  return String(sh.getRange(r, 3).getValue() || '').replace(/^\s+|\s+$/g, '').toLowerCase();
}

function updateTask(p) {
  var task = String(p.task === undefined || p.task === null ? '' : p.task).replace(/^\s+|\s+$/g, '');
  if (!task) return { ok: false, error: '내용이 비어 있어 수정할 수 없습니다.' };
  if (task.length > TASK_MAX_LEN) task = task.slice(0, TASK_MAX_LEN);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy' };
  }
  try {
    var sh = sheet();
    var r = findTaskRow(sh, p);
    if (r === 0) return { ok: false, error: '메모를 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
    if (r < 0) return { ok: false, error: '메모 위치가 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' };
    if (taskStatusAt(sh, r) !== 'pending') {
      return { ok: false, error: '이미 처리 중이거나 완료된 메모는 수정할 수 없습니다.' };
    }
    var id = String(sh.getRange(r, 1).getValue() || '');
    sh.getRange(r, 2).setValue(task);           // B열 Task
    sh.getRange(r, 8).setValue(now());          // H열 UpdatedAt
    SpreadsheetApp.flush();
    return { ok: true, id: id, row: r, task: task, time: now() };
  } catch (err2) {
    return { ok: false, error: 'save_failed', message: String(err2) };
  } finally {
    try { lock.releaseLock(); } catch (err3) {}
  }
}

function deleteTask(p) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy' };
  }
  try {
    var sh = sheet();
    var r = findTaskRow(sh, p);
    if (r === 0) return { ok: false, error: '메모를 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
    if (r < 0) return { ok: false, error: '메모 위치가 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' };
    if (taskStatusAt(sh, r) !== 'pending') {
      return { ok: false, error: '이미 처리 중이거나 완료된 메모는 삭제할 수 없습니다.' };
    }
    var rowValues = sh.getRange(r, 1, 1, 8).getValues()[0];
    sh.deleteRow(r);
    SpreadsheetApp.flush();
    return { ok: true, id: String(rowValues[0] || ''), row: r, deleted: true, time: now() };
  } catch (err2) {
    return { ok: false, error: 'delete_failed', message: String(err2) };
  } finally {
    try { lock.releaseLock(); } catch (err3) {}
  }
}

/* ===================== 📞 전화할 사람 (v3.13) ===================== */
/*
 * 오피스의 '📞 전화할 사람' 탭이 부릅니다. 피클 미니앱 '전화할 사람'과 같은 시트 탭을 씁니다.
 *   A id | B name | C phone | D memo | E due_at | F done | G created_at
 *   H done_at | I notified_10 | J notified_5 | K parse_note | L owner
 * 읽기: call_list — DELETED 행은 빼고, 미완료 전체 + 최근 3일 안에 끝낸 완료(되돌리기용).
 * 쓰기: call_add · call_edit · call_done · call_delete (모두 스크립트 잠금 안에서).
 * 삭제는 행을 지우지 않고 F열에 'DELETED' — 미니앱·flush.py 와 같은 규칙입니다(행 번호가 밀리지 않게).
 */
function callSheet() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(CALL_TAB);
  if (!sh) throw new Error("'전화할사람' 탭을 찾을 수 없습니다 — 'Pickle Desk 작업함' 시트에 탭이 있는지 확인해 주세요");
  return sh;
}

function callTel(v) {
  return String(v === null || v === undefined ? '' : v).replace(/[^0-9+]/g, '');
}

/* 시트 셀을 문자열로 (Date 셀도 안전하게) */
function callCell(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return cellTime(v);
  return String(v).replace(/^\s+|\s+$/g, '');
}

/* due_at — 날짜만('2026-12-08') 또는 ISO('2026-12-08T14:00:00+09:00') 로 통일합니다 */
function callDueInput(v) {
  var s = String(v === null || v === undefined ? '' : v).replace(/^\s+|\s+$/g, '');
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:?\d{2}|Z)$/.test(s)) return s;
  var m = s.match(/^(\d{4})[-./]\s*(\d{1,2})[-./]\s*(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2}))?/);
  if (!m) return '';
  var day = m[1] + '-' + pad2(Number(m[2])) + '-' + pad2(Number(m[3]));
  if (m[4] === undefined) return day;
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0);
  var off = -d.getTimezoneOffset(), a = Math.abs(off);
  return day + 'T' + pad2(Number(m[4])) + ':' + pad2(Number(m[5])) + ':00'
    + (off >= 0 ? '+' : '-') + pad2(Math.floor(a / 60)) + ':' + pad2(a % 60);
}

function callItem(r, row) {
  var raw = String(r[5] === null || r[5] === undefined ? '' : r[5]).replace(/^\s+|\s+$/g, '').toUpperCase();
  return {
    id: String(r[0] === null || r[0] === undefined ? '' : r[0]).replace(/^\s+|\s+$/g, ''),
    row: row,
    name: String(r[1] === null || r[1] === undefined ? '' : r[1]).replace(/^\s+|\s+$/g, ''),
    phone: String(r[2] === null || r[2] === undefined ? '' : r[2]).replace(/^\s+|\s+$/g, ''),
    tel: callTel(r[2]),
    memo: String(r[3] === null || r[3] === undefined ? '' : r[3]),
    dueAt: callCell(r[4]),
    done: raw === 'TRUE' || raw === '1' || raw === 'Y' || raw === 'YES',
    deleted: raw === 'DELETED',
    createdAt: callCell(r[6]),
    doneAt: callCell(r[7]),
    notified10: callCell(r[8]),
    notified5: callCell(r[9]),
    parseNote: String(r[10] === null || r[10] === undefined ? '' : r[10]),
    owner: String(r[11] === null || r[11] === undefined ? '' : r[11]).replace(/^\s+|\s+$/g, '') || 'j'
  };
}

/* 최근 3일 안에 끝낸 완료만 목록에 남깁니다(되돌리기용). done_at 이 비었거나 못 읽으면 최근으로 봅니다. */
function callRecentDone(s) {
  var t = String(s === null || s === undefined ? '' : s).replace(/^\s+|\s+$/g, '');
  if (!t) return true;
  var d = parseWhen(t);
  if (!d) return true;
  return (new Date().getTime() - d.getTime()) <= 3 * 24 * 60 * 60 * 1000;
}

function callList() {
  var sh = callSheet();
  var last = sh.getLastRow();
  if (last < 2) return { ok: true, time: now(), tab: CALL_TAB, count: 0, items: [] };
  var values = sh.getRange(2, 1, last - 1, CALL_COLS).getValues();
  var items = [];
  for (var i = 0; i < values.length; i++) {
    var it = callItem(values[i], i + 2);
    if (!it.id && !it.name && !it.phone) continue;   // 빈 행
    if (it.deleted) continue;                        // 지운 항목
    if (it.done && !callRecentDone(it.doneAt)) continue;
    items.push(it);
  }
  return { ok: true, time: now(), tab: CALL_TAB, count: items.length, items: items };
}

function callFindRow(sh, id) {
  var want = String(id === null || id === undefined ? '' : id).replace(/^\s+|\s+$/g, '');
  if (!want) return 0;
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).replace(/^\s+|\s+$/g, '') === want) return i + 2;
  }
  return 0;
}

function callClean(v, n) {
  return String(v === null || v === undefined ? '' : v)
    .replace(/[\s\u00A0\u3000]+/g, ' ').replace(/^\s+|\s+$/g, '').slice(0, n);
}

function callNewId(sh) {
  var last = sh.getLastRow(), used = {};
  if (last >= 2) {
    var ids = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) used[String(ids[i][0]).replace(/^\s+|\s+$/g, '')] = true;
  }
  for (var n = 0; n < 8; n++) {
    var id = String(Utilities.getUuid()).replace(/-/g, '').slice(0, 12);
    if (id && !used[id]) return id;
  }
  return 'c' + new Date().getTime();
}

function callAdd(p) {
  var name = callClean(p.name, 60);
  var phone = callClean(p.phone, 40);
  var memo = callClean(p.memo, 300);
  var due = callDueInput(p.dueAt !== undefined ? p.dueAt : p.due_at);
  if (!name && !phone) return { ok: false, error: '이름이나 전화번호가 필요합니다.' };
  if (!name) name = phone;

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy' };
  }
  try {
    var sh = callSheet();
    var row = Math.max(2, sh.getLastRow() + 1);
    var id = callNewId(sh);
    var values = [[id, name, phone, memo, due, 'FALSE', now(), '', '', '', '', 'j']];
    sh.getRange(row, 1, 1, CALL_COLS).setValues(values);
    SpreadsheetApp.flush();
    return { ok: true, time: now(), item: callItem(values[0], row) };
  } catch (err2) {
    return { ok: false, error: 'write_failed', message: String(err2) };
  } finally {
    try { lock.releaseLock(); } catch (err3) {}
  }
}

function callEdit(p) {
  var id = String(p.id === null || p.id === undefined ? '' : p.id).replace(/^\s+|\s+$/g, '');
  if (!id) return { ok: false, error: 'id 가 필요합니다.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy' };
  }
  try {
    var sh = callSheet();
    var r = callFindRow(sh, id);
    if (!r) return { ok: false, error: '항목을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
    var cur = sh.getRange(r, 1, 1, CALL_COLS).getValues()[0];
    var it = callItem(cur, r);
    var name = has(p, 'name') ? callClean(p.name, 60) : it.name;
    var phone = has(p, 'phone') ? callClean(p.phone, 40) : it.phone;
    var memo = has(p, 'memo') ? callClean(p.memo, 300) : it.memo;
    var due = it.dueAt;
    if (has(p, 'dueAt')) due = callDueInput(p.dueAt);
    else if (has(p, 'due_at')) due = callDueInput(p.due_at);
    if (!name && !phone) return { ok: false, error: '이름이나 전화번호가 필요합니다.' };
    if (!name) name = phone;
    sh.getRange(r, 2, 1, 4).setValues([[name, phone, memo, due]]);
    SpreadsheetApp.flush();
    var after = sh.getRange(r, 1, 1, CALL_COLS).getValues()[0];
    return { ok: true, time: now(), item: callItem(after, r) };
  } catch (err2) {
    return { ok: false, error: 'save_failed', message: String(err2) };
  } finally {
    try { lock.releaseLock(); } catch (err3) {}
  }
}

function callDone(p) {
  var id = String(p.id === null || p.id === undefined ? '' : p.id).replace(/^\s+|\s+$/g, '');
  if (!id) return { ok: false, error: 'id 가 필요합니다.' };
  var undo = truthy(p.undo) || String(p.done === undefined ? '' : p.done).toLowerCase() === 'false';

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy' };
  }
  try {
    var sh = callSheet();
    var r = callFindRow(sh, id);
    if (!r) return { ok: false, error: '항목을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
    var at = undo ? '' : now();
    sh.getRange(r, 6).setValue(undo ? 'FALSE' : 'TRUE');
    sh.getRange(r, 8).setValue(at);
    SpreadsheetApp.flush();
    var after = sh.getRange(r, 1, 1, CALL_COLS).getValues()[0];
    return { ok: true, id: id, row: r, done: !undo, doneAt: at, time: now(), item: callItem(after, r) };
  } catch (err2) {
    return { ok: false, error: 'save_failed', message: String(err2) };
  } finally {
    try { lock.releaseLock(); } catch (err3) {}
  }
}

function callDelete(p) {
  var id = String(p.id === null || p.id === undefined ? '' : p.id).replace(/^\s+|\s+$/g, '');
  if (!id) return { ok: false, error: 'id 가 필요합니다.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy' };
  }
  try {
    var sh = callSheet();
    var r = callFindRow(sh, id);
    if (!r) return { ok: false, error: '항목을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
    sh.getRange(r, 6).setValue('DELETED');    // 행을 지우지 않습니다 — 행 번호가 밀리면 안 되니까
    sh.getRange(r, 8).setValue(now());
    SpreadsheetApp.flush();
    return { ok: true, id: id, row: r, deleted: true, time: now() };
  } catch (err2) {
    return { ok: false, error: 'delete_failed', message: String(err2) };
  } finally {
    try { lock.releaseLock(); } catch (err3) {}
  }
}

/* ===================== 내 구글 주소록 검색 (v3.14 · People API) =====================
 * 전화할 사람 추가·수정 창에서 이름을 두 글자 이상 넣으면 앱이 이 액션을 부릅니다.
 * People API 서비스(편집기 왼쪽 [서비스 +] → Google People API)가 없거나 호출이 실패해도
 * 전체 요청이 죽지 않게 항상 ok:true 로 돌려주고, 앱은 그때 조용히 CRM 후보만 보여 줍니다.
 */
function callContacts(p) {
  var q = String(p.q === null || p.q === undefined ? '' : p.q).replace(/^\s+|\s+$/g, '');
  if (q.length < CONTACT_MIN_LEN) return { ok: true, items: [], peopleEnabled: true, query: q };

  if (typeof People === 'undefined' || !People || !People.People ||
      typeof People.People.searchContacts !== 'function') {
    return {
      ok: true, items: [], peopleEnabled: false, query: q,
      hint: '구글 주소록 전체 검색을 쓰려면 Apps Script에서 서비스(+) → Google People API를 추가해 주세요.'
    };
  }

  var res = null;
  try {
    /* 연락처 + Gmail에서 자동 저장된 '기타 연락처'까지 함께 찾습니다. */
    res = People.People.searchContacts({
      query: q,
      readMask: 'names,phoneNumbers',
      pageSize: CONTACT_MAX,
      sources: ['READ_SOURCE_TYPE_CONTACT', 'READ_SOURCE_TYPE_OTHER_CONTACT']
    });
  } catch (err1) {
    try {
      res = People.People.searchContacts({ query: q, readMask: 'names,phoneNumbers', pageSize: CONTACT_MAX });
    } catch (err2) {
      return {
        ok: true, items: [], peopleEnabled: false, query: q,
        hint: '구글 주소록 검색이 아직 켜지지 않았어요 · Apps Script 서비스(+)에 Google People API를 추가해 주세요.'
      };
    }
  }

  var items = [], at = {};
  var list = (res && res.results) || [];
  for (var i = 0; i < list.length && items.length < CONTACT_MAX; i++) {
    var person = (list[i] && list[i].person) || {};
    var names = person.names || [];
    var name = names.length ? String(names[0].displayName || names[0].unstructuredName || '').replace(/^\s+|\s+$/g, '') : '';
    if (!name) continue;
    var phone = '';
    var phones = person.phoneNumbers || [];
    for (var j = 0; j < phones.length; j++) {
      var v = String(phones[j].value || '').replace(/^\s+|\s+$/g, '');
      if (v) { phone = v; break; }
    }
    var key = name.toLowerCase().replace(/\s+/g, '');
    if (at[key] !== undefined) {
      var had = items[at[key]];
      if (!had.phone && phone) had.phone = phone;      // 같은 이름이면 번호 있는 쪽으로 채웁니다
      continue;
    }
    at[key] = items.length;
    items.push({ name: name, phone: phone, source: 'google' });
  }
  return { ok: true, items: items, peopleEnabled: true, query: q, time: now() };
}

function sheet() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(TASKS_TAB);
  if (!sh) throw new Error('작업함 시트("' + TASKS_TAB + '")를 찾을 수 없습니다');
  return sh;
}

/* ===================== 첨부 파일 (드라이브 · v3.9) ===================== */
/*
 * 오피스 앱이 이미지·PDF를 base64 로 보내면 'JK_Office_Files' 폴더에 저장하고
 * 드라이브 링크(https://drive.google.com/file/d/{id}/view)를 돌려줍니다.
 * 앱은 그 링크를 작업함 메모 끝에 [이미지: URL] / [PDF: 이름 | URL] 로 붙여 저장합니다.
 * ※ DriveApp 권한은 이 버전에서 처음 생깁니다 — 승인 화면에서 "허용"이 필요합니다.
 */
function officeFileFolder() {
  var it = DriveApp.getFoldersByName(FILE_FOLDER);
  if (it.hasNext()) return it.next();
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    it = DriveApp.getFoldersByName(FILE_FOLDER);   // 기다리는 사이 다른 실행이 만들었을 수 있음
    if (it.hasNext()) return it.next();
    return DriveApp.createFolder(FILE_FOLDER);
  } finally {
    try { lock.releaseLock(); } catch (err) {}
  }
}

function safeFileName(name) {
  var s = String(name || '').replace(/[\\\/:*?"<>|\r\n\t]/g, '_');
  s = s.replace(/^\s+|\s+$/g, '');
  if (!s) s = 'attachment';
  if (s.length > 120) {
    var dot = s.lastIndexOf('.');
    if (dot > 0 && s.length - dot <= 12) s = s.slice(0, 100) + s.slice(dot);
    if (s.length > 120) s = s.slice(0, 120);
  }
  return s;
}

function uploadFile(p) {
  var name = String(p.fileName || '').trim();
  var mime = String(p.mimeType || '').trim() || 'application/octet-stream';
  var b64 = String(p.base64Data || '');
  if (!name) return { ok: false, error: 'empty_file_name' };
  if (!b64) return { ok: false, error: 'empty_data' };

  var m = b64.match(/^data:[^;,]*;base64,/);
  if (m) b64 = b64.slice(m[0].length);
  b64 = b64.replace(/\s+/g, '');

  var bytes;
  try {
    bytes = Utilities.base64Decode(b64);
  } catch (err) {
    return { ok: false, error: 'bad_base64', message: String(err) };
  }
  var limit = MAX_FILE_MB * 1024 * 1024;
  if (bytes.length > limit) {
    return { ok: false, error: 'file_too_large', message: '파일은 ' + MAX_FILE_MB + 'MB 이하만 올릴 수 있습니다' };
  }
  if (!bytes.length) return { ok: false, error: 'empty_data' };

  try {
    var folder = officeFileFolder();
    var blob = Utilities.newBlob(bytes, mime, safeFileName(name));
    var file = folder.createFile(blob);
    var id = file.getId();
    return {
      ok: true,
      fileId: String(id),
      url: 'https://drive.google.com/file/d/' + id + '/view',
      name: String(file.getName()),
      mimeType: mime,
      size: bytes.length
    };
  } catch (err) {
    return { ok: false, error: 'drive_failed', message: String(err) };
  }
}

/* ===================== 고객 CRM (AI BRIEF CRM 고객상담-V2) ===================== */
/*
 * 상담기록 탭 A~R 18개 컬럼 — 기존 CRM v2 프로그램과 100% 같은 순서를 씁니다.
 *  A 날짜 | B 고객명 | C 카테고리 | D 중요도 | E 키워드 | F 상담요약 | G 해야할일 | H 마감일
 *  I 체크 | J 원본입력 | K 저장시간 | L 완료 | M record_id | N 수정시간 | O 상태
 *  P 삭제여부 | Q 삭제시간 | R 삭제자
 */
var CRM_C = {
  date: 1, customer: 2, category: 3, priority: 4, keywords: 5, summary: 6,
  todo: 7, dueDate: 8, checked: 9, source: 10, createdAt: 11, done: 12,
  recordId: 13, updatedAt: 14, status: 15, deleted: 16, deletedAt: 17, deletedBy: 18
};

function crmOn() {
  var id = String(CRM_SHEET_ID || '').trim();
  if (!id) return false;
  if (id.indexOf('여기에') === 0) return false;
  return true;
}

function crmSheet() {
  if (!crmOn()) throw new Error('CRM 시트 ID(CRM_SHEET_ID)가 설정되지 않았습니다');
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  var sh = ss.getSheetByName(CRM_TAB);
  if (!sh) throw new Error('CRM 탭("' + CRM_TAB + '")을 찾을 수 없습니다');
  return sh;
}

function crmList() {
  if (!crmOn()) {
    return {
      ok: false,
      error: 'crm_not_configured',
      message: 'CRM_SHEET_ID 가 비어 있습니다. Apps Script 설정에서 CRM 스프레드시트 ID를 채우고 새 버전으로 배포해 주세요.'
    };
  }
  var sh = crmSheet();
  var last = sh.getLastRow();
  if (last < 2) return { ok: true, time: now(), tab: CRM_TAB, count: 0, items: [] };

  var values = sh.getRange(2, 1, last - 1, CRM_COLS).getValues();
  var items = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (crmDeleted(r)) continue;                                    // 삭제여부 TRUE 제외
    if (!String(r[CRM_C.customer - 1] || '').trim()
      && !String(r[CRM_C.summary - 1] || '').trim()) continue;      // 빈 행 제외
    items.push(crmItem(r, i + 2));
  }
  items.reverse(); // 최신 행이 먼저
  return { ok: true, time: now(), tab: CRM_TAB, count: items.length, items: items };
}

function crmItem(r, row) {
  var done = isTrue(r[CRM_C.done - 1]);
  var checked = isTrue(r[CRM_C.checked - 1]);
  var status = String(r[CRM_C.status - 1] || '').trim();
  if (!status) status = done ? '완료' : '진행중';
  return {
    recordId: String(r[CRM_C.recordId - 1] || '').trim(),
    rowIndex: row,
    date: cellDate(r[CRM_C.date - 1]),
    customer: String(r[CRM_C.customer - 1] || '').trim(),
    category: String(r[CRM_C.category - 1] || '').trim(),
    priority: String(r[CRM_C.priority - 1] || '').trim(),
    keywords: String(r[CRM_C.keywords - 1] || '').trim(),
    summary: String(r[CRM_C.summary - 1] || ''),
    todo: String(r[CRM_C.todo - 1] || ''),
    dueDate: cellDate(r[CRM_C.dueDate - 1]),
    checked: checked,
    done: done,
    status: status,
    updatedAt: cellTime(r[CRM_C.updatedAt - 1])
  };
}

/* 마지막으로 값이 있는 행 번호 (헤더 1행 다음부터) */
function crmLastDataRow(sh) {
  var last = sh.getLastRow();
  if (last < 2) return 1;
  var values = sh.getRange(2, 1, last - 1, CRM_COLS).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    var r = values[i];
    for (var c = 0; c < CRM_COLS; c++) {
      if (String(r[c] === null || r[c] === undefined ? '' : r[c]).trim() !== '') return i + 2;
    }
  }
  return 1;
}

/* record_id 로 행을 찾습니다 (행이 밀려도 안전) */
function crmFindRow(sh, recordId) {
  var id = String(recordId || '').trim();
  if (!id) return 0;
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var recs = sh.getRange(2, CRM_C.recordId, last - 1, 1).getValues();
  for (var i = 0; i < recs.length; i++) {
    if (String(recs[i][0] || '').trim() === id) return i + 2;
  }
  return 0;
}

function crmAdd(p) {
  if (!crmOn()) {
    return {
      ok: false,
      error: 'crm_not_configured',
      message: 'CRM_SHEET_ID 가 비어 있습니다. Apps Script 설정에서 CRM 스프레드시트 ID를 채우고 새 버전으로 배포해 주세요.'
    };
  }
  var customer = String(p.customer || '').trim();
  if (!customer) return { ok: false, error: 'empty_customer', message: '고객명을 입력해 주세요' };
  if (customer.length > 60) customer = customer.slice(0, 60);
  var summary = String(p.summary || '').trim();
  if (!summary) return { ok: false, error: 'empty_summary', message: '상담요약을 입력해 주세요' };
  if (summary.length > 5000) summary = summary.slice(0, 5000);
  var todo = String(p.todo || '').trim();
  if (todo.length > 3000) todo = todo.slice(0, 3000);

  var when = parseWhen(p.date);
  var dateStr = when ? fmtDate(when) : fmtDate(new Date());
  var due = parseWhen(p.dueDate);
  var dueStr = due ? fmtDate(due) : '';
  var category = String(p.category || '').trim().slice(0, 40);
  var priority = crmPriority(p.priority);
  var keywords = String(p.keywords || '').trim().slice(0, 500);
  var source = String(p.source || '').trim().slice(0, 5000);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = crmSheet();
    var row = crmLastDataRow(sh) + 1;
    var recordId = 'CRM-' + Utilities.getUuid().toLowerCase();
    var stamp = now();
    var values = [];
    values[CRM_C.date - 1] = dateStr;
    values[CRM_C.customer - 1] = customer;
    values[CRM_C.category - 1] = category;
    values[CRM_C.priority - 1] = priority;
    values[CRM_C.keywords - 1] = keywords;
    values[CRM_C.summary - 1] = summary;
    values[CRM_C.todo - 1] = todo;
    values[CRM_C.dueDate - 1] = dueStr;
    values[CRM_C.checked - 1] = false;
    values[CRM_C.source - 1] = source;
    values[CRM_C.createdAt - 1] = stamp;
    values[CRM_C.done - 1] = false;
    values[CRM_C.recordId - 1] = recordId;
    values[CRM_C.updatedAt - 1] = stamp;
    values[CRM_C.status - 1] = '진행중';
    values[CRM_C.deleted - 1] = false;
    values[CRM_C.deletedAt - 1] = '';
    values[CRM_C.deletedBy - 1] = '';
    sh.getRange(row, 1, 1, CRM_COLS).setValues([values]);
    SpreadsheetApp.flush();
    var saved = sh.getRange(row, 1, 1, CRM_COLS).getValues()[0];
    return { ok: true, time: now(), row: row, recordId: recordId, item: crmItem(saved, row) };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

function crmToggle(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 설정되지 않았습니다.' };
  }
  var recordId = String(p.recordId || '').trim();
  if (!recordId) return { ok: false, error: 'empty_record', message: '기록 ID가 없습니다' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = crmSheet();
    var row = crmFindRow(sh, recordId);
    if (!row) {
      return { ok: false, error: 'not_found', message: '해당 상담 기록을 찾지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.' };
    }
    var current = isTrue(sh.getRange(row, CRM_C.done).getValue());
    var next = (p.done === undefined || p.done === null || p.done === '')
      ? !current
      : truthy(p.done);
    var stamp = now();
    sh.getRange(row, CRM_C.checked).setValue(next);
    sh.getRange(row, CRM_C.done).setValue(next);
    sh.getRange(row, CRM_C.status).setValue(next ? '완료' : '진행중');
    sh.getRange(row, CRM_C.updatedAt).setValue(stamp);
    SpreadsheetApp.flush();
    return {
      ok: true, time: now(), row: row, recordId: recordId,
      checked: next, done: next, status: next ? '완료' : '진행중', updatedAt: stamp
    };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

function crmUpdate(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 설정되지 않았습니다.' };
  }
  var recordId = String(p.recordId || '').trim();
  if (!recordId) return { ok: false, error: 'empty_record', message: '기록 ID가 없습니다' };

  var sets = [];   // [{col, value}]
  if (has(p, 'customer')) {
    var customer = String(p.customer || '').trim();
    if (!customer) return { ok: false, error: 'empty_customer', message: '고객명을 입력해 주세요' };
    sets.push({ col: CRM_C.customer, value: customer.slice(0, 60) });
  }
  if (has(p, 'date')) {
    var when = parseWhen(p.date);
    sets.push({ col: CRM_C.date, value: when ? fmtDate(when) : '' });
  }
  if (has(p, 'category')) {
    sets.push({ col: CRM_C.category, value: String(p.category || '').trim().slice(0, 40) });
  }
  if (has(p, 'priority')) {
    sets.push({ col: CRM_C.priority, value: crmPriority(p.priority) });
  }
  if (has(p, 'keywords')) {
    sets.push({ col: CRM_C.keywords, value: String(p.keywords || '').trim().slice(0, 500) });
  }
  if (has(p, 'summary')) {
    var summary = String(p.summary || '').trim();
    if (!summary) return { ok: false, error: 'empty_summary', message: '상담요약을 입력해 주세요' };
    sets.push({ col: CRM_C.summary, value: summary.slice(0, 5000) });
  }
  if (has(p, 'todo')) {
    sets.push({ col: CRM_C.todo, value: String(p.todo || '').trim().slice(0, 3000) });
  }
  if (has(p, 'dueDate')) {
    var due = parseWhen(p.dueDate);
    sets.push({ col: CRM_C.dueDate, value: due ? fmtDate(due) : '' });
  }
  if (has(p, 'status')) {
    var status = String(p.status || '').trim() || '진행중';
    sets.push({ col: CRM_C.status, value: status });
    var done = (status === '완료');
    sets.push({ col: CRM_C.done, value: done });
    sets.push({ col: CRM_C.checked, value: done });
  }
  if (!sets.length) return { ok: false, error: 'empty_update', message: '수정할 내용이 없습니다' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = crmSheet();
    var row = crmFindRow(sh, recordId);
    if (!row) {
      return { ok: false, error: 'not_found', message: '해당 상담 기록을 찾지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.' };
    }
    for (var i = 0; i < sets.length; i++) {
      sh.getRange(row, sets[i].col).setValue(sets[i].value);
    }
    var stamp = now();
    sh.getRange(row, CRM_C.updatedAt).setValue(stamp);
    SpreadsheetApp.flush();
    var saved = sh.getRange(row, 1, 1, CRM_COLS).getValues()[0];
    return { ok: true, time: now(), row: row, recordId: recordId, item: crmItem(saved, row) };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

function crmPriority(v) {
  var s = String(v || '').trim().toLowerCase();
  if (s === 'high' || s === '높음' || s === '상') return 'high';
  if (s === 'medium' || s === '중간' || s === '중') return 'medium';
  if (s === 'low' || s === '낮음' || s === '하') return 'low';
  return 'normal';
}

function crmDeleted(r) {
  return isTrue(r[CRM_C.deleted - 1]) || isTrue(r[CRM_C.deletedAt - 1]);
}

/* ===================== 계약진행 (계약진행 탭 · v3.8) ===================== */
/*
 * 계약진행 탭 A~J 10개 컬럼 — 고객 CRM 과 같은 스프레드시트(CRM_SHEET_ID)를 씁니다.
 *  A 등록일 | B 고객명 | C 보험사 | D 상품명/보종 | E 진행단계 | F 예상월납보험료
 *  G 계약예정일 | H 계약완료일 | I 다음할일 | J 메모/특이사항
 * record_id 열이 없어서 행 번호(row_index)로 찾습니다.
 * 시트에서 행이 밀렸을 수 있으므로 고객명이 다르면 저장을 막습니다(앱이 새로고침 후 재시도).
 */
var CONTRACT_TAB    = '계약진행';
var CONTRACT_COLS   = 10;
var CONTRACT_STAGES = ['상담중', '설계중', '청약대기', '심사중', '계약완료', '보류·취소'];
var CT_C = {
  date: 1, customer: 2, insurer: 3, product: 4, stage: 5,
  premium: 6, expectDate: 7, doneDate: 8, nextAction: 9, memo: 10
};

function ctSheet() {
  if (!crmOn()) throw new Error('CRM 시트 ID(CRM_SHEET_ID)가 설정되지 않았습니다');
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  var sh = ss.getSheetByName(CONTRACT_TAB);
  if (!sh) throw new Error('계약진행 탭("' + CONTRACT_TAB + '")을 찾을 수 없습니다');
  return sh;
}

function ctList() {
  if (!crmOn()) {
    return {
      ok: false,
      error: 'crm_not_configured',
      message: 'CRM_SHEET_ID 가 비어 있습니다. Apps Script 설정에서 CRM 스프레드시트 ID를 채우고 새 버전으로 배포해 주세요.'
    };
  }
  var sh = ctSheet();
  var last = sh.getLastRow();
  var items = [];
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, CONTRACT_COLS).getValues();
    for (var i = 0; i < values.length; i++) {
      var it = ctItem(values[i], i + 2);
      if (!it.customer && !it.insurer && !it.product && !it.premium
        && !it.expectDate && !it.doneDate && !it.nextAction && !it.memo) continue;
      items.push(it);
    }
  }
  items.reverse(); // 최신 행이 먼저
  var total = 0;
  for (var k = 0; k < items.length; k++) total += Number(items[k].premium || 0);
  return { ok: true, time: now(), tab: CONTRACT_TAB, count: items.length, premium: total, stages: CONTRACT_STAGES, items: items };
}

function ctItem(r, row) {
  return {
    rowIndex: row,
    date: cellDate(r[CT_C.date - 1]),
    customer: String(r[CT_C.customer - 1] || '').trim(),
    insurer: String(r[CT_C.insurer - 1] || '').trim(),
    product: String(r[CT_C.product - 1] || '').trim(),
    stage: ctStage(r[CT_C.stage - 1]),
    premium: ctNum(r[CT_C.premium - 1]),
    expectDate: cellDate(r[CT_C.expectDate - 1]),
    doneDate: cellDate(r[CT_C.doneDate - 1]),
    nextAction: String(r[CT_C.nextAction - 1] || ''),
    memo: String(r[CT_C.memo - 1] || '')
  };
}

/* 진행단계 — 목록에 없는 값은 그대로 두되 비어 있으면 '상담중' */
function ctStage(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '상담중';
  return s;
}

/* 예상월납보험료 — '120,000원' 같은 문자열도 숫자로 */
function ctNum(v) {
  if (typeof v === 'number') return isNaN(v) ? 0 : Math.round(v);
  var s = String(v == null ? '' : v).replace(/[^0-9.\-]/g, '');
  var n = parseFloat(s);
  return isNaN(n) ? 0 : Math.round(n);
}

/* 마지막으로 값이 있는 행 번호 (헤더 1행 다음부터) */
function ctLastDataRow(sh) {
  var last = sh.getLastRow();
  if (last < 2) return 1;
  var values = sh.getRange(2, 1, last - 1, CONTRACT_COLS).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    var r = values[i];
    for (var c = 0; c < CONTRACT_COLS; c++) {
      if (String(r[c] === null || r[c] === undefined ? '' : r[c]).trim() !== '') return i + 2;
    }
  }
  return 1;
}

/* rowIndex 로 행을 확인합니다. 고객명이 다르면 -1 (행이 밀렸다는 뜻) */
function ctFindRow(sh, rowIndex, expectCustomer) {
  var row = parseInt(rowIndex, 10) || 0;
  if (row < 2) return 0;
  if (row > sh.getLastRow()) return 0;
  var name = String(sh.getRange(row, CT_C.customer).getValue() || '').trim();
  var want = String(expectCustomer == null ? '' : expectCustomer).trim();
  if (want && name !== want) return -1;
  if (!want && !name) return -1;   // 빈 행은 고객명을 함께 보내야 합니다
  return row;
}

function ctAdd(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 비어 있습니다.' };
  }
  var customer = String(p.customer || '').trim();
  if (!customer) return { ok: false, error: 'empty_customer', message: '고객명을 입력해 주세요' };
  if (customer.length > 60) customer = customer.slice(0, 60);
  var stage = String(p.stage || '').trim() || '상담중';
  if (CONTRACT_STAGES.indexOf(stage) < 0) {
    return { ok: false, error: 'bad_stage', message: '진행단계를 다시 골라 주세요' };
  }
  var premium = ctNum(p.premium);
  if (premium < 0) premium = 0;
  var nowD = new Date();
  var wDate = parseWhen(p.date);
  var wExpect = parseWhen(p.expectDate);
  var wDone = parseWhen(p.doneDate);
  var dateStr = wDate ? fmtDate(wDate) : fmtDate(nowD);
  var expectStr = wExpect ? fmtDate(wExpect) : '';
  var doneStr = wDone ? fmtDate(wDone) : '';
  if (stage === '계약완료' && !doneStr) doneStr = fmtDate(nowD);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = ctSheet();
    var row = ctLastDataRow(sh) + 1;
    var values = [];
    values[CT_C.date - 1] = dateStr;
    values[CT_C.customer - 1] = customer;
    values[CT_C.insurer - 1] = String(p.insurer || '').trim().slice(0, 60);
    values[CT_C.product - 1] = String(p.product || '').trim().slice(0, 200);
    values[CT_C.stage - 1] = stage;
    values[CT_C.premium - 1] = premium > 0 ? premium : '';
    values[CT_C.expectDate - 1] = expectStr;
    values[CT_C.doneDate - 1] = doneStr;
    values[CT_C.nextAction - 1] = String(p.nextAction || '').trim().slice(0, 1000);
    values[CT_C.memo - 1] = String(p.memo || '').trim().slice(0, 2000);
    sh.getRange(row, 1, 1, CONTRACT_COLS).setValues([values]);
    SpreadsheetApp.flush();
    var saved = sh.getRange(row, 1, 1, CONTRACT_COLS).getValues()[0];
    return { ok: true, time: now(), row: row, item: ctItem(saved, row) };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

function ctUpdate(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 설정되지 않았습니다.' };
  }
  var rowIndex = parseInt(p.rowIndex, 10) || 0;
  if (!rowIndex) return { ok: false, error: 'empty_row', message: '어떤 계약인지 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.' };

  var sets = [];   // [{col, value}]
  if (has(p, 'customer')) {
    var customer = String(p.customer || '').trim();
    if (!customer) return { ok: false, error: 'empty_customer', message: '고객명을 입력해 주세요' };
    sets.push({ col: CT_C.customer, value: customer.slice(0, 60) });
  }
  if (has(p, 'date')) {
    var wDate = parseWhen(p.date);
    sets.push({ col: CT_C.date, value: wDate ? fmtDate(wDate) : '' });
  }
  if (has(p, 'insurer')) {
    sets.push({ col: CT_C.insurer, value: String(p.insurer || '').trim().slice(0, 60) });
  }
  if (has(p, 'product')) {
    sets.push({ col: CT_C.product, value: String(p.product || '').trim().slice(0, 200) });
  }
  var stage = '';
  if (has(p, 'stage')) {
    stage = String(p.stage || '').trim();
    if (CONTRACT_STAGES.indexOf(stage) < 0) {
      return { ok: false, error: 'bad_stage', message: '진행단계를 다시 골라 주세요' };
    }
    sets.push({ col: CT_C.stage, value: stage });
  }
  if (has(p, 'premium')) {
    var premium = ctNum(p.premium);
    if (premium < 0) premium = 0;
    sets.push({ col: CT_C.premium, value: premium > 0 ? premium : '' });
  }
  if (has(p, 'expectDate')) {
    var wExpect = parseWhen(p.expectDate);
    sets.push({ col: CT_C.expectDate, value: wExpect ? fmtDate(wExpect) : '' });
  }
  var wantDone = has(p, 'doneDate');
  if (wantDone) {
    var wDone = parseWhen(p.doneDate);
    sets.push({ col: CT_C.doneDate, value: wDone ? fmtDate(wDone) : '' });
  }
  if (has(p, 'nextAction')) {
    sets.push({ col: CT_C.nextAction, value: String(p.nextAction || '').trim().slice(0, 1000) });
  }
  if (has(p, 'memo')) {
    sets.push({ col: CT_C.memo, value: String(p.memo || '').trim().slice(0, 2000) });
  }
  if (!sets.length) return { ok: false, error: 'empty_update', message: '수정할 내용이 없습니다' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = ctSheet();
    var row = ctFindRow(sh, rowIndex, p.expectCustomer);
    if (row === -1) {
      return { ok: false, error: 'row_moved', message: '시트에서 행이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' };
    }
    if (!row) {
      return { ok: false, error: 'not_found', message: '해당 계약을 시트에서 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
    }
    for (var i = 0; i < sets.length; i++) {
      sh.getRange(row, sets[i].col).setValue(sets[i].value);
    }
    /* 단계를 '계약완료' 로 바꿨는데 완료일이 비어 있으면 오늘로 채웁니다 */
    if (stage === '계약완료' && !wantDone) {
      var curDone = String(sh.getRange(row, CT_C.doneDate).getValue() || '').trim();
      if (!curDone) sh.getRange(row, CT_C.doneDate).setValue(fmtDate(new Date()));
    }
    SpreadsheetApp.flush();
    var saved = sh.getRange(row, 1, 1, CONTRACT_COLS).getValues()[0];
    return { ok: true, time: now(), row: row, item: ctItem(saved, row) };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

function ctDelete(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 설정되지 않았습니다.' };
  }
  var rowIndex = parseInt(p.rowIndex, 10) || 0;
  if (!rowIndex) return { ok: false, error: 'empty_row', message: '어떤 계약인지 확인할 수 없습니다.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = ctSheet();
    var row = ctFindRow(sh, rowIndex, p.expectCustomer);
    if (row === -1) {
      return { ok: false, error: 'row_moved', message: '시트에서 행이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' };
    }
    if (!row) {
      return { ok: false, error: 'not_found', message: '해당 계약을 시트에서 찾지 못했습니다.' };
    }
    var name = String(sh.getRange(row, CT_C.customer).getValue() || '').trim();
    sh.deleteRow(row);
    SpreadsheetApp.flush();
    return { ok: true, time: now(), row: row, customer: name };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

/* ===================== 🌟 가망고객 (v3.16) ===================== */
/*
 * CRM 시트(AI BRIEF CRM 고객상담-V2)의 '가망고객' 탭 — 1행 머리글, 데이터는 2행부터.
 *  A 등록일 | B 고객명 | C 유입경로 | D 관심보종 | E 관심도 | F 상태
 *  G 한줄메모 | H 전환일 | I 틱틱ID
 * 탭이 없으면 ensureProspectSheet_() 가 머리글·드롭다운·서식과 함께 만듭니다.
 * 계약진행 탭은 건드리지 않고, promote_prospect 만 ctAdd 로 계약진행에 한 행을 넣습니다.
 * 행 번호로 찾고, 고객명이 다르면 저장을 막습니다(행이 밀렸다는 뜻).
 */
var PROSPECT_TAB     = '가망고객';
var PROSPECT_COLS    = 9;
var PROSPECT_HEADERS = ['등록일', '고객명', '유입경로', '관심보종', '관심도', '상태', '한줄메모', '전환일', '틱틱ID'];
var PROSPECT_SOURCES = ['지인소개', '기존고객', '만기안내', '단톡방', 'SNS/당근', '직접메모', '틱틱'];
var PROSPECT_LEVELS  = ['🔥상', '🌤️중', '❄️장기'];
var PROSPECT_STATES  = ['가망', '보류', '계약전환'];
var PS_C = { date: 1, name: 2, source: 3, product: 4, level: 5, state: 6, memo: 7, convertedDate: 8, ticktickId: 9 };

function prospectOn() {
  return crmOn();
}

function psSheet() {
  if (!crmOn()) throw new Error('CRM 시트 ID(CRM_SHEET_ID)가 설정되지 않았습니다');
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  var sh = ss.getSheetByName(PROSPECT_TAB);
  if (!sh) sh = ensureProspectSheet_(ss);
  return sh;
}

/* '가망고객' 탭이 없을 때 머리글·드롭다운·서식과 함께 한 번 만들어 둡니다 */
function ensureProspectSheet_(ss) {
  var book = ss || SpreadsheetApp.openById(CRM_SHEET_ID);
  var sh = book.getSheetByName(PROSPECT_TAB);
  if (sh) return sh;
  try {
    sh = book.insertSheet(PROSPECT_TAB);
  } catch (err) {
    sh = book.getSheetByName(PROSPECT_TAB);
    if (sh) return sh;
    throw err;
  }
  sh.getRange(1, 1, 1, PROSPECT_COLS).setValues([PROSPECT_HEADERS]);
  var head = sh.getRange(1, 1, 1, PROSPECT_COLS);
  head.setFontWeight('bold').setFontColor('#FFFFFF')
    .setBackground('#1F3864').setHorizontalAlignment('center').setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  try { sh.setRowHeight(1, 34); } catch (e1) {}
  sh.getRange(2, PS_C.date, 400, 1).setNumberFormat('yyyy-mm-dd');
  sh.getRange(2, PS_C.convertedDate, 400, 1).setNumberFormat('yyyy-mm-dd');
  sh.getRange(2, 1, 400, PROSPECT_COLS).setVerticalAlignment('top');
  sh.getRange(2, PS_C.memo, 400, 1).setWrap(true);
  var widths = [96, 110, 96, 200, 84, 84, 320, 96, 140];
  for (var c = 0; c < widths.length; c++) {
    try { sh.setColumnWidth(c + 1, widths[c]); } catch (e2) {}
  }
  try {
    sh.getRange(2, PS_C.source, 400, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(PROSPECT_SOURCES, true)
        .setAllowInvalid(false).setHelpText('유입경로 7가지 중에서 고르세요').build());
    sh.getRange(2, PS_C.level, 400, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(PROSPECT_LEVELS, true)
        .setAllowInvalid(false).setHelpText('🔥상 · 🌤️중 · ❄️장기').build());
    sh.getRange(2, PS_C.state, 400, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(PROSPECT_STATES, true)
        .setAllowInvalid(false).setHelpText('가망 · 보류 · 계약전환').build());
  } catch (e3) {}
  try {
    sh.getRange(2, 1, 400, PROSPECT_COLS).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);
  } catch (e4) {}
  SpreadsheetApp.flush();
  return sh;
}

function psStateVal(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '가망';
  if (s.indexOf('전환') >= 0) return '계약전환';
  if (s.indexOf('보류') >= 0) return '보류';
  return s;
}

/* 관심도 —'상'·'🔥 상' 같은 표기도 같은 값으로 맞춥니다 */
function psLevelVal(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (s.indexOf('장기') >= 0 || s.indexOf('❄') >= 0) return '❄️장기';
  if (s.indexOf('상') >= 0 || s.indexOf('🔥') >= 0) return '🔥상';
  if (s.indexOf('중') >= 0 || s.indexOf('🌤') >= 0) return '🌤️중';
  return '';
}

function psItem(r, row) {
  return {
    rowIndex: row,
    date: cellDate(r[PS_C.date - 1]),
    name: String(r[PS_C.name - 1] || '').trim(),
    source: String(r[PS_C.source - 1] || '').trim(),
    product: String(r[PS_C.product - 1] || '').trim(),
    level: psLevelVal(r[PS_C.level - 1]),
    status: psStateVal(r[PS_C.state - 1]),
    memo: String(r[PS_C.memo - 1] || ''),
    convertedDate: cellDate(r[PS_C.convertedDate - 1]),
    ticktickId: String(r[PS_C.ticktickId - 1] || '').trim()
  };
}

function psLastDataRow(sh) {
  var last = sh.getLastRow();
  if (last < 2) return 1;
  var values = sh.getRange(2, 1, last - 1, PROSPECT_COLS).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    var r = values[i];
    for (var c = 0; c < PROSPECT_COLS; c++) {
      if (String(r[c] === null || r[c] === undefined ? '' : r[c]).trim() !== '') return i + 2;
    }
  }
  return 1;
}

function psFindRow(sh, rowIndex, expectName) {
  var row = parseInt(rowIndex, 10) || 0;
  if (row < 2) return 0;
  if (row > sh.getLastRow()) return 0;
  var name = String(sh.getRange(row, PS_C.name).getValue() || '').trim();
  var want = String(expectName == null ? '' : expectName).trim();
  if (want && name !== want) return -1;
  if (!want && !name) return -1;
  return row;
}

function psList() {
  if (!crmOn()) {
    return {
      ok: false,
      error: 'crm_not_configured',
      message: 'CRM_SHEET_ID 가 비어 있습니다. Apps Script 설정에서 CRM 스프레드시트 ID를 채우고 새 버전으로 배포해 주세요.'
    };
  }
  var sh = psSheet();
  var last = sh.getLastRow();
  var items = [];
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, PROSPECT_COLS).getValues();
    for (var i = 0; i < values.length; i++) {
      var it = psItem(values[i], i + 2);
      if (!it.name && !it.product && !it.memo && !it.source) continue;
      items.push(it);
    }
  }
  items.reverse();   // 최신 행이 먼저
  var open = 0, converted = 0;
  for (var k = 0; k < items.length; k++) {
    if (items[k].status === '계약전환') converted++; else if (items[k].status !== '보류') open++;
  }
  return {
    ok: true, time: now(), tab: PROSPECT_TAB, count: items.length,
    open: open, converted: converted,
    sources: PROSPECT_SOURCES, levels: PROSPECT_LEVELS, states: PROSPECT_STATES,
    items: items
  };
}

function psAdd(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 비어 있습니다.' };
  }
  var name = String(p.name || p.customer || '').trim();
  if (!name) return { ok: false, error: 'empty_name', message: '이름을 적어 주세요' };
  if (name.length > 60) name = name.slice(0, 60);
  var source = String(p.source || '').trim();
  if (source && PROSPECT_SOURCES.indexOf(source) < 0) source = '';
  var level = psLevelVal(p.level);
  var status = psStateVal(p.status);
  var nowD = new Date();
  var wDate = parseWhen(p.date);
  var dateStr = wDate ? fmtDate(wDate) : fmtDate(nowD);
  var ticktickId = String(p.ticktickId || '').trim().slice(0, 60);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = psSheet();
    var row = psLastDataRow(sh) + 1;
    var values = [];
    values[PS_C.date - 1] = dateStr;
    values[PS_C.name - 1] = name;
    values[PS_C.source - 1] = source;
    values[PS_C.product - 1] = String(p.product || '').trim().slice(0, 200);
    values[PS_C.level - 1] = level;
    values[PS_C.state - 1] = status;
    values[PS_C.memo - 1] = String(p.memo || '').trim().slice(0, 500);
    values[PS_C.convertedDate - 1] = '';
    values[PS_C.ticktickId - 1] = ticktickId;
    sh.getRange(row, 1, 1, PROSPECT_COLS).setValues([values]);
    SpreadsheetApp.flush();
    var saved = sh.getRange(row, 1, 1, PROSPECT_COLS).getValues()[0];
    return { ok: true, time: now(), row: row, item: psItem(saved, row) };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

function psUpdate(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 설정되지 않았습니다.' };
  }
  var rowIndex = parseInt(p.rowIndex, 10) || 0;
  if (!rowIndex) return { ok: false, error: 'empty_row', message: '어떤 가망고객인지 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.' };

  var sets = [];
  if (has(p, 'name') || has(p, 'customer')) {
    var name = String(p.name || p.customer || '').trim();
    if (!name) return { ok: false, error: 'empty_name', message: '이름을 적어 주세요' };
    sets.push({ col: PS_C.name, value: name.slice(0, 60) });
  }
  if (has(p, 'date')) {
    var wDate = parseWhen(p.date);
    sets.push({ col: PS_C.date, value: wDate ? fmtDate(wDate) : '' });
  }
  if (has(p, 'source')) {
    var source = String(p.source || '').trim();
    if (source && PROSPECT_SOURCES.indexOf(source) < 0) source = '';
    sets.push({ col: PS_C.source, value: source });
  }
  if (has(p, 'product')) {
    sets.push({ col: PS_C.product, value: String(p.product || '').trim().slice(0, 200) });
  }
  if (has(p, 'level')) {
    sets.push({ col: PS_C.level, value: psLevelVal(p.level) });
  }
  var wantConverted = has(p, 'convertedDate');
  if (wantConverted) {
    var wConv = parseWhen(p.convertedDate);
    sets.push({ col: PS_C.convertedDate, value: wConv ? fmtDate(wConv) : '' });
  }
  var newState = '';
  if (has(p, 'status')) {
    newState = psStateVal(p.status);
    if (PROSPECT_STATES.indexOf(newState) < 0) {
      return { ok: false, error: 'bad_state', message: '상태를 다시 골라 주세요' };
    }
    sets.push({ col: PS_C.state, value: newState });
  }
  if (has(p, 'memo')) {
    sets.push({ col: PS_C.memo, value: String(p.memo || '').trim().slice(0, 500) });
  }
  if (has(p, 'ticktickId')) {
    sets.push({ col: PS_C.ticktickId, value: String(p.ticktickId || '').trim().slice(0, 60) });
  }
  if (!sets.length) return { ok: false, error: 'empty_update', message: '수정할 내용이 없습니다' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = psSheet();
    var row = psFindRow(sh, rowIndex, p.expectName);
    if (row === -1) {
      return { ok: false, error: 'row_moved', message: '시트에서 행이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' };
    }
    if (!row) {
      return { ok: false, error: 'not_found', message: '해당 가망고객을 시트에서 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
    }
    for (var i = 0; i < sets.length; i++) {
      sh.getRange(row, sets[i].col).setValue(sets[i].value);
    }
    /* ‘계약전환’으로 바꿨는데 전환일이 비어 있으면 오늘로 */
    if (newState === '계약전환' && !wantConverted) {
      var curConv = String(sh.getRange(row, PS_C.convertedDate).getValue() || '').trim();
      if (!curConv) sh.getRange(row, PS_C.convertedDate).setValue(fmtDate(new Date()));
    }
    SpreadsheetApp.flush();
    var saved = sh.getRange(row, 1, 1, PROSPECT_COLS).getValues()[0];
    return { ok: true, time: now(), row: row, item: psItem(saved, row) };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

function psDelete(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 설정되지 않았습니다.' };
  }
  var rowIndex = parseInt(p.rowIndex, 10) || 0;
  if (!rowIndex) return { ok: false, error: 'empty_row', message: '어떤 가망고객인지 확인할 수 없습니다.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = psSheet();
    var row = psFindRow(sh, rowIndex, p.expectName);
    if (row === -1) {
      return { ok: false, error: 'row_moved', message: '시트에서 행이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' };
    }
    if (!row) {
      return { ok: false, error: 'not_found', message: '해당 가망고객을 시트에서 찾지 못했습니다.' };
    }
    var name = String(sh.getRange(row, PS_C.name).getValue() || '').trim();
    sh.deleteRow(row);
    SpreadsheetApp.flush();
    return { ok: true, time: now(), row: row, name: name };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

/* ➡️ 계약진행으로 — 계약진행에 한 행을 넣고(ctAdd), 같은 가망고객을 ‘계약전환’으로 바꿉니다.
   이미 ‘계약전환’인 행은 다시 넣지 않고 그대로 알려 줍니다(두 번 눌러도 중복되지 않게). */
function psPromote(p) {
  if (!crmOn()) {
    return { ok: false, error: 'crm_not_configured', message: 'CRM_SHEET_ID 가 설정되지 않았습니다.' };
  }
  var rowIndex = parseInt(p.rowIndex, 10) || 0;
  if (!rowIndex) return { ok: false, error: 'empty_row', message: '어떤 가망고객인지 확인할 수 없습니다.' };
  var sh;
  try {
    sh = psSheet();
  } catch (err) {
    return { ok: false, error: 'server_error', message: String(err) };
  }
  var row = psFindRow(sh, rowIndex, p.expectName);
  if (row === -1) {
    return { ok: false, error: 'row_moved', message: '시트에서 행이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' };
  }
  if (!row) {
    return { ok: false, error: 'not_found', message: '해당 가망고객을 시트에서 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
  }
  var cur = sh.getRange(row, 1, 1, PROSPECT_COLS).getValues()[0];
  var curItem = psItem(cur, row);
  if (curItem.status === '계약전환') {
    return {
      ok: false, error: 'already_converted', item: curItem,
      message: '이미 ‘계약전환’된 가망고객입니다. 계약진행 탭에서 확인해 주세요.'
    };
  }
  var ctRes = ctAdd({
    customer: String(p.customer || curItem.name || '').trim(),
    date: p.date,
    insurer: p.insurer,
    product: has(p, 'product') ? p.product : curItem.product,
    stage: p.stage,
    premium: p.premium,
    expectDate: p.expectDate,
    doneDate: p.doneDate,
    nextAction: p.nextAction,
    memo: has(p, 'memo') ? p.memo : curItem.memo
  });
  if (!ctRes || ctRes.ok !== true) return ctRes;

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return {
      ok: false, error: 'busy', contract: ctRes.item, contractRow: ctRes.row,
      message: '계약진행에는 들어갔지만 가망고객 상태를 바꾸지 못했습니다. 잠시 후 새로고침해 주세요.'
    };
  }
  try {
    sh.getRange(row, PS_C.state).setValue('계약전환');
    sh.getRange(row, PS_C.convertedDate).setValue(fmtDate(new Date()));
    SpreadsheetApp.flush();
    var saved = sh.getRange(row, 1, 1, PROSPECT_COLS).getValues()[0];
    return {
      ok: true, time: now(), row: row,
      contractRow: ctRes.row, contract: ctRes.item, item: psItem(saved, row)
    };
  } catch (err) {
    return {
      ok: false, error: 'write_failed', contract: ctRes.item, contractRow: ctRes.row,
      message: '계약진행 행은 들어갔지만 가망고객 상태를 바꾸지 못했습니다. 새로고침해 주세요. (' + String(err) + ')'
    };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

/* ===================== 자동차보험 만기 (v3.11) ===================== */
/*
 * '자동차보험  정리' 시트의 '종합장' 탭 — 2행 헤더, 데이터는 3행부터.
 *  A 계약자 | B 피보험자 | C 구분 | D 차명 | E 차량번호 | F 진행사항
 *  G 시작일 | H 종료일 | I 운전자범위 | J 연령범위 | K 기존회사 | L 신규회사
 *  M 보험료 | N 설계내용 | O 계약완료 여부 | P 안전운전
 * 행 번호로 찾고, 계약자·차량번호가 다르면 저장을 막습니다(행이 밀렸다는 뜻).
 */
var AUTO_COLS = 16;
var AUTO_HEADER_ROW = 2;
var AUTO_C = {
  customer: 1, insured: 2, kind: 3, car: 4, plate: 5, status: 6, start: 7, end: 8,
  driver: 9, age: 10, fromCo: 11, toCo: 12, premium: 13, design: 14, doneFlag: 15, safe: 16
};

function autoOn() {
  var id = String(AUTO_SHEET_ID || '').trim();
  if (!id) return false;
  if (id.indexOf('여기에') === 0) return false;
  return true;
}

function autoSheet() {
  if (!autoOn()) throw new Error('AUTO_SHEET_ID 가 설정되지 않았습니다');
  var ss = SpreadsheetApp.openById(AUTO_SHEET_ID);
  var sh = ss.getSheetByName(AUTO_TAB);
  if (!sh) throw new Error('자동차보험 시트에서 "' + AUTO_TAB + '" 탭을 찾을 수 없습니다');
  return sh;
}

/* '26-08-25' · '2026-08-25' · Date 셀 → 'YYYY-MM-DD' (못 읽으면 '') */
function autoDate(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return fmtDate(v);
  var s = String(v).trim();
  var m = s.match(/^(\d{2,4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (m) {
    var y = Number(m[1]);
    if (y < 100) y += 2000;
    var mo = Number(m[2]), dd = Number(m[3]);
    if (mo >= 1 && mo <= 12 && dd >= 1 && dd <= 31) return y + '-' + pad2(mo) + '-' + pad2(dd);
  }
  var d = parseWhen(s);
  return d ? fmtDate(d) : '';
}

function autoCell(r, key) {
  return String(r[AUTO_C[key] - 1] == null ? '' : r[AUTO_C[key] - 1]).replace(/\u200b/g, '').trim();
}

function autoItem(r, row) {
  return {
    rowIndex: row,
    customer: autoCell(r, 'customer'),
    insured: autoCell(r, 'insured'),
    kind: autoCell(r, 'kind'),
    car: autoCell(r, 'car'),
    plate: autoCell(r, 'plate'),
    status: autoCell(r, 'status'),
    start: autoDate(r[AUTO_C.start - 1]),
    end: autoDate(r[AUTO_C.end - 1]),
    driver: autoCell(r, 'driver'),
    age: autoCell(r, 'age'),
    fromCo: autoCell(r, 'fromCo'),
    toCo: autoCell(r, 'toCo'),
    premium: autoCell(r, 'premium'),
    design: autoCell(r, 'design'),
    doneFlag: autoCell(r, 'doneFlag'),
    safe: autoCell(r, 'safe')
  };
}

function autoList() {
  if (!autoOn()) {
    return {
      ok: false,
      error: 'auto_not_configured',
      message: 'AUTO_SHEET_ID 가 비어 있습니다. Apps Script 설정에 \'자동차보험  정리\' 시트 ID를 넣고 새 버전(v3.11)으로 배포해 주세요.'
    };
  }
  var sh = autoSheet();
  var last = sh.getLastRow();
  var items = [];
  if (last > AUTO_HEADER_ROW) {
    var values = sh.getRange(AUTO_HEADER_ROW + 1, 1, last - AUTO_HEADER_ROW, AUTO_COLS).getValues();
    for (var i = 0; i < values.length; i++) {
      var r = values[i];
      var empty = true;
      for (var c = 0; c < AUTO_COLS; c++) {
        if (String(r[c] == null ? '' : r[c]).trim() !== '') { empty = false; break; }
      }
      if (empty) continue;
      var it = autoItem(r, i + AUTO_HEADER_ROW + 1);
      if (!it.customer && !it.end) continue;
      items.push(it);
    }
  }
  return {
    ok: true, time: now(), tab: AUTO_TAB, count: items.length, items: items,
    sheetUrl: 'https://docs.google.com/spreadsheets/d/' + AUTO_SHEET_ID + '/edit',
    headerRow: AUTO_HEADER_ROW
  };
}

/* 진행사항만 수정 — 행 번호 + 계약자 + 차량번호를 대조해 안전하게 */
function autoUpdate(p) {
  if (!autoOn()) {
    return { ok: false, error: 'auto_not_configured', message: 'AUTO_SHEET_ID 가 설정되지 않았습니다.' };
  }
  var row = parseInt(p.rowIndex, 10) || 0;
  var status = String(p.status || '').trim();
  if (row <= AUTO_HEADER_ROW) return { ok: false, error: 'bad_row', message: '행 번호가 올바르지 않습니다.' };
  if (!status) return { ok: false, error: 'bad_status', message: '바꿀 진행상태가 없습니다.' };
  var wantName = String(p.expectCustomer == null ? '' : p.expectCustomer).trim();
  var wantPlate = String(p.expectPlate == null ? '' : p.expectPlate).replace(/\s+/g, '');
  if (!wantName && !wantPlate) {
    return { ok: false, error: 'row_mismatch', message: '행을 확인할 계약자나 차량번호가 필요합니다.' };
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, error: 'busy', message: '다른 저장 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    var sh = autoSheet();
    if (row > sh.getLastRow()) {
      return { ok: false, error: 'row_mismatch', message: '시트에서 행을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.' };
    }
    var name = String(sh.getRange(row, AUTO_C.customer).getValue() || '').trim();
    var plate = String(sh.getRange(row, AUTO_C.plate).getValue() || '').replace(/\s+/g, '');
    if ((wantName && name !== wantName) || (wantPlate && plate !== wantPlate)) {
      return { ok: false, error: 'row_mismatch', message: '시트에서 행이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.' };
    }
    sh.getRange(row, AUTO_C.status).setValue(status);
    SpreadsheetApp.flush();
    return { ok: true, time: now(), row: row, item: autoItem(sh.getRange(row, 1, 1, AUTO_COLS).getValues()[0], row) };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (err2) {}
  }
}

/* ===================== 대시보드 (v3.17) ===================== */
/*
 * 메인 화면 한 장에 '오늘의 핵심'만 모아 보여 주기 위한 집계 액션입니다.
 *   action=get_dashboard  → 가망 · 계약단계 · 청구대기 · 자동차만기 · 오늘일정/틱틱(오늘 건만) · 최근지시 · 포스트잇
 *   action=route_instruction → 지시 글을 보고 방을 자동으로 골라 작업함에 등록
 *   action=get_notes / save_note → 포스트잇 읽기·저장 (1~12번)
 *   action=save_notes    → 포스트잇 장수까지 한 번에 저장 (추가·삭제 시 행 번호 재정리 · v3.18)
 *
 * 원칙
 *  - 읽기 전용 집계입니다. 시트·캘린더·틱틱에 쓰지 않습니다(포스트잇만 예외).
 *  - 화면에서 액션을 여러 번 부르지 않도록 한 번에 모아 돌려주고, DASH_CACHE_SEC 초 캐시합니다.
 *  - 못 읽은 항목은 0 이 아니라 ok:false 로 돌려주고, 화면이 '–' 로 표시합니다.
 *    (없는 숫자를 만들어 내지 않습니다)
 */

var CLAIM_STATES = { ready: '대기', filed: '접수', reviewing: '진행', paid: '지급' };
var DASH_NOTE_MIN = 3;      /* 화면 기본 장수 — 이 3장은 지워도 빈 칸으로 남습니다 */
var DASH_NOTE_MAX = 12;     /* ＋ 추가로 늘릴 수 있는 최대 장수 (앱과 같은 값) */
var DASH_NOTE_SLOTS = DASH_NOTE_MAX;   /* 예전 이름 호환 */

function claimOn_() {
  var id = String(CLAIM_SHEET_ID || '').trim();
  return !!id && id.indexOf('여기에') !== 0;
}

/* 'YYYY-MM-DD' 두 날짜의 차이(일). b 가 없으면 오늘 */
function dashDayDiff_(dateStr, baseStr) {
  var a = parseWhen(dateStr), b = parseWhen(baseStr || fmtDate(new Date()));
  if (!a || !b) return null;
  var d1 = new Date(a.getTime()); d1.setHours(0, 0, 0, 0);
  var d2 = new Date(b.getTime()); d2.setHours(0, 0, 0, 0);
  return Math.round((d1.getTime() - d2.getTime()) / 86400000);
}

/* ---------- 💰 청구 대기 (클레임메이트 시트 · 청구대기 탭 · 읽기 전용) ---------- */
function claimList_() {
  if (!claimOn_()) {
    return { ok: false, error: 'claim_not_configured',
      message: 'CLAIM_SHEET_ID 가 비어 있습니다. Code.gs 상수에 클레임메이트 시트 ID를 넣고 새 버전으로 배포해 주세요.' };
  }
  var sh = null;
  try {
    var ss = SpreadsheetApp.openById(CLAIM_SHEET_ID);
    sh = ss.getSheetByName(CLAIM_TAB);
  } catch (e) {
    return { ok: false, error: 'claim_open_failed', message: String(e) };
  }
  if (!sh) {
    return { ok: false, error: 'claim_tab_missing', message: "클레임메이트 시트에서 '" + CLAIM_TAB + "' 탭을 찾지 못했습니다." };
  }
  var last = sh.getLastRow();
  var items = [];
  if (last >= 2) {
    var vals = sh.getRange(1, 1, last, 12).getValues();
    var head = vals[0].map(function (v) { return String(v == null ? '' : v).trim(); });
    var map = {};
    for (var c = 0; c < head.length; c++) if (head[c]) map[head[c]] = c;
    function col(name, fallback) { return map[name] === undefined ? fallback : map[name]; }
    var ci = {
      name: col('이름', 1), reason: col('사유', 2), insurers: col('보험사', 3),
      memo: col('메모', 4), due: col('예정일', 5), state: col('상태', 6), created: col('등록일', 7)
    };
    for (var r = 1; r < vals.length; r++) {
      var row = vals[r];
      var name = String(row[ci.name] == null ? '' : row[ci.name]).trim();
      var reason = String(row[ci.reason] == null ? '' : row[ci.reason]).trim();
      if (!name && !reason) continue;
      var st = String(row[ci.state] == null ? '' : row[ci.state]).trim().toLowerCase();
      if (!CLAIM_STATES[st]) st = 'ready';
      if (st === 'paid') continue;                    /* 지급 완료는 대기 건수가 아닙니다 */
      items.push({
        row: r + 1, name: name, reason: reason,
        insurers: String(row[ci.insurers] == null ? '' : row[ci.insurers]).trim(),
        memo: clip(String(row[ci.memo] == null ? '' : row[ci.memo]).trim(), 60),
        due: cellDate(row[ci.due]),
        state: st, stateLabel: CLAIM_STATES[st],
        created: cellDate(row[ci.created])
      });
    }
  }
  var order = { ready: 0, filed: 1, reviewing: 2 };
  items.sort(function (a, b) {
    var oa = order[a.state], ob = order[b.state];
    if (oa !== ob) return oa - ob;
    var da = a.due || '9999-99-99', db = b.due || '9999-99-99';
    if (da !== db) return da < db ? -1 : 1;
    return String(b.created).localeCompare(String(a.created));
  });
  return { ok: true, tab: CLAIM_TAB, count: items.length, items: items.slice(0, 15) };
}

/* ---------- 🌟 가망고객 ---------- */
function dashProspects_() {
  var r;
  try { r = psList(); } catch (e) { return { ok: false, error: 'server_error', message: String(e) }; }
  if (!r || r.ok !== true) return { ok: false, error: (r && r.error) || 'prospect_failed', message: (r && r.message) || '' };
  var items = r.items || [];
  var open = 0, hot = 0, hold = 0, conv = 0, top = [];
  for (var i = 0; i < items.length; i++) {
    var p = items[i];
    var st = String(p.status || '');
    if (st === '계약전환') { conv++; continue; }
    open++;                                            /* 계약전환이 아닌 행 — 타일 숫자 */
    if (st === '보류') { hold++; continue; }
    if (String(p.level || '').indexOf('상') >= 0) {
      hot++;
      if (top.length < 5) {
        top.push({
          row: p.rowIndex, name: p.name, product: p.product, level: p.level,
          source: p.source, memo: clip(String(p.memo || ''), 70), date: p.date
        });
      }
    }
  }
  return { ok: true, open: open, hot: hot, hold: hold, converted: conv, total: items.length, top: top };
}

/* ---------- 📝 계약진행 (단계별 건수) ---------- */
function dashContracts_() {
  var r;
  try { r = ctList(); } catch (e) { return { ok: false, error: 'server_error', message: String(e) }; }
  if (!r || r.ok !== true) return { ok: false, error: (r && r.error) || 'contract_failed', message: (r && r.message) || '' };
  var items = r.items || [];
  var n = {}, total = 0;
  for (var i = 0; i < items.length; i++) {
    var k = String(items[i].stage || '상담중');
    n[k] = (n[k] || 0) + 1;
    total++;
  }
  var stages = CONTRACT_STAGES.map(function (k) { return { key: k, count: n[k] || 0 }; });
  return { ok: true, total: total, stages: stages };
}

/* ---------- 🚗 자동차보험 만기 (오늘부터 DASH_DAYS 일) ---------- */
function dashAuto_() {
  var r;
  try { r = autoList(); } catch (e) { return { ok: false, error: 'server_error', message: String(e) }; }
  if (!r || r.ok !== true) return { ok: false, error: (r && r.error) || 'auto_failed', message: (r && r.message) || '' };
  var today = fmtDate(new Date());
  var items = [];
  var all = r.items || [];
  for (var i = 0; i < all.length; i++) {
    var it = all[i];
    if (!it.end) continue;
    var d = dashDayDiff_(it.end, today);
    if (d === null || d < 0 || d > DASH_DAYS) continue;
    items.push({
      row: it.rowIndex, customer: it.customer, insured: it.insured, car: it.car, plate: it.plate,
      kind: it.kind, end: it.end, dday: d, status: it.status, done: it.doneFlag
    });
  }
  items.sort(function (a, b) { return a.dday - b.dday; });
  return {
    ok: true, days: DASH_DAYS, count: items.length,
    urgent: items.length ? items[0] : null, items: items.slice(0, 12)
  };
}

/* ---------- ✅ 틱틱 오늘 마감·밀린 것 (읽기 전용 · Open API) ---------- */
function tickGet_(url) {
  var res;
  try {
    res = UrlFetchApp.fetch(url, {
      method: 'get',
      headers: { 'Authorization': 'Bearer ' + String(TICKTICK_TOKEN || '').trim(), 'Accept': 'application/json' },
      muteHttpExceptions: true
    });
  } catch (e) {
    return { ok: false, code: 0, data: null, body: String(e) };
  }
  var code = res.getResponseCode();
  var text = res.getContentText();
  var data = null;
  try { data = JSON.parse(text); } catch (e2) { data = null; }
  return { ok: code >= 200 && code < 300, code: code, data: data, body: text };
}

function tickCleanTitle_(s) {
  return String(s == null ? '' : s).replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/, '').replace(/\s+/g, ' ').trim().slice(0, 90);
}

function tickToday_() {
  var token = String(TICKTICK_TOKEN || '').trim();
  if (!token) return { ok: false, error: 'no_token', message: '틱틱 토큰(TICKTICK_TOKEN)이 없습니다' };
  var list = tickGet_('https://api.ticktick.com/open/v1/project');
  if (!list.ok || !list.data) {
    return { ok: false, error: 'ticktick_unreachable', message: '틱틱 프로젝트를 읽지 못했습니다 (' + list.code + ')' };
  }
  var projects = Object.prototype.toString.call(list.data) === '[object Array]' ? list.data : [];
  var today = fmtDate(new Date());
  var out = [];
  var max = Math.min(projects.length, 12);
  for (var i = 0; i < max; i++) {
    var p = projects[i];
    if (!p || !p.id) continue;
    var d = tickGet_('https://api.ticktick.com/open/v1/project/' + encodeURIComponent(p.id) + '/data');
    if (!d.ok || !d.data || !d.data.tasks) continue;
    var tasks = d.data.tasks;
    for (var j = 0; j < tasks.length; j++) {
      var t = tasks[j];
      if (!t || Number(t.status) !== 0) continue;       /* 0 = 미완료 */
      var due = String(t.dueDate || '');
      if (!due) continue;
      var dd = due.slice(0, 10);
      var diff = dashDayDiff_(dd, today);
      if (diff === null || diff !== 0) continue;        /* v3.18 — 오늘(KST) 마감·예정 건만. 지난 건은 가져오지 않음 */
      out.push({
        id: String(t.id || ''), title: tickCleanTitle_(t.title), due: dd,
        dday: diff, project: String(p.name || ''),
        priority: Number(t.priority || 0)
      });
    }
  }
  out.sort(function (a, b) { return a.dday - b.dday || String(a.title).localeCompare(String(b.title)); });
  return { ok: true, count: out.length, items: out.slice(0, 10), projects: max };
}

/* ---------- 📅 오늘 (일정 + 틱틱) ---------- */
function dashDay_(dayStr) {
  var out = { events: [], ticktick: { ok: false, error: 'skipped', items: [] } };
  try {
    var list = readCalendar(dayStr, dayStr, 1) || [];
    out.events = list.map(function (e) {
      return {
        id: e.id, calendarId: e.calendarId, calendar: e.calendar, title: e.title,
        allDay: e.allDay, startMs: e.startMs, endMs: e.endMs,
        startDate: e.startDate, endDate: e.endDate, canEdit: e.canEdit, readOnlyHint: e.readOnlyHint
      };
    });
  } catch (e1) {
    out.eventsError = String(e1);
  }
  try {
    out.ticktick = tickToday_();
  } catch (e2) {
    out.ticktick = { ok: false, error: 'ticktick_failed', message: String(e2), items: [] };
  }
  return out;
}

/* ---------- 최근 지시 (작업함에서 [오피스-방] 머리 글만) ---------- */
function dashInstructions_(limit) {
  var out = [];
  try {
    var tasks = readTasks('40');
    for (var i = 0; i < tasks.length && out.length < (limit || 5); i++) {
      var t = tasks[i];
      var m = String(t.task || '').match(/^\[오피스-([^\]]{1,24})\]/);
      if (!m) continue;
      out.push({
        id: t.id, row: t.row, room: m[1],
        text: clip(String(t.task).slice(m[0].length).replace(/^[\s\u200b]+/, ''), 110),
        status: String(t.status || ''), at: t.createdAt
      });
    }
  } catch (e) { /* 작업함을 못 읽어도 대시보드는 뜨게 */ }
  return out;
}

/* ---------- 📌 포스트잇 (작업함 스프레드시트의 '포스트잇' 탭 · v3.18 동적 장수) ---------- */
function noteSheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(NOTE_TAB);
  if (sh) return sh;
  sh = ss.insertSheet(NOTE_TAB);
  sh.getRange(1, 1, 1, 3).setValues([['번호', '내용', '수정시각']]);
  sh.setFrozenRows(1);
  for (var s = 1; s <= DASH_NOTE_MIN; s++) sh.getRange(1 + s, 1).setValue(s);
  try {
    sh.getRange(1, 1, 1, 3).setFontWeight('bold');
    sh.setColumnWidth(1, 44);
    sh.setColumnWidth(2, 420);
    sh.setColumnWidth(3, 150);
    sh.getRange(2, 2, DASH_NOTE_MIN, 1).setWrap(true).setVerticalAlignment('top');
  } catch (e) {}
  SpreadsheetApp.flush();
  return sh;
}

function noteList_() {
  var items = [];
  for (var s = 1; s <= DASH_NOTE_MIN; s++) items.push({ slot: s, text: '', at: '' });
  try {
    var sh = noteSheet_();
    var last = Math.max(sh.getLastRow(), 1 + DASH_NOTE_MIN);
    var n = Math.min(last - 1, DASH_NOTE_MAX);
    var vals = sh.getRange(2, 1, n, 3).getValues();
    for (var i = 0; i < vals.length; i++) {
      var slot = Number(vals[i][0]) || (i + 1);
      if (slot < 1 || slot > DASH_NOTE_MAX) continue;
      while (items.length < slot) items.push({ slot: items.length + 1, text: '', at: '' });
      items[slot - 1] = { slot: slot, text: String(vals[i][1] == null ? '' : vals[i][1]), at: cellTime(vals[i][2]) };
    }
  } catch (e) {
    return { ok: false, error: 'notes_failed', message: String(e), items: items };
  }
  /* 끝쪽 빈 칸은 기본 3장까지만 남깁니다 (삭제한 장수가 다시 살아나지 않게) */
  while (items.length > DASH_NOTE_MIN && !String(items[items.length - 1].text || '').trim()) items.pop();
  return { ok: true, items: items, max: DASH_NOTE_MAX };
}

function noteSave_(p) {
  var slot = parseInt(p.slot, 10) || 0;
  if (slot < 1 || slot > DASH_NOTE_MAX) return { ok: false, error: 'bad_slot', message: '포스트잇 번호는 1~' + DASH_NOTE_MAX + ' 입니다.' };
  var text = String(p.text == null ? '' : p.text).slice(0, 800);
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (e) { return { ok: false, error: 'busy' }; }
  try {
    var sh = noteSheet_();
    var row = 1 + slot;
    sh.getRange(row, 1).setValue(slot);
    sh.getRange(row, 2).setValue(text);
    sh.getRange(row, 3).setValue(text ? now() : '');
    if (slot > DASH_NOTE_MIN) {
      try { sh.getRange(row, 2).setWrap(true).setVerticalAlignment('top'); } catch (e0) {}
    }
    SpreadsheetApp.flush();
    dashForget_();
    return { ok: true, slot: slot, text: text, at: text ? now() : '' };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

/* 장수 추가·삭제 — 글 목록을 한 번에 다시 써서 행 번호를 맞춥니다 (v3.18) */
function noteSaveAll_(p) {
  var texts = p.texts;
  if (typeof texts === 'string') {
    try { texts = JSON.parse(texts); } catch (e) { texts = null; }
  }
  if (Object.prototype.toString.call(texts) !== '[object Array]') return { ok: false, error: 'bad_texts', message: 'texts 배열이 필요합니다.' };
  var n = Math.max(DASH_NOTE_MIN, Math.min(texts.length, DASH_NOTE_MAX));
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (e) { return { ok: false, error: 'busy' }; }
  try {
    var sh = noteSheet_();
    var vals = [];
    for (var i = 0; i < n; i++) {
      var tx = String(texts[i] == null ? '' : texts[i]).slice(0, 800);
      vals.push([i + 1, tx, tx.trim() ? now() : '']);
    }
    sh.getRange(2, 1, n, 3).setValues(vals);
    var last = sh.getLastRow();
    if (last > 1 + n) sh.getRange(2 + n, 1, last - (1 + n), 3).clearContent();
    try { sh.getRange(2, 2, n, 1).setWrap(true).setVerticalAlignment('top'); } catch (e1) {}
    SpreadsheetApp.flush();
    dashForget_();
    var saved = noteList_();
    return { ok: true, items: saved.items || [], count: n };
  } catch (err) {
    return { ok: false, error: 'write_failed', message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

/* ---------- 🧭 지시 자동 분류 ----------
   대표님은 방을 고르지 않고 한 칸에 지시만 적습니다. 백엔드가 낱말을 보고 방을 고릅니다.
   방 이름은 앱의 기존 방 이름(ROOMS)과 같아야 합니다 — [오피스-지휘실] 처럼 머리에 붙습니다. */
var ROUTE_RULES = [
  { room: '양양 관리단실', label: '호텔',
    keys: ['호텔', '양양', '관리단', '센텀', '생숙', '객실', '하이웍스', '위탁', '입주', '관리비', '리조트', '숙박'] },
  { room: '보험·영업실', label: '보험',
    keys: ['보험', '계약', '고객', '청구', '가설동', '보장', '설계', '만기', '자동차', '자보', '상담', '청약', '증권', '인수', '갱신', '보험금', '실손', '간병'] }
];

function routeRoom_(text) {
  var s = String(text || '');
  var best = { room: '지휘실', label: '일반', score: 0 };
  for (var i = 0; i < ROUTE_RULES.length; i++) {
    var r = ROUTE_RULES[i], n = 0;
    for (var k = 0; k < r.keys.length; k++) if (s.indexOf(r.keys[k]) >= 0) n++;
    if (n > best.score) best = { room: r.room, label: r.label, score: n };
  }
  return best;
}

function taskRoomName_(room) {
  var s = String(room || '').trim();
  if (!s) return '지휘실';
  if (s === 'hq' || s.indexOf('지휘') >= 0) return '지휘실';
  if (s === 'sales' || s.indexOf('보험') >= 0 || s.indexOf('영업') >= 0) return '보험·영업실';
  if (s === 'hotel' || s.indexOf('양양') >= 0 || s.indexOf('호텔') >= 0 || s.indexOf('관리단') >= 0) return '양양 관리단실';
  if (s === 'auto' || s.indexOf('자동화') >= 0 || s.indexOf('라운지') >= 0) return '자동화·라운지';
  return '지휘실';
}

function routeInstruction(p) {
  var text = String(p.task || p.text || '').trim();
  if (!text) return { ok: false, error: 'empty_task', message: '지시 내용을 적어 주세요' };
  var forced = String(p.room || '').trim();
  var hit = forced ? { room: taskRoomName_(forced), label: '', score: 0 } : routeRoom_(text);
  var roomName = taskRoomName_(hit.room);
  var res = addTask({ task: '[오피스-' + roomName + '] ' + text, category: OFFICE_TAG });
  if (!res || res.ok !== true) return res || { ok: false, error: 'write_failed' };
  dashForget_();
  return {
    ok: true, room: roomName, label: hit.label || '', forced: !!forced,
    id: res.id, row: res.row, time: res.time,
    text: clip(text, 110)
  };
}

/* ---------- 🔄 오늘 할 일 치우기 (v3.19 · 기기 간 동기화) ----------
   오피스 메인 '오늘 할 일'에서 ✓를 누른 건을 여러 기기(PC·폰)의 AI 오피스끼리만
   같은 목록으로 맞춥니다. **틱틱·구글 캘린더로는 아무것도 보내지 않습니다** (단방향 유지).
   - 저장 위치: 스프레드시트가 아니라 스크립트 속성(PropertiesService) 한 칸
       DASH_HIDE_V1 = {"date":"YYYY-MM-DD","keys":["event|09:00|제목", ...]}
     → 탭을 만들지 않고, 시트 읽기·쓰기 지연이 없고, 새 권한 승인도 필요 없습니다.
   - 날짜가 바뀌면 저장된 date 와 오늘이 달라져 자동으로 빈 목록이 됩니다.
   - 키는 앱이 만드는 행 구분자(kind|시간|제목)를 그대로 씁니다. */
var DASH_CACHE_KEY = 'dash19';

function dashHideProp_() {
  try { return PropertiesService.getScriptProperties(); } catch (e) { return null; }
}

/* 저장된 값 읽기 — 오늘 것이 아니면 빈 목록 */
function dashHideRead_() {
  var store = dashHideProp_();
  if (!store) return { date: '', keys: [] };
  var raw = '';
  try { raw = store.getProperty(HIDE_PROP) || ''; } catch (e) { raw = ''; }
  if (!raw) return { date: '', keys: [] };
  var o = null;
  try { o = JSON.parse(raw); } catch (e1) { o = null; }
  if (!o || Object.prototype.toString.call(o.keys) !== '[object Array]') return { date: '', keys: [] };
  var keys = [];
  for (var i = 0; i < o.keys.length && keys.length < HIDE_MAX; i++) {
    var s = String(o.keys[i] == null ? '' : o.keys[i]).slice(0, HIDE_KEY_LEN);
    if (s && keys.indexOf(s) < 0) keys.push(s);
  }
  return { date: String(o.date || ''), keys: keys };
}

function dashHideToday_() {
  return fmtDate(new Date());
}

/* 오늘 치운 목록 (get_dashboard 응답에 붙습니다) */
function dashHiddenForToday_() {
  var today = dashHideToday_();
  var cur = dashHideRead_();
  return (cur.date === today) ? cur.keys : [];
}

/* 문자열의 UTF-8 바이트 수 — 속성 값 9KB 를 넘지 않게 지키려고 */
function dashHideBytes_(s) {
  var str = String(s || '');
  try { return Utilities.newBlob(str).getBytes().length; } catch (e) {}
  var n = 0;
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; }
    else n += 3;
  }
  return n;
}

/* 배열·JSON 문자열·쉼표 문자열을 키 배열로 — 형식이 틀리면 null */
function dashHideKeys_(v) {
  if (v === undefined || v === null || v === '') return null;
  var arr = v;
  if (typeof arr === 'string') {
    var s = String(arr).replace(/^\s+|\s+$/g, '');
    try { arr = JSON.parse(s); } catch (e) { arr = s.indexOf(',') >= 0 ? s.split(',') : [s]; }
  }
  if (Object.prototype.toString.call(arr) !== '[object Array]') return null;
  var list = [];
  for (var i = 0; i < arr.length; i++) {
    var k = String(arr[i] == null ? '' : arr[i]).replace(/^\s+|\s+$/g, '').slice(0, HIDE_KEY_LEN);
    if (k && list.indexOf(k) < 0) list.push(k);
  }
  /* 너무 많이 오면 오래된(앞쪽) 것을 버림 */
  if (list.length > HIDE_MAX) list = list.slice(list.length - HIDE_MAX);
  return list;
}

/* 저장·추가·빼기·비우기 — 보낸 것만 반영하고 최신 목록을 돌려줍니다 */
function dashHideSave_(p) {
  p = p || {};
  var today = dashHideToday_();
  var cur = dashHideRead_();
  var keys = (cur.date === today) ? cur.keys.slice() : [];

  if (p.keys !== undefined && p.keys !== null && p.keys !== '') {
    var repl = dashHideKeys_(p.keys);
    if (repl === null) return { ok: false, error: 'bad_keys', message: 'keys 는 키 배열이어야 합니다.' };
    keys = repl;
  }
  if (truthy(p.clear) || String(p.clear || '') === 'all') keys = [];

  var add = dashHideKeys_(p.add);
  if (add) for (var i = 0; i < add.length; i++) if (keys.indexOf(add[i]) < 0) keys.push(add[i]);

  var rem = dashHideKeys_(p.remove);
  if (rem) {
    var keep = [];
    for (var j = 0; j < keys.length; j++) if (rem.indexOf(keys[j]) < 0) keep.push(keys[j]);
    keys = keep;
  }
  /* 오래된 것부터 버려 속성 값이 9KB를 넘지 않게 */
  while (keys.length > HIDE_MAX) keys.shift();
  var json = JSON.stringify({ date: today, keys: keys });
  while (keys.length > 1 && dashHideBytes_(json) > HIDE_MAX_BYTES) {
    keys.shift();
    json = JSON.stringify({ date: today, keys: keys });
  }

  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (e0) { return { ok: false, error: 'busy', message: '잠시 뒤 다시 시도해 주세요' }; }
  try {
    var store = dashHideProp_();
    if (!store) return { ok: false, error: 'write_failed', message: '스크립트 속성을 쓸 수 없습니다.' };
    try {
      store.setProperty(HIDE_PROP, json);
    } catch (e1) {
      return { ok: false, error: 'write_failed', message: String(e1) };
    }
    dashForget_();
    return { ok: true, date: today, hiddenKeys: keys, count: keys.length, time: now() };
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

/* 글을 쓴 뒤에는 캐시를 지워 다음 화면이 새 값을 보게 합니다 */
function dashForget_() {
  try { CacheService.getScriptCache().remove(DASH_CACHE_KEY); } catch (e) {}
}

/* ---------- 한 번에 모으기 (캐시) ---------- */
function dashBuild_(fresh) {
  var cache = null;
  try { cache = CacheService.getScriptCache(); } catch (e) { cache = null; }
  var key = DASH_CACHE_KEY;
  if (cache && !fresh) {
    try {
      var hit = cache.get(key);
      if (hit) {
        var old = JSON.parse(hit);
        old.cached = true;
        /* v3.19 — 치운 목록은 캐시에 담아 두지 않고 매번 속성에서 바로 읽습니다.
           (숫자·시트 부분만 캐시 — 다른 기기에서 ✓를 누르면 바로 반영됩니다) */
        old.hiddenKeys = dashHiddenForToday_();
        return old;
      }
    } catch (e1) {}
  }
  var today = fmtDate(new Date());
  var out = {
    ok: true, version: '3.19', time: now(), tz: tz(), today: today, days: DASH_DAYS,
    /* v3.19 — 오늘 ✓로 치운 항목 키 목록 (기기 간 동기화 · 보낸 그대로 돌려줍니다) */
    hiddenKeys: dashHiddenForToday_(),
    prospects: dashProspects_(),
    contracts: dashContracts_(),
    claims: claimList_(),
    auto: dashAuto_(),
    day: dashDay_(today),
    instructions: dashInstructions_(5),
    notes: noteList_()
  };
  if (cache) {
    try { cache.put(key, JSON.stringify(out), DASH_CACHE_SEC); } catch (e2) {}
  }
  return out;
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
function has(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined && obj[key] !== null;
}

function truthy(v) {
  if (v === true) return true;
  var s = String(v == null ? '' : v).toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'y';
}

/* TRUE/FALSE 불리언과 'TRUE' 문자열을 모두 받습니다 (기존 CRM v2 시트 호환) */
function isTrue(v) {
  if (v === true) return true;
  var s = String(v === null || v === undefined ? '' : v).trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'y' || s === 'yes';
}

function parseWhen(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return null;
  /* 날짜만 있는 값은 '스크립트 시간대의 그 날 자정'으로 읽습니다.
     (new Date('2026-12-04') 는 UTC 자정이라 한국 시간으로 09:00 이 되어 하루가 밀립니다) */
  var m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0);
  m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})[T ](\d{1,2}):(\d{2})/);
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
/* 날짜 셀은 Date 객체·'2026-11-23'·ISO 문자열 어느 쪽이어도 YYYY-MM-DD 로 */
function cellDate(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return fmtDate(v);
  var s = String(v).trim();
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    var mm = Number(m[2]), dd = Number(m[3]);
    return m[1] + '-' + (mm < 10 ? '0' : '') + mm + '-' + (dd < 10 ? '0' : '') + dd;
  }
  var d = parseWhen(s);
  return d ? fmtDate(d) : s;
}
function clip(s, n) {
  return s.length > n ? s.slice(0, n) + ' …' : s;
}
