// ==UserScript==
// @name RAINY BOOST Монгол
// @version 0.5.0
// @match https://www.facebook.com/*
// @match https://facebook.com/*
// @match https://m.facebook.com/*
// @match https://business.facebook.com/*
// @match https://adsmanager.facebook.com/*
// @grant none
// @noframes
// @run-at document-idle
// ==/UserScript==
(function(){
'use strict'
function isFacebook(u) {
  return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
    ['facebook.com','m.facebook.com','www.facebook.com','business.facebook.com','adsmanager.facebook.com'].includes(u.hostname)
}
function isPost(u) {
  return isFacebook(u) && ['facebook.com','m.facebook.com','www.facebook.com'].includes(u.hostname) &&
    (/^\/[^/]+\/(posts|videos)\/[\w.-]+\/?$/.test(u.pathname) ||
     /^\/reel\/\d+\/?$/.test(u.pathname) ||
     (['/permalink.php','/story.php'].includes(u.pathname) && !!u.searchParams.get('story_fbid')))
}
// Injected into the active tab in Chrome's isolated world. Never submit a form.
async function boostAction(mode, d, expected) {
  const visible = node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible' &&
    !node.closest('[hidden],[inert],[aria-hidden=true]')
  const all = (root, selector) => [...root.querySelectorAll(selector)].filter(visible)
  const norm = x => (x || '').trim().replace(/\s+/g,' ').toLowerCase()
  const label = x => norm(x.getAttribute('aria-label') ||
    (x.getAttribute('aria-labelledby') || '').split(' ').map(id => document.getElementById(id)?.innerText).join(' ').trim() ||
    x.labels?.[0]?.innerText || x.innerText)
  const one = list => list.length === 1 ? list[0] : null
  const pause = ms => new Promise(resolve => setTimeout(resolve,ms))
  if (location.href !== expected) return 'Таб өөрчлөгдсөн байна.'
  if (mode === 'report') {
    const lines = document.body.innerText.split('\n').map(x=>x.trim())
    const rows = []
    lines.forEach((s,i) => {
      if (/^(reach|impressions|results|amount spent|link clicks|хүрэлт|үр дүн|зарцуулсан дүн)$/i.test(s) &&
          /^[₮$\d][\d.,₮$\s]*(?:USD|MNT|K|M)?$/i.test(lines[i+1] || '')) rows.push(s+' — '+lines[i+1])
    })
    return rows.slice(0,10).join('\n') || 'Үзүүлэлт олдсонгүй. Facebook дээр зарын үр дүнг нээнэ үү.'
  }
  const dialogs = all(document,'[role=dialog],dialog[open]')
  if (mode === 'start') {
    const b = one(all(document,'[role=article] button, [role=article] [role=button], article button, article [role=button]')
      .filter(x => ['boost post','пост сурталчлах','нийтлэл сурталчлах'].includes(label(x))))
    if (!b || dialogs.length || b.closest('form') || b.matches(':disabled,[aria-disabled=true]'))
      return 'Постын ганц тодорхой товч олдсонгүй. Boost Post-г өөрөө нээнэ үү.'
    b.click()
    return 'Маягт нээгдсэн эсэхийг шалгаад 2-р алхмыг хийнэ үү.'
  }
  if (mode !== 'fill' || (d.kind && !['total','daily'].includes(d.kind))) return
  const valid = (s,a,b) => /^\d+$/.test(s) && +s>=a && +s<=b
  if (!['USD','MNT'].includes(d.currency) || !valid(d.budget,1,10000000) || !valid(d.days,1,30) ||
      (d.min && !valid(d.min,18,65)) || (d.max && !valid(d.max,18,65)) ||
      (d.min && d.max && +d.min>+d.max)) return 'Төсөв, хоног, насны хүрээг шалгана уу.'
  const root = dialogs.length ? one(dialogs) : one(all(document,'main,[role=main]'))
  if (!root || !/boost post|boost a post|пост сурталчлах|нийтлэл сурталчлах/i.test(root.innerText))
    return 'Boost Post маягт танигдсангүй.'
  const daily=d.kind==='daily'
  const specs=[
    ['goal','Зорилго',/^(goal|objective|зорилго)$/,{
      messages:['get more messages','зурвас авах'],engage:['get more engagement','постын оролцоог нэмэх'],
      traffic:['get more website visitors','вэбсайтад зочлуулах'],calls:['get more calls','дуудлага авах'],leads:['get more leads','сонирхсон хүний мэдээлэл авах']}],
    ['cta','Постын товч',/^(call to action|button label|button|товч|товчны нэр)$/,{
      message:['send message','зурвас илгээх'],learn:['learn more','дэлгэрэнгүй'],shop:['shop now','худалдаж авах'],call:['call now','залгах'],book:['book now','захиалах']}],
    ['gender','Хүйс',/^(gender|хүйс)$/, {all:['all','all genders','бүгд'],women:['women','female','эмэгтэй'],men:['men','male','эрэгтэй']}],
    ['min','Доод нас',/^(minimum age|min age|доод нас)$/],
    ['max','Дээд нас',/^(maximum age|max age|дээд нас)$/],
    ['place','Байршил',/^(locations?|search locations|байршил|байршил хайх)$/],
    ['interest','Сонирхол',/^(interests?|search interests|сонирхол|сонирхол хайх)$/],
    ['headline','Гарчиг',/^(headline|гарчиг)$/],
    ['destination','Очих холбоос',/^(website url|destination url|вэбсайтын холбоос)$/],
    ['language','Хэл',/^(language|languages|хэл)$/],
    ['radius','Радиус',/^(radius \(km\)|радиус \(км\))$/],
    ['placement','Суваг',/^(placement|placements|байршуулах суваг)$/,{
      auto:['automatic','automatic placements','автомат'],facebook:['facebook'],instagram:['instagram']}],
    ['days','Хоног',/^(days|duration in days|duration \(days\)|хоног|хугацаа \(хоног\))$/],
    ['budget',daily?'Өдрийн төсөв':'Нийт төсөв',daily?
      /^(daily budget|өдрийн төсөв)( ?\(?(usd|mnt|₮)\)?)?$/:
      /^(total budget|нийт төсөв)( ?\(?(usd|mnt|₮)\)?)?$/]
  ].filter(([key])=>d[key])
  const find=re=>one(all(root,'input,select').filter(x=>
    (x.tagName==='SELECT'||['number','text','search','tel','url'].includes(x.type)) &&
    !x.disabled&&!x.readOnly&&re.test(label(x))))
  function currencyOK(x){
    const context=label(x)+' '+(x.parentElement?.innerText||'')+' '+(x.getAttribute('aria-describedby')||'').split(' ').map(id=>document.getElementById(id)?.innerText||'').join(' ')
    const units=new Set((context.toUpperCase().match(/\b(?:USD|MNT|AUD|CAD|EUR|GBP|CNY|JPY|HKD|SGD|NZD)\b|₮/g)||[]).map(s=>s==='₮'?'MNT':s))
    return units.size===1 && units.has(d.currency)
  }
  const abort='Маягт өөрчлөгдлөө. Бөглөлт зогссон тул бүх талбарыг гараар шалгана уу.'
  const intact=()=>location.href===expected && root.isConnected && visible(root)
  const budget=()=>find(specs.at(-1)[2])
  const blockers=[]
  for(const [k,name,re] of specs){
    if(!find(re))blockers.push(name+' олдсонгүй.')
  }
  if(budget()&&!currencyOK(budget()))blockers.push('Төсвийн валют таарахгүй байна.')
  if(!budget()||!currencyOK(budget())||!find(specs.at(-2)[2])){
    return blockers.join('\n')+'\nӨөрчлөлт хийгээгүй.'
  }
  const failed=new Map(),values=new Map()
  for(const [k,name,re,choices] of specs){
    if(!intact())return abort
    const x=find(re)
    if(k==='radius'&&failed.has('place')){failed.set(k,'Радиус — байршлыг шалгана уу');continue}
    if(!x){failed.set(k,name+' — талбар олдсонгүй');continue}
    if(k==='budget'&&(!currencyOK(x)||failed.has('days'))){
      failed.set(k,name+' — валют эсвэл хугацааг шалгана уу');continue
    }
    const suggest=['place','interest'].includes(k)
    const select=x.tagName==='SELECT'
    let value=d[k]
    if(select){
      const names=choices?.[value]||[norm(value)]
      const opt=one([...x.options].filter(o=>!o.disabled&&names.includes(norm(o.text))))
      if(!opt){failed.set(k,name+' — сонголт таараагүй');continue}
      value=opt.value
    }else if(choices || (suggest && !x.hasAttribute('aria-controls'))){
      failed.set(k,name+' — гараар сонгоно уу');continue
    }
    const proto=select?HTMLSelectElement.prototype:HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto,'value').set.call(x,value)
    x.dispatchEvent(new Event('input',{bubbles:true}))
    x.dispatchEvent(new Event('change',{bubbles:true}))
    await pause(suggest?650:180)
    if(!intact())return abort
    if(suggest&&!select){
      const box=document.getElementById(x.getAttribute('aria-controls'))
      const option=box&&one(all(box,'[role=option]').filter(o=>label(o)===norm(value)))
      if(!option||option.closest('button,a')||option.querySelector('button,a')){
        failed.set(k,name+' — санал болгосон нэрээс сонгоно уу');continue
      }
      option.click()
      await pause(300)
    }
    values.set(k,{value,chip:suggest&&!select})
  }
  await pause(300)
  if(!intact())return abort
  const done=[]
  for(const [k,name,re] of specs){
    if(failed.has(k))continue
    const x=find(re), {value,chip}=values.get(k)
    const ok=chip?root.innerText.split('\n').some(s=>norm(s)===norm(value)):
      x&&x.value===value&&x.validity.valid&&(k!=='budget'||currencyOK(x))
    if(ok)done.push(name)
    else failed.set(k,name+' — утга баталгаажаагүй')
  }
  if(!failed.size)return 'Бүх талбар бөглөгдлөө. Нийтлээгүй.\n'+done.join(' · ')
  return 'Нийтлээгүй. Гараар шалгах хэсэг\n'+[...failed.values()].join('\n')+
    (done.length?'\nБөглөсөн — '+done.join(', '):'')
}
function decodePlan(raw){
  if(raw.length>8000)throw Error()
  const plan=JSON.parse(raw)
  if(plan.rainy!==3||!plan.data||typeof plan.url!=='string'||(plan.url&&!isPost(new URL(plan.url))))throw Error()
  const d=plan.data
  for(const k of 'place interest budget days min max currency kind goal gender cta'.split(' ')){
    if(typeof d[k]!=='string'||d[k].length>80||/[\x00-\x1f]/.test(d[k]))throw Error()
  }
  for(const [key,list] of Object.entries({currency:['MNT','USD'],kind:['daily','total'],gender:['','women','men','all'],goal:['','messages','calls','leads','engage','traffic'],cta:['','message','shop','book','call','learn']}))if(!list.includes(d[key]))throw Error()
  if(plan.when!==undefined&&(typeof plan.when!=='string'||(plan.when&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(plan.when))))throw Error()
  for(const [k,len] of Object.entries({destination:500,headline:40,radius:2,language:50,placement:12})){
    if(d[k]!=null&&(typeof d[k]!=='string'||d[k].length>len||/[\x00-\x1f]/.test(d[k])))throw Error()
  }
  if(d.destination){
    const u=new URL(d.destination)
    if(u.protocol!=='https:'||u.username||u.password)throw Error()
  }
  if(d.placement&&!['auto','facebook','instagram'].includes(d.placement))throw Error()
  if(d.radius&&(!/^\d+$/.test(d.radius)||!d.place||+d.radius<1||+d.radius>80))throw Error()
  return plan
}
// One-shot authorization is held only in the currently open Facebook document.
function openScheduler(prefill='',bound=null){
  if(window!==top || location.protocol!=='https:' || !/^(?:(?:www|m|business|adsmanager)\.)?facebook\.com$/.test(location.hostname))return
  if(document.getElementById('rb-schedule-panel'))return
  const host=document.createElement('div')
  host.id='rb-schedule-panel'
  host.style.cssText='position:fixed;left:10px;bottom:12px;z-index:2147483647'
  const shadow=host.attachShadow({mode:'closed'})
  shadow.innerHTML=`<style>
  *{box-sizing:border-box;font:14px/1.45 system-ui}section{width:min(372px,94vw);max-height:85vh;overflow:auto;padding:17px;background:#fff;color:#182446;border:1px solid #cbd4ef;border-radius:18px;box-shadow:0 12px 50px #11265838}
  strong{font-weight:800;color:#304bd1}button,input{padding:10px;border-radius:10px;border:1px solid #ccd7f4;background:white;color:#22325a}
  button{cursor:pointer;font-weight:bold}input{width:100%;margin:5px 0 10px}#arm{background:#314bd7;color:white;width:100%}#stop{color:#b32130;margin-top:8px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#eef3ff;padding:10px;border-radius:10px}p{font-size:13px}button:disabled{opacity:.45}</style>
  <section><strong>RAINY BOOST · Нэг удаагийн хуваарь</strong>
  <pre id="summary"></pre>
  <div id="editor"><p>Эхлээд Facebook дээр зарын эцсийн маягтаа бэлтгэнэ үү. Өдрийн төсөвтэй зар дэмжихгүй.</p>
  <button id="scan">Маягт шалгах</button>
  <div id="approval" hidden><p>Цаг нь захиалга илгээх мөч. Facebook-ийн хяналт дууссаны дараа зар гарна. Хөтөч, табаа нээлттэй, төхөөрөмжөө сэрүүн байлгана уу.</p>
  <label>Илгээх цаг · Улаанбаатар (UTC+8)<input type="datetime-local" id="when"></label>
  <label>Дээрх нийт төлөх дүнг тоогоор давтан оруулна уу<input type="text" inputmode="decimal" id="amount"></label>
  <button id="arm">Төлбөртэй захиалгыг товлосон цагт илгээхийг зөвшөөрөх</button></div></div>
  <p id="state" role="status"></p><button id="stop">Хаах</button></section>`
  document.body.append(host)
  const $=id=>shadow.getElementById(id)
  const norm=x=>(x||'').replace(/\s+/g,' ').trim()
  const visible=x=>x.getClientRects().length&&getComputedStyle(x).visibility==='visible'&&!x.closest('[hidden],[aria-hidden=true],[inert]')
  const all=(r,s)=>[...r.querySelectorAll(s)].filter(visible)
  const one=(xs,error)=>{if(xs.length!==1)throw Error(error);return xs[0]}
  function snapshot(){
    const dialogs=all(document,'dialog[open],[role=dialog]')
    const root=one(dialogs.length?dialogs:all(document,'main,[role=main]'),'Зарын ганц маягт нээнэ үү.')
    const text=root.innerText.trim()
    if(!/boost (?:a )?post|пост сурталчлах|нийтлэл сурталчлах/i.test(text)||/daily budget|өдрийн төсөв|run continuously|тасралтгүй/i.test(text))throw Error('Зөвхөн нийт төсөвтэй Boost Post маягт сонгоно уу.')
    const btn=one(all(root,'button,[role=button]').filter(b=>/^(boost post now|boost now|boost post|одоо сурталчлах|пост сурталчлах)$/i.test(norm(b.innerText||b.getAttribute('aria-label')))&&!b.closest('article,[role=article]')),'Захиалга илгээх ганц товч олдсонгүй.')
    if(btn.matches(':disabled,[aria-disabled=true]')||btn.closest('[aria-busy=true]'))throw Error('Илгээх товч идэвхгүй.')
    const lines=text.split(/\n/).map(norm).filter(Boolean)
    function field(re,err){
      const found=[]
      lines.forEach((line,i)=>{const m=line.match(re);if(m)found.push(m[1]||lines[i+1]||'')})
      return one(found,err)
    }
    const account=field(/^(?:ad account(?: id)?|зарын данс|сурталчилгааны данс)(?:\s*[:：]\s*(.+))?$/i,'Зарын данс харагдахгүй байна.')
    if(!/\d{5,}/.test(account))throw Error('Зарын дансны дугаар шаардлагатай.')
    const postIDs=new Set()
    function id(h){
      const u=new URL(h,location.href)
      if(!/^https:\/\/(?:(?:www|m|business)\.)?facebook\.com\//.test(u.href))return
      const v=u.pathname.match(/\/(?:posts|videos|reel)\/([\w.-]+)/)?.[1]||u.searchParams.get('story_fbid')||u.searchParams.get('post_id')
      if(v&&/^[\w.-]+$/.test(v))postIDs.add(v)
    }
    id(location.href)
    all(root,'a[href]').forEach(a=>id(a.href))
    const post=one([...postIDs],'Нэг постын дугаар эсвэл холбоос харагдах ёстой.')
    const budget=field(/^(?:total budget|нийт төсөв)(?:\s*[:：]\s*(.+))?$/i,'Нийт төсвийн мөр танигдсангүй.')
    const total=field(/^(?:total amount|total due|total payment|total|нийт дүн|нийт төлөх дүн|нийт)(?:\s*[:：]\s*(.+))?$/i,'Эцсийн төлөх дүнг шалгаж чадсангүй.')
    function money(value){
      const m=value.match(/^(MNT|USD|₮|\$)?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*(MNT|USD|₮)?$/i)
      if(!m)throw Error('Мөнгөн дүнг таньсангүй.')
      const units=[m[1],m[3]].filter(Boolean).map(x=>x.toUpperCase().replace('₮','MNT'))
      if(!units.length||units.join('')==='$'||new Set(units.map(x=>x==='$'?'USD':x)).size!==1)throw Error('MNT эсвэл USD валют тодорхойгүй байна.')
      const n=Number(m[2].replaceAll(',',''))
      if(!(n>0&&n<=10000000))throw Error('Дүнг шалгана уу.')
      return [n,units.at(-1)]
    }
    const [amount,currency]=money(total),[base,unit]=money(budget)
    if(currency!==unit||amount<base)throw Error('Төсөв болон эцсийн дүн зөрж байна.')
    if(bound){
      if(bound.kind!=='total'||unit!==bound.currency||base!==Number(bound.budget)||post!==bound.post)throw Error('Төлөвлөгөөний пост, нийт төсөв эсвэл валют зөрлөө.')
    }
    const summary=['Meta · Пост '+post,account,'Нийт төсөв '+budget,'Нийт төлөх '+total].join('\n')
    const fields=all(root,'input,textarea,select,[aria-checked],[aria-selected],[aria-pressed]').map(x=>[x.value,x.checked,x.ariaChecked,x.ariaSelected,x.ariaPressed])
    return {btn,root,summary,amount,key:JSON.stringify([location.href,summary,text,fields,all(root,'a[href]').map(a=>a.href)])}
  }
  let initial,timer,when,armed=false,finished=false
  const status=s=>$('state').textContent=s
  function finish(msg){
    clearInterval(timer);armed=false;finished=true
    $('editor').hidden=true;$('stop').textContent='Хаах';status(msg)
  }
  function verify(){
    const check=snapshot()
    if(!host.isConnected||check.btn!==initial.btn||check.root!==initial.root||check.key!==initial.key)throw Error('Маягт өөрчлөгдсөн тул илгээгээгүй.')
  }
  function scan(){
    $('approval').hidden=true;$('amount').value='';initial=null
    try{
      initial=snapshot();$('summary').textContent=initial.summary
      $('approval').hidden=false;status('')
    }catch(e){$('summary').textContent=e.message;status('Хуваарь идэвхгүй.')}
  }
  const localStamp=ms=>new Date(ms+28800000).toISOString().slice(0,16)
  $('when').value=prefill||localStamp(Date.now()+360000)
  $('scan').onclick=scan
  $('stop').onclick=e=>{
    if(!e.isTrusted)return
    if(armed){finish('Цуцалсан. Захиалга илгээгээгүй.');return}
    host.remove()
  }
  function tick(){
    if(!armed)return
    const left=when-Date.now()
    try{
      if(left < -30000)throw Error('Товлосон цагаас 30 секунд өнгөрсөн тул илгээгээгүй.')
      if(left>0){status('Хүлээж байна · '+Math.ceil(left/1000)+' сек');return}
      verify()
      finish('Нэг удаа дарах хүсэлт өгсөн. Илгээгдсэн эсэхийг Facebook дээр шалгана уу. Дахин оролдохгүй.')
      initial.btn.click()
    }catch(e){finish(e.message)}
  }
  $('arm').onclick=e=>{
    if(!e.isTrusted||armed||finished||!initial)return
    when=Date.parse($('when').value+':00+08:00')
    if(!Number.isFinite(when)||when<Date.now()+10000)return status('Ирээдүйн цаг сонгоно уу. Дор хаяж 10 секунд үлдсэн байх ёстой.')
    if(!/^\d+(?:\.\d{1,2})?$/.test($('amount').value)||Number($('amount').value)!==initial.amount)return status('Эцсийн төлөх дүн таарахгүй байна.')
    try{verify()}catch(e){return finish(e.message)}
    armed=true;$('editor').hidden=true;$('stop').textContent='Хуваарь цуцлах'
    $('summary').textContent+='\n'+localStamp(when).replace('T',' ')+' · УБ'
    timer=setInterval(tick,1000);tick()
  }
  document.addEventListener('click',e=>{
    if(armed&&e.composedPath().includes(initial.btn))finish('Гараар товч дарсан тул хуваарийг цуцаллаа.')
  },true)
  window.addEventListener('pagehide',()=>{if(armed)finish('Хуудас хаагдсан тул цуцаллаа.')},{once:true})
  scan()
}
if(!isFacebook(new URL(location.href))||window!==top)return
const host=document.createElement('div')
host.style.cssText='position:fixed;bottom:14px;right:10px;z-index:2147483646'
const shadow=host.attachShadow({mode:'closed'})
shadow.innerHTML=`<style>
*{box-sizing:border-box;font:14px/1.45 system-ui}
button{border:none;background:#334fe5;color:white;border-radius:13px;padding:12px;cursor:pointer}
#panel{background:white;color:#192748;padding:15px;border:1px solid #ccd6f2;box-shadow:0 5px 30px #11285635;border-radius:16px;width:min(340px,92vw);max-height:78vh;overflow:auto}
textarea{width:100%;margin:10px 0;font-size:16px}pre{white-space:pre-wrap;overflow-wrap:anywhere}
button:disabled{opacity:.5}#close{float:right}button{margin:3px}
</style><button id="show">RAINY BOOST</button><div id="panel" hidden>
<button id="close">Хаах</button><strong>RAINY BOOST</strong><br>
<button id="start">Постын маягт нээх</button>
<textarea id="data" placeholder="Вэбээс хуулсан тохиргоогоо энд оруулна уу"></textarea>
<pre id="info"></pre><label><input id="agree" type="checkbox"> Пост, данс, төсвөө шалгасан</label><br>
<button id="fill" disabled>Бөглөх</button><button id="report">Үр дүн</button><pre id="msg"></pre><button id="schedule">Төлбөртэй зар товлох</button></div>`
document.body.append(host)
const $=id=>shadow.getElementById(id)
$('show').onclick=()=>{$('panel').hidden=false;$('show').hidden=true}
$('close').onclick=()=>{$('panel').hidden=true;$('show').hidden=false}
$('schedule').onclick=()=>{let bound=null
 if(plan?.url){
   const u=new URL(plan.url)
   bound={...plan.data,post:u.searchParams.get('story_fbid')||u.pathname.split('/').filter(Boolean).at(-1)}
 }
 openScheduler(plan?.when||'',bound);$('close').click()}
let plan=null
$('data').oninput=()=>{
  plan=null;$('agree').checked=false;$('fill').disabled=true;$('msg').textContent=''
  try{
    const next=decodePlan($('data').value),d=next.data
    const words={men:'Эрэгтэй',women:'Эмэгтэй',all:'Бүгд',messages:'Зурвас',calls:'Дуудлага',traffic:'Вэб',leads:'Хүсэлт',engage:'Оролцоо',message:'Зурвас илгээх',shop:'Худалдаж авах',learn:'Дэлгэрэнгүй',call:'Залгах',book:'Захиалах'}
    $('info').textContent=[next.url,d.headline,d.destination,d.language,d.radius?d.radius+' км':'',d.placement,words[d.goal],words[d.cta],d.place,words[d.gender],d.min||d.max?(d.min||'…')+'–'+(d.max||'…'):'',d.interest,d.days+' хоног',(d.kind==='daily'?'Өдөрт ':'Нийт ')+d.budget+' '+d.currency].filter(Boolean).join('\n')
    plan=next
  }catch{$('info').textContent='Тохиргоо танигдсангүй.'}
}
$('agree').onchange=()=>{$('fill').disabled=!plan||!$('agree').checked}
for(const mode of ['start','fill','report'])$(mode).onclick=async()=>{
  if(mode==='fill'&&(!plan||!$('agree').checked))return
  const u=new URL(location.href)
  if(mode==='start'&&!isPost(u))return $('msg').textContent='Эхлээд постын шууд холбоосыг нээнэ үү.'
  if(mode!=='report'&&plan?.url&&isPost(u)){
    const a=new URL(plan.url)
    if(a.pathname!==u.pathname||['id','story_fbid'].some(k=>a.searchParams.get(k)!==u.searchParams.get(k)))return $('msg').textContent='Постын холбоос зөрж байна.'
  }
  $('msg').textContent='Шалгаж байна…'
  for(const el of shadow.querySelectorAll('button,input,textarea'))el.disabled=true
  try{$('msg').textContent=await boostAction(mode,plan?.data,u.href)}
  catch{$('msg').textContent='Маягтаа дахин шалгана уу.'}
  finally{
    for(const el of shadow.querySelectorAll('button,input,textarea'))el.disabled=false
    $('agree').checked=false;$('fill').disabled=true
  }
}

})();