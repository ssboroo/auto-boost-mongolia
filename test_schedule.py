from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    js=Path('browser-boost/schedule.js').read_text().replace("mode:'closed'","mode:'open'")
    for case in ['success','manual','cancel','wrong','account','price','late','missing','daily','multiple','navigation']:
        t=browser.new_page()
        html="""<main>Boost Post<br>Ad account: Shop 12345678<br>Total budget: 10,000 MNT<br><span>Total amount: 11,000 MNT</span><br><button onclick="window.count++">Boost post now</button></main>"""
        if case=='missing':html=html.replace('12345678','')
        if case=='daily':html=html.replace('Total budget','Daily budget')
        if case=='multiple':html=html.replace('</main>','<button>Boost now</button></main>')
        t.route('**/*',lambda route: route.fulfill(content_type='text/html',body=html))
        t.goto('https://www.facebook.com/shop/posts/123')
        t.evaluate("window.count=0;window.ms=Date.parse('2027-01-01T00:00:00Z');Date.now=()=>window.ms;window.setInterval=fn=>{window.tick=fn;return 1}")
        t.add_script_tag(content=js)
        t.evaluate("openScheduler('2027-01-01T08:01')")
        if case in ['daily','missing','multiple']:
            assert not t.is_visible('#arm')
        else:
            assert t.is_visible('#arm'),t.locator('#summary').inner_text()
            t.fill('#amount','10000' if case=='wrong' else '11000')
            t.click('#arm')
            if case=='wrong':assert t.is_visible('#arm')
            else:
                assert not t.is_visible('#arm')
                if case=='manual':t.click('main button')
                if case=='cancel':t.click('#stop')
                if case=='account':t.evaluate("document.querySelector('main').childNodes[2].textContent='Ad account: Shop 7654321'")
                if case=='price':t.evaluate("document.querySelector('span').textContent='Total amount: 12,000 MNT'")
                if case=='navigation':t.evaluate("history.pushState(null,'','/other')")
                t.evaluate("window.ms+=%d;tick();tick()"% (95000 if case=='late' else 60000))
        assert t.evaluate('window.count')==int(case in ['success','manual']),case
        t.close()
    print('11 schedule checks passed')
    browser.close()
