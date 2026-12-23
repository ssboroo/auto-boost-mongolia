// ==UserScript==
// @name RAINY BOOST Монгол
// @version 0.3.0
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
    ['days','Хоног',/^(days|duration in days|duration \(days\)|хоног|хугацаа \(хоног\))$/],
    ['budget',daily?'Өдрийн төсөв':'Нийт төсөв',daily?
      /^(daily budget|өдрийн төсөв)( ?\(?(usd|mnt|₮)\)?)?$/:
      /^(total budget|нийт төсөв)( ?\(?(usd|mnt|₮)\)?)?$/]
  ].filter(([key])=>d[key])
  const find=re=>one(all(root,'input,select').filter(x=>
    (x.tagName==='SELECT'||['number','text','search','tel'].includes(x.type)) &&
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
  return plan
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
<button id="fill" disabled>Бөглөх</button><button id="report">Үр дүн</button><pre id="msg"></pre>Нийтлэх товчийг та өөрөө дарна.</div>`
document.body.append(host)
const $=id=>shadow.getElementById(id)
$('show').onclick=()=>{$('panel').hidden=false;$('show').hidden=true}
$('close').onclick=()=>{$('panel').hidden=true;$('show').hidden=false}
let plan=null
$('data').oninput=()=>{
  plan=null;$('agree').checked=false;$('fill').disabled=true;$('msg').textContent=''
  try{
    const next=decodePlan($('data').value),d=next.data
    const words={men:'Эрэгтэй',women:'Эмэгтэй',all:'Бүгд',messages:'Зурвас',calls:'Дуудлага',traffic:'Вэб',leads:'Хүсэлт',engage:'Оролцоо',message:'Зурвас илгээх',shop:'Худалдаж авах',learn:'Дэлгэрэнгүй',call:'Залгах',book:'Захиалах'}
    $('info').textContent=[next.url,words[d.goal],words[d.cta],d.place,words[d.gender],d.min||d.max?(d.min||'…')+'–'+(d.max||'…'):'',d.interest,d.days+' хоног',(d.kind==='daily'?'Өдөрт ':'Нийт ')+d.budget+' '+d.currency].filter(Boolean).join('\n')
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
