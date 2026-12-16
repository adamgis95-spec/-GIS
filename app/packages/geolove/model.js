const { cities, heading, route, sunlight, yearAhead, moonTonight, sunsetText, shanghaiDate, clock } = require('./geography')
const { itinerary } = require('./localities')

const directory = require('./directory')
const list = Object.keys(cities).map(key => directory.byId[key])
const originals = { beijing:'beijingZhuhai', zhuhai:'beijingZhuhai', wuhan:'wuhan', nanchang:'nanchang' }
const stamp = c => ({
  id:c.id, name:c.name, landmark:c.landmark, stamp:originals[c.id]||'',
  lat:c.lat.toFixed(2)+'°N', lon:c.lon.toFixed(2)+'°E'
})
const choices = list.map(stamp)
const titleDate = date => date.split('-').map(Number).join(' . ')
const calendar = date => {
  const d = date.split('-').map(Number)
  return d[0]+' 年 '+d[1]+' 月 '+d[2]+' 日'
}
const duration = minutes => Math.floor(minutes/60)+' 小时 '+minutes%60+' 分'
const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

function selection(query = {}) {
  const a = directory.byId[query.from]
  const b = directory.byId[query.to]
  const today = shanghaiDate()
  if (!a || !b || a===b) return { a:list[0], b:list[1], date:today }
  const d = query.date
  const valid = typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d>='2020-01-01' && d<=today && isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d
  return { a,b,date:valid?d:today }
}

function cover(a,b,date) {
  return { people:[stamp(a),stamp(b)], dateText:titleDate(date),
    scene:[a.id,b.id].includes('beijing')?'portrait':'mist' }
}

function share(a,b,date) {
  const path='/packages/geolove/index?from='+b.id+'&to='+a.id+'&date='+date
  return { title:'隔着山河｜从'+b.name+'望向'+a.name+'，你知道我在哪个方向吗？',path }
}

