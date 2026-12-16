const model = require('./model')
const diagrams = require('./diagrams')
const studio = require('./studio')
const credits = require('./credits')
const {resolveArt} = require('./artwork')
const directory = require('./directory')
const profiles = require('./profiles')
const recentKey = 'geolove-recent'

// Reading time for each chapter, plus a short wallpaper preview before the postcard.
const seconds=[0,7,7,8,9,9,8,7,9,8,8,5]
const detailTimes={towns:4200,year:6500,card:9000}

function findCanvas(page,id) {
  return new Promise((resolve,reject)=>{
    wx.createSelectorQuery().in(page).select('#'+id).fields({ node:true,size:true,rect:true },res=>{
      if (res && res.node && res.width && res.height) resolve(res)
      else reject(new Error('Canvas 未就绪 '+id))
    }).exec()
  })
}
function firstTouch(event) {
  return (event.touches && event.touches[0]) || (event.changedTouches && event.changedTouches[0]) || event.detail
}

Page({
  data: {
    step:0, people:[], choices:model.choices, dateText:'', scene:'', images:{}, modal:'', side:0,
    preparing:false, search:'', pickerTab:'hot', group:'', areaList:directory.areas, letters:directory.letters,
    recent:[], matches:[], quick:directory.items(directory.hot.filter(id=>!model.choices.some(c=>c.id===id))),
    playing:false, hidden:false, duration:0,
    autoSheet:false, sheetDuration:0, townPage:0, townPages:1, townRows:6, townAnchor:'', cardNext:false,
    indices:[1,2,3,4,5,6,7,8,9,10], chapter:{}, info:{}, probe:{}, mid:{}, river:0,
    files:[], joined:'', card:'', split:false, generating:false, failed:false, saving:false,
    chartFailed:false, credits:'', showCredits:false
  },
  onLoad(query) {
    const {a,b,date}=model.selection(query)
    this._alive=true
    this._revision=0
    this._jobs=Promise.resolve()
    this._recent=[]
    try {
      const ids=wx.getStorageSync && wx.getStorageSync(recentKey)
      if(Array.isArray(ids))this._recent=ids.filter(id=>directory.byId[id]).slice(0,4)
    }catch(e){}
    this._scale=Math.min(3,(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||2)
    this._shared=date!==model.shanghaiDate()
    this.resetPair(a,b,date)
    if(wx.onNetworkStatusChange && wx.offNetworkStatusChange) {
      this._network=({isConnected})=>{
        if(!this._alive || !isConnected)return
        this.loadArt()
        if(this.data.step===11 && this.data.failed)this.retry()
      }
      wx.onNetworkStatusChange(this._network)
    }
  },
  onResize() {
    if(this._alive) this.drawGraph()
  },
  onHide() {
    this.freeze()
    this.stopChart(true)
    this.setData({hidden:true})
  },
  onShow() {
    if(!this.data.hidden)return
    this.setData({hidden:false},()=>this.schedule())
  },
  onUnload() {
    this._alive=false
    this.freeze()
    this.stopChart()
    if(this._network)wx.offNetworkStatusChange(this._network)
    this._revision++
    clearTimeout(this._timer)
    this._model=null
  },
  resetPair(a,b,date=model.shanghaiDate()) {
    this.freeze()
    this.stopChart()
    clearTimeout(this._timer)
    this._revision++
    this._pair={a,b,date}
    this._model=null
    this._fromRiver=null
    this.setData(Object.assign(model.cover(a,b,date),{
      step:0,playing:false,duration:0,modal:'',autoSheet:false,cardNext:false,townAnchor:'',preparing:false,
      chapter:{},info:{},files:[],joined:'',card:'',failed:false,generating:false,split:false,river:0
    }))
    this.loadArt()
  },
  loadArt() {
    const {modal,scene,choices,people,images}=this.data
    const stamps=(modal==='cities'?choices:people).map(item=>item.stamp)
    // Store paths by artwork, so a slow request cannot switch the newly selected city.
    for(const key of new Set([scene,...stamps])) {
      if(!key || images[key])continue
      resolveArt(key).then(path=>{
        if(this._alive && this.data.images[key]!==path)this.setData({['images.'+key]:path})
      }).catch(()=>{
        // The local cover stays available offline. Retry when the user reconnects.
      })
    }
  },
  swap() {
    const {a,b,date}=this._pair
    this.resetPair(b,a,date)
  },
  openPicker(e) {
    const side=Number(e.currentTarget.dataset.side)
    this.setData({modal:'cities',side,search:'',pickerTab:'hot',group:'',matches:[],
      recent:directory.items(this._recent)})
    this.loadArt()
  },
  pickerTab(e) {
    const pickerTab=e.currentTarget.dataset.tab
    const city=this.data.side?this._pair.b:this._pair.a
    const group=pickerTab==='area'?city.art:pickerTab==='letter'?city.py[0].toUpperCase():''
    this.setData({pickerTab,group,search:'',matches:group?directory.find('',pickerTab,group):[]})
  },
  pickGroup(e) {
    const group=e.currentTarget.dataset.group
    this.setData({group,matches:directory.find('',this.data.pickerTab,group)})
  },
  filterCities(e) {
    const search=e.detail.value.trim()
    const {pickerTab,group}=this.data
    this.setData({search,matches:!search && !group?[]:directory.find(search,pickerTab,group)})
  },
  clearSearch() {this.filterCities({detail:{value:''}})},
  choose(e) {
    const {a,b}=this._pair
    const id=e.currentTarget.dataset.id
    const next=model.selection(this.data.side?{from:a.id,to:id}:{from:id,to:b.id})
    if(id===(this.data.side?a:b).id || !directory.byId[id])return
    this._recent=[id,...this._recent.filter(x=>x!==id)].slice(0,4)
    try{if(wx.setStorageSync)wx.setStorageSync(recentKey,this._recent)}catch(e){}
    this._shared=false
    this.resetPair(next.a,next.b)
  },
  home() {
    const {a,b}=this._pair
    this._shared=false
    if(this.data.step===10) this.bar(false)
    this.resetPair(a,b)
    wx.pageScrollTo({scrollTop:0,duration:0})
  },
  bar(night) {
    wx.setNavigationBarColor({frontColor:night?'#ffffff':'#000000',
      backgroundColor:night?'#102c41':'#fcf0d9', animation:{duration:180,timingFunc:'easeIn'}})
  },
  // Accumulate only visible reading time. The progress bar runs in WXSS.
  freeze() {
    if(this._advance==null)return
    clearTimeout(this._advance)
    this._advance=null
    this._remaining=Math.max(0,this._deadline-Date.now())
  },
  schedule() {
    const {step,playing,modal,autoSheet,hidden,files,cardNext,generating}=this.data
    if(!this._alive || !playing || hidden || (modal && !autoSheet) || !seconds[step] || this._advance!=null)return
    if(step===11 && (!files.length || generating || !cardNext))return
    const revision=this._revision
    this._deadline=Date.now()+this._remaining
    const timer=setTimeout(()=>{
      if(this._advance!==timer || revision!==this._revision)return
      this._advance=null
      if(this._alive && this.data.playing && !this.data.hidden)this.advanceStory()
    },this._remaining)
    this._advance=timer
  },
  pause() {
    this.stopChart(true)
    if(!this.data.playing)return
    this.freeze()
    this.setData({playing:false})
  },
  togglePlay() {
    if(!seconds[this.data.step] || (this.data.modal && !this.data.autoSheet))return
    if(this.data.step===11 && !this.data.cardNext)return
    if(this.data.playing)return this.pause()
    this.setData({playing:true},()=>this.schedule())
  },
  tapPage(e) {
    if(this.data.modal || this.data.step!==Number(e.currentTarget.dataset.step))return
    // Ignore an accidental second tap just as a new slide enters.
    if(this.data.step && Date.now()-this._entered<350)return
    if(this.data.playing && this.data.step<11)this.advanceStory()
    else this.next()
  },
  advanceStory() {
    const {step,modal,autoSheet,info,townRows,townPage,townPages,card,cardNext}=this.data
    if(modal && !autoSheet)return
    this.freeze()
    if(autoSheet) {
      if(modal==='towns' && townPage+1<townPages) {
        // Keep a row from the preceding screen so the route stays easy to follow.
        const first=Math.round((townPage+1)*(info.towns.length-townRows)/(townPages-1))
        this._remaining=detailTimes.towns
        this.setData({townPage:townPage+1,townAnchor:'town-'+first},()=>this.schedule())
        return
      }
      return this.closeSheet()
    }
    if(step===3 && info.towns.length && !this._seenDetail)return this.showDetail('towns')
    if(step===8 && info.daylight && info.longest && !this._seenDetail)return this.showDetail('year')
    if(step===11 && cardNext) {
      if(card)return this.showDetail('card')
      if(!this.data.generating && this.data.joined)this.renderArt(true,true)
      return
    }
    this.next()
  },
  showDetail(modal) {
    this.stopChart(true)
    const patch={modal,autoSheet:true,sheetDuration:detailTimes[modal]}
    if(modal==='towns') {
      const {windowWidth=375,windowHeight=640}=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
      const count=this.data.info.towns.length
      const rows=Math.min(count,10,Math.max(3,Math.floor(.52*windowHeight*750/windowWidth/84)))
      const pages=1+Math.ceil((count-rows)/Math.max(1,rows-1))
      Object.assign(patch,{townRows:rows,townPage:0,townPages:pages,townAnchor:'town-0'})
    }
    this._remaining=detailTimes[modal]
    const revision=this._revision
    this.setData(patch,()=>{
      if(revision!==this._revision || this.data.modal!==modal)return
      if(modal==='year')this.drawGraph(true)
      this.schedule()
    })
  },
  touchList() {
    if(this.data.autoSheet)this.pause()
  },
  replay() {
    if(this.data.step===11 && !this.data.modal)this.move(1,null,true)
  },
  next() {
    const step=this.data.step
    if (step===11 || this.data.modal || this.data.preparing) return
    if(!step) {
      const {a,b}=this._pair
      const pending=profiles.prepare(a,b)
      if(pending) {
        const revision=this._revision
        this.setData({preparing:true})
        return pending.then(()=>{
          if(!this._alive || this._revision!==revision)return
          this.setData({preparing:false})
          if(!this.data.modal && !this.data.hidden)this.startReport()
        })
      }
      return this.startReport()
    }
    this.move(step+1,null,this.data.playing)
  },
  startReport() {
    const {a,b,date}=this._pair
    const key=this._shared?date:model.shanghaiDate()
    this._pair.date=key
    this._model=model.report(a,b,key)
    this.move(1,null,true)
  },
  back() {
    if (this.data.step<=1) return this.home()
    if (this.data.step===4 && this._fromRiver!==null) {
      this._fromRiver=null
      return this.move(5,null,false)
    }
    this.move(this.data.step-1,null,false)
  },
  move(step,position,auto) {
    const r=this._model
    if(!r)return
    this.freeze()
    this.stopChart()
    clearTimeout(this._timer)
    const rev=++this._revision
    this._entered=Date.now()
    this._seenDetail=false
    this._remaining=seconds[step]*1000
    if(step!==4)this._fromRiver=null
    if(this.data.step===10 || step===10)this.bar(step===10)
    const patch={step,playing:!!auto && !!seconds[step],duration:this._remaining,
      modal:'',autoSheet:false,townAnchor:'',cardNext:step===11 && !!auto,
      chapter:r.chapters[step]||{},chartFailed:false,failed:false,generating:false}
    if(step===1) {
      patch.info=r.display
      patch.dateText=model.cover(r.a,r.b,r.date).dateText
    }
    if(step===4) {
      this._plot=null
      patch.probe=model.probe(r,position==null?r.way.index:position)
    }
    if(step===6)patch.mid=model.middle(r,500)
    if(step===11){
      patch.split=false
      patch.generating=!this.data.files.length
    }
    wx.pageScrollTo({scrollTop:0,duration:0})
    this.setData(patch,()=>{
      if(rev!==this._revision)return
      if(step===11) {
        if(this.data.files.length) this.reveal(rev)
        else this.renderArt(false)
      } else {
        this.schedule()
        // Manual turns also get an entrance. A selected terrain point opens fully drawn.
        this.drawGraph(position==null)
      }
    })
  },
  stopChart(finish=false) {
    if(this._stopChart)this._stopChart(finish)
    this._stopChart=null
  },
  async drawGraph(animate=false) {
    const id=this.data.modal==='year'?'year':this.data.step
    if(!diagrams.charts[id] || !this._model)return
    const revision=this._revision
    try {
      const rect=await findCanvas(this,id==='year'?'annual':'diagram')
      if(this._revision!==revision || (id==='year' && this.data.modal!=='year'))return
      this.stopChart()
      if(id===4)this._plot={left:rect.left,width:rect.width}
      this._stopChart=diagrams.draw(rect.node,rect.width,rect.height,this._scale,id,this._model,
        animate===true && !this.data.hidden && (id==='year' || !this.data.modal))
      if(this.data.chartFailed)this.setData({chartFailed:false})
    } catch(error) {
      if(this._revision===revision && this._alive && id!=='year') {
        this.pause()
        this.setData({chartFailed:true})
      }
    }
  },
  openSheet(e) {
    this.freeze()
    this.stopChart(true)
    const modal=e.currentTarget.dataset.sheet
    if(modal==='towns' || modal==='year')this._seenDetail=true
    const patch={modal,autoSheet:false,townAnchor:''}
    if(modal==='about')Object.assign(patch,{credits,showCredits:false})
    this.setData(patch,()=>{if(modal==='year')this.drawGraph(true)})
  },
  toggleCredits() {this.setData({showCredits:!this.data.showCredits})},
  closeSheet() {
    const {autoSheet,modal,step,playing}=this.data
    if(!modal)return
    if(modal==='year')this.stopChart()
    if(autoSheet) {
      this.freeze()
      if(modal!=='card')return this.move(step+1,null,playing)
      this.setData({modal:'',autoSheet:false,cardNext:false,playing:false})
      return
    }
    this.setData({modal:''},()=>this.schedule())
  },
  noop() {},
  toTerrain(e) {
    const position=Number(e.currentTarget.dataset.pos)
    if(!Number.isInteger(position)||position<0||position>=this._model.way.heights.length)return
    this._fromRiver=this.data.step===5?this.data.river:null
    this.move(4,position,false)
  },
  drag(e) {
    this.pause()
    const rect=this._plot,touch=firstTouch(e)
    if(!rect || !touch || this.data.step!==4)return
    const x=typeof touch.clientX==='number'?touch.clientX-rect.left:touch.x
    if(!Number.isFinite(x))return
    const t=Math.min(1,Math.max(0,x/rect.width))
    this.setData({probe:model.probe(this._model,Math.round(t*(this._model.way.heights.length-1)))})
  },
  peak() {this.pause();this.setData({probe:model.probe(this._model,this._model.way.index)})},
  pickRiver(e) {this.pause();this.setData({river:Number(e.currentTarget.dataset.i)})},
  slide(e) {this.pause();this.setData({mid:model.middle(this._model,Number(e.detail.value))})},
  center() {this.pause();this.setData({mid:model.middle(this._model,500)})},
  reveal(rev) {
    clearTimeout(this._timer)
    this.schedule()
    this._timer=setTimeout(()=>{
      if(this._alive && this._revision===rev)this.setData({split:true})
    },1500)
  },
  mode(e) {
    this.pause()
    clearTimeout(this._timer)
    this.setData({split:e.currentTarget.dataset.mode==='split'})
  },
  renderArt(card,automatic=false) {
    const revision=this._revision
    const valid=()=>this._alive && this._revision===revision
    const r=this._model
    this.setData({generating:true,failed:false})
    // A fast back/next action must not reuse a half-written canvas from a prior pair.
    this._jobs=this._jobs.then(async ()=>{
      if(!valid())return
      const {node}=await findCanvas(this,'studio')
      if(!valid())return
      if(card) {
        const path=await studio.postcard(node,r,this.data.joined)
        if(valid()) {
          // Never replace a sheet the reader opened while the image was rendering.
          if(automatic) {
            this._remaining=0
            this.setData({card:path,generating:false},()=>this.schedule())
          } else {
            this.setData({card:path,modal:this.data.modal || 'card',generating:false})
          }
        }
      } else {
        const {files,joined}=await studio.walls(node,r)
        if(valid()){
          this.setData({files,joined,generating:false})
          this.reveal(revision)
        }
      }
      node.width=1
      node.height=1
    }).catch(error=>{
      if(!valid())return
      console.error('隔着山河 画布导出失败',error)
      this.setData({generating:false,failed:!card,playing:false,cardNext:false})
      if(card)wx.showToast({title:'明信片生成失败，请重试',icon:'none'})
    })
  },
  retry(){ if(!this.data.generating)this.renderArt(false) },
  makeCard() {
    if(this.data.generating)return
    this.freeze()
    this.setData({playing:false,cardNext:false,autoSheet:false})
    if(this.data.card) this.setData({modal:'card'})
    else this.renderArt(true)
  },
  preview(e) {
    this.pause()
    const urls=this.data.modal==='card'?[this.data.card]:this.data.split?this.data.files:[this.data.joined]
    wx.previewImage({urls,current:urls[Number(e.currentTarget.dataset.i)||0]})
  },
  async save(e) {
    if(this.data.saving)return
    this.pause()
    const key=e.currentTarget.dataset.i
    const files=key==='both'?this.data.files:key==='card'?[this.data.card]:[this.data.files[Number(key)]]
    if(!files.length || !files.every(Boolean))return
    this.setData({saving:true})
    try {await studio.saveFiles(files)}
    finally {if(this._alive)this.setData({saving:false})}
  },
  onShareAppMessage() {
    const {a,b,date}=this._pair
    return model.share(a,b,date)
  },
  onShareTimeline() {
    const result=this.onShareAppMessage()
    return {title:result.title,query:result.path.split('?')[1]}
  }
})
