// Set to true only after placing all generated .bin files under the matching cloud directory.
const useCloudProfiles=false
const folder='cloud://cloud1-2gjrv96d6df9b96f.636c-cloud1-2gjrv96d6df9b96f-1329417168/geolove-routes-v1/'
const pilot=require('./pilot')
const {byId}=require('./directory')
const {localRoute,unpack}=require('./spatial')
const bundled=require('./routes')
let last=null

function pair(a,b) {
  const u=byId[a.id],v=byId[b.id]
  if(!u || !v || u.index===v.index)throw new Error('两座城市无效')
  return u.index<v.index?[u,v]:[v,u]
}
function fromMeta([provinces,cities,midpoint,rivers],heights) {
  return {provinces,cities,midpoint,heights,rivers:rivers.map(([name,positions])=>({name,positions}))}
}
function parsePack(buffer,i,j) {
  const view=new DataView(buffer)
  if(view.getUint32(0)!==0x474c5631)throw new Error('线路文件版本不匹配')
  const word=pos=>view.getUint16(pos,true)
  const at=view.getUint32(4+4*((i%8)*8+j%8),true)
  if(!at || word(at)!==i || word(at+2)!==j)throw new Error('线路编号不匹配')
  const len=word(at+4),count=word(at+6),base=at+8+len
  if(count<3 || base+2*count>view.byteLength)throw new Error('线路数据不完整')
  let text=''
  for(let p=at+8;p<base;p++)text+=String.fromCharCode(view.getUint8(p))
  const heights=[]
  for(let k=0;k<count;k++){
    const h=view.getInt16(base+k*2,true)
    heights.push(h===-32768?null:h)
  }
  return fromMeta(JSON.parse(text),heights)
}
function prepare(a,b) {
  if(!useCloudProfiles || !wx.cloud || !wx.cloud.downloadFile)return null
  const [u,v]=pair(a,b),i=u.index,j=v.index,key=i+'-'+j
  if(bundled[a.id+'-'+b.id] || bundled[b.id+'-'+a.id] || pilot[key] || (last && last.key===key))return null
  const fileID=folder+Math.floor(i/8)+'-'+Math.floor(j/8)+'.bin'
  // Cloud profiles are an optional refinement. Offline reports remain fully navigable.
  return new Promise(resolve=>{
    let finished=false
    const done=data=>{
      if(finished)return
      finished=true
      clearTimeout(timeout)
      if(data)last={key,data}
      resolve()
    }
    const timeout=setTimeout(()=>done(),4500)
    try {
      wx.cloud.downloadFile({fileID,fail:()=>done(),success:res=>{
        if(finished)return
        wx.getFileSystemManager().readFile({filePath:res.tempFilePath,fail:()=>done(),success:result=>{
          try{done(parsePack(result.data,i,j))}catch(e){done()}
        }})
      }})
    }catch(e){done()}
  })
}
function get(a,b) {
  const f=bundled[a.id+'-'+b.id],r=bundled[b.id+'-'+a.id]
  if(f||r)return {forward:!!f,data:f||r}
  const [u,v]=pair(a,b),key=u.index+'-'+v.index
  let data=last && last.key===key?last.data:null
  if(!data && pilot[key]){
    const meta=pilot[key],buf=unpack(meta[4]),heights=[]
    let z=0
    while(buf.more()){
      z+=buf.delta()
      heights.push(z===-32768?null:z)
    }
    data=fromMeta(meta,heights)
  }
  return {forward:u.id===a.id,data:data||localRoute(u,v)}
}
module.exports={get,prepare,parsePack}
