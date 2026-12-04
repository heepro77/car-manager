"""모바일(390×844) 자동 점검 — 홈/차량/수익/견적 흐름과 콘솔 오류를 확인합니다.

실행:  python3 test/e2e.py            (스크린샷은 ../downloads/car-manager)
"""
import http.server
import os
import re
import socketserver
import sys
import threading
import time
from datetime import date

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SHOTS', '/workspace/downloads/car-manager')
SHOTS_CH = os.environ.get('SHOTS_CH', '/workspace/downloads/car-manager-channels')
PORT = int(os.environ.get('PORT', '8765'))

os.makedirs(SHOTS, exist_ok=True)
os.makedirs(SHOTS_CH, exist_ok=True)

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


def dd(iso):
    """앱과 같은 D-day 표기 (D-12 / D-DAY / D+3)."""
    y, m, d = (int(x) for x in iso.split('-'))
    days = (date(y, m, d) - date.today()).days
    if days > 0:
        return f'D-{days}'
    if days == 0:
        return 'D-DAY'
    return f'D+{abs(days)}'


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
        ins_d = dd('2026-12-11')
        insp_d = dd('2026-12-28')
        check(f'53마1003 보험 {ins_d} 표시', '53마1003' in alert and ins_d in alert, alert[:120])
        check(f'79보6455 검사 마감 {insp_d} 표시', '79보6455' in alert and insp_d in alert, alert[:160])
        check('모듈 카드 7개', page.locator('.module-card').count() == 7, str(page.locator('.module-card').count()))
        check('전체 견적 이력 버튼', page.locator('.hero-link').inner_text().strip() == '전체 견적 이력')
        page.screenshot(path=f'{SHOTS}/01-홈-대시보드.png')

        # 2. 차량 현황
        page.click('a[href="#/stock"]')
        page.wait_for_timeout(400)
        check('차량 목록 13대', page.locator('.stock-item').count() == 13, str(page.locator('.stock-item').count()))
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

        # 9b. 하단 탭바: 아이콘 없이 6칸 글자만 (2026-12-03 저녁)
        bar = page.evaluate(
            """() => {
              const bar = document.querySelector('.tabbar');
              const links = [...bar.querySelectorAll('a')];
              const rects = links.map((a) => a.getBoundingClientRect());
              return {
                count: links.length,
                labels: links.map((a) => a.innerText.trim()),
                icons: bar.querySelectorAll('.tab-icon, img, svg').length,
                fontSize: parseFloat(getComputedStyle(links[0]).fontSize),
                height: bar.getBoundingClientRect().height,
                overlap: rects.some((r, i) => i > 0 && r.left < rects[i - 1].right - 0.5),
                clipped: links.some((a) => a.scrollWidth > a.clientWidth + 1),
                docOverflow: document.documentElement.scrollWidth - window.innerWidth,
              };
            }"""
        )
        check('하단 탭 6칸', bar['count'] == 6, str(bar['count']))
        check('하단 탭 아이콘 0개', bar['icons'] == 0, str(bar['icons']))
        check('하단 탭 글자 18px', bar['fontSize'] >= 18, str(bar['fontSize']))
        check(
            '하단 탭 겹침·잘림·가로 넘침 없음',
            not bar['overlap'] and not bar['clipped'] and bar['docOverflow'] == 0,
            f"overlap={bar['overlap']} clipped={bar['clipped']} overflow={bar['docOverflow']}",
        )

        # 10. 채널 관리 — 차량별 홍보 현황
        page.on('dialog', lambda d: d.accept())
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/channels', wait_until='networkidle')
        page.wait_for_timeout(500)
        check('하단 탭에 채널', page.locator('.tabbar a[data-tab="channels"]').count() == 1)
        check('채널 화면 기본값: 레인지로버 6/14', page.inner_text('.ch-score b') == '6' and page.inner_text('.ch-score span') == '/14', page.inner_text('.ch-score'))
        # 차량 선택 칩: 번호 + 연식 + 차명이 함께 보인다
        first_chip = page.locator('.ch-veh').first.inner_text()
        check(
            '차량 칩: 번호·연식·차명',
            '53마1003' in first_chip and '14년식' in first_chip and '랜드로버 레인지로버 스포츠' in first_chip,
            first_chip.replace('\n', ' | '),
        )
        chip_count = page.locator('.ch-veh').count()
        year_tags = page.locator('.ch-veh .ch-veh-year').count()
        check('차량 칩 13대 모두 연식 표시', chip_count == 13 and year_tags == 13, f'{chip_count}/{year_tags}')
        check('차량 칩 판매중 표시 3대', page.locator('.ch-veh .ch-veh-tag').count() == 3, str(page.locator('.ch-veh .ch-veh-tag').count()))
        check(
            '홍보 등록 카드에 연식',
            page.locator('.ch-sum-year').inner_text().strip() == '2014년식',
            page.locator('.ch-sum-year').inner_text(),
        )
        check('채널 14곳 줄 표시', page.locator('.ch-item').count() == 14, str(page.locator('.ch-item').count()))
        encar = page.locator('.ch-item[data-ch="c-encar"]')
        check('엔카 준비중 + parial 메모', '준비중' in encar.inner_text() and 'parial' in encar.inner_text(), encar.inner_text()[:120])
        yt_link = page.locator('.ch-item[data-ch="c-youtube"] a.ch-link').first
        check('쇼츠 링크·새 창', 'youtube.com/shorts/UATOKmtP8FY' in yt_link.get_attribute('href') and yt_link.get_attribute('target') == '_blank')
        page.screenshot(path=f'{SHOTS_CH}/01-채널관리-레인지로버.png')

        # 포터Ⅱ로 바꾸면 8/14
        page.locator('[data-vsel]', has_text='804저5831').click()
        page.wait_for_timeout(300)
        check('포터Ⅱ 8/14', page.inner_text('.ch-score b') == '8', page.inner_text('.ch-score'))
        page.screenshot(path=f'{SHOTS_CH}/02-채널관리-포터2.png')

        # 상태 변경: 네이버 블로그 게시완료 → 준비중
        page.locator('.ch-item[data-ch="c-blog"] [data-edit]').click()
        page.wait_for_timeout(200)
        editor = page.locator('.ch-item[data-ch="c-blog"] .ch-editor')
        check('인라인 수정 열림', editor.is_visible())
        editor.locator('[data-f="status"]').select_option('preparing')
        editor.locator('[data-f="date"]').fill('2026-11-30')
        page.screenshot(path=f'{SHOTS_CH}/03-채널관리-상태수정.png')
        editor.locator('[data-save]').click()
        page.wait_for_timeout(400)
        check('상태 저장 후 7/14', page.inner_text('.ch-score b') == '7', page.inner_text('.ch-score'))
        row = page.locator('.ch-item[data-ch="c-blog"]').inner_text()
        check('블로그 줄이 준비중', '준비중' in row and '2026.11.30' in row, row[:150])

        # 게시물 URL 등록: 중고 캠핑카 마켓(주소 없음) → 주소 추가
        page.locator('.ch-item[data-ch="c-cafe-bosscam"] [data-edit]').click()
        page.wait_for_timeout(200)
        ed = page.locator('.ch-item[data-ch="c-cafe-bosscam"] .ch-editor')
        ed.locator('[data-f="url"]').fill('https://cafe.naver.com/bosscam/300')
        ed.locator('[data-f="memo"]').fill('포터Ⅱ 매물 글')
        ed.locator('[data-save]').click()
        page.wait_for_timeout(400)
        link = page.locator('.ch-item[data-ch="c-cafe-bosscam"] a.ch-link').first
        check('게시물 주소 저장', 'cafe.naver.com/bosscam/300' in link.get_attribute('href'))

        # 새로고침 후에도 유지(localStorage)
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(500)
        page.locator('[data-vsel]', has_text='804저5831').click()
        page.wait_for_timeout(300)
        check(
            '새로고침 후 상태 유지',
            page.inner_text('.ch-score b') == '7' and page.locator('.ch-item[data-ch="c-cafe-bosscam"] a.ch-link').count() == 1,
            page.inner_text('.ch-score'),
        )
        page.screenshot(path=f'{SHOTS_CH}/04-채널관리-저장후.png')

        # 91더4616: v3 쇼츠로 교체한 4개 채널 주소가 화면에 그대로 나오는지
        page.locator('[data-vsel]', has_text='91더4616').click()
        page.wait_for_timeout(300)
        check('91더4616 7/14', page.inner_text('.ch-score b') == '7', page.inner_text('.ch-score'))
        ch_links = {
            'c-youtube': 'youtube.com/shorts/o_qKXDghQUE',
            'c-instagram': 'instagram.com/p/DgdJqnxOeeK',
            'c-tiktok': '@heepro1234/video/7714769057592954133',
            'c-clip': 'naver.me/xtNCp4f4',
        }
        for channel_id, want in ch_links.items():
            hrefs = page.locator(f'.ch-item[data-ch="{channel_id}"] a.ch-link')
            got = hrefs.first.get_attribute('href') if hrefs.count() else ''
            check(f'91더4616 {channel_id} 새 v3 주소', want in got, got)
        page.screenshot(path=f'{SHOTS_CH}/08-채널관리-91더4616-v3.png')

        # 옛 주소를 들고 있는 기기: 앱을 열면 새 v3 주소로 바뀐다
        page.evaluate(
            """() => {
              const raw = JSON.parse(localStorage.getItem('carmanager.v2'));
              const v = raw.vehicles.find((x) => x.plate === '91더4616');
              const old = {
                'c-youtube': 'https://youtube.com/shorts/AVJ2kJZtzPw',
                'c-clip': 'https://naver.me/FNtVnhKf',
                'c-tiktok': 'https://www.tiktok.com/@heepro1234/video/7714672631978446101',
                'c-instagram': 'https://www.instagram.com/p/Dgcex7IPEiM/',
              };
              for (const p of raw.promotions) {
                if (v && p.vehicleId === v.id && old[p.channelId]) p.url = old[p.channelId];
              }
              raw.settings.channelSeedVersion = 5;
              localStorage.setItem('carmanager.v2', JSON.stringify(raw));
            }"""
        )
        page.reload(wait_until='networkidle')
        page.wait_for_selector('.ch-item', timeout=8000)
        page.wait_for_timeout(300)
        page.locator('[data-vsel]', has_text='91더4616').click()
        page.wait_for_timeout(300)
        fixed = page.evaluate(
            """() => {
              const s = JSON.parse(localStorage.getItem('carmanager.v2'));
              const v = s.vehicles.find((x) => x.plate === '91더4616');
              const out = {};
              for (const p of s.promotions) if (v && p.vehicleId === v.id) out[p.channelId] = p.url;
              return out;
            }"""
        )
        check(
            '옛 주소 기기: v3 주소로 바뀜',
            fixed['c-youtube'] == 'https://youtube.com/shorts/o_qKXDghQUE'
            and fixed['c-clip'] == 'https://naver.me/xtNCp4f4'
            and fixed['c-tiktok'] == 'https://www.tiktok.com/@heepro1234/video/7714769057592954133'
            and fixed['c-instagram'] == 'https://www.instagram.com/p/DgdJqnxOeeK/',
            str(fixed),
        )

        # 매물 글 복사 — SNS 캡션에는 쉼표·느낌표가 없다
        page.locator('[data-copy="sns"]').click()
        page.wait_for_timeout(400)
        sns = page.input_value('#copy-text')
        check('SNS 캡션: 쉼표·느낌표 없음', ',' not in sns and '!' not in sns, sns[:80])
        check(
            'SNS 캡션: 차량·가격·연락처',
            '현대 포터Ⅱ 더블캡 오토 2018년식' in sns and '490만원' in sns and '010-4827-2228' in sns,
            sns[:120],
        )
        page.screenshot(path=f'{SHOTS_CH}/05-채널관리-SNS캡션.png')
        page.locator('[data-sheet-close]').first.click()
        page.wait_for_timeout(250)

        page.locator('[data-copy="cafe"]').click()
        page.wait_for_timeout(400)
        cafe = page.input_value('#copy-text')
        check('카페 글: 전시장·가격', '서울 신월동 중고차 매매단지' in cafe and '490만 원' in cafe, cafe[:120])
        page.screenshot(path=f'{SHOTS_CH}/06-채널관리-카페글.png')
        page.locator('[data-sheet-close]').first.click()
        page.wait_for_timeout(250)

        # 11. 채널 안내(마스터) — 14곳 목록과 담당
        page.click('[data-ctab="master"]')
        page.wait_for_timeout(300)
        check('채널 안내 14곳', page.locator('.ch-master-item').count() == 14, str(page.locator('.ch-master-item').count()))
        master = page.inner_text('.page-body')
        check('채널 안내: 엔카 담당 밤이쿠', '엔카' in master and '밤이쿠' in master)
        check('채널 안내: 등업·보배드림 규칙', '등업' in master and '보배드림' in master)
        page.screenshot(path=f'{SHOTS_CH}/07-채널안내.png')

        # 채널 추가·삭제
        page.click('[data-add-channel]')
        page.wait_for_timeout(300)
        page.fill('#channel-form [name="name"]', '중고나라')
        page.fill('#channel-form [name="url"]', 'https://cafe.naver.com/jungonara')
        page.fill('#channel-form [name="rules"]', '거래 게시판 규칙 확인')
        page.click('button[form="channel-form"]')
        page.wait_for_timeout(400)
        check('채널 추가 15곳', page.locator('.ch-master-item').count() == 15, str(page.locator('.ch-master-item').count()))
        page.locator('.ch-master-item', has_text='중고나라').locator('[data-edit-channel]').click()
        page.wait_for_timeout(300)
        page.click('[data-del-channel]')
        page.wait_for_timeout(400)
        check('채널 삭제 14곳', page.locator('.ch-master-item').count() == 14, str(page.locator('.ch-master-item').count()))

        # 이전 버전(localStorage v2) 기기: 앱을 열면 채널 시드와 1,590만 원이 합쳐진다
        page.evaluate(
            """() => {
              const raw = JSON.parse(localStorage.getItem('carmanager.v2'));
              delete raw.channels;
              delete raw.promotions;
              if (raw.settings) delete raw.settings.channelSeedVersion;
              raw.schemaVersion = 2;
              const v = raw.vehicles.find((x) => x.plate === '53마1003');
              if (v) { v.sale.price = 16500000; v.sale.memo = '1,650만 원'; }
              localStorage.setItem('carmanager.v2', JSON.stringify(raw));
            }"""
        )
        page.reload(wait_until='networkidle')
        page.wait_for_selector('.ch-item', timeout=8000)
        page.wait_for_timeout(300)
        check('이전 기기 병합: 채널 14곳', page.locator('.ch-item').count() == 14, str(page.locator('.ch-item').count()))
        check('이전 기기 병합: 레인지로버 1,590만 원', '1,590만 원' in page.inner_text('.ch-sum-model'), page.inner_text('.ch-sum-model'))
        migrated = page.evaluate("() => { const s = JSON.parse(localStorage.getItem('carmanager.v2')); return { v: s.settings.channelSeedVersion, p: s.promotions.length, price: s.vehicles.find((x) => x.plate === '53마1003').sale.price }; }")
        seed_ver = int(re.search(r'CHANNEL_SEED_VERSION\s*=\s*(\d+)', open(os.path.join(ROOT, 'channels.js'), encoding='utf-8').read()).group(1))
        check('이전 기기 병합: 시드 판·게시 상태 저장', migrated['v'] == seed_ver and migrated['p'] == 22 and migrated['price'] == 15900000, str(migrated))

        # 12. 뒤로가기 — 시트 → 직전 화면 → 홈 종료 가드 (2026-12-04)
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/home', wait_until='networkidle')
        page.wait_for_timeout(500)

        # 홈에서 뒤로가기: 앱이 닫히지 않고 안내만
        page.go_back()
        page.wait_for_timeout(450)
        check('홈 뒤로가기: 앱 유지', page.locator('.hero-title').count() == 1, page.url)
        check(
            '홈 뒤로가기: 종료 안내',
            '한 번 더 누르면 종료됩니다' in page.inner_text('#toast'),
            page.inner_text('#toast'),
        )
        page.screenshot(path=f'{SHOTS}/07-뒤로가기-홈가드.png')

        # 상세 → 목록 → 홈
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/stock', wait_until='networkidle')
        page.wait_for_timeout(450)
        page.click('.stock-item')
        page.wait_for_timeout(450)
        check('뒤로가기 준비: 차량 상세', page.locator('.page-title').count() == 1, page.url)
        page.go_back()
        page.wait_for_timeout(550)
        check(
            '상세에서 뒤로 → 차량 목록',
            page.url.endswith('#/stock') and page.locator('.stock-item').count() > 0,
            page.url,
        )
        page.go_back()
        page.wait_for_timeout(550)
        check('목록에서 뒤로 → 홈', page.locator('.hero-title').count() == 1, page.url)
        page.go_back()
        page.wait_for_timeout(450)
        check(
            '홈에서 한 번 더 → 안내 후 유지',
            page.locator('.hero-title').count() == 1 and '한 번 더 누르면 종료됩니다' in page.inner_text('#toast'),
            page.url,
        )
        page.screenshot(path=f'{SHOTS}/08-뒤로가기-상세-목록-홈.png')

        # 스크롤: 목록에서 보던 자리로 돌아온다
        page.goto(f'http://127.0.0.1:{PORT}/index.html#/stock', wait_until='networkidle')
        page.wait_for_timeout(450)
        page.evaluate('window.scrollTo(0, 600)')
        page.wait_for_timeout(200)
        page.click('.stock-item')
        page.wait_for_timeout(450)
        page.go_back()
        page.wait_for_timeout(600)
        restored = page.evaluate('window.scrollY')
        check('뒤로가기: 보던 스크롤 위치', restored > 300, str(restored))

        # 모달(시트)을 열고 뒤로가기 → 시트만 닫히고 화면은 그대로
        page.click('.stock-item')
        page.wait_for_timeout(450)
        detail_url = page.url
        page.click('[data-act="add-record"]')
        page.wait_for_timeout(350)
        check('뒤로가기 준비: 정비 시트 열림', page.locator('.sheet-backdrop').count() == 1)
        page.go_back()
        page.wait_for_timeout(550)
        check(
            '시트에서 뒤로 → 시트만 닫힘',
            page.locator('.sheet-backdrop').count() == 0 and page.url == detail_url,
            page.url,
        )
        check(
            '시트 닫힌 뒤 상세 화면 유지',
            page.locator('.page-title').count() == 1
            and not page.evaluate("() => document.body.classList.contains('sheet-open')"),
            page.inner_text('.page-title'),
        )
        page.screenshot(path=f'{SHOTS}/09-뒤로가기-시트닫힘.png')

        # 시트를 ✕로 닫으면 히스토리에 쌓이지 않고, 다음 뒤로가기는 직전 화면으로
        before_len = page.evaluate('history.length')
        for _ in range(3):
            page.click('[data-act="add-record"]')
            page.wait_for_timeout(220)
            page.click('[data-sheet-close]')
            page.wait_for_timeout(280)
        after_len = page.evaluate('history.length')
        check('시트 열고 닫기 반복: 히스토리 안 쌓임', after_len - before_len <= 1, f'{before_len}→{after_len}')
        page.go_back()
        page.wait_for_timeout(600)
        check('시트 ✕로 닫은 뒤 뒤로 → 차량 목록', page.url.endswith('#/stock'), page.url)
        page.screenshot(path=f'{SHOTS}/10-뒤로가기-시트닫고-목록.png')

        # 시트 안에서 삭제 → 시트 닫기와 목록 이동이 겹쳐도 목록으로 간다
        page.click('.stock-item')
        page.wait_for_timeout(450)
        count_before = page.evaluate("() => JSON.parse(localStorage.getItem('carmanager.v2')).vehicles.length")
        page.click('[data-act="status"]')
        page.wait_for_timeout(350)
        page.click('[data-hard-delete]')
        page.wait_for_timeout(900)
        count_after = page.evaluate("() => JSON.parse(localStorage.getItem('carmanager.v2')).vehicles.length")
        check(
            '시트에서 삭제 → 차량 목록으로 이동',
            page.url.endswith('#/stock') and count_after == count_before - 1 and page.locator('.sheet-backdrop').count() == 0,
            f'{page.url} {count_before}→{count_after}',
        )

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
