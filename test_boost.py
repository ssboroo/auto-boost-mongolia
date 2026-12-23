from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    t=b.new_page()
    js=Path('browser-boost/actions.js').read_text()
    d=dict(budget='45000',currency='MNT',days='5',min='21',max='44',place='Ulaanbaatar')
    html="""<main>Boost Post
    <input aria-label="Days"><input aria-label="Minimum age"><input aria-label="Maximum age">
    <input aria-label="Locations" aria-controls="cities">
    <div id="cities"><div role="option" onclick="this.parentNode.remove();document.querySelector('main').append('Ulaanbaatar')">Ulaanbaatar</div></div>
    <div><input aria-label="Total budget"> MNT</div>
    <button onclick="window.paid=true">Boost post now</button><br>
    </main>"""
    def run(h,mode='fill',**kw):
        t.set_content(h)
        t.add_script_tag(content=js)
        result=t.evaluate('([m,d])=>boostAction(m,d,location.href)',[mode,{**d,**kw}])
        assert not t.evaluate('!!window.paid')
        return result
    result=run(html)
    assert 'Нийтлээгүй' in result,result
    assert t.locator('input').last.input_value()=='45000'
    for h in [html.replace('MNT','USD'),html.replace('Total budget','Daily budget'),html.replace('MNT',''),html+'<main>Boost Post</main>',html.replace('Days','Date')]:
        assert 'Нийтлээгүй' not in run(h)
        assert not t.locator('input').first.input_value()
    assert 'насны' in run(html,min='60')
    btn='<article><button onclick="window.opened=true">Boost post</button></article>'
    run(btn+btn,'start')
    assert not t.evaluate('!!window.opened')
    run(btn,'start')
    assert t.evaluate('window.opened')
    assert '123' in run('<p>Reach<br>123</p>','report')
    assert t.evaluate("isPost(new URL('https://www.facebook.com/my/posts/123')) && !isPost(new URL('https://facebook.com.evil.test/my/posts/123'))")
    print('11 checks passed')
    b.close()
