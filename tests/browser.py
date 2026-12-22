from playwright.sync_api import sync_playwright
import os
base=os.environ.get("BASE_URL","http://127.0.0.1:8310/")
with sync_playwright() as pw:
 b=pw.chromium.launch()
 for width in [375,1366]:
  p=b.new_page(viewport={'width':width,'height':860},accept_downloads=True)
  p.set_default_timeout(3000)
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.route('https://images.unsplash.com/**',lambda r:r.abort())
  def go(path=''):
   p.goto(base+path)
   if path.endswith('.html'):
    p.wait_for_url('**/index.html#*',wait_until='load')
   p.wait_for_selector('main')
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),p.url
  go()
  assert p.locator('article').count()==9
  p.click('[data-kind=web]')
  assert p.locator('article:visible').count()==7
  assert p.locator('article:visible').filter(has_text='Mahenyeni').count()==1
  p.click('[data-kind=java]')
  assert p.locator('article:visible').count()==2
  p.click('[data-kind=all]')
  assert p.locator('article:visible').count()==6
  p.click('[data-kind=tools]')
  assert p.locator('article:visible').count()==3
  assert p.locator('article:visible').filter(has_text='StockRun').count()==1
  p.click('[data-kind=all]')
  p.screenshot(path=f'home{width}.png')
  go('Mahenyeni/public/')
  p.wait_for_selector('.demo-note')
  p.wait_for_selector('#banner .promotion.current')
  assert p.locator('#banner .dots, #banner button').count()==0
  if p.locator('#banner .promotion').count()>1:
   initial=p.locator('#banner .current h1').text_content()
   p.wait_for_function("""title => {
    const banner = document.querySelector('#banner');
    return !banner.querySelector('.outgoing') &&
      banner.querySelector('.current h1').textContent !== title;
   }""",arg=initial,timeout=12000)
  assert 'Orders are disabled' in p.inner_text('.demo-note')
  p.get_by_role('button',name='Choose Travel Tumblers',exact=True).click()
  assert 'Prepare enquiry' in p.inner_text('dialog')
  assert 'Checkout' not in p.inner_text('dialog')
  go('HustleFix/')
  p.fill('#search','tap')
  assert p.locator('article').count()==1
  p.click('[data-job="0"]')
  p.click('#action')
  p.reload()
  p.click('#saved')
  assert 'Applied' in p.inner_text('dialog')
  p.click('#profile')
  p.fill('[name=nickname]','Tester')
  p.click('form button')
  assert 'Tester' in p.inner_text('dialog')
  p.click('.close')
  p.click('#primary')
  for field,val in [('title','<b>Task</b>'),('area','Town'),('budget','300'),('description','Sample task')]:p.fill('[name='+field+']',val)
  p.click('form button')
  p.reload()
  assert p.locator('article').count()==7 and p.locator('article b').count()==0
  p.locator('article button').first.click()
  p.click('#action')
  assert p.locator('article').count()==6
  go('Helping%20Paws/')
  p.select_option('#filter','Medium')
  p.click('[data-like=Buddy]')
  p.reload()
  p.click('#saved')
  assert p.locator('article').count()==1
  p.click('[data-meet=Buddy]')
  p.click('#details button')
  p.click('form button')
  with p.expect_download() as dl:p.click('#details button')
  assert 'buddy' in dl.value.path().read_text().lower()
  p.click('.close')
  p.click('#primary')
  p.get_by_text('Volunteering',exact=True).click()
  assert p.is_visible('form')
  go('Delicious-Discoveries/')
  assert p.evaluate('[...document.images].every(i=>i.naturalWidth>0)')
  for link in p.locator('[data-open]').all():
   link.click()
   p.locator('dialog input').first.check()
   p.keyboard.press('Escape')
  p.click('[data-like=muffins]')
  p.reload()
  p.click('#saved')
  assert p.locator('article').count()==1
  go('Delicious-Discoveries/grilled.html')
  p.wait_for_selector('dialog[open]')
  assert 'Grilled' in p.inner_text('dialog')
  go('HustleFix/post-job.html')
  p.wait_for_selector('form')
  go("QueueLens/")
  p.wait_for_selector("#output table",timeout=20000)
  assert "360" in p.inner_text("#output")
  p.select_option("#period","3")
  assert "90" in p.inner_text("#output")
  with p.expect_download() as csv:p.click("#export")
  assert len(csv.value.path().read_text().splitlines())==13
  assert not errors,errors
  print(width,'OK')
  p.close()
 b.close()
