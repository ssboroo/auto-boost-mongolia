from runner.runner import validate,ROOT
from copy import deepcopy
from playwright.sync_api import sync_playwright
import os,json
d=dict(budget="35000",currency="MNT",days="3",kind="total",min="",max="",gender="",cta="",goal="",place="",interest="",headline="Туршилт",destination="https://example.org",language="Монгол",placement="facebook",radius="")
a=dict(rainy=3,name="Туршилт",group="A",data=d,when="",url='https://www.facebook.com/shop/posts/123')
c=dict(version=5,cap=70001,currency="MNT",ads=[a,dict(a,url='https://www.facebook.com/shop/posts/124',data=dict(d,budget='35001'))])
assert validate(c)==70001
for case in ['cap','duplicate','external','expired','currency','amount','tooMany']:
    n=deepcopy(c)
    if case=='cap':n['cap']=70000
    if case=='duplicate':n['ads'][1]['url']=a['url']
    if case=='external':n['ads'][0]['url']='https://www.facebook.com.evil.com/shop/posts/123'
    if case=='expired':n['ads'][0]['when']='2020-01-01T03:00'
    if case=='currency':n['currency']='USD'
    if case=='amount':n['ads'][0]['data']['budget']='-1'
    if case=='tooMany':n['ads']*=26
    try:validate(n)
    except ValueError:continue
    raise AssertionError(case)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    t=b.new_page()
    t.evaluate('() => {'+(ROOT/'actions.js').read_text()+'\n'+(ROOT/'bridge.js').read_text()+'\nwindow.checkPlan=decodePlan}')
    assert t.evaluate('x=>!!window.checkPlan(x)',json.dumps(a))
    t.route('**/*',lambda route:route.fulfill(content_type='text/html',body="""<main>Boost Post
    <input aria-label="Headline"><input type="url" aria-label="Website URL"><input aria-label="Language">
    <select aria-label="Placement"><option>Default</option><option>Facebook</option></select>
    <input aria-label="Days"><div>MNT<input aria-label="Total budget"></div>
    <button onclick="window.paid=true">Boost now</button></main>"""))
    t.goto(a['url'])
    t.evaluate((ROOT/'rainy.user.js').read_text())
    res=t.evaluate('(async a=>{'+(ROOT/'actions.js').read_text()+'\nreturn await boostAction("fill",a.data,location.href)})',a)
    assert res.startswith('Бүх талбар'),res
    assert t.locator('input').first.input_value()=='Туршилт'
    assert t.locator('select').input_value()=='Facebook'
    assert not t.evaluate('!!window.paid')
    b.close()
print('Campaign and runner checks passed')
