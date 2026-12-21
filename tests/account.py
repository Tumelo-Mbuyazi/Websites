"""One-off integration test. Creates one disposable account. Never prints passwords or tokens."""
from playwright.sync_api import sync_playwright
import secrets,re,pathlib
code=pathlib.Path('shared/js/backend.js').read_text()
url=re.search(r'endpoint\s*=\s*"([^"]+)"',code)[1]
anon=re.search(r'gatewayAnon\s*=\s*"([^"]+)"',code)[1]
user='qatm_'+secrets.token_hex(8)
password=secrets.token_urlsafe(24)
base='http://127.0.0.1:8310/'
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page()
    p.set_default_timeout(20000)
    response=p.request.post(url+'/functions/v1/register',headers={'Authorization':'Bearer '+anon,'apikey':anon},data={'handle':user,'password':password})
    assert response.status==201, response.status
    print('Temporary user',user,flush=True)
    def login():
        p.click('#account')
        p.fill('[name=handle]',user)
        p.fill('[name=password]',password)
        p.click('form button')
        p.wait_for_selector('#account:text("My account")')
    p.goto(base+'Delicious-Discoveries/')
    login()
    p.click('[data-like=muffins]')
    p.wait_for_selector('[data-like=muffins][aria-pressed=true]')
    p.click('#account')
    p.click('#logout')
    p.wait_for_selector('#account:text("Sign in")')
    login()
    p.wait_for_selector('[data-like=muffins][aria-pressed=true]')
    p.goto(base+'HustleFix/')
    p.click('#primary')
    for key,value in dict(title='Test task',area='Example',budget='100',description='Temporary QA').items():
        p.fill('[name='+key+']',value)
    p.click('form button')
    p.wait_for_selector('article:has-text("Test task")')
    p.locator('article:has-text("Test task") button').first.click()
    p.click('form button')
    p.wait_for_selector('article:has-text("Test task")',state='detached')
    p.goto(base+'Helping%20Paws/')
    p.click('#primary')
    p.get_by_text('Volunteering',exact=True).click()
    p.click('form button')
    p.click('#store')
    p.click('[data-remove]')
    p.wait_for_selector('#details:has-text("No drafts yet.")')
    print('Integration passed')
    browser.close()
