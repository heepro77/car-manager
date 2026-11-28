# 차량 관리 (car-manager)

중고차 매매 업무용 **모바일 웹앱(PWA)**. 차량구입·판매 견적서, 취·등록세 계산, 수익 관리,
차량 현황(매입·원가·판매·손익), 내 보유차량 보험·검사·정비 관리를 한 화면에서 처리합니다.

- **설치 주소: <https://heepro77.github.io/car-manager/>** (GitHub Pages, `gh-pages` 브랜치 배포)
- 설치: Android Chrome은 ⋮ → ‘앱 설치’, iPhone Safari는 공유 → ‘홈 화면에 추가’.
  설치하면 주소창 없이 열리고, 인터넷이 없어도 그대로 쓸 수 있습니다.
- 코드 수정 후 배포: `git push origin main:gh-pages` (main = 원본, gh-pages = 배포본)

## 화면

| 코드 | 화면 | 하는 일 |
| --- | --- | --- |
| UC-02-A | 차량구입 견적서 | 고객·차량·차량가격 입력 → 취·등록세, 공채, 법정서식대행료(440,000원·증인지 포함), 성능보험비, 등기비(5,000원), 수수료(2.2%) 자동 계산 → 총 비용. 항목별 체크로 합계에서 뺄 수 있고, **인쇄 / JPG·PNG 저장** |
| UC-02-B | 취·등록세 계산 | 매도이전시 산출내역 기준. 과세표준(차량대금 ÷ 1.1), 취득세, 공채, 대행수수료(440,000원), 증인지(4,000원), 성능보험료 → 이전비 합계 + 감면 기준 안내 |
| UC-02-C | 수익 관리 | 매입·위탁·알선 거래별 정산. 하바(판매−매입), 알선·할부·매도비, 비용, 이익 자동 계산. 활성/휴지통, 신규·수정·삭제·복원, 거래 정산서 인쇄/JPG |
| UC-02-D | 차량 현황 | 전체/재고/판매완료/휴지통 요약, 검색·필터, 신규 등록, **엑셀(CSV) 내보내기**, 인쇄 |
| UC-02-E | 차량판매 견적서 | 순정차·특장 항목을 자유롭게 추가/삭제, 수량·단가 → 판매가 합계, 인쇄/JPG |
| — | 홈 | 내 보유차량 **보험 만기·검사 마감 D-30 알림**, 보유/판매중 대수, 이번 달 거래·이익, 최근 정비 |
| — | 전체 견적 이력 | 저장한 견적을 다시 열기/인쇄/JPG/삭제 |
| — | 차량 상세 | 보험(보험사·상품·기간·메모), 검사(가능기간·유효기간 만료), 매입/판매, **정비·지출 기록 추가**, 주행거리, 상태 변경(보유/판매중/판매완료/휴지통) |
| — | 설정 | JSON 백업·복원, CSV, Supabase 동기화 상태·수동 동기화, 설치 안내 |

## 데이터 저장

1. **이 기기(localStorage)** 가 기본입니다. 인터넷이 없어도 모든 기능이 동작합니다.
2. **Supabase**(인력관리 앱과 같은 프로젝트)와 자동으로 맞춥니다.
   - 앱을 열면 서버 → 기기로 받아 합치고, 화면에서 고친 내용은 서버로 올립니다.
   - 30초마다, 그리고 다시 연결될 때 자동으로 확인합니다.
3. **JSON 백업/복원**과 **엑셀(CSV)** 은 설정 화면에서 받을 수 있습니다.

### 테이블 (`supabase-schema.sql`)

`cm_vehicles`, `cm_records`, `cm_deals`, `cm_quotes` — 모두 `id text primary key` 와
`data jsonb`(앱이 쓰는 전체 객체)를 가집니다. 화면에서 바로 쓰는 값은 컬럼으로도 꺼내 둡니다
(`plate`, `status`, `insurance_expiry`, `inspection_valid_to`, `date`, `cost` …).

### 채팅으로 차량·거래 추가하기 (에이전트용)

`cm_` 테이블은 publishable(anon) 키로 REST 접근이 열려 있어, 채팅에서 바로 넣으면 앱에 반영됩니다.

