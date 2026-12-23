import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    t=b.new_page(viewport={'width':464,'height':600})
    errors=[]
    t.on('pageerror',lambda err: errors.append(str(err)))
    t.add_init_script("""const saved={}; const db={get:async()=>saved,set:async v=>Object.assign(saved,v)};
    window.chrome=window.chrome||{};chrome.storage={local:db,session:db};chrome.tabs={query:async()=>[{url:'https://www.facebook.com/Rainy/posts/12345'}]}""")
    t.goto(Path('browser-boost/index.html').resolve().as_uri())
    def shot(i):
        print(i,t.evaluate('[document.body.scrollWidth,document.body.scrollHeight]'))
        t.screenshot(path='/tmp/page%d.png'%i,full_page=True)
    shot(1)
    t.select_option('#goal','messages')
    t.select_option('#cta','message')
    t.click('#next')
    t.click('[data-value=Ulaanbaatar]')
    t.fill('#min','50')
    t.fill('#max','40')
    t.click('#next')
    assert t.is_visible('#min') and t.is_visible('output')
    t.fill('#min','21')
    t.select_option('#gender','women')
    shot(2)
    t.click('#next')
    t.click('[data-value="30000"]')
    t.select_option('#currency','USD')
    assert not t.input_value('#budget')
    t.select_option('#currency','MNT')
    t.select_option('#kind','daily')
    t.click('[data-value="10000"]')
    t.click('[data-for=days] button:text-is("7")')
    assert t.inner_text('#total')=='70,000 ₮'
    shot(3)
    t.click('#next')
    assert t.is_disabled('#next')
    shot(4)
    t.click('#save')
    t.click('#reset')
    t.click('#load')
    assert t.input_value('#goal')=='messages'
    assert not errors,errors
    print('UI checks passed')
