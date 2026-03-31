Page({
  data: {
    wechatId: "wutonggis" //
  },

  // 1. 复制微信号逻辑
  copyWx() {
    wx.setClipboardData({
      data: this.data.wechatId, //
      success: () => {
        // 提示用户复制成功
        wx.showToast({ 
          title: "微信号已复制", 
          icon: "success" 
        });
      }
    });
  },

  /**
   * 2. 分享给好友
   * 只有定义了此函数，右上角“发送给朋友”按钮才会亮起
   */
  onShareAppMessage() {
    return {
      title: '联系梧桐GIS：获取专业地图制图与技术咨询',
      path: 'packages/about/index' // 请确保此路径与 app.json 中的配置一致
    }
  },

  /**
   * 3. 分享到朋友圈
   * 只有定义了此函数，右上角“分享到朋友圈”按钮才会亮起
   */
  onShareTimeline() {
    return {
      title: '梧桐GIS：专业GIS数据处理与技术定制服务',
      query: '' // 该页面若无特定参数，传空即可
    }
  }
});