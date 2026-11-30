"""보고용 스크린샷 촬영 — 390×844 모바일 화면."""
import http.server
import os
import socketserver
import threading
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('SHOTS', '/workspace/downloads/car-manager')
PORT = int(os.environ.get('PORT', '8768'))
os.makedirs(OUT, exist_ok=True)


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), H)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    ctx = b.new_context(
        viewport={'width': 390, 'height': 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        locale='ko-KR',
        timezone_id='Asia/Seoul',
    )
    page = ctx.new_page()
    page.route('**/*supabase.co/**', lambda r: r.abort())
    page.route('**/sw.js', lambda r: r.abort())

    def shot(name, full=False):
        page.evaluate("(document.getElementById('sync-badge')||{remove(){}}).remove(); document.getElementById('toast').classList.remove('show');")
        page.wait_for_timeout(250)
        page.screenshot(path=f'{OUT}/{name}.png', full_page=full)

    # 샘플 데이터: 정비 기록 + 거래
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/vehicle/v-84bo4774', wait_until='networkidle')
    page.wait_for_timeout(500)
    page.click('[data-act="add-record"]')
    page.wait_for_timeout(250)
    page.fill('[name="item"]', '엔진오일·오일필터 교환')
    page.fill('[name="cost"]', '89000')
    page.fill('[name="mileage"]', '154300')
    page.fill('[name="shop"]', '상도동 카센터')
    page.click('button[form="record-form"]')
    page.wait_for_timeout(400)

    page.goto(f'http://127.0.0.1:{PORT}/index.html#/deals', wait_until='networkidle')
    page.wait_for_timeout(400)
    page.click('[data-act="add"]')
    page.wait_for_timeout(250)
    page.fill('[name="customer"]', '김고객')
    page.fill('[name="plate"]', '123가4567')
    page.fill('[name="model"]', '카니발 하이리무진')
    page.fill('[name="buy"]', '30000000')
    page.fill('[name="sell"]', '32500000')
    page.fill('[name="agency"]', '500000')
    page.fill('[name="cost"]', '220000')
    page.click('button[form="deal-form"]')
    page.wait_for_timeout(400)

    # 1. 홈
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/home', wait_until='networkidle')
    page.wait_for_timeout(500)
    shot('01-홈-대시보드')

    # 2. 차량 상세 (보험·검사 / 정비 기록 두 장)
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/vehicle/v-84bo4774', wait_until='networkidle')
    page.wait_for_timeout(500)
    shot('02-차량-상세-보험검사')
    page.evaluate("document.querySelector('#view').querySelectorAll('section.card')[3].scrollIntoView({block:'start'})")
    page.wait_for_timeout(400)
    shot('02b-차량-상세-정비기록')

    # 3. 차량 현황
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/stock', wait_until='networkidle')
    page.wait_for_timeout(400)
    shot('03-차량현황')

    # 4. 수익 관리
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/deals', wait_until='networkidle')
    page.wait_for_timeout(400)
    shot('04-수익관리')

    # 5. 차량구입 견적서
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/buy', wait_until='networkidle')
    page.wait_for_timeout(400)
    page.fill('[name="customer"]', '김고객')
    page.fill('[name="vehicle"]', '123가4567 카니발 하이리무진')
    page.fill('[name="price"]', '32500000')
    page.evaluate('window.scrollTo(0,0)')
    page.wait_for_timeout(300)
    shot('05-차량구입-견적서')

    # 6. 취·등록세 계산
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/tax', wait_until='networkidle')
    page.wait_for_timeout(400)
    page.fill('[name="price"]', '32500000')
    page.evaluate('window.scrollTo(0,0)')
    page.wait_for_timeout(300)
    shot('06-취등록세-계산')

    # 7. 차량판매 견적서
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/sell', wait_until='networkidle')
    page.wait_for_timeout(400)
    page.fill('[name="customer"]', '김고객')
    page.fill('[name="vehicle"]', '804저5831 포터Ⅱ')
    page.click('[data-add="stock"]')
    page.wait_for_timeout(150)
    page.fill('[data-row="stock"][data-f="name"]', '순정 내비게이션')
    page.fill('[data-row="stock"][data-f="price"]', '1200000')
    page.click('[data-add="custom"]')
    page.wait_for_timeout(150)
    page.fill('[data-row="custom"][data-f="name"]', '적재함 데크')
    page.fill('[data-row="custom"][data-f="price"]', '2500000')
    page.evaluate('window.scrollTo(0,0)')
    page.wait_for_timeout(300)
    shot('07-차량판매-견적서')

    # 8. 견적 이력
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/buy', wait_until='networkidle')
    page.wait_for_timeout(300)
    page.fill('[name="customer"]', '김고객')
    page.fill('[name="price"]', '32500000')
    page.click('[data-act="save"]')
    page.wait_for_timeout(300)
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/quotes', wait_until='networkidle')
    page.wait_for_timeout(400)
    shot('08-전체-견적-이력')

    # 9. 채널 관리 — 차량별 현황 / 채널 안내
    page.goto(f'http://127.0.0.1:{PORT}/index.html#/channels', wait_until='networkidle')
    page.wait_for_timeout(500)
    shot('09-채널관리-차량별')
    page.click('[data-ctab="master"]')
    page.wait_for_timeout(400)
    shot('10-채널관리-채널안내')

    b.close()

httpd.shutdown()
print('저장 위치:', OUT)
