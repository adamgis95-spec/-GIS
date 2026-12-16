const ink='#194448', red='#b43929', pi=Math.PI
function disk(g,x,y,r,fill,edge) {
  g.beginPath()
  g.arc(x,y,r,0,2*pi)
  if(fill){ g.fillStyle=fill; g.fill() }
  if(edge){ g.strokeStyle=edge; g.stroke() }
}
function label(g,value,x,y,size,color=ink) {
  g.fillStyle=color
  g.font=size+'px serif'
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillText(value,x,y)
}
function polygon(g,color,pts){
  g.beginPath()
  pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
  g.closePath()
  g.fillStyle=color
  g.fill()
}
function line(g,color,width=1){
  g.strokeStyle=color
  g.lineWidth=width
  g.stroke()
}
function compass(g,r,t) {
  g.translate(145,145)
  disk(g,0,0,140,'rgba(255,248,230,0.86)','#c39a60')
  disk(g,0,0,135,null,'#c39a60')
  for(let i=0;i<120;i++) {
    g.beginPath()
    g.moveTo(0,-131)
    g.lineTo(0,i%5?-127:-121)
    line(g,i%5?'#bfad88':'#91683c',i%5 ? .8 : 1.2)
    g.rotate(pi/60)
  }
  disk(g,0,0,69,null,'#d8bd92')
  const points=['北','东北','东','东南','南','西南','西','西北']
  points.forEach((t,i)=>{
    const a=i*pi/4,h=i%2?62:88
    label(g,t,107*Math.sin(a),-107*Math.cos(a),i%2?14:19,i?ink:red)
    g.save()
    g.rotate(a)
    polygon(g,'#96a49a',[[0,-h],[10,0],[0,0]])
    polygon(g,'#d6c6a1',[[0,-h],[-10,0],[0,0]])
    g.restore()
  })
  // A damped needle settles exactly on the initial bearing.
  g.rotate(r.dir.angle*pi/180 - 1.18*pi*Math.pow(1-t,3)*Math.cos(t*7))
  polygon(g,'#b03323',[[0,-98],[13,0],[0,0]])
  polygon(g,'#e2613f',[[0,-98],[-13,0],[0,0]])
  polygon(g,ink,[[0,85],[-13,0],[0,0]])
  polygon(g,'#387578',[[0,85],[13,0],[0,0]])
  disk(g,0,0,10,'#fff1cf','#9a642c')
  disk(g,0,0,5,'#b57b3b')
}
function arc(g,r,t) {
  g.beginPath()
  g.moveTo(14,86)
  g.lineTo(346,86)
  line(g,'#c3a685')
  g.beginPath()
  g.moveTo(14,86)
  const u=t*t*(3-2*t)
  const x=14+332*u,y=86-296*u*(1-u)
  g.quadraticCurveTo(14+166*u,86-148*u,x,y)
  line(g,red,2)
  if(t<1) {
    disk(g,x,y,10,'rgba(181,57,41,.18)')
    disk(g,x,y,4,red)
  }
  for(const x of [14,346]) {
    disk(g,x,86,11,'#fff4dd',red)
    disk(g,x,86,6,red)
  }
}
function mountain(g,{way},t) {
  const samples=way.heights
  const color=g.createLinearGradient(0,0,0,166)
  color.addColorStop(0,'#174f56')
  color.addColorStop(1,'rgba(110,169,157,0.52)')
  for(let i=0;i<4;i++){
    g.beginPath()
    g.moveTo(0,15+i*45)
    g.lineTo(480,15+i*45)
    line(g,'rgba(176,136,86,.45)',.75)
  }
  const at=i=>[480*i/(samples.length-1),150-135*(samples[i]-way.low)/Math.max(1,way.peak-way.low)]
  const stride=Math.max(1,Math.floor(samples.length/480))
  const count=1+Math.floor((samples.length-1)*(1-Math.pow(1-t,2)))
  // Retain the extrema in each column, leaving breaks in the DEM unconnected.
  let start=-1,last=-1
  function end() {
    if(start<0)return
    line(g,red,1.25)
    g.lineTo(at(last)[0],166)
    g.lineTo(at(start)[0],166)
    g.fillStyle=color
    g.fill()
    start=-1
  }
  for(let i=0;i<count;) {
    if(samples[i]===null) {end();i++;continue}
    const limit=Math.min(count,i+stride)
    let lo=i,hi=i
    while(i<limit && samples[i]!==null){
      if(samples[i]<samples[lo])lo=i
      if(samples[i]>samples[hi])hi=i
      i++
    }
    for(const id of [Math.min(lo,hi),Math.max(lo,hi)]){
      const p=at(id)
      if(start<0){start=id;g.beginPath();g.moveTo(p[0],p[1])}
      else g.lineTo(p[0],p[1])
      last=id
    }
  }
  end()
}
function river(g,r,t) {
  for(let i=0;i<15;i++){
    const y=39+i*3
    g.beginPath()
    g.moveTo(0,y)
    g.bezierCurveTo(57,126-i*2,97,-26+i*2,185,38+i*4)
    g.bezierCurveTo(270,111+i*3,302,14+i*2,360,y+10)
    line(g,i===6?red:i%2?'#8db6aa':'#477d79',i===6?2.4:1)
  }
  // Follow the two cubic curves near the centre of the stream.
  const progress=.24+1.46*t
  const u=progress%1,v=1-u
  const bezier=(a,b,c,d)=>v*v*v*a+3*v*v*u*b+3*v*u*u*c+u*u*u*d
  const x=progress<1?bezier(0,57,97,185):bezier(185,270,302,360)
  const y=progress<1?bezier(57,114,-14,62):bezier(62,129,26,67)
  g.translate(x,y-19+1.8*Math.sin(8*pi*t))
  g.rotate(.06*Math.sin(6*pi*t))
  polygon(g,ink,[[-17,10],[17,10],[10,17],[-11,17]])
  polygon(g,ink,[[0,-9],[0,8],[-11,8]])
  polygon(g,red,[[3,-3],[3,8],[12,8]])
}
function sun(g,r,t) {
  g.beginPath()
  g.moveTo(26,138)
  g.quadraticCurveTo(180,-103,334,138)
  line(g,'#b28853',1.4)
  const u=.5+.5*Math.pow(1-t,2)
  const x=26+308*u,y=138-476*u*(1-u)
  disk(g,x,y,28,'rgba(237,120,66,.15)')
  disk(g,x,y,18,'#ed7842')
  g.beginPath()
  g.moveTo(0,141)
  g.quadraticCurveTo(180,16,360,141)
  g.fillStyle='#a7bda5'
  g.fill()
  for(let i=0;i<7;i++){
    g.beginPath()
    g.moveTo(45+i*4,136)
    g.quadraticCurveTo(155+i*8,116-i*9,315-i*4,136)
    line(g,'#678a82',.8)
  }
  g.beginPath()
  g.moveTo(88,37)
  g.lineTo(88,94)
  g.quadraticCurveTo(180,60,272,94)
  g.lineTo(272,37)
  line(g,red,1.7)
  ;[r.west,r.east].forEach((c,i)=>{
    const x=88+184*i
    label(g,c.name,x,20,19)
    label(g,i?'东':'西',x,159,14)
    disk(g,x,94,5,red)
  })
}
function moon(g,r,t) {
  g.translate(158,93)
  for(let i=0;i<36;i++) {
    const glow=.65+.35*Math.cos(4*pi*t+i*7)
    disk(g,(1+i%3*.33)*88*(i%2?-1:1)+Math.sin(i)*9,Math.sin(i*4.3)*80,(i%5===1?2.1:1.2)*glow,'#fff4cd')
  }
  const rise=1-Math.pow(1-Math.min(1,t*2.3),3)
  g.translate(0,22*(1-rise))
  g.globalAlpha=rise
  disk(g,0,0,79,'rgba(255,230,161,.065)')
  disk(g,0,0,70,'#123443','#8f8e77')
  const bright=g.createLinearGradient(-70,0,70,0)
  bright.addColorStop(0,'#f5d7a4')
  bright.addColorStop(.5,'#fffbe0')
  bright.addColorStop(1,'#edcb8f')
  if(r.moon.phase>.5)g.scale(-1,1)
  g.beginPath()
  g.arc(0,0,70,-pi/2,pi/2)
  for(let i=0;i<=120;i++){
    const angle=pi*i/120
    g.lineTo(70*Math.sin(angle)*(1-2*r.moon.fraction),70*Math.cos(angle))
  }
  g.closePath()
  g.fillStyle=bright
  g.fill()
}
function annual(g,r,t) {
  g.beginPath()
  g.rect(0,0,340*(1-Math.pow(1-t,2)),112)
  g.clip()
  const v=r.year.durations
  const low=Math.min(...v), range=Math.max(1,Math.max(...v)-low)
  const x=i=>8+i*324/(v.length-1),y=i=>98-82*(v[i]-low)/range
  g.beginPath()
  v.forEach((_,i)=>i?g.lineTo(x(i),y(i)):g.moveTo(x(i),y(i)))
  line(g,ink,2)
  g.lineTo(332,104)
  g.lineTo(8,104)
  g.fillStyle='rgba(133,184,163,.33)'
  g.fill()
  const i=r.year.longest.after-1
  disk(g,x(i),y(i),5,red)
}
const charts={1:[290,290,compass],2:[360,100,arc],4:[480,166,mountain],5:[360,116,river],
  7:[360,170,sun],10:[316,186,moon],year:[340,112,annual]}

