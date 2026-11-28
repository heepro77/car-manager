"""모바일(390×844) 자동 점검 — 홈/차량/수익/견적 흐름과 콘솔 오류를 확인합니다.

실행:  python3 test/e2e.py            (스크린샷은 ../downloads/car-manager)
"""
import http.server
import os
import socketserver
import sys
import threading
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SHOTS', '/workspace/downloads/car-manager')
PORT = int(os.environ.get('PORT', '8765'))

os.makedirs(SHOTS, exist_ok=True)

errors = []
checks = []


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


def main():
    t = threading.Thread(target=serve, daemon=True)
    t.start()
    time.sleep(0.4)

    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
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
        # 테스트 중에는 실제 Supabase로 올라가지 않게 막습니다(로컬 저장만 검사).
        page.route('**/*supabase.co/**', lambda route: route.abort())
        page.route('**/sw.js', lambda route: route.abort())
        page.on('console', lambda m: errors.append(f'[console.{m.type}] {m.text}') if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))

        page.goto(f'http://127.0.0.1:{PORT}/index.html#/home', wait_until='networkidle')
        page.wait_for_timeout(600)

        # 1. 홈 대시보드
        check('홈 제목', '차량 관리' in page.inner_text('.hero-title'))
        alert = page.inner_text('.alert-card')
        check('53마1003 보험 D-12 표시', '53마1003' in alert and 'D-12' in alert, alert[:120])
        check('79보6455 검사 마감 표시', '79보6455' in alert and 'D-29' in alert, alert[:160])
        check('모듈 카드 6개', page.locator('.module-card').count() == 6, str(page.locator('.module-card').count()))
        check('전체 견적 이력 버튼', page.locator('.hero-link').inner_text().strip() == '전체 견적 이력')
        page.screenshot(path=f'{SHOTS}/01-홈-대시보드.png')

        # 2. 차량 현황
        page.click('a[href="#/stock"]')
        page.wait_for_timeout(400)
        check('차량 목록 12대', page.locator('.stock-item').count() == 12, str(page.locator('.stock-item').count()))
        page.click('[data-filter="sold"]')
        page.wait_for_timeout(200)
        check('판매완료 필터 0대', page.locator('.stock-item').count() == 0)
        page.click('[data-filter="all"]')
        page.wait_for_timeout(200)

        # 3. 차량 상세 (79보6455) — 보험·검사·정비 기록
        page.fill('[data-search]', '79보6455')
        page.wait_for_timeout(250)
        check('검색 결과 1대', page.locator('.stock-item').count() == 1, str(page.locator('.stock-item').count()))
        page.click('.stock-item')
        page.wait_for_timeout(400)
        body = page.inner_text('.page-body')
        check('상세: 보험사 메리츠', '메리츠' in body)
        check('상세: 검사 마감 2026.12.28', '2026.12.28' in body)
        check('상세: 기존 보험료 기록 표시', '자동차보험 연납' in body, body[:120])

        # 정비 기록 추가
        page.click('[data-act="add-record"]')
        page.wait_for_timeout(300)
        page.fill('[name="item"]', '엔진오일 교환')
        page.fill('[name="cost"]', '89000')
        page.fill('[name="mileage"]', '154300')
        page.fill('[name="shop"]', '상도동 정비소')
        page.click('button[form="record-form"]')
        page.wait_for_timeout(400)
        body = page.inner_text('.page-body')
        check('정비 기록 추가됨', '엔진오일 교환' in body and '89,000' in body, body[:120])
        check('주행거리 반영', '154,300km' in body)
        page.screenshot(path=f'{SHOTS}/02-차량-상세-정비기록.png')

        # 새로고침 후에도 남아 있는지 (localStorage)
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(500)
        check('새로고침 후 기록 유지', '엔진오일 교환' in page.inner_text('.page-body'))

        # 4. 수익 관리 — 거래 등록과 계산
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/deals', wait_until='networkidle')
        page.wait_for_timeout(400)
        page.click('[data-act="add"]')
        page.wait_for_timeout(300)
        page.fill('[name="customer"]', '테스트고객')
        page.fill('[name="plate"]', '123가4567')
        page.fill('[name="model"]', '카니발')
        page.fill('[name="buy"]', '30000000')
        page.fill('[name="sell"]', '32500000')
        page.fill('[name="agency"]', '500000')
        page.fill('[name="cost"]', '220000')
        page.wait_for_timeout(200)
        live = page.inner_text('.live-sum')
        check('하바·이익 자동계산', '2,500,000' in live and '2,780,000' in live, live)
        page.click('button[form="deal-form"]')
        page.wait_for_timeout(400)
        body = page.inner_text('.page-body')
        check('거래 등록됨', '테스트고객' in body and '2,780,000' in body, body[:200])
        check('요약: 거래 1건', '1건' in page.inner_text('.stat-grid'))
        page.screenshot(path=f'{SHOTS}/03-수익관리.png')

        # 5. 차량구입 견적서 — 자동 계산
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/buy', wait_until='networkidle')
        page.wait_for_timeout(400)
        page.fill('[name="customer"]', '테스트고객')
        page.fill('[name="vehicle"]', '123가4567 카니발')
        page.fill('[name="price"]', '20000000')
        page.wait_for_timeout(300)
        total = page.inner_text('#buy-total')
        # 과세표준 18,181,818 / 취득세 7% 1,272,727 / 공채 363,636 / 대행 440,000 / 등기 5,000 / 수수료 2.2% 400,000
        expected = 1272727 + 363636 + 440000 + 5000 + 400000
        check('구입 견적 합계', total.replace('원', '').replace(',', '') == str(expected), f'{total} vs {expected}')
        page.click('[data-act="save"]')
        page.wait_for_timeout(300)
        page.screenshot(path=f'{SHOTS}/04-차량구입-견적서.png')

        # 6. 취·등록세 계산기
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/tax', wait_until='networkidle')
        page.wait_for_timeout(400)
        page.fill('[name="price"]', '20000000')
        page.wait_for_timeout(300)
        tax_total = page.inner_text('#tax-total')
        check('이전비 합계', tax_total.replace('원', '').replace(',', '') == str(1272727 + 363636 + 440000 + 4000), tax_total)
        page.screenshot(path=f'{SHOTS}/05-취등록세-계산.png')

        # 7. 차량판매 견적서 — 항목 추가
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/sell', wait_until='networkidle')
        page.wait_for_timeout(400)
        page.fill('[name="customer"]', '테스트고객')
        page.fill('[name="vehicle"]', '123가4567')
        page.click('[data-add="stock"]')
        page.wait_for_timeout(150)
        page.fill('[data-row="stock"][data-f="name"]', '순정 내비게이션')
        page.fill('[data-row="stock"][data-f="price"]', '1500000')
        page.click('[data-add="custom"]')
        page.wait_for_timeout(150)
        page.fill('[data-row="custom"][data-f="name"]', '썬루프')
        page.fill('[data-row="custom"][data-f="price"]', '2500000')
        page.wait_for_timeout(250)
        sell_total = page.inner_text('#sell-total')
        check('판매가 합계', sell_total.replace('원', '').replace(',', '') == '4000000', sell_total)
        page.screenshot(path=f'{SHOTS}/06-차량판매-견적서.png')

        # 8. 견적 이력
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/quotes', wait_until='networkidle')
        page.wait_for_timeout(400)
        check('저장된 견적 1건', page.locator('.quote-card').count() >= 1, str(page.locator('.quote-card').count()))

        # 9. 설정
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/settings', wait_until='networkidle')
        page.wait_for_timeout(500)
        check('설정 화면', '백업' in page.inner_text('.page-body'))

        # 콘솔 오류 확인 (Supabase 네트워크 실패는 제외)
        real = [e for e in errors if 'supabase' not in e.lower() and 'Failed to load resource' not in e]
        check('콘솔 오류 없음', not real, ' | '.join(real[:4]))

        browser.close()

    failed = [c for c in checks if not c[1]]
    print(f'\n{len(checks) - len(failed)}/{len(checks)} 통과')
    if failed:
        print('실패:', [c[0] for c in failed])
        sys.exit(1)


if __name__ == '__main__':
    main()
