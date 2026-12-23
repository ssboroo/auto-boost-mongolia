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
  return plan
}
