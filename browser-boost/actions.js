function isFacebook(u) {
  return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
    ['facebook.com','www.facebook.com','business.facebook.com','adsmanager.facebook.com'].includes(u.hostname)
}
function isPost(u) {
  return isFacebook(u) && ['facebook.com','www.facebook.com'].includes(u.hostname) &&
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
  if (mode !== 'fill') return
  const valid = (s,a,b) => /^\d+$/.test(s) && +s>=a && +s<=b
  if (!['USD','MNT'].includes(d.currency) || !valid(d.budget,1,10000000) || !valid(d.days,1,30) ||
      (d.min && !valid(d.min,18,65)) || (d.max && !valid(d.max,18,65)) ||
      (d.min && d.max && +d.min>+d.max)) return 'Төсөв, хоног, насны хүрээг шалгана уу.'
  const root = dialogs.length ? one(dialogs) : one(all(document,'main,[role=main]'))
  if (!root || !/boost post|boost a post|пост сурталчлах|нийтлэл сурталчлах/i.test(root.innerText))
    return 'Boost Post маягт танигдсангүй.'
  const specs = [
    ['days', /^(days|duration in days|duration \(days\)|хоног|хугацаа \(хоног\))$/],
    ['min',/^(minimum age|min age|доод нас)$/],
    ['max',/^(maximum age|max age|дээд нас)$/],
    ['place',/^(locations?|search locations|байршил|байршил хайх)$/],
    ['budget',/^(total budget|нийт төсөв)( ?\(?(usd|mnt|₮)\)?)?$/]
  ].filter(([key])=>d[key])
  function find(pattern) {
    return one(all(root,'input').filter(x => ['number','text','search','tel'].includes(x.type) &&
      !x.disabled && !x.readOnly && pattern.test(label(x))))
  }
  function currencyOK(x) {
    const context = label(x)+' '+(x.parentElement?.innerText || '')+' '+(x.getAttribute('aria-describedby')?.split(' ').map(id=>document.getElementById(id)?.innerText).join(' ') || '')
    const units = new Set((context.toUpperCase().match(/\b(?:USD|MNT|AUD|CAD|EUR|GBP|CNY|JPY|HKD|SGD|NZD)\b|₮/g)||[]).map(s=>s==='₮'?'MNT':s))
    return units.size===1 && units.has(d.currency)
  }
  const missing = specs.filter(([key,re]) => {
    const x=find(re)
    return !x || (key==='budget' && !currencyOK(x))
  })
  const names={days:'хоног',min:'доод нас',max:'дээд нас',place:'байршил',budget:'нийт төсөв ба валют'}
  if (missing.length) return 'Танигдаагүй талбар — '+missing.map(([k])=>names[k]).join(', ')+'. Эдгээрийг гараар тохируулна уу. Өөрчлөлт хийгээгүй.'
  const stop='Бөглөлт дутуу байна. Өөрчлөгдсөн талбаруудыг гараар шалгана уу.'
  for (const [key,re] of specs) {
    const x=find(re)
    if (!x || location.href!==expected || (key==='budget' && !currencyOK(x))) return stop
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(x,d[key])
    x.dispatchEvent(new Event('input',{bubbles:true}))
    x.dispatchEvent(new Event('change',{bubbles:true}))
    await pause(key==='place'?800:200)
    if (key==='place') {
      const box=document.getElementById(x.getAttribute('aria-controls'))
      const option=box && one(all(box,'[role=option]').filter(o=>label(o)===norm(d.place)))
      if (!option || option.closest('button,a') || option.querySelector('button,a') || location.href!==expected) return stop
      option.click()
      await pause(300)
    }
  }
  await pause(300)
  for (const [key,re] of specs) {
    const x=find(re)
    if (key==='place') {
      if (!root.innerText.split('\n').some(line=>norm(line)===norm(d.place))) return stop
    } else if (!x || x.value!==d[key] || !x.validity.valid || (key==='budget' && !currencyOK(x))) return stop
  }
  return 'Талбарууд бөглөгдлөө. Нийтлээгүй. Facebook дээр бүх тохиргоог шалгана уу.'
}
