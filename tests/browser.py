from playwright.sync_api import sync_playwright
import os
base=os.environ.get("BASE_URL","http://127.0.0.1:8310/")

def check_portrait_motion(page):
    """Read the icon's position relative to the portrait, ignoring page scroll."""
    page.wait_for_selector('#portrait-motion[aria-label="Pause orbit"]')
    assert page.locator('.tool-track .tile').count() == 6

    page.wait_for_function("""
        () => new Promise(resolve => {
            const icon = document.querySelector('.tool-track .tile');
            const photo = document.querySelector('.portrait-mask');

            function centre() {
                const tile = icon.getBoundingClientRect();
                const frame = photo.getBoundingClientRect();
                return {
                    x: tile.left + tile.width / 2 - frame.left,
                    y: tile.top + tile.height / 2 - frame.top
                };
            }

            const start = centre();
            setTimeout(() => {
                const end = centre();
                resolve(Math.hypot(end.x - start.x, end.y - start.y) > 10);
            }, 500);
        })
    """, timeout=5000)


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
  p.wait_for_selector('article:visible')
  if not os.environ.get('BASE_URL'):
   check_portrait_motion(p)
   p.emulate_media(reduced_motion='reduce')
   p.reload()
   check_portrait_motion(p)
   p.emulate_media(reduced_motion='no-preference')
  assert p.locator('article').count()==16
  assert p.locator('article:visible h3').all_text_contents()==['CyberShield','Mahenyeni','CANVAS ZA','FarmLink','QueueLens','LabWorks']
  for group,count in [('web',9),('mobile',4),('support',4),('network',2),('analysis',7),('labs',3),('all',16),('featured',6)]:
   p.click('[data-kind='+group+']')
   assert p.locator('article:visible').count()==count
   assert p.get_attribute('[data-kind='+group+']','aria-pressed')=='true'
  p.click('[data-id=QueueLens] .case')
  assert '90 requests' in p.inner_text('dialog[open]')
  p.keyboard.press('Escape')
  p.click('#theme')
  assert p.get_attribute('html','data-theme')=='light'
  p.click('#theme')
  with p.expect_download(timeout=15000) as cv:
   p.click('.actions a[download]')
  assert cv.value.path().read_bytes().startswith(b'%PDF')
  p.screenshot(path=f'home{width}.png')
  go('?projects=mobile#work')
  galleries = {'FarmLink':9, 'FuelSure':6, 'FinLink':3, 'HustleFix':6}
  assert set(p.locator('article:visible h3').all_text_contents()) == set(galleries)
  paths = {name:p.locator(f'[data-id="{name}"]').get_by_text('View screens',exact=True).get_attribute('href')
           for name in galleries}
  for name,path in paths.items():
   go(path)
   assert p.inner_text('h1') == name
   assert p.locator('figure').count() == galleries[name]
   p.wait_for_function("document.querySelector('.intro img').naturalWidth > 0")
   p.locator('figure a').first.click()
   p.keyboard.press('ArrowLeft')
   assert p.inner_text('#count') == f'{galleries[name]} / {galleries[name]}'
   p.click('#next')
   assert p.inner_text('#count') == f'1 / {galleries[name]}'
   p.wait_for_function("document.querySelector('#detail').naturalWidth > 0")
   p.keyboard.press('Escape')
   if name == 'FuelSure':
    assert '420.00' in p.inner_text('#quote output')
    p.locator('#quote input').last.fill('451')
    assert 'exceeds' in p.inner_text('#quote output')
  go('LabWorks/')
  p.click('#p')
  p.click('.action')
  assert 'Backup' in p.inner_text('#result')
  go('CloudPlan/')
  assert len(p.locator('.bars span').all())==24
  p.fill('#peak','30')
  assert 'Peak demand' in p.inner_text('#out')
  go('AccessDesk/')
  for idx,answer in enumerate(['Remove','Keep','Escalate','Remove','Keep']):
   p.locator('select').nth(idx).select_option(answer)
  p.click('#check')
  assert '5 / 5' in p.inner_text('#score')
  go('FinLink/')
  p.get_by_role('button',name='Goals').click()
  assert p.get_attribute('#phone','src')=='goals.png'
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
  go("CyberShield/")
  p.wait_for_selector('.alerts .title',timeout=15000)
  assert p.inner_text('.metric:nth-child(2) strong')=='16'
  p.locator('.alerts .title').first.click()
  assert p.locator('.evidence>div').count()==6
  p.select_option('dialog select','Resolved')
  p.fill('dialog textarea','Confirmed lab activity with owner')
  p.click('dialog form .primary')
  p.wait_for_selector('dialog',state='detached')
  p.reload()
  assert p.inner_text('.metric:nth-child(2) strong')=='15'
  p.locator('.alerts .title').first.click()
  assert 'Confirmed lab activity' in p.inner_text('dialog')
  with p.expect_download(timeout=15000) as report:
   p.click('dialog .wide')
  assert report.value.path().read_bytes().startswith(b'%PDF')
  p.keyboard.press('Escape')
  p.click('[aria-label="Reset exercise"]')
  p.click('dialog .primary')
  p.wait_for_selector('dialog',state='detached')
  assert p.inner_text('.metric:nth-child(2) strong')=='16'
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
