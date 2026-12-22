"""Key user journeys and persistence on both deployment targets."""
import os
from playwright.sync_api import sync_playwright

base = os.getenv('BASE_URL', 'http://127.0.0.1:8310/')
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in (375, 1366):
        page = browser.new_page(viewport={'width':width,'height':870})
        page.set_default_timeout(8000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))

        def visit(app):
            page.goto(base+app+'/')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), app

        visit('Delicious-Discoveries')
        page.click('[data-open=spinach]')
        page.select_option('#batch','2')
        assert '600 g' in page.inner_text('dialog')
        page.click('#addList')
        assert '600 g' in page.inner_text('dialog')
        page.keyboard.press('Escape')
        page.click('#plan')
        for day in ['Monday','Friday']:
            page.select_option('[data-day='+day+']','chicken')
        page.click('#planList')
        assert '8 boneless' in page.inner_text('dialog')
        visit('HustleFix')
        page.fill('#minimum','800')
        assert page.locator('article').count()==1
        page.click('#quote')
        for key,value in [('gross','850'),('cost','250'),('hours','4')]:
            page.fill('[name='+key+']',value)
        page.click('form button')
        assert '150.00' in page.inner_text('output')
        visit('Helping%20Paws')
        page.click('[data-like=Buddy]')
        page.click('#compare')
        page.click('[data-pick=Buddy]')
        assert 'Buddy' in page.inner_text('dialog')
        page.keyboard.press('Escape')
        page.click('#checklist')
        page.locator('dialog input').first.check()
        page.reload()
        page.click('#checklist')
        assert '1 of 5' in page.inner_text('output')
        visit('QueueLens')
        page.wait_for_selector('#trend',timeout=20000)
        page.select_option('#period','3')
        assert '7–9' in page.inner_text('#trend')
        page.select_option('#timing','late')
        page.click('[data-week="12"]')
        assert page.input_value('#week')=='12'
        assert page.locator('#ticketRows .late').count()>0
        assert not page.locator('#ticketRows .met').count()
        page.reload()
        assert page.input_value('#week')=='12'
        assert page.input_value('#timing')=='late'
        page.click('#resetQ')
        page.click('#next')
        assert '11–20' in page.inner_text('#range')
        # A timely first reply does not mean the promised update was sent.
        page.select_option('#timing','on')
        page.select_option('#followup','overdue')
        page.fill('#ticketSearch','Outlook')
        assert 'outlook' not in page.url.lower()
        page.click('[data-ticket="1"]')
        assert '15 min overdue' in page.inner_text('#dueStatus')
        assert '14:30' in page.inner_text('#message')
        assert page.inner_text('#tried')
        page.keyboard.press('Escape')
        page.reload()
        page.wait_for_selector('#ticketRows .overdue')
        assert page.input_value('#followup') == 'overdue'
        assert page.input_value('#ticketSearch') == ''
        assert not page.locator('#ticketRows .late').count()
        page.goto(base+'QueueLens/?week=12&ticket=359#tickets')
        page.wait_for_selector('#handover[open]')
        assert '#359' in page.inner_text('#caseMeta')
        page.keyboard.press('Escape')
        assert '21–30' in page.inner_text('#range')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for app in ('StockRun','WaterDiary'):
            visit(app)
            page.click('#demo')
            page.wait_for_selector('article')
            page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
            if not os.getenv('BASE_URL'):
                page.screenshot(path=f'preview-{width}-{app}.jpg',quality=80,type='jpeg')
            with page.expect_download() as csv:
                page.click('#csv')
            assert len(csv.value.path().read_text().splitlines())>=3
            page.context.set_offline(True)
            page.reload()
            page.wait_for_selector('article')
            page.context.set_offline(False)
            if app=='StockRun':
                page.fill('#budget','95')
                page.press('#budget','Tab')
                assert 'R66.00 to spend' in page.inner_text('#result')
                page.click('#receive')
                page.click('#buy')
                assert page.input_value('#budget')=='29.00'
                page.click("#receipts summary")
                assert 'Laundry soap' in page.inner_text('#receipts')
                page.click('#undo')
                assert page.input_value('#budget')=='95.00'
                page.fill('#search','soap')
                assert page.locator('#records article').count()==1
                page.fill('#search','')
                page.click('[data-sell="0"]')
                page.click('#undo')
                assert '2 / 20' in page.inner_text('#records')
            else:
                assert '5h 0m' in page.inner_text('#duration')
                page.select_option('#status','open')
                assert '2h 0m' in page.inner_text('#duration')
                assert 'DEMO-1' not in page.inner_text('#draft')
                with page.expect_download() as letter:
                    page.click('#saveReport')
                assert 'DEMO-2' in letter.value.path().read_text()
                page.select_option('#status','all')
                page.click('[data-finish]')
                page.click('#add')
                page.fill('[name=start]','2021-01-02T10:00')
                page.fill('[name=end]','2021-01-01T10:00')
                page.click('#form button.primary')
                assert page.inner_text('#warning')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print('Feature checks passed',width)
        page.close()
    browser.close()
