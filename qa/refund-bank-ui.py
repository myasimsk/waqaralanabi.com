from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import mimetypes
from shutil import which
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=which('google-chrome') or which('chromium'),args=['--no-sandbox'])
 for width in (390,1440):
  for theme in ('light','dark'):
   ctx=b.new_context(viewport={'width':width,'height':900},has_touch=width==390)
   page=ctx.new_page();page.set_default_timeout(7000)
   page.add_init_script('localStorage.setItem("wa-theme","'+theme+'")')
   claim=dict(id="11111111-1111-4111-8111-111111111111",kind="refund",status="received",bank_required=True,bank_suffix=None,items=[],replacement_items=[],inspection_passed=True,refund_authorized_at="2026-12-01",refund_minor="650000",order_number="WAT-SYNTHETIC")
   item=dict(id='item1',name='Synthetic tee',quantity=1,remainingQuantity=1,remainingMinor='10000')
   eligible=dict(id='order1',order_number='WAT-REWARD',delivered_at='2026-12-01',items=[item])
   def route(r):
    path=urlsplit(r.request.url).path
    if path.startswith('/api/'):
     data={'/api/account/profile':{'customer':{'fullName':'Synthetic Customer'}},'/api/checkout/config':{'previewOrdersEnabled':True},'/api/admin/me':{'admin':{'role':'owner','email':'owner@example.test'}},'/api/account/returns':{'orders':[eligible],'requests':[claim],'circleRefundAvailable':True,'refundRewardBasisPoints':500 if theme=='light' else 0},'/api/admin/returns':{'requests':[claim]}}.get(path,{})
     if path.endswith('/bank-details'):
      if r.request.method=='PUT':claim['bank_suffix']='4567'
      data={'bank':'Example Bank','holder':'Test Holder','account':'000001234567','revision':'synthetic'}
     r.fulfill(json=data);return
    f=root/(path.strip('/') or 'index.html')
    if urlsplit(r.request.url).netloc!='wa.test':r.abort();return
    if f.is_file() and f.parent==root:r.fulfill(path=str(f),content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
    else:r.abort()
   page.route('**/*',route)
   page.goto('https://wa.test/?store=pk')
   page.locator('.wa-account-trigger:visible,.wa-mobile-account:visible').first.click()
   page.locator('[data-tab=returns]').click()
   page.locator('[data-return-item]').select_option("1")
   method=page.locator('[name=refundMethod]')
   estimate=page.locator('#waReturnEstimate')
   method.select_option('circle_credit')
   assert ('promotional reward (5%)' in estimate.inner_text()) == (theme=='light')
   method.select_option('money')
   assert 'promotional reward' not in estimate.inner_text()
   page.get_by_text('Add bank details',exact=True).click()
   form=page.locator('[data-bank-form]')
   for key,val in dict(bank='Example Bank',holder='Test Holder',account='000001234567',confirmation='000001234567').items():form.locator('[name='+key+']').fill(val)
   assert form.evaluate('(f)=>f.scrollWidth<=f.clientWidth+1')
   form.get_by_role('button').click()
   page.get_by_text('Confirmed · account ending 4567').wait_for()
   page.goto('https://wa.test/admin.html')
   if width==390:page.get_by_label('Workspace',exact=True).select_option('returns')
   else:page.locator('.side-nav [data-view=returns]').click()
   review=page.get_by_role('button',name='Review bank details');review.click()
   page.get_by_text('Example Bank · Test Holder · 000001234567').wait_for()
   page.get_by_role('button',name='Hide bank details').click()
   assert not page.get_by_text('Example Bank · Test Holder · 000001234567').count()
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && document.documentElement.dataset.theme==="'+theme+'"')
   ctx.close();print(width,theme,'passed',flush=True)
