"""PR #4 real-browser gate (development/CI only; no runtime dependency)."""
import argparse
import functools
import http.server
import json
import re
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--artifacts', type=Path, default=ROOT.parent / 'logos-browser-smoke-results')
    parser.add_argument('--executable', help='Optional locally installed Chromium executable')
    args = parser.parse_args()
    out = args.artifacts.resolve()
    out.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    origin = f'http://127.0.0.1:{server.server_port}'
    tests = sum(len(re.findall(r'^test\(', p.read_text(encoding='utf-8'), re.M)) for p in (ROOT / 'tests').glob('*.test.js'))
    report = {'cases': [], 'test_count_in_build': tests}
    try:
        with sync_playwright() as pw:
            launch = {'headless': True, 'args': ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']}
            if args.executable:
                launch['executable_path'] = args.executable
            browser = pw.chromium.launch(**launch)
            report['browser'] = browser.version
            for label, url, width, height in [
                ('desktop-http', origin + '/index.html', 1440, 900),
                ('mobile-http', origin + '/index.html', 390, 844),
                ('desktop-file', (ROOT / 'index.html').as_uri(), 1440, 900),
            ]:
                case = {'name': label, 'viewport': [width, height], 'passed': False, 'checks': []}
                report['cases'].append(case)
                ctx = browser.new_context(viewport={'width': width, 'height': height}, color_scheme='dark', reduced_motion='reduce', is_mobile=label == 'mobile-http', has_touch=label == 'mobile-http')
                page = ctx.new_page()
                page.set_default_timeout(10000)
                errors, external = [], []
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and re.search(r'Content Security Policy|Refused to', m.text, re.I) else None)
                def record_request(request):
                    u = urlsplit(request.url)
                    if u.scheme in ('http', 'https') and f'{u.scheme}://{u.netloc}' != origin:
                        external.append(request.url)
                page.on('request', record_request)
                is_http = url.startswith('http:')
                def passed(name):
                    case['checks'].append(name)
                def ask(text):
                    n = page.locator('.msg.ai').count()
                    page.locator('#question').fill(text)
                    page.locator('#chatForm button').click()
                    expect(page.locator('.msg.ai')).to_have_count(n + 1)
                    return page.locator('.msg.ai .bubble').last.inner_text()
                def memory():
                    return page.evaluate("JSON.parse(localStorage.getItem('logos01.v1.memory') || '{}')")
                try:
                    start = time.perf_counter()
                    page.goto(url, wait_until='domcontentloaded', timeout=15000)
                    expect(page.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
                    case['startup_ms'] = round((time.perf_counter() - start) * 1000, 1)
                    passed('load')
                    html = page.locator('html')
                    for mode in ['light', 'dark', 'system']:
                        page.locator('#themeMode').select_option(mode)
                        expect(html).to_have_attribute('data-theme', 'dark' if mode == 'system' else mode)
                        expect(html).to_have_attribute('data-theme-mode', mode)
                    page.emulate_media(color_scheme='light')
                    expect(html).to_have_attribute('data-theme', 'light')
                    passed('light/dark/system theme and OS change')
                    assert '8' in ask('2+3*2')
                    assert '후보' in ask('형태소 분석: 학교에서 친구를 만났어요')
                    ask('의미 분석: 나는 어제 도서관에서 책을 읽었어.')
                    assert '읽다' in page.locator('#semanticList').inner_text()
                    assert '저장' in ask('기억: 색=파랑')
                    assert '파랑' in ask('기억 조회: 색')
                    try:
                        before = memory()
                        assert before.get('색') == '파랑'
                        case['persistent_memory'] = True
                    except Exception:
                        if is_http:
                            raise
                        before = None
                        case['persistent_memory'] = False
                    passed('arithmetic, morphology, semantics, explicit memory')
                    text = ask('말투 변환: 격식체 | 나는 어제 도서관에서 책을 읽었어.')
                    assert '읽었습니다' in text and 'verified' in text
                    panels = page.locator('#trace > details.nlg-section')
                    trace = panels.filter(has=page.locator('summary', has_text='NATURAL LANGUAGE GENERATION'))
                    lab = panels.filter(has=page.locator('summary', has_text='NLG LABORATORY'))
                    expect(trace.locator('ul.trace-list').first).to_contain_text('speechLevel · match')
                    expect(trace.locator('ul.trace-list').first).to_contain_text('honorific · match')
                    passed('chat generation and review checks visible')
                    lab.locator('summary').first.click()
                    run = lab.get_by_role('button', name='문장 생성', exact=True)
                    output = lab.locator('ul.trace-list').first
                    run.click()
                    expect(output).to_contain_text('저는 어제 도서관에서 책을 읽었어요.')
                    expect(output).to_contain_text('재분석 검증: verified')
                    lab.get_by_label('술어 검색', exact=True).fill('먹다')
                    lab.get_by_label('술어 기본형', exact=True).select_option('먹다')
                    lab.get_by_label('목적어 / 명사 서술어', exact=True).fill('사과')
                    lab.get_by_label('말투', exact=True).select_option('formal')
                    run.click()
                    expect(output).to_contain_text('저는 어제 도서관에서 사과를 먹었습니다.')
                    expect(output).to_contain_text('speechLevel · match')
                    lab.get_by_label('술어 검색', exact=True).fill('읽다')
                    lab.get_by_label('술어 기본형', exact=True).select_option('읽다')
                    lab.get_by_label('주어 (빈칸: 생략)', exact=True).fill('선생님')
                    lab.get_by_label('목적어 / 명사 서술어', exact=True).fill('책')
                    lab.get_by_label('주체 높임', exact=True).select_option('true')
                    run.click()
                    expect(output).to_contain_text('선생님께서 어제 도서관에서 책을 읽으셨습니다.')
                    expect(output).to_contain_text('honorific · match')
                    expect(output).to_contain_text('재분석 검증: verified')
                    passed('interactive lab: novel combinations, speech, subject honorific')
                    json_panel = lab.locator('details').filter(has=page.locator('summary', has_text='실험실 생성 계획 JSON'))
                    json_panel.locator('summary').click()
                    area = json_panel.locator('textarea')
                    raw = area.input_value()
                    data = json.loads(raw)
                    assert data['ok'] and data['plan']['honorific'] is True
                    assert data['validation']['status'] == 'verified'
                    if is_http:
                        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=origin)
                    json_panel.get_by_role('button', name='JSON 복사', exact=True).click()
                    # HTTP is a strict readback gate; file:// permission behavior is
                    # browser-specific. A genuine copy fallback is checked if shown.
                    expect(page.locator('#toast')).to_contain_text(re.compile('생성 JSON을 복사했습니다|선택된 JSON을 복사해 주세요'))
                    try:
                        if not is_http:
                            ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='file://')
                        assert page.evaluate('navigator.clipboard.readText()') == raw
                        case['clipboard'] = 'readback passed'
                    except Exception:
                        if is_http:
                            raise
                        if '선택된 JSON' in page.locator('#toast').inner_text():
                            assert area.evaluate('(x) => x.selectionStart === 0 && x.selectionEnd === x.value.length')
                            case['clipboard'] = 'manual selection fallback passed'
                        else:
                            case['clipboard'] = 'copy reported; file clipboard readback unavailable'
                    passed('JSON plan and clipboard control')
                    lab.get_by_label('주어 (빈칸: 생략)', exact=True).fill('나')
                    run.click()
                    expect(output).to_contain_text('생성 상태: 유보')
                    expect(output).to_contain_text('self-honorific')
                    if before is not None:
                        assert memory() == before
                    passed('invalid plan withheld; lab does not write memory')
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'horizontal overflow'
                    case['webgl'] = page.evaluate("document.getElementById('fallback').hidden && !!document.getElementById('robot').getContext('webgl')")
                    if not case['webgl']:
                        expect(page.locator('#fallback')).to_be_visible()
                    if label == 'desktop-http':
                        assert case['webgl'], 'WebGL must actually initialize in the desktop browser gate'
                    page.locator('#resetRobot').click()
                    passed('layout and robot')
                    page.screenshot(path=str(out / (label + '-lab.png')), full_page=True, animations='disabled')
                    page.locator('#newChat').click()
                    expect(trace.locator('ul.trace-list').first).to_contain_text('입력을 기다리는 중')
                    expect(output).to_contain_text('입력을 기다리는 중')
                    assert '파랑' in ask('기억 조회: 색')
                    if before is not None:
                        page.reload(wait_until='domcontentloaded')
                        expect(page.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
                        assert '파랑' in ask('기억 조회: 색')
                    page.locator('#tab-growth').click()
                    expect(page.locator('#languageStats')).to_contain_text(f'자동 테스트 · {tests:,}개')
                    assert not errors, errors
                    assert not external, external
                    passed('new chat reset, memory persistence where supported, growth, no JS/CSP errors or external requests')
                    case['passed'] = True
                except Exception as exc:
                    case['error'] = str(exc)
                    try:
                        page.screenshot(path=str(out / (label + '-failure.png')), full_page=True, timeout=3000)
                    except Exception:
                        pass
                finally:
                    case['page_errors'] = errors
                    case['external_requests'] = external
                    print(json.dumps(case, ensure_ascii=False), flush=True)
                    ctx.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    if len(report['cases']) != 3 or not all(c['passed'] for c in report['cases']):
        raise SystemExit('Browser gate failed or could not run; inspect report.json.')


if __name__ == '__main__':
    main()