// Keep the full geography in JS. Only the small, displayable values enter setData.
function report(a,b,date) {
  const way=itinerary(a,b), path=route(a,b), dir=heading(a,b)
  const day=sunlight(a,b,date), year=yearAhead(a,b,date), moon=moonTonight(a,b,date)
  const sameDay=date===shanghaiDate()
  const sun=year && year.closest
  const east=a.lon>b.lon?a:b, west=east===a?b:a
  const seconds=Math.round(Math.abs(a.lon-b.lon)*240)
  const skyTime = t=>(t-Date.parse(date+'T04:00:00+08:00'))/612000
  const span = (start,end)=>'left:'+skyTime(start)+'%;width:'+Math.max(0,skyTime(end)-skyTime(start))+'%'
  const chapters=[
    ['','','','看看我们之间'],
    ['方向','此刻，你在我的哪个方向？','从'+a.name+'望向'+b.name+'，红针指的就是你。','量一量距离'],
    ['距离','从'+a.name+'到'+b.name+'，相隔约','把地图缩小一点，我们就靠近了一点。','沿途有哪些城市'],
    ['沿途','一根红线，串起多少座城？','从'+a.name+'到'+b.name+'，连线穿过 '+way.areas.length+' 个省级行政区。','把距离侧过来看'],
    ['起伏','把这段距离侧过来看','原来，直直的一条线，也有这么多起伏。','遇见江河'],
    ['江河',way.rivers.length?'红线在这里遇见江河':'从一座城，望向另一座城','从'+a.name+'出发，向'+b.name+'去。','如果各走一半'],
    ['中点','假如我们各走一半','','太阳也有时差'],
    ['太阳','我们的太阳，也有时差','在'+east.name+'，太阳比在'+west.name+'更早走到正午。','看看同一天'],
    ['白昼',(sameDay?'今天':'那天')+'，我们同在白昼',day?sunsetText(day.gap).replace('今天',sameDay?'今天':'那天'):'','一起等日落'],
    ['日落',sun && sun.gap?'离得最近的两场日落':'下一次，同一分钟日落',
      !sun?'':sun.gap?'那天，两地日落只相差约 '+Math.abs(sun.gap)+' 分钟。':'那天，记得给对方打个电话。',sameDay?'看看今晚的月亮':'看看那晚的月亮'],
    ['月色',(sameDay?'今晚':'那晚')+'，我们望向同一轮月亮',moon.full?'下一次满月，约在 '+calendar(moon.full)+'。':'愿月光也照到你的窗前。','展开双城画卷']
  ].map(([label,title,line,next],i)=>({label,title,line,next,no:(i<10?'0':'')+i}))

  const display = {
    direction:dir.text, km:num(path.distance), half:num(path.distance/2),
    areas:way.areas.map(p=>{const area=directory.areas.find(c=>c.fullName===p);return area?area.name:p}),
    overview:way.overview,
    towns:way.towns.map(name=>{
      const t=way.townSample(name)
      return { name, pos:t===null?-1:Math.round(t*(way.heights.length-1)), km:t===null?'—':'约 '+num(path.distance*t)+' 公里' }
    }),
    rivers:way.rivers.map(r=>({name:r.name, km:num(r.at*path.distance), pos:Math.round(r.at*(way.heights.length-1))})),
    sunMin:Math.floor(seconds/60), sunSec:seconds%60,
    daylight:day && {
      hours:Math.floor(day.minutes/60), min:day.minutes%60, times:clock(day.start)+' — '+clock(day.end),
      bands:[day.a,day.b].map((d,i)=>({name:i?b.name:a.name, rise:clock(d.rise), set:clock(d.set),
        bar:span(d.rise,d.set), both:span(day.start,day.end)}))
    },
    longest:year && { date:calendar(year.longest.date), duration:duration(year.longest.minutes) },
    evening:sun && { date:calendar(sun.date), after:sameDay?'距今 '+sun.after+' 天':sun.after+' 天后',
      left:clock(sun.a.set), right:clock(sun.b.set) },
    phase:moon.name+'　照亮约 '+Math.round(moon.fraction*100)+'%', moonTime:moon.visible
  }
  const lines=[
    ['相隔',display.km+' 公里 · '+dir.text],
    ['地理中点',way.place(.5)],
    ['沿线',way.areas.length+' 个省级行政区 · '+way.towns.length+' 个市域'],
    ['共同白昼',day?duration(day.minutes):'—'],
    [sun && sun.gap?'日落最接近':'同分钟日落',sun?sun.date+'　'+clock(sun.a.set)+(sun.gap?' / '+clock(sun.b.set):''):'—']
  ]
  return {a,b,date,way,path,dir,year,moon,west,east,chapters,display,lines}
}

function probe(r,i) {
  const {way,path}=r
  const t=i/(way.heights.length-1), value=way.heights[i]
  const near=way.rivers.find(v=>v.positions.some(p=>Math.abs(p-t)*path.distance<1))
  return { x:100*t, y:value===null?null:100*(150-135*(value-way.low)/Math.max(1,way.peak-way.low))/166,
    place:way.place(t)+(near?' · 近'+near.name:''),
    detail:'距'+r.a.name+' '+num(t*path.distance)+' 公里　'+
      (value===null?'暂无高程':(value===way.peak?'最高采样值 ':'高程读数 ')+value) }
}

function middle(r,position) {
  const t=position/1000, point=r.path.point(t)
  return { position,place:r.way.place(t),coords:point.lat.toFixed(4)+'°N　'+point.lon.toFixed(4)+'°E',
    line:t===.5?'在地图上，我们会在这里碰面。':
      '距'+r.a.name+' '+num(r.path.distance*t)+' 公里，距'+r.b.name+' '+num(r.path.distance*(1-t))+' 公里。' }
}

module.exports={choices,selection,cover,share,report,probe,middle,shanghaiDate}
