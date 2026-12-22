from playwright.sync_api import sync_playwright
import os
url=os.environ.get('BASE_URL','http://127.0.0.1:8310/')
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width in [375,1366]:
        page=browser.new_page(viewport=dict(width=width,height=870))
        page.set_default_timeout(10000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        def visit(path):
            page.goto(url+path,wait_until='domcontentloaded')
            page.wait_for_selector('footer.end')
            if path=="QueueLens/": page.wait_for_selector("#output table",timeout=20000)
            page.wait_for_function("document.querySelector('.signature img').naturalWidth>0")
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),page.url
            assert page.locator('footer a').count()>=6
            page.click('footer [data-info]')
            page.click('dialog[open] button:has-text("Close")')
            if not os.environ.get('BASE_URL'):
                page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
                page.wait_for_timeout(450)
                page.screenshot(path='preview-'+str(width)+'-'+(path.strip('/') or 'home')+'.jpg',type='jpeg',quality=75)
        visit('')
        page.wait_for_function("document.querySelector('.portrait').naturalWidth>0")
        page.click('[data-kind=mobile]')
        page.get_by_text('Try a fuel quote',exact=True).click()
        assert '420.00' in page.inner_text('dialog[open] output')
        page.keyboard.press('Escape')
        page.get_by_text('Follow a sample order',exact=True).click()
        page.click('.advance')
        assert 'Farmer' in page.inner_text('dialog[open] h3')
        page.keyboard.press('Escape')
        visit('HustleFix/')
        page.click('#next')
        assert page.get_attribute('#pause','aria-label')=='Play slideshow'
        page.select_option('#sort',index=1)
        assert 'Paint' in page.locator('article').first.inner_text()
        page.click('[data-pin="3"]')
        page.click('footer [data-call=pins]')
        assert page.locator('article').count()==1
        page.click('#clear')
        page.get_by_role('button',name='Gardening',exact=True).click()
        assert page.locator('article').count()==1
        visit('Helping%20Paws/')
        page.click('footer [data-call=match]')
        page.select_option('[name=pace]','Buddy')
        page.select_option('[name=size]','Medium')
        page.click('form button')
        page.click('#meetMatch')
        assert 'Buddy' in page.inner_text('dialog')
        visit('Delicious-Discoveries/')
        page.click('[data-open=chicken]')
        page.click('#cook')
        page.click('#nextStep')
        assert page.locator('dialog progress').get_attribute('value')=='2'
        page.click('.close')
        page.click('[data-open=chicken]')
        page.click('#addList')
        page.locator('dialog input').first.check()
        page.reload()
        page.click('footer [data-call=basket]')
        assert page.locator('dialog input').first.is_checked()
        page.click('[data-drop]')
        visit('QueueLens/')
        page.click('[data-week="4"]')
        assert 'Week 4' in page.inner_text('#weekDetail')
        page.select_option('#category','Access')
        page.reload()
        assert page.input_value('#category')=='Access'
        page.click('#resetQ')
        page.click('footer [data-call=method]')
        assert page.locator('#methodology[open]').count()==1
        assert not errors,errors
        print('Design checks passed',width)
        page.close()
    browser.close()
