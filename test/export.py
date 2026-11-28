"""내보내기 점검 — 견적서 JPG/PNG 저장, 인쇄 문서, CSV, JSON 백업을 확인합니다.

실행: python3 test/export.py
"""
import http.server
import os
import socketserver
import threading
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('EXPORT_DIR', '/workspace/downloads/car-manager/내보내기-샘플')
PORT = int(os.environ.get('PORT', '8766'))
os.makedirs(OUT, exist_ok=True)
checks = []


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def check(name, cond, extra=''):
    checks.append((name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {extra}' if extra and not cond else ''))


def main():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    time.sleep(0.3)

    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
        ctx = browser.new_context(
            viewport={'width': 390, 'height': 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
            locale='ko-KR',
            accept_downloads=True,
        )
        page = ctx.new_page()
        page.route('**/*supabase.co/**', lambda r: r.abort())
        page.route('**/sw.js', lambda r: r.abort())
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))

        # 1) 구입 견적서 → JPG 저장
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/buy', wait_until='networkidle')
        page.wait_for_timeout(500)
        page.fill('[name="customer"]', '김고객')
        page.fill('[name="vehicle"]', '123가4567 카니발 하이리무진')
        page.fill('[name="price"]', '32500000')
        page.wait_for_timeout(300)
        with page.expect_download(timeout=15000) as dl:
            page.click('[data-act="jpg"]')
        d = dl.value
        path = os.path.join(OUT, '차량구입견적서-샘플.jpg')
        d.save_as(path)
        size = os.path.getsize(path)
        check('구입 견적서 JPG 저장', size > 15000, f'{size} bytes')
        check('JPG 파일명', d.suggested_filename.startswith('차량구입견적서'), d.suggested_filename)

        # 2) 인쇄 문서 내용
        page.click('[data-act="print"]')
        page.wait_for_timeout(500)
        doc = page.inner_text('#print-area')
        check('인쇄 문서: 제목', '차량구입 견적서' in doc)
        check('인쇄 문서: 고객명', '김고객' in doc)
        check('인쇄 문서: 총 비용', '총 비용' in doc and '원' in doc)
        page.emulate_media(media='print')
        page.screenshot(path=os.path.join(OUT, '견적서-인쇄미리보기.png'), full_page=True)
        page.emulate_media(media='screen')

        # 3) 판매 견적서 → PNG 저장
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
        page.wait_for_timeout(250)
        # 판매 견적서는 JPG 버튼만 있으므로 JPG로 저장
        with page.expect_download(timeout=15000) as dl2:
            page.click('[data-act="jpg"]')
        d2 = dl2.value
        path2 = os.path.join(OUT, '차량판매견적서-샘플.jpg')
        d2.save_as(path2)
        check('판매 견적서 JPG 저장', os.path.getsize(path2) > 15000, f'{os.path.getsize(path2)} bytes')

        # 4) 차량 현황 CSV
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/stock', wait_until='networkidle')
        page.wait_for_timeout(400)
        with page.expect_download(timeout=15000) as dl3:
            page.click('[data-act="csv"]')
        d3 = dl3.value
        csv_path = os.path.join(OUT, '차량현황-샘플.csv')
        d3.save_as(csv_path)
        raw = open(csv_path, newline='', encoding='utf-8-sig').read()
        check('CSV 헤더', '차량번호' in raw and '보험만기' in raw, raw[:80])
        check('CSV 12대', raw.count('\r\n') >= 12, str(raw.count('\r\n')))

        # 5) JSON 백업
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/settings', wait_until='networkidle')
        page.wait_for_timeout(400)
        with page.expect_download(timeout=15000) as dl4:
            page.click('[data-act="backup"]')
        d4 = dl4.value
        json_path = os.path.join(OUT, '백업-샘플.json')
        d4.save_as(json_path)
        text = open(json_path, encoding='utf-8').read()
        check('JSON 백업 차량 12대', text.count('"plate"') == 12, str(text.count('"plate"')))
        check('JSON 백업 거래/견적 포함', '"deals"' in text and '"quotes"' in text)

        check('스크립트 오류 없음', not errors, ' | '.join(errors[:3]))
        browser.close()

    httpd.shutdown()
    failed = [c for c in checks if not c[1]]
    print(f'\n{len(checks) - len(failed)}/{len(checks)} 통과 · 결과 폴더: {OUT}')
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
