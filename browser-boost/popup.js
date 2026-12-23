const el = id => document.getElementById(id)
const statusBox = document.querySelector('output')
const form = document.querySelector('form')
const fields = [...form.querySelectorAll('input,select')]
const values = () => Object.fromEntries(fields.map(f => [f.id, f.value.trim()]))
chrome.storage.session.get('draft').then(({draft}) => {
  for (const f of fields) if (draft?.[f.id] != null) f.value = draft[f.id]
})
form.oninput = () => chrome.storage.session.set({draft: values()})
el('open').onclick = () => {
  try {
    const url = new URL(el('url').value)
    if (!isPost(url)) throw Error()
    chrome.tabs.create({url: url.href})
  } catch { statusBox.textContent = 'Facebook постын шууд холбоос оруулна уу.' }
}
async function run(mode) {
  statusBox.textContent = 'Шалгаж байна…'
  const buttons = document.querySelectorAll('button')
  buttons.forEach(b => b.disabled = true)
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true})
    const url = new URL(tab.url)
    if (!isFacebook(url) || (mode === 'start' && !isPost(url))) {
      statusBox.textContent = 'Facebook дээр тухайн пост эсвэл тохирох маягтыг нээнэ үү.'
      return
    }
    const [result] = await chrome.scripting.executeScript({
      target:{tabId:tab.id}, func:boostAction,args:[mode, values(),url.href]
    })
    statusBox.textContent = result.result || 'Табыг шалгана уу.'
  } catch { statusBox.textContent = 'Facebook таб руу шилжээд өргөтгөлийг дахин нээнэ үү.' }
  finally { buttons.forEach(b => b.disabled = false) }
}
el('start').onclick = () => run('start')
el('report').onclick = () => run('report')
form.onsubmit = event => { event.preventDefault(); run('fill') }