function draw(canvas,width,height,dpr,id,model,animate=false) {
  const [w,h,paint]=charts[id]
  canvas.width=Math.round(width*dpr)
  canvas.height=Math.round(height*dpr)
  const g=canvas.getContext('2d')
  g.scale(canvas.width/w,canvas.height/h)
  g.lineJoin='round'
  function render(t) {
    g.clearRect(0,0,w,h)
    g.save()
    try { paint(g,model,t) } finally { g.restore() }
  }
  if(!animate || typeof canvas.requestAnimationFrame!=='function') {
    render(1)
    return null
  }
  // Only one live canvas loop per page. No bitmap resizing or setData in frames.
  const duration=({1:1850,2:1650,4:1580,5:6650,7:2350,10:5800,year:950})[id]
  const start=Date.now()
  let frame,last=-100,stopped=false
  function tick() {
    if(stopped)return
    const elapsed=Math.max(0,Date.now()-start)
    const t=Math.min(1,elapsed/duration)
    if(t===1 || elapsed-last>=30) {
      render(t)
      last=elapsed
    }
    if(t<1) frame=canvas.requestAnimationFrame(tick)
    else stopped=true
  }
  tick()
  return finish=>{
    if(stopped)return
    stopped=true
    if(canvas.cancelAnimationFrame)canvas.cancelAnimationFrame(frame)
    if(finish)render(1)
  }
}
module.exports={draw,charts}