```bash
# 예: 포터Ⅱ를 판매중 차량으로 등록
curl -X POST "https://jcwqckpeermclndcerqq.supabase.co/rest/v1/cm_vehicles?on_conflict=id" \
  -H "apikey: sb_publishable_g4AH8ZbBoj3STVdgnRPeuA_lMxAicek" \
  -H "Authorization: Bearer sb_publishable_g4AH8ZbBoj3STVdgnRPeuA_lMxAicek" \
  -H "Content-Type: application/json" \
  -H "Prefer: resolution=merge-duplicates,return=minimal" \
  -d '[{"id":"v-porter-804","plate":"804저5831","model":"현대 포터Ⅱ 카고 1톤 슈퍼캡 LPG",
        "category":"truck","status":"on_sale",
        "data":{"plate":"804저5831","model":"현대 포터Ⅱ 카고 1톤 슈퍼캡 LPG","category":"truck","status":"on_sale",
                "mileage":{"value":15186,"date":"2026-11-26"},
                "sale":{"date":"2026-11-26","price":17500000,"memo":"엔카 등록"},
                "insurance":{"company":"","product":"","start":"","expiry":""},
                "inspection":{"validFrom":"","validTo":"","expires":""},
                "purchase":{"date":"","price":null},"memo":""}}]'
```

- 금액은 원 단위 숫자, 날짜는 `YYYY-MM-DD`.
- `data` 안에 앱이 쓰는 전체 객체를 넣어 주세요. 컬럼만 넣어도 앱이 컬럼 값으로 채웁니다.
- 고칠 때는 같은 `id` 로 다시 POST(merge) 하거나 `PATCH /cm_vehicles?id=eq.<id>`.
- **삭제는 행을 지우지 말고** 차량은 `status` 를 `trash` 로, 거래는 `deleted` 를 `true` 로 바꿔 주세요.
  (앱은 서버에서 사라진 행을 자동으로 지우지 않습니다. 앱에서 삭제하면 서버에서도 지워집니다.)

## 계산 기준 (참고용)

- 과세표준 = 차량대금 ÷ 1.1 (부가세 제외)
- 취득세: 승용 7% / 승합·화물 5% / 경차 4%
- 감면
  - 2자녀: 6인 이하 140만↓ 50%, 140만↑ 70만 감면 / 7인 이상 50%
  - 3자녀: 6인 이하 140만↓ 면제, 140만↑ 140만 감면 / 7인 이상 200만↓ 면제, 200만↑ 15%
  - 장애인·국가유공자: 취득세 140만 원 한도 면제
- 공채: 기본 2.0% (지역·차종에 따라 다름, 참고용)
- 수수료 2.2%, 법정서식대행료 440,000원(증인지 포함), 등기비 5,000원, 대행수수료 440,000원·증인지 4,000원

실제 등록 비용은 등록 관청 기준을 따릅니다. 앱은 참고 계산기입니다.

## 초기 데이터

`seed.js` 에 사용자가 알려준 차량 12대(보유 10대 + 판매중 2대:
`53마1003` 레인지로버, `804저5831` 포터Ⅱ)와 보험료·정비 기록 5건이 들어 있습니다.
이름·연락처·주소·주민번호·보험 증권번호·계좌는 넣지 않았습니다(공개 저장소이기 때문).

## 개발

빌드 도구 없이 ES 모듈만 씁니다. 정적 서버로 열면 됩니다.

```bash
python3 -m http.server 8080      # http://localhost:8080
```

| 파일 | 역할 |
| --- | --- |
| `index.html`, `styles.css` | 화면 틀과 스타일 (네이비/화이트, 모바일 우선) |
| `app.js` | 라우터·하단 탭·금액 입력 서식·서비스워커 등록 |
| `store.js` | 데이터 계층(localStorage 어댑터, 시드, CRUD, 백업/복원, 집계) |
| `sync.js` | Supabase REST 동기화(받기·올리기·재시도) |
| `calc.js` | 견적·세금·수익 계산 순수 함수 |
| `ui.js` | 시트·토스트·인쇄 문서·캔버스 JPG 저장·CSV |
| `views/*.js` | 화면별 렌더링 |

### 테스트

```bash
node --test test/calc.test.mjs                 # 계산 단위 테스트
python3 test/e2e.py                            # 390×844 모바일 흐름 (Playwright)
python3 test/export.py                         # 인쇄·JPG·CSV·JSON 내보내기
```

`test/e2e.py` 는 실행 중 Supabase 요청을 막고 로컬 저장만 검사합니다(운영 데이터 보호).

## 보안 참고

- `sb_publishable_…` 키는 공개 페이지에서 쓰는 공개 키이고, `cm_` 테이블은 anon 읽기·쓰기가 열려 있습니다.
  차량번호·보험 만기 수준의 정보만 두고, 개인정보(이름·주민번호·계좌·증권번호)는 넣지 마세요.
- 저장소를 공개로 두면 누구나 이 테이블에 접근할 수 있습니다. 필요하면 저장소를 Private으로 바꾸거나
  RLS 정책을 로그인 사용자 전용으로 좁히면 됩니다.
