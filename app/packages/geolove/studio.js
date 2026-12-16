const {resolveArt} = require('./artwork')
const B = 'beijingZhuhai', W = 'wuhan', N = 'nanchang'
const order = ['beijing','wuhan','nanchang','zhuhai']
const masters={'11':'beijing','42':'wuhan','36':'nanchang','44':'zhuhai'}
const sources = { beijing:[B,null], wuhan:[W,N], nanchang:[N,W], zhuhai:[null,B] }

function composition(a,b) {
  if(!order.includes(a)||!order.includes(b)||a===b)return null
  const reverse=order.indexOf(a)>order.indexOf(b)
  return { reverse, left:sources[reverse?b:a][0], right:sources[reverse?a:b][1] }
}

function load(canvas,src) {
  return new Promise((resolve,reject)=>{
    const img=canvas.createImage()
    img.onload=()=>resolve(img)
    img.onerror=reject
    img.src=src
  })
}
function exportPng(canvas) {
  return new Promise((resolve,reject)=>{
    wx.canvasToTempFilePath({canvas,destWidth:canvas.width,destHeight:canvas.height,
      fileType:'png',success:res=>resolve(res.tempFilePath),fail:reject})
  })
}
function thread(g,h) {
  g.save()
  g.translate(450,904*h/1305)
  g.beginPath()
  g.moveTo(0,0)
  g.bezierCurveTo(26,3,41,42,92,27)
  g.bezierCurveTo(141,12,117,-21,93,0)
  g.bezierCurveTo(71,20,112,36,152,36)
  g.bezierCurveTo(210,36,227,-18,269,2)
  g.quadraticCurveTo(295,14,322,8*h/1305)
  g.lineCap='round'
  g.strokeStyle='rgba(255,223,175,.68)'
  g.lineWidth=4.4
  g.stroke()
  g.strokeStyle='#cc2822'
  g.lineWidth=2.7
  g.stroke()
  g.restore()
}

// Keep one full composition in memory. The seam, hands and thread use original art coordinates.
async function compose(canvas,r) {
  const plan=composition(masters[r.a.art]||r.a.id,masters[r.b.art]||r.b.id)
  let left,right
  if(plan) {
    try {
      const [leftPath,rightPath]=await Promise.all([resolveArt(plan.left),resolveArt(plan.right)])
      left=await load(canvas,leftPath)
      right=leftPath===rightPath?left:await load(canvas,rightPath)
    } catch(err) {
      // The province panorama also works on the first visit without a network connection.
    }
  }
  if(!left || !right){
    canvas.width=1200
    canvas.height=1300
    const g=canvas.getContext('2d')
    require('./panorama').paint(g,r.a,r.b)
    thread(g,1305)
    r.illustration='山河绘卷'
    return
  }
  r.illustration='AI 插画'
  const h=Math.min(left.height,right.height)
  canvas.width=1200
  canvas.height=1300
  const g=canvas.getContext('2d')
  g.save()
  if(plan.reverse) {
    g.translate(1200,0)
    g.scale(-1,1)
  }
  g.translate(-2,-Math.floor((h-1300)/2))
  g.drawImage(left,0,0)
  if(right!==left) {
    // Blend only the open water, without a second full-sized transparent canvas.
    for(let x=599;x<683;x+=3) {
      g.globalAlpha=(x-597.5)/84
      g.drawImage(right,x,0,3,h,x,0,3,h)
    }
    g.globalAlpha=1
    g.drawImage(right,683,0,right.width-683,h,683,0,right.width-683,h)
  }
  thread(g,h)
  g.restore()
}

async function walls(canvas,r) {
  await compose(canvas,r)
  const joined=await exportPng(canvas)
  // Read physical pixels before resizing the drawing buffer. WeChat's export
  // crop rectangle is in layout units, which vary with the simulator and DPR.
  const g=canvas.getContext('2d')
  const parts=[g.getImageData(0,0,600,1300),g.getImageData(600,0,600,1300)]
  canvas.width=600
  canvas.height=1300
  const target=canvas.getContext('2d')
  const files=[]
  for(const part of parts) {
    target.putImageData(part,0,0)
    files.push(await exportPng(canvas))
  }
  return {joined,files}
}

async function postcard(canvas,r,joined) {
  const image=await load(canvas,joined)
  canvas.width=1080
  canvas.height=1536
  const g=canvas.getContext('2d')
  g.fillStyle='#fff6e5'
  g.fillRect(0,0,1080,1536)
  g.drawImage(image,0,230,1200,915,40,40,1000,763)
  function text(value,x,y,size,color,align='left',width=940) {
    g.fillStyle=color
    g.textAlign=align
    g.font=size+'px serif'
    const length=g.measureText(value).width
    if(length>width)g.font=Math.floor(size*width/length)+'px serif'
    g.fillText(value,x,y)
  }
  const ink='#183f40'
  text(r.a.name+' × '+r.b.name,65,925,78,ink,'left',710)
  text(r.date,1015,920,34,'#a13829','right')
  r.lines.forEach(([label,value],index)=>{
    const y=1020+index*89
    g.fillStyle='#deccb0'
    g.fillRect(65,y-57,950,2)
    text(label,65,y,31,'#8c5038')
    text(value,1015,y,36,ink,'right',710)
  })
  text('隔着山河',65,1480,56,ink)
  text(r.illustration||'AI 插画',1015,1472,26,'#51655c','right')
  return exportPng(canvas)
}

// Only request album access in response to the user's save button.
function saveOne(filePath) {
  return new Promise((resolve,reject)=>wx.saveImageToPhotosAlbum({filePath,success:resolve,fail:reject}))
}
async function saveFiles(files) {
  let saved=0
  try {
    for(const file of files) {
      await saveOne(file)
      saved++
    }
    wx.showToast({title:saved===2?'两张壁纸已保存':'已保存到相册',icon:'success'})
  } catch (e) {
    if (saved) {
      wx.showToast({title:'首张已存，请单独保存第二张',icon:'none'})
    } else if (/privacy|隐私/i.test(e.errMsg||'')) {
      wx.showToast({title:'未取得隐私授权，无法保存',icon:'none'})
    } else if (/auth|deny|denied|permission|授权/i.test(e.errMsg||'')) {
      wx.showModal({title:'无法保存图片',content:'需要允许写入相册才能保存图片。',confirmText:'去设置',
        success:res=>{if(res.confirm)wx.openSetting({})}})
    } else wx.showToast({title:'保存失败，请重试',icon:'none'})
  }
}
module.exports={walls,compose,composition,postcard,saveFiles}
