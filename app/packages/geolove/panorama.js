// Paired ink landscape, drawn at export resolution. A single horizon and two
// independent emblems keep text upright even after exchanging the cities.
const themes={
  11:'长城 天坛 wall temple',12:'海河 津门 bridge house',13:'燕山 山海关 peaks wall',14:'太行 平遥 peaks wall',
  15:'草原 大漠 plain dunes',21:'辽河 渤海 bridge sail',22:'长白山 松花江 snow pine',23:'兴安岭 松花江 pine bridge',
  31:'浦江 外滩 pearl house',32:'姑苏 秦淮 bridge pagoda',33:'西湖 钱塘 pagoda sail',34:'黄山 徽州 peaks house',
  35:'武夷山 鼓浪屿 peaks sail',36:'滕王阁 鄱阳湖 pagoda sail',37:'泰山 齐鲁 peaks temple',
  41:'嵩山 中原 temple pagoda',42:'黄鹤楼 长江 pagoda bridge',43:'洞庭湖 岳阳楼 sail pagoda',
  44:'广州塔 岭南 tower house',45:'漓江 桂林 sail karst',46:'南海 椰风 sail palm',50:'山城 两江 tower bridge',
  51:'蜀山 锦江 peaks bridge',52:'黔山 苗寨 karst house',53:'玉龙雪山 洱海 snow sail',54:'雪域 高原 snow temple',
  61:'雁塔 长安 pagoda wall',62:'鸣沙山 嘉峪关 dunes wall',63:'青海湖 祁连山 plain snow',64:'贺兰山 黄河 peaks dunes',
  65:'天山 瀚海 snow dunes',71:'玉山 日月潭 peaks sail',81:'香江 狮子山 sail peaks',82:'濠江 西湾 house bridge'
}
const ink='#194e52',red='#bf462e',ochre='#cb895b',cream='#ffedcb'
function paint(g,a,b){
  let seed=267
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  function shape(color,points,stroke=0){
    g.beginPath()
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
    if(stroke){g.strokeStyle=color;g.lineWidth=stroke;g.stroke()}
    else {g.closePath();g.fillStyle=color;g.fill()}
  }
  function box(color,x,y,w,h){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function circle(color,x,y,r){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  function wash(y,h,colors){
    const grad=g.createLinearGradient(0,y,0,y+h)
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
    box(grad,0,y,1200,h)
  }
  function sail(x,y,k,flag){
    g.save();g.translate(x,y);g.scale(k,k)
    shape(ink,[[-55,-14],[-21,-8],[54,-15],[38,0],[-34,0]])
    box(ink,2,-110,2,99)
    shape(flag,[[0,-104],[-18,-87],[-35,-27],[-2,-24]])
    shape(cream,[[7,-90],[34,-28],[7,-23]])
    for(let j=0;j<5;j++)shape('#8f351e',[[-12-j*5,-84+j*13],[0,-80+j*13]],1.3)
    g.restore()
  }
  function motif(type){
    if(type==='pagoda'||type==='temple'){
      const count=type==='pagoda'?5:3
      for(let i=0;i<count;i++){
        const y=-i*37,w=73-i*9
        box(ink,-w*.64,y-29,w*1.28,30)
        for(let j=-3;j<=3;j++)box(i%2?ochre:cream,j*w*.16-2,y-21,4,15)
        shape(ink,[[-w-7,y-35],[-w*.64,y-30],[0,y-64],[w*.64,y-30],[w+7,y-35],[w*.79,y-20],[-w*.79,y-20]])
        shape('#dea166',[[-w,y-30],[0,y-34],[w,y-30]],2)
      }
      box(ink,-1,-count*37-45,3,34)
      circle(ochre,0,-count*37-40,4)
    }else if(type==='tower'||type==='pearl'){
      if(type==='tower'){
        for(let j=-5;j<=5;j++){
          g.beginPath();g.moveTo(j*9,0);g.quadraticCurveTo(-j*3,-165,j*6,-263)
          g.lineWidth=3;g.strokeStyle=ink;g.stroke()
        }
        box(ink,-32,-268,64,9)
      }else{
        for(let j=-1;j<=1;j++)shape(ink,[[j*39,0],[j*10,-100],[j*8,-227]],7)
        circle(ink,0,-100,37);circle(red,0,-218,26)
      }
      box(ink,-2,-322,4,102)
    }else if(type==='bridge'){
      for(let x=-132;x<=132;x+=132) {
        box(ink,x-4,-19,8,45)
        if(x<130){
          g.beginPath();g.moveTo(x,-12);g.quadraticCurveTo(x+66,-100,x+132,-12)
          g.strokeStyle=ink;g.lineWidth=10;g.stroke()
          for(let j=1;j<12;j++)box(ink,x+j*11,-12-174*j*(12-j)/144,2,48*j*(12-j)/36)
        }
      }
    }else if(type==='wall'||type==='house'){
      for(let j=-2;j<=2;j++){
        const x=j*51,y=-44-22*Math.cos(j*2)
        box(ink,x-26,y,53,-y+4)
        for(let i=-1;i<=1;i++)box(ochre,x+12*i-3,y+10,5,13)
        if(type==='wall')for(let i=-2;i<=2;i++)box(ink,x+i*11-4,y-9,8,11)
        else shape(ink,[[x-36,y+4],[x,y-30],[x+36,y+4]])
      }
    }else if(type==='sail'){
      sail(0,56,1.33,red)
      for(let i=0;i<5;i++)box('#fef1cb',-74+9*i,62+i*5,135-i*18,1.6)
    }
    else if(type==='pine'||type==='palm'){
      for(let j=0;j<6;j++){
        const x=j*40-105,h=60+100*rand()
        box(ink,x,-h,4,h)
        for(let k=0;k<5;k++){
          const y=k*12-h,w=12+k*4
          if(type==='pine')shape(ink,[[x-w,y+35],[x,y],[x+w,y+35]])
          else shape(ink,[[x,-h],[x-35+k*17,-h-18],[x-60+k*29,-h+18]])
        }
      }
    }else{
      for(let j=0;j<5;j++){
        const x=(j-2)*68,h=type==='plain'?25+20*rand():type==='dunes'?56+31*rand():105+93*rand()
        const w=type==='karst'?34:115,fill=type==='dunes'?'#b67b50':j%2?'#497c78':'#306767'
        shape(fill,[[x-w,0],[x-w*.27,-h*.77],[x,-h],[x+w*.45,-h*.45],[x+w,0]])
        if(type==='snow')shape(cream,[[x-w*.27,-h*.77],[x,-h],[x+w*.26,-h*.68],[x,-h*.8],[x-9,-h*.72]])
      }
    }
  }
  g.save()
  g.lineJoin='round';g.lineCap='round'
  wash(0,855,['#d3dfd9','#f7e9d4','#ffe2b7','#edc290'])
  circle('#ed8a59',518,555,57)
  circle('#f3ae77',685,588,40)
  for(let i=0;i<5;i++){
    const points=[[0,845]]
    for(let x=0;x<=1200;x+=6){
      const y=592+49*i+55*Math.sin(x/128+i*.65)+40*Math.sin(x/67+i*1.6)+10*Math.sin(x/21)+rand()*9
      points.push([x,y])
    }
    points.push([1200,845])
    shape(['#efbf91','#c2b997','#91aaa0','#608d89','#356d6b'][i],points)
    if(i===2)wash(623,198,['#fff5dc00','#fae8ccaa'])
  }
  wash(803,497,['#fae3c1','#9fbfba','#568c8d','#164951'])
  for(let i=0;i<330;i++){
    const x=rand()*1200,y=rand()*413+805
    box(Math.abs(x-610)<90?'rgba(255,227,162,.46)':'rgba(255,251,223,.27)',x,y,6+rand()*53,.4+2*rand())
  }
  for(let side=0;side<=1;side++){
    const city=side?b:a,theme=themes[city.art].split(' '),x=side?900:300
    g.save();g.translate(x,792)
    motif(theme[side+2])
    if(theme[side+2]!=='sail')shape(ink,[[-200,20],[-102,-10],[0,-4],[98,-8],[205,20]])
    g.restore()
    g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
    g.font='bold 60px serif';g.fillText(city.province,x,362)
    g.font='28px serif';g.fillText(theme[side].split('').join('  '),x,426)
    box(red,x-13,462,26,4)
    for(let i=0;i<6;i++){
      const px=x-174+rand()*320,py=476+rand()*70
      shape(ink,[[px-10,py-4],[px,py+2],[px+9,py-6]],1.7)
    }
  }
  sail(435,915,.64,red);sail(787,927,.68,red)
  for(let side=0;side<=1;side++){
    g.save()
    if(side){g.translate(1200,0);g.scale(-1,1)}
    for(let i=0;i<3;i++){
      const y=938+108*i,w=286+140*i
      shape(['#487976','#215659','#133d46'][i],[[0,y],[w*.57,y+77],[w,y+196],[w+197,y+266],[0,1370]])
      for(let j=0;j<28;j++){
        const x=rand()*w,py=y+x/w*176+rand()*22,h=28+rand()*86
        box(ink,x,py-h,3,h+3)
        for(let k=0;k<4;k++)shape(ink,[[x,py-h+k*10],[x-11-k*2,py-h+33+k*10],[x+11+k*2,py-h+33+k*10]])
      }
    }
    g.restore()
  }
  g.restore()
}
module.exports={paint,themes}
