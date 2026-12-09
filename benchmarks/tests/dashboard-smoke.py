"""Offline report viewer: real Chromium tests, no LOGOS inference claims.
Use a real CLI report in CI. A synthetic report may be used for viewer-only testing.
"""
import argparse
import functools
import http.server
import json
import os
import pathlib
import threading
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--report', required=True, type=pathlib.Path)
parser.add_argument('--dashboard', type=pathlib.Path, default=pathlib.Path(__file__).resolve().parents[1] / 'dashboard.html')
parser.add_argument('--chromium', default=os.environ.get('CHROMIUM_PATH'))
args = parser.parse_args()
report = args.report.resolve()
dashboard = args.dashboard.resolve()
assert report.is_file() and dashboard.is_file()
expected = json.loads(report.read_text(encoding='utf-8'))
assert expected['schemaVersion'] == '1.0'
count = len(expected['candidate']['rows'])
failures = sum(not row['passed'] for row in expected['candidate']['rows'])
language = sum(row['category'] == 'language' for row in expected['candidate']['rows'])

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(dashboard.parent)))
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
http_url = f'http://127.0.0.1:{server.server_port}/{dashboard.name}'

def exercise(browser, name, url, viewport):
    context = browser.new_context(viewport=viewport)
    page = context.new_page()
    page_errors = []
    console_errors = []
    requests = []
    page.on('pageerror', lambda error: page_errors.append(str(error)))
    page.on('console', lambda message: console_errors.append(message.text) if message.type == 'error' and 'favicon.ico' not in message.text else None)
    page.on('request', lambda request: requests.append(request.url))
    page.goto(url, wait_until='load', timeout=15000)
    expect(page.locator('#results')).to_be_hidden()
    page.locator('#report-file').set_input_files(str(report))
    expect(page.locator('#results')).to_be_visible(timeout=10000)
    expect(page.locator('#case-rows tr')).to_have_count(count)
    expect(page.locator('#gate')).to_contain_text('통과' if expected['gate']['passed'] else '실패')
    page.locator('#filter-category').select_option('language')
    expect(page.locator('#case-rows tr')).to_have_count(language)
    page.locator('#filter-category').select_option('all')
    page.locator('#filter-result').select_option('failed')
    expect(page.locator('#case-rows tr')).to_have_count(failures)
    page.locator('#filter-result').select_option('all')
    # Malicious text must remain inert and unsupported report versions are rejected.
    bad = json.loads(report.read_text(encoding='utf-8'))
    bad['dataset']['labeler'] = '<img src=x onerror="window.evil=1">'
    page.locator('#report-file').set_input_files({'name':'synthetic-inert.json','mimeType':'application/json','buffer':json.dumps(bad).encode()})
    expect(page.locator('#results')).to_be_visible()
    expect(page.locator('#meta')).to_contain_text('<img src=x onerror=')
    assert page.evaluate('typeof window.evil') == 'undefined'
    assert page.locator('#meta img').count() == 0
    bad['schemaVersion'] = 'unknown'
    page.locator('#report-file').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':json.dumps(bad).encode()})
    expect(page.locator('#results')).to_be_hidden()
    expect(page.locator('#status')).to_contain_text('지원되지 않거나 손상된')
    page.locator('#report-file').set_input_files(str(report))
    expect(page.locator('#results')).to_be_visible()
    expect(page.locator('#case-rows tr')).to_have_count(count)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'horizontal page overflow'
    # Only the initial local document may be requested; no report or external data transmission.
    assert all(r == url for r in requests), requests
    assert not page_errors, page_errors
    assert not console_errors, console_errors
    print(json.dumps({'name':name,'passed':True,'viewport':viewport,'rows':count,'requests':requests,'pageErrors':page_errors},ensure_ascii=False))
    context.close()

try:
    with sync_playwright() as p:
        opts = {'headless':True}
        if args.chromium:
            opts['executable_path'] = args.chromium
        browser = p.chromium.launch(**opts)
        try:
            exercise(browser,'desktop-http',http_url,{'width':1440,'height':900})
            exercise(browser,'mobile-http',http_url,{'width':390,'height':844})
            exercise(browser,'desktop-file',dashboard.as_uri(),{'width':1440,'height':900})
        finally:
            browser.close()
finally:
    server.shutdown()
    server.server_close()
    thread.join(timeout=3)
