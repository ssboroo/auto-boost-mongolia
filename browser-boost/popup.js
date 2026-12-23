const $ = id => document.getElementById(id)
const pages = [...document.querySelectorAll('section')]
const steps = [...document.querySelectorAll('nav button')]
const keys = 'goal cta place min max gender interest kind currency budget days headline destination language radius placement'.split(' ')
const draft = () => Object.fromEntries(keys.map(k=>[k,$(k).value.trim()]))
const title = key => $(key).selectedOptions[0].textContent
const output = document.querySelector('output')
let step=0, busy=false, current
function note(msg='',ok=false){
  output.hidden=!msg
  output.classList.toggle('ok',ok)
  output.textContent=msg
  if(msg) requestAnimationFrame(()=>window.scrollTo(0,document.body.scrollHeight))
}
function money(n){
  return (n>0 && Number.isFinite(n)) ? n.toLocaleString('en-US',{maximumFractionDigits:2})+($('currency').value==='USD'?' $':' ₮') : '—'
}
function totals(){
  const d=draft(), daily=d.kind==='daily'
  return {daily,total:money(daily?d.budget*d.days:+d.budget),avg:money(daily?+d.budget:d.budget/d.days)}
}
function refresh(){
  const {daily,total,avg}=totals()
  $('amountLabel').textContent=title('kind')
  $('totalLabel').textContent=daily?'Тооцоолсон нийт дүн':'Нийт төсөв'
  $('total').textContent=total
  $('avg').textContent=(daily?'Өдөрт ':'Өдрийн дундаж ')+avg
  const list=document.querySelector('[data-for=budget]')
  list.replaceChildren()
  for(const n of ($('currency').value==='USD'?[5,10,20,50]:[10000,30000,50000,100000])){
    const b=document.createElement('button')
    b.textContent=money(n); b.dataset.value=n; list.append(b)
  }
  document.querySelectorAll('.chips button').forEach(b=>b.classList.toggle('active',$(b.parentNode.dataset.for).value===(b.dataset.value||b.textContent)))
}
function review(){
  const d=draft(), {total,avg,daily}=totals()
  const rows=[['Зорилго',d.goal?title('goal'):'Хэвээр'],['Товч',title('cta')],['Байршил',d.place||'Хэвээр'],
    ['Нас, хүйс',[(d.min||d.max)?(d.min||'…')+'–'+(d.max||'…'):'',title('gender')].filter(Boolean).join(' · ')],
    ['Сонирхол',d.interest||'Хэвээр'],['Хугацаа',d.days+' хоног'],[daily?'Өдрийн төсөв':'Өдрийн дундаж',avg],
    [daily?'Нийт дүн ≈':'Нийт төсөв',total+' · '+d.currency]]
  for(const [key,name] of Object.entries({headline:'Гарчиг',destination:'Очих хаяг',language:'Хэл',radius:'Радиус · км',placement:'Суваг'})){
    if(d[key])rows.push([name,key==='placement'?title(key):d[key]])
  }
  $('summary').replaceChildren()
  for(const [key,value] of rows){
    const line=document.createElement('div'), b=document.createElement('b')
    line.className='item'; b.textContent=value; line.append(key,b); $('summary').append(line)
  }
}
function persist(){
  chrome.storage.session.set({boost2:{step,data:draft(),url:$('url').value}})
}
function go(n){
  note()
  step=n
  pages.forEach((p,i)=>p.hidden=n!==i)
  steps.forEach((b,i)=>b.setAttribute('aria-current',n===i?'step':'false'))
  $('confirm').checked=false
  $('back').hidden=n===0
  $('next').textContent=['Үзэгчдээ сонгох →','Төсөв тохируулах →','Тохиргоогоо хянах →','Facebook маягтад бөглөх'][n]
  $('next').disabled=n===3
  refresh()
  if(n===3) review()
  persist()
  window.scrollTo(0,0)
}
function valid(n){
  const d=draft()
  const int=(x,a,b)=>/^\d+$/.test(x)&&+x>=a&&+x<=b
  if(n>=1&&d.destination){
    try{const u=new URL(d.destination);if(u.protocol!=='https:'||u.username||u.password)throw Error()}
    catch{go(0);note('Очих хаягийг https:// гэж эхлүүлээрэй.');return false}
  }
  if(n>=2&&d.radius&&(!int(d.radius,1,80)||!d.place)){go(1);note('Байршил сонгож, радиусыг 1–80 км дотор тохируулна уу.');return false}
  if(n>=2 && ((d.min&&!int(d.min,18,65))||(d.max&&!int(d.max,18,65))||(d.min&&d.max&&+d.min>+d.max))){
    go(1);note('Насыг 18–65 дотор оруулна. Доод нас дээд наснаас их байж болохгүй.');return false
  }
  if(n>=3 && (!int(d.days,1,30)||!int(d.budget,1,10000000))){
    go(2);note('Дүнг 1–10,000,000 дотор бүхэл тоогоор, хугацааг 1–30 хоногоор оруулна уу.');return false
  }
  return true
}
steps.forEach((b,i)=>b.onclick=()=>{if(valid(i))go(i)})
$('back').onclick=()=>go(step-1)
$('next').onclick=()=>{
  if(step<3){if(valid(step+1))go(step+1)}
  else if($('confirm').checked&&valid(3))run('fill')
}
document.querySelectorAll('.chips').forEach(group=>group.onclick=e=>{
  if(e.target.tagName!=='BUTTON')return
  $(group.dataset.for).value=e.target.dataset.value||e.target.textContent
  refresh();persist();note()
})
document.oninput=e=>{
  if(e.target.id==='confirm'){$('next').disabled=!e.target.checked;return}
  if(['currency','kind'].includes(e.target.id))$('budget').value=''
  note();refresh();persist()
}
function apply(data){for(const k of keys)$(k).value=data[k]??({days:3,kind:'total',currency:'MNT'}[k]??'')}
$('save').onclick=async()=>{
  await chrome.storage.local.set({template:draft()})
  note('Тохиргооны загварыг энэ төхөөрөмжид хадгаллаа.',true)
}
$('load').onclick=$('restore').onclick=async()=>{
  const {template}=await chrome.storage.local.get('template')
  if(!template)return note('Хянах алхамд тохиргоогоо загвар болгон хадгалж болно.')
  apply(template);go(0);note('Загварыг ачааллаа. Пост болон дансаа дахин шалгаарай.',true)
}
$('reset').onclick=()=>{chrome.storage.session.set({suggested:''});apply({});$('url').value='';go(0)}
$('open').onclick=async()=>{
  try{
    const u=new URL($('url').value)
    if(!isPost(u))throw Error()
    await chrome.tabs.create({url:u.href})
  }catch{note('Постын огноон дээр дараад нээгдсэн Facebook холбоосыг хуулна уу.')}
}
async function run(mode){
  if(busy)return
  busy=true
  const data=draft()
  document.querySelectorAll('button,input,select').forEach(b=>b.disabled=true)
  note('Facebook дээрх талбаруудыг шалгаж байна…')
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
    const u=new URL(tab.url)
    if(!isFacebook(u)||(mode==='start'&&!isPost(u)))return note('Facebook дээр постоо шууд нээгээд өргөтгөлөө дахин дарна уу.')
    const target=$('url').value.trim()
    if(target && isPost(u) && mode!=='report'){
      const intended=new URL(target)
      if(!isPost(intended)||intended.pathname.replace(/\/$/,'')!==u.pathname.replace(/\/$/,'')||
        ['story_fbid','id'].some(k=>intended.searchParams.get(k)!==u.searchParams.get(k)))
        return note('Одоогийн пост холбоостой зөрж байна. Зөв постоо нээх эсвэл холбоосыг цэвэрлэнэ үү.')
    }
    const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:boostAction,args:[mode,data,u.href]})
    if(mode==='start' && r.result?.startsWith('Маягт нээгдсэн'))go(1)
    note(r.result||'Маягтыг шалгана уу.',r.result?.startsWith('Бүх талбар'))
  }catch{note('Facebook табыг нээгээд дахин оролдоно уу.')}
  finally{
    busy=false
    document.querySelectorAll('button,input,select').forEach(b=>b.disabled=false)
    $('confirm').checked=false;$('next').disabled=step===3
  }
}
$('start').onclick=()=>run('start')
$('report').onclick=()=>run('report')
async function init(){
  const {boost2}=await chrome.storage.session.get('boost2')
  if(boost2){apply(boost2.data);$('url').value=boost2.url}
  go(boost2?.step||0)
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
    current=new URL(tab.url)
    if(isPost(current)){
      $('context').textContent='Нээлттэй пост · '+current.pathname.slice(0,55)
      if(!$('url').value)$('url').value=current.href
    }else if(isFacebook(current))$('context').textContent='Маягт нээлттэй бол зорилгоо сонгоод үргэлжлүүлнэ үү.'
  }catch{}
}
init()
$('importPlan').onclick=()=>{
  try{
    const plan=decodePlan($('transfer').value)
    chrome.storage.session.set({suggested:plan.when||''});apply(plan.data);$('url').value=plan.url
    $('transfer').value=''
    if(valid(3))go(3)
  }catch{note('RAINY BOOST вэб дээрээс тохиргоогоо дахин хуулна уу.')}
}

$('schedule').onclick=async()=>{
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
    if(!isFacebook(new URL(tab.url)))return note('Эхлээд Facebook дээр эцсийн маягт нээнэ үү.')
    const {suggested}=await chrome.storage.session.get('suggested')
    let bound=null
    if($('url').value&&$('budget').value){
      const u=new URL($('url').value)
      if(!isPost(u))return note('Постын холбоосоо шалгана уу.')
      bound={...draft(),post:u.searchParams.get('story_fbid')||u.pathname.split('/').filter(Boolean).at(-1)}
    }
    await chrome.scripting.executeScript({target:{tabId:tab.id},func:openScheduler,args:[suggested||'',bound]})
    window.close()
  }catch{note('Facebook таб дээр дахин нээнэ үү.')}
}
