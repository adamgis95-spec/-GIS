const {rows,provinces}=require('./gazetteer')
const original=require('./cities')
const old={'110000':'beijing','440400':'zhuhai','420100':'wuhan','360100':'nanchang'}
const aliases={ '152200':'乌兰浩特','152500':'锡林浩特','152900':'巴彦浩特','222400':'延吉',
  '422800':'恩施市','433100':'吉首','513200':'马尔康','513300':'康定','513400':'西昌',
  '522300':'兴义','522600':'凯里','522700':'都匀','532500':'蒙自','532800':'景洪','533100':'芒市',
  '533300':'泸水','533400':'香格里拉','623000':'合作','632800':'德令哈','652700':'博乐',
  '652800':'库尔勒','653000':'阿图什','654000':'伊宁','810000':'hongkong','820000':'macau'}
const byId=Object.create(null)
const areas=provinces.map(([id,name,fullName])=>({id,name,fullName}))
const byArea=Object.create(null)
areas.forEach(item=>{byArea[item.id]=item})
const all=rows.map(([code,name,fullName,lon,lat,py,initials,z],index)=>{
  const art=code.slice(0,2),area=byArea[art],id=old[code]||'c'+code
  const city={code,id,index,name,fullName,lon,lat,z,art,province:area.name,provinceName:area.fullName,
    provinceCode:art+'0000',py,initials,landmark:original[id]?original[id].landmark:area.fullName}
  byId[id]=byId[code]=city
  return city
})
const sorted=all.slice().sort((a,b)=>a.py<b.py?-1:a.py>b.py?1:0)
const letters=Array.from(new Set(sorted.map(c=>c.py[0].toUpperCase())))
const hot=['beijing','c310000','c440100','c440300','c510100','c330100','wuhan','zhuhai','nanchang','c500000']
function item(c) { return {id:c.id,name:c.name,province:c.province,fullName:c.fullName} }
function items(ids) { return ids.filter(id=>byId[id]).map(id=>item(byId[id])) }
function find(query,mode,group) {
  const key=query.toLowerCase().replace(/[\s'’·-]/g,'').replace(/ü/g,'v')
  if(!key)return sorted.filter(c=>mode==='area'?c.art===group:c.py[0]===group.toLowerCase()).map(item)
  const exact=[],partial=[]
  for(const c of sorted) {
    if([c.name,c.fullName,c.code,c.py,c.initials].includes(key))exact.push(item(c))
    else if(c.name.includes(key)||c.fullName.includes(key)||c.py.startsWith(key)||c.initials.startsWith(key)||
      (c.provinceName+c.fullName).includes(key)||(c.province+c.name).includes(key)||(aliases[c.code]||'').includes(key))partial.push(item(c))
  }
  return exact.concat(partial)
}
module.exports={byId,all,areas,letters,hot,items,find}
