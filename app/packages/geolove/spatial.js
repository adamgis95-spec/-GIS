// Local overview: shared administrative edges, named rivers and sampled DEM cells.
// Decode lazily. One entry per line segment, indexed by 1-degree tiles.
const {all}=require('./directory')
const {route}=require('./geography')
const {rivers,lines,grid}=require('./overview')
const missing=-32768
let cache

function unpack(str) {
  const bytes=new Uint8Array(wx.base64ToArrayBuffer(str))
  let k=0
  function uint(){
    let result=0,shift=0,b
    do {b=bytes[k++];result|=(b&127)<<shift;shift+=7} while(b&128)
    return result
  }
  function delta(){const n=uint();return (n>>>1)^-(n&1)}
  return {uint,delta,more:()=>k<bytes.length}
}
function tiles(x,y,xx,yy,visit){
  const right=Math.floor(Math.max(x,xx)/1000),top=Math.floor(Math.max(y,yy)/1000)
  for(let c=Math.floor(Math.min(x,xx)/1000);c<=right;c++){
    for(let r=Math.floor(Math.min(y,yy)/1000);r<=top;r++)visit(c*100+r)
  }
}
function build(){
  const buf=unpack(lines),bounds=Object.create(null)
  const edges=new Int32Array(Math.ceil(lines.length*3/8)*5),owners=[]
  let offset=0
  while(buf.more()) {
    const count=buf.uint(),group=[]
    for(let j=0;j<count;j++)group.push(buf.uint())
    const tag=owners.push(group)-1,size=buf.uint()
    let x=0,y=0
    for(let j=0;j<size;j++){
      const xx=x+buf.delta(),yy=y+buf.delta()
      if(j){
        edges[offset]=x;edges[offset+1]=y
        edges[offset+2]=xx-x;edges[offset+3]=yy-y;edges[offset+4]=tag
        tiles(x,y,xx,yy,id=>{(bounds[id]||(bounds[id]=[])).push(offset)})
        offset+=5
      }
      x=xx;y=yy
    }
  }
  const [rows,cols,,,,,,,,raw]=grid
  const dem=new Int16Array(rows*cols).fill(missing),data=unpack(raw)
  let i=0
  while(data.more()){
    i+=data.uint()
    let count=data.uint(),z=0
    while(count--){z+=data.delta();dem[i++]=z}
  }
  const changes=unpack(require('./corrections')),corrections=new Map()
  let key=0
  while(changes.more()){
    key+=changes.uint()
    const list=[]
    let count=changes.uint()
    while(count--){
      const owner=changes.uint(),points=[]
      let size=changes.uint()
      while(size--)points.push(changes.uint()/1e7)
      list.push([owner,points])
    }
    corrections.set(key,list)
  }
  return {edges,bounds,owners,dem,corrections}
}
function localRoute(a,b,correct=true){
  const {edges,bounds,owners,dem,corrections}=cache||(cache=build())
  const [rows,cols,sx,,tx,,sy,ty,stride]=grid
  const line=route(a,b),n=Math.max(100,2*Math.ceil(line.distance/5))
  const heights=[],hits=new Map()
  const start=all[a.index],end=all[b.index]
  hits.set(a.index,[])
  hits.set(b.index,[])
  let px,py
  for(let i=0;i<=n;i++) {
    const p=line.point(i/n)
    const c=Math.round((p.lon*sx+tx-.5)/stride),r=Math.round((p.lat*sy+ty-.5)/stride)
    const h=i===0?start.z:i===n?end.z:c<0||r<0||c>=cols||r>=rows?missing:dem[r*cols+c]
    heights.push(h===missing?null:h)
    const x=p.lon*1000,y=p.lat*1000,dx=x-px,dy=y-py
    if(i)tiles(px,py,x,y,id=>{
      const items=bounds[id]
      if(!items)return
      for(let k=0;k<items.length;k++){
        const j=items[k],bx=edges[j]-px,by=edges[j+1]-py,ex=edges[j+2],ey=edges[j+3]
        const det=dx*ey-dy*ex
        if(!det)continue
        const u=(bx*ey-by*ex)/det
        if(u<0||u>=1)continue
        const v=(bx*dy-by*dx)/det
        if(v<0||v>=1)continue
        for(const owner of owners[edges[j+4]]){
          if(!hits.has(owner))hits.set(owner,[])
          hits.get(owner).push((i-1+u)/n)
        }
      }
    })
    px=x;py=y
  }
  const cities=[],provinces=[],streams=[]
  // Entries found by comparing both directions with the full-resolution layer.
  const edits=correct && corrections.get(a.index*all.length+b.index)||[]
  const exact=new Set()
  for(const [idx,positions] of edits) {
    exact.add(idx)
    if(positions.length)hits.set(idx,positions)
    else hits.delete(idx)
  }
  for(const [idx,values] of hits){
    const stops=exact.has(idx)?values:Array.from(new Set(values)).sort((x,y)=>x-y)
    if(idx>=all.length){streams.push({name:rivers[idx-all.length],positions:stops});continue}
    if(!exact.has(idx) && idx===a.index)stops.unshift(0)
    if(!exact.has(idx) && idx===b.index)stops.push(1)
    // Suppress tiny unpaired fragments at a simplified coastal boundary.
    if(stops.length%2)stops.splice(idx===a.index?1:0,1)
    const city=all[idx]
    for(let i=1;i<stops.length;i+=2){
      cities.push([stops[i-1],stops[i],city.fullName])
      provinces.push([stops[i-1],stops[i],city.provinceName])
    }
  }
  const order=(l,r)=>l[0]-r[0]||l[1]-r[1]||(l[2]<r[2]?-1:1)
  cities.sort(order);provinces.sort(order)
  return {cities,provinces,rivers:streams,heights,midpoint:[],overview:true}
}
module.exports={localRoute,unpack}
