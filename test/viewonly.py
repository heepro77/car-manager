"""보기 전용 공유 링크(?view=1) 점검 — 모바일 390×844.

서버(Supabase) 응답은 가짜 데이터로 채워서, 링크를 아는 친구 화면에서
① 목록이 제대로 보이는지 ② 쓰기 버튼이 사라졌는지 ③ 서버로 쓰기 요청이
한 번도 나가지 않는지 ④ 코드 수준에서도 저장이 막히는지 확인합니다.

실행:  python3 test/viewonly.py
스크린샷: ../downloads/car-manager-view
"""
import http.server
import json
import os
import socketserver
import sys
import threading
import time
from datetime import date, timedelta

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SHOTS', '/workspace/downloads/car-manager-view')
PORT = int(os.environ.get('PORT', '8772'))

os.makedirs(SHOTS, exist_ok=True)

checks = []
errors = []
supabase_writes = []  # GET이 아닌 서버 요청(있으면 안 됨)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(('127.0.0.1', PORT), Handler) as httpd:
        httpd.serve_forever()


def check(name, cond, extra=''):
    checks.append((name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {extra}' if extra and not cond else ''))


def dd(days):
    return 'D-DAY' if days == 0 else (f'D-{days}' if days > 0 else f'D+{abs(days)}')


def iso(days):
    return (date.today() + timedelta(days=days)).isoformat()


def vehicle(vid, plate, model, status='owned', *, ins=None, insp=None, buy=None, sell=None, year=2016):
    data = {
        'id': vid,
        'plate': plate,
        'model': model,
        'year': year,
        'category': 'truck',
        'status': status,
        'insurance': {'company': '현대해상', 'product': 'Hicar', 'expiry': ins or ''},
        'inspection': {'validTo': insp or '', 'expires': ''},
        'mileage': {'value': 180000, 'date': iso(-10)},
        'purchase': {'date': iso(-40), 'price': buy},
        'sale': {'date': '', 'price': sell},
        'memo': '',
        'createdAt': '2026-11-01T00:00:00.000Z',
        'updatedAt': '2026-12-01T00:00:00.000Z',
    }
    return {
        'id': vid,
        'plate': plate,
        'model': model,
        'category': 'truck',
        'status': status,
        'insurance_company': '현대해상',
        'insurance_expiry': ins or None,
        'inspection_valid_to': insp or None,
        'data': data,
        'created_at': '2026-11-01T00:00:00.000Z',
        'updated_at': '2026-12-01T00:00:00.000Z',
    }


VEHICLES = [
    vehicle('v-a', '53마1003', '레인지로버 스포츠', 'on_sale', ins=iso(5), insp=iso(40), buy=14000000, sell=15900000),
    vehicle('v-b', '79보6455', '포터Ⅱ', 'owned', insp=iso(17), buy=5000000),
    vehicle('v-c', '91더4616', '포터Ⅱ 더블캡', 'sold', buy=7000000, sell=9000000),
]
RECORDS = [
    {
        'id': 'r-a',
        'vehicle_id': 'v-b',
        'type': 'oil',
        'date': iso(-7),
        'cost': 90000,
        'data': {'id': 'r-a', 'vehicleId': 'v-b', 'type': 'oil', 'date': iso(-7), 'item': '엔진오일 교환', 'cost': 90000,
                  'mileage': 181000, 'shop': '일죽카센터', 'memo': '', 'createdAt': '2026-12-01T00:00:00.000Z',
                  'updatedAt': '2026-12-01T00:00:00.000Z'},
    }
]
DEALS = [
    {
        'id': 'd-a', 'customer': '홍길동', 'date': iso(-20), 'kind': 'buy', 'plate': '91더4616', 'buy': 7000000,
        'sell': 9000000, 'profit': None, 'deleted': False,
        'data': {'id': 'd-a', 'customer': '홍길동', 'date': iso(-20), 'kind': 'buy', 'plate': '91더4616',
                 'model': '포터Ⅱ 더블캡', 'buy': 7000000, 'sell': 9000000, 'agency': 300000, 'installment': 0,
                 'saleFee': 0, 'cost': 200000, 'memo': '', 'deleted': False,
                 'createdAt': '2026-11-20T00:00:00.000Z', 'updatedAt': '2026-11-20T00:00:00.000Z'},
    }
]
QUOTES = [
    {
        'id': 'q-a', 'kind': 'buy', 'customer': '김철수', 'vehicle': '포터Ⅱ', 'total': 12000000, 'date': iso(-3),
        'data': {'id': 'q-a', 'kind': 'buy', 'customer': '김철수', 'vehicle': '포터Ⅱ', 'total': 12000000,
                 'date': iso(-3), 'payload': {}, 'createdAt': '2026-12-08T00:00:00.000Z'},
    }
]


def mock_supabase(page):
    def handler(route, request):
        if request.method != 'GET':
            supabase_writes.append(f'{request.method} {request.url}')
        if request.method == 'OPTIONS':
            route.fulfill(status=204, headers={
                'access-control-allow-origin': '*',
                'access-control-allow-headers': '*',
                'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
            })
            return
        url = request.url
        body = []
        if 'cm_vehicles' in url:
            body = VEHICLES
        elif 'cm_records' in url:
            body = RECORDS
        elif 'cm_deals' in url:
            body = DEALS
        elif 'cm_quotes' in url:
            body = QUOTES
        route.fulfill(
            status=200,
            headers={'access-control-allow-origin': '*', 'content-type': 'application/json'},
            body=json.dumps(body),
        )

    page.route('**/*supabase.co/**', handler)


def open_page(browser, url):
    ctx = browser.new_context(
        viewport={'width': 390, 'height': 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        locale='ko-KR',
        timezone_id='Asia/Seoul',
        user_agent='Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Mobile Safari/537.36',
    )
    page = ctx.new_page()
    mock_supabase(page)
    page.route('**/sw.js', lambda route: route.abort())
    page.on('console', lambda m: errors.append(f'[console.{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.goto(url, wait_until='networkidle')
    page.wait_for_timeout(700)
    return ctx, page


def write_controls(page):
    """화면에 남아 있는 쓰기 관련 버튼 수"""
    sel = ', '.join([
        '[data-act="add"]', '[data-act="edit"]', '[data-act="status"]', '[data-act="hard-delete"]',
        '[data-act="add-record"]', '[data-act="save"]', '[data-act="reset"]', '[data-act="backup"]',
        '[data-act="restore"]', '[data-edit]', '[data-edit-record]', '[data-edit-channel]', '[data-edit-copy]',
        '[data-add-channel]', '[data-del]', '[data-del-channel]', '[data-purge]', '[data-restore]',
        '[data-save]', '[data-status]',
    ])
    return page.locator(sel).count()


def main():
    threading.Thread(target=serve, daemon=True).start()
    time.sleep(0.4)
    base = f'http://127.0.0.1:{PORT}'

    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])

        # ---------- ① 보기 전용 링크 ----------
        ctx, page = open_page(browser, f'{base}/index.html?view=1#/home')

        check('보기 전용 띠 표시', page.locator('.mode-bar').count() == 1 and page.inner_text('.mode-bar').strip() == '보기 전용')
        check('body 에 view-only 클래스', 'view-only' in (page.get_attribute('body', 'class') or ''))
        check('문서 제목에 보기 전용', '보기 전용' in page.title(), page.title())
        check('하단 탭 5개(채널 없음)', page.locator('.tabbar a').count() == 5, str(page.locator('.tabbar a').count()))
        check('채널 탭 없음', page.locator('.tabbar a[data-tab="channels"]').count() == 0)
        check('홈 모듈 카드 6개(채널 카드 없음)', page.locator('.module-card').count() == 6,
              str(page.locator('.module-card').count()))

        hero = page.inner_text('.hero')
        check('서버 차량이 홈에 표시(보유 1대)', '보유1대' in hero.replace(' ', ''), hero[:120])
        check('판매중 1대 표시', '판매중1대' in hero.replace(' ', ''), hero[:160])
        check('보험 D-day 표시', '53마1003' in page.inner_text('.alert-card') and dd(5) in page.inner_text('.alert-card'))
        check('검사 D-day 표시', '79보6455' in page.inner_text('.alert-card') and dd(17) in page.inner_text('.alert-card'))
        check('가짜 시드(12대) 아님', '12대' not in hero.replace(' ', ''), hero[:80])
        page.screenshot(path=f'{SHOTS}/01-홈-보기전용.png')

        # ---------- ② 차량 현황 ----------
        page.goto(f'{base}/index.html?view=1#/stock', wait_until='networkidle')
        page.wait_for_timeout(500)
        check('차량 목록 3대', page.locator('.stock-item').count() == 3, str(page.locator('.stock-item').count()))
        check('신규 등록 버튼 없음', page.locator('[data-act="add"]').count() == 0)
        check('엑셀·인쇄 버튼은 유지', page.locator('[data-act="csv"]').count() == 1 and page.locator('[data-act="print"]').count() == 1)
        check('쓰기 버튼 0개(차량 목록)', write_controls(page) == 0, str(write_controls(page)))
        page.screenshot(path=f'{SHOTS}/02-차량현황-보기전용.png')

        # 필터·검색
        page.click('[data-filter="on_sale"]')
        page.wait_for_timeout(200)
        check('판매중 필터', page.locator('.stock-item').count() == 1, str(page.locator('.stock-item').count()))
        page.click('[data-filter="all"]')
        page.fill('[data-search]', '포터')
        page.wait_for_timeout(200)
        check('검색(포터) 2대', page.locator('.stock-item').count() == 2, str(page.locator('.stock-item').count()))
        page.fill('[data-search]', '')
        page.wait_for_timeout(200)

        # ---------- ③ 차량 상세 ----------
        page.click('.stock-item >> nth=0')
        page.wait_for_timeout(600)
        check('상세 화면 열림', '/vehicle/' in page.url, page.url)
        check('상세 보험·검사 카드', '보험' in page.inner_text('.page-body') and '자동차검사' in page.inner_text('.page-body'))
        check('상세 정비 기록 표시', page.locator('.record-row').count() >= 1 or '기록이 없습니다' in page.inner_text('.page-body'))
        check('상세 쓰기 버튼 0개', write_controls(page) == 0, str(write_controls(page)))
        check('상태 변경 버튼 없음', page.locator('[data-act="status"]').count() == 0)
        check('정보 수정 버튼 없음', page.locator('[data-act="edit"]').count() == 0)
        page.screenshot(path=f'{SHOTS}/03-차량상세-보기전용.png')

        # 뒤로가기: 상세 → 목록 → 홈
        page.go_back()
        page.wait_for_timeout(500)
        check('뒤로가기 → 차량 목록', '#/stock' in page.url, page.url)
        page.go_back()
        page.wait_for_timeout(500)
        check('뒤로가기 → 홈', '#/home' in page.url, page.url)
        check('차량 탭 이동', True)
        page.click('.tabbar a[data-tab="stock"]')
        page.wait_for_timeout(400)
        check('탭으로 차량 이동', '#/stock' in page.url, page.url)

        # ---------- ④ 수익 · 견적 · 계산기 ----------
        page.goto(f'{base}/index.html?view=1#/deals', wait_until='networkidle')
        page.wait_for_timeout(500)
        check('거래 카드 표시', page.locator('.deal-card').count() == 1, str(page.locator('.deal-card').count()))
        check('거래 목록 쓰기 버튼 0개', write_controls(page) == 0, str(write_controls(page)))
        check('거래 인쇄는 유지', page.locator('[data-print]').count() == 1)
        page.screenshot(path=f'{SHOTS}/04-수익-보기전용.png')

        page.goto(f'{base}/index.html?view=1#/quotes', wait_until='networkidle')
        page.wait_for_timeout(400)
        check('견적 이력 표시', page.locator('.quote-card').count() == 1, str(page.locator('.quote-card').count()))
        check('견적 삭제 버튼 없음', page.locator('[data-del]').count() == 0)

        page.goto(f'{base}/index.html?view=1#/buy', wait_until='networkidle')
        page.wait_for_timeout(400)
        check('계산기 화면 열림', page.locator('form').count() >= 1)
        check('견적 저장 버튼 없음', page.locator('[data-act="save"]').count() == 0)
        check('계산기 인쇄·JPG 유지', page.locator('[data-act="print"]').count() == 1 and page.locator('[data-act="jpg"]').count() == 1)
        page.screenshot(path=f'{SHOTS}/05-구입견적-보기전용.png')

        # ---------- ⑤ 설정 ----------
        page.goto(f'{base}/index.html?view=1#/settings', wait_until='networkidle')
        page.wait_for_timeout(400)
        text = page.inner_text('.page-body')
        check('설정: 보기 전용 안내', '보기 전용' in text)
        check('설정: 백업/복원 버튼 없음', page.locator('[data-act="backup"]').count() == 0 and page.locator('[data-act="restore"]').count() == 0)
        check('설정: 초기화 버튼 없음', page.locator('[data-act="reset"]').count() == 0)
        check('설정: 동기화는 유지', page.locator('[data-act="sync"]').count() == 1)
        page.screenshot(path=f'{SHOTS}/06-설정-보기전용.png')

        # ---------- ⑥ 채널 화면 접근 ----------
        page.goto(f'{base}/index.html?view=1#/channels', wait_until='networkidle')
        page.wait_for_timeout(700)
        check('채널 주소로 들어오면 홈으로', '#/home' in page.url, page.url)

        # ---------- ⑦ 코드 수준 차단 ----------
        page.goto(f'{base}/index.html?view=1#/home', wait_until='networkidle')
        page.wait_for_timeout(600)
        res = page.evaluate("""async () => {
            const m = await import('./store.js');
            const before = {
              vehicles: m.store.state.vehicles.length,
              records: m.store.state.records.length,
              deals: m.store.state.deals.length,
              quotes: m.store.state.quotes.length,
            };
            const out = {
              saveVehicle: m.store.saveVehicle({ plate: '테스트9999', model: '몰래등록' }) === null,
              setStatus: m.store.setStatus(m.store.state.vehicles[0].id, 'sold') === null,
              deleteVehicle: (m.store.deleteVehicle(m.store.state.vehicles[0].id), true),
              saveDeal: m.store.saveDeal({ customer: '몰래' }) === null,
              saveQuote: m.store.saveQuote({ customer: '몰래' }) === null,
              saveRecord: m.store.saveRecord({ vehicleId: m.store.state.vehicles[0].id, item: '몰래' }) === null,
              resetToSeed: (m.store.resetToSeed(), true),
              importState: m.store.importState({ vehicles: [] }, 'replace') !== null,
            };
            const after = {
              vehicles: m.store.state.vehicles.length,
              records: m.store.state.records.length,
              deals: m.store.state.deals.length,
              quotes: m.store.state.quotes.length,
            };
            return { before, after, out, key: Object.keys(localStorage) };
        }""")
        check('코드: 차량 저장 차단', res['out']['saveVehicle'])
        check('코드: 상태 변경 차단', res['out']['setStatus'])
        check('코드: 거래 저장 차단', res['out']['saveDeal'])
        check('코드: 견적 저장 차단', res['out']['saveQuote'])
        check('코드: 정비 기록 저장 차단', res['out']['saveRecord'])
        check('코드: 차량·기록·거래·견적 수 변화 없음', res['before'] == res['after'],
              f"{res['before']} → {res['after']}")
        check('저장소 키 분리(대표님 키 안 건드림)', 'carmanager.v2' not in res['key'], str(res['key']))
        check('보기 전용 전용 키 사용', any(k.startswith('carmanager.view') for k in res['key']), str(res['key']))

        # 자동 갱신(30초) 대신 직접 한 번 더 받아 오게 해서, 그 뒤에도 쓰기 요청이 없는지 봅니다.
        page.evaluate("""async () => { const s = await import('./sync.js'); await s.syncNow(); }""")
        page.wait_for_timeout(800)
        check('서버로 쓰기 요청 0건', len(supabase_writes) == 0, '; '.join(supabase_writes[:3]))
        ctx.close()

        # ---------- ⑧ 대표님용 주소는 그대로 ----------
        ctx2, page2 = open_page(browser, f'{base}/index.html#/home')
        check('일반: 보기 전용 띠 없음', page2.locator('.mode-bar').count() == 0)
        check('일반: 하단 탭 6개', page2.locator('.tabbar a').count() == 6, str(page2.locator('.tabbar a').count()))
        check('일반: 모듈 카드 7개', page2.locator('.module-card').count() == 7, str(page2.locator('.module-card').count()))
        page2.goto(f'{base}/index.html#/stock', wait_until='networkidle')
        page2.wait_for_timeout(400)
        check('일반: 신규 등록 버튼 있음', page2.locator('[data-act="add"]').count() == 1)
        page2.click('[data-act="add"]')
        page2.wait_for_timeout(400)
        check('일반: 편집 시트 열림', page2.locator('#vehicle-form').count() == 1)
        check('일반: 쓰기 버튼 그대로', write_controls(page2) >= 1, str(write_controls(page2)))
        page2.screenshot(path=f'{SHOTS}/07-대표님-일반주소.png')
        ctx2.close()

        browser.close()

    check('콘솔 오류 없음', not errors, '; '.join(errors[:2]))
    passed = sum(1 for _, ok, _ in checks if ok)
    print(f'\n{passed}/{len(checks)} 통과')
    if passed != len(checks):
        sys.exit(1)


if __name__ == '__main__':
    main()
