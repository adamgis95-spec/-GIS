// The same CloudBase environment as app.js and cloudfunctions/contentjson.
// Keep a version immutable. Change the directory and version together for new artwork.
const storage = 'cloud://cloud1-2gjrv96d6df9b96f.636c-cloud1-2gjrv96d6df9b96f-1329417168/'
const version = 'geolove-v1'
const names = {
  beijingZhuhai: 'beijing-zhuhai.jpg',
  wuhan: 'wuhan-nanchang.jpg',
  nanchang: 'nanchang-wuhan.jpg',
  portrait: 'portrait.jpg',
  mist: 'mist.jpg'
}
const pending = Object.create(null)
const temporary = Object.create(null)

function download(fileID) {
  return new Promise((resolve,reject)=>{
    if (!wx.cloud || !wx.cloud.downloadFile) return reject(new Error('云存储不可用'))
    let task
    const timer=setTimeout(()=>{
      reject(new Error('插画下载超时'))
      if(task && task.abort) task.abort()
    },20000)
    try {
      task=wx.cloud.downloadFile({
        fileID,
        success(res) {
          clearTimeout(timer)
          if(res.tempFilePath) resolve(res.tempFilePath)
          else reject(new Error('插画下载失败'))
        },
        fail(err) { clearTimeout(timer); reject(err) }
      })
    } catch(err) { clearTimeout(timer); reject(err) }
  })
}

function readable(path,wall) {
  return new Promise(resolve=>{
    wx.getImageInfo({src:path,
      success:img=>resolve(wall ? img.width===1205 && img.height>=1300 : img.width>0 && img.height>0),
      fail:()=>resolve(false)})
  })
}

async function localFile(key) {
  const name=names[key]
  if(!Object.prototype.hasOwnProperty.call(names,key)) throw new Error('未知插画')
  const fs=wx.getFileSystemManager()
  const wall=key!=='mist' && key!=='portrait'
  const dest=wx.env.USER_DATA_PATH+'/'+version+'-'+name
  const exists=await new Promise(resolve=>fs.access({
    path:dest,success:()=>resolve(true),fail:()=>resolve(false)
  }))
  if(exists && await readable(dest,wall)) return dest
  if(temporary[key] && await readable(temporary[key],wall)) return temporary[key]

  const src=await download(storage+version+'/'+name)
  if(!await readable(src,wall)) throw new Error('插画不可用')
  // A full user directory must not block wallpaper export from the temporary file.
  const saved=await new Promise(resolve=>fs.copyFile({
    srcPath:src,destPath:dest,success:()=>resolve(true),fail:()=>resolve(false)
  }))
  if(saved) return dest
  temporary[key]=src
  return src
}

// Cover, picker and Canvas share one in-flight transfer per image. Allow retries on failure.
function resolveArt(key) {
  if(!pending[key]) {
    const request=localFile(key)
    pending[key]=request
    const clear=()=>{ delete pending[key] }
    request.then(clear,clear)
  }
  return pending[key]
}

module.exports={resolveArt}
