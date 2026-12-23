"""Run on a private, always-on desktop. Login and paid approvals happen in the browser."""
import json,os,re,sys,time
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
from datetime import datetime,timezone,timedelta
from playwright.sync_api import sync_playwright,Error
ROOT=Path(__file__).resolve().parent
UB=timezone(timedelta(hours=8))
def check(ok,message):
    if not ok: raise ValueError(message)
def postid(url):
    u=urlsplit(url)
    check(u.scheme=='https' and u.netloc in ('www.facebook.com','facebook.com','m.facebook.com'),'Facebook холбоос шалгана уу.')
    m=re.fullmatch(r'/(?:[^/]+/(?:posts|videos)|reel)/([\w.-]+)/?',u.path)
    if m:return m[1]
    if u.path in ('/story.php','/permalink.php'):
        val=parse_qs(u.query).get('story_fbid',[''])[0]
        if val.isdigit():return val
    raise ValueError('Постын шууд холбоос шаардлагатай.')
def validate(c):
    check(c['version']==5 and c['currency'] in ('USD','MNT') and type(c['cap']) is int and c['cap']>0,'Багцын валют, хязгаарыг шалгана уу.')
    check(isinstance(c['ads'],list) and 1<=len(c['ads'])<=50,'Зарын тоо буруу.')
    seen=set()
    total=0
    for a in c['ads']:
        k=postid(a['url'])
        check(k not in seen,'Пост давхардсан.')
        seen.add(k)
        d=a['data']
        check(d['currency']==c['currency'] and d['kind'] in ('daily','total'),'Валют эсвэл төрөл зөрлөө.')
        check(all(isinstance(d[x],str) and d[x].isascii() and d[x].isdigit() for x in ('budget','days')),'Дүн буруу.')
        check(1<=int(d['days'])<=30 and 0<int(d['budget'])<=10000000,'Дүн эсвэл хоног буруу.')
        total+=int(d['budget'])*(int(d['days']) if d['kind']=='daily' else 1)
        if a.get('when'):
            check(d['kind']=='total','Хуваарьт зар нийт төсөвтэй байна.')
            check(datetime.strptime(a['when'],'%Y-%m-%dT%H:%M').replace(tzinfo=UB)>datetime.now(UB),'Хуваарь өнгөрсөн.')
    check(total<=c['cap'],'Кампанит ажлын төсөв хэтэрсэн.')
    return total
def main(path):
    check(path.stat().st_size<500000,'Багц хэт том байна.')
    c=json.loads(path.read_text(encoding='utf-8-sig'))
    total=validate(c)
    print(len(c['ads']),'зар ·',total,c['currency'])
    profile=Path.home()/'.rainy-boost-profile'
    with sync_playwright() as pw:
        ctx=pw.chromium.launch_persistent_context(str(profile),headless=False,timezone_id='Asia/Ulaanbaatar',args=['--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        try:
            page=ctx.new_page()
            page.evaluate('() => {'+(ROOT/'actions.js').read_text()+'\n'+(ROOT/'bridge.js').read_text()+'\nwindow.checkPlan=decodePlan}')
            for a in c['ads']:page.evaluate('x=>!!window.checkPlan(x)',json.dumps(a,ensure_ascii=False))
            page.goto('https://www.facebook.com/',wait_until='domcontentloaded')
            input('Facebook-д өөрөө нэвтэрч, зөв хуудсаа сонгоод Enter дарна уу. ')
            source=(ROOT/'rainy.user.js').read_text()
            for i,a in enumerate(c['ads'],1):
                choice=input(f'{i}. {a["name"]} · Нээх бол Enter, алгасах бол 0, дуусгах бол q: ').strip()
                if choice=='q':break
                if choice=='0':
                    continue
                try:
                    t=ctx.new_page()
                    t.goto(a['url'],wait_until='domcontentloaded')
                    check(postid(t.url)==postid(a['url']),'Пост өөрчлөгдсөн.')
                    t.evaluate(source)
                    print('Маягтаа нээгээд тохиргоог шалгана. Автоматаар мөнгө зарцуулахгүй.')
                    input('Маягт нээлттэй болсон бол Enter дарна уу. ')
                    check(urlsplit(t.url).netloc in ('facebook.com','www.facebook.com','m.facebook.com','business.facebook.com','adsmanager.facebook.com') and t.url.startswith('https://'),'Facebook таб сонгоно уу.')
                    result=t.evaluate('(async a=>{'+(ROOT/'actions.js').read_text()+'\nreturn await boostAction("fill",a.data,location.href)})',a)
                    print(result)
                    if a.get('when') and result and result.startswith('Бүх талбар'):
                        t.evaluate('(a=>{'+(ROOT/'schedule.js').read_text()+'\nopenScheduler(a.when,a.bound)})',{'when':a['when'],'bound':{**a['data'],'post':postid(a['url'])}})
                        print('Тухайн таб дээрх цаг, данс, эцсийн дүнг шалгаж зөвшөөрнө үү.')
                    elif not (result or '').startswith('Бүх талбар'):
                        print('Дутуу талбарыг гараар тохируулна уу. Хуваарийг идэвхжүүлээгүй.')
                except (Error,ValueError) as exc:
                    print('Зогссон.',str(exc)[:160])
            print('Ажиллаж байна. Цонх хаах, төхөөрөмж унтраахад хуваарь хүчингүй болно.')
            while ctx.pages:ctx.pages[0].wait_for_timeout(1000)
        finally:ctx.close()
if __name__=='__main__':
    try:main(Path(sys.argv[1] if len(sys.argv)>1 else input('JSON багцын зам: ').strip().strip('"')))
    except (ValueError,OSError,KeyError,TypeError,Error) as e:sys.exit(str(e)[:250])
