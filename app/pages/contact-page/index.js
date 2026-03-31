Page({
  data: {
    wechatId: "wutonggis",
    qrCodeUrl: "/assets/my.jpg" // 确保这里是你二维码的正确路径
  },

  // 1. 复制微信号
  copyWx() {
    wx.setClipboardData({
      data: this.data.wechatId,
      success: () => {
        wx.showToast({ title: "已复制微信号", icon: "success" });
      }
    });
  },

  // 2. 预览二维码（支持大图查看）
  previewImage() {
    wx.previewImage({
      urls: [this.data.qrCodeUrl], // 需要是数组形式
      current: this.data.qrCodeUrl
    });
  },

  // 3. 保存二维码到相册
  saveQrCode() {
    // 获取授权
    wx.getSetting({
      success: (res) => {
        if (!res.authSetting['scope.writePhotosAlbum']) {
          wx.authorize({
            scope: 'scope.writePhotosAlbum',
            success: () => {
              this.doSaveImg();
            },
            fail: () => {
              wx.showModal({
                title: '提示',
                content: '需要您授权保存图片到相册',
                showCancel: false
              });
            }
          });
        } else {
          this.doSaveImg();
        }
      }
    });
  },

  // 执行保存图片逻辑
  doSaveImg() {
    wx.showLoading({ title: '保存中...' });
    
    // 使用 getImageInfo 获取临时路径来保存，兼容性更好
    wx.getImageInfo({
      src: this.data.qrCodeUrl,
      success: (res) => {
        wx.saveImageToPhotosAlbum({
          filePath: res.path,
          success: () => {
            wx.hideLoading();
            wx.showToast({ title: '已保存到相册', icon: 'success' });
          },
          fail: (err) => {
            wx.hideLoading();
            wx.showToast({ title: '保存失败', icon: 'none' });
          }
        });
      },
      fail: () => {
        wx.hideLoading();
        // 如果获取失败，提示用户长按
        wx.showToast({ title: '请长按图片保存', icon: 'none' });
      }
    });
  },

  // --- 新增分享功能 ---

  /**
   * 分享给好友
   */
  onShareAppMessage() {
    return {
      title: '联系梧桐GIS：获取专业地图制图与技术咨询',
      path: 'pages/contact-page/index', // 这里的路径需与 app.json 中该页面的路径一致
      imageUrl: this.data.qrCodeUrl // 使用二维码作为分享封面
    }
  },

  /**
   * 分享到朋友圈
   */
  onShareTimeline() {
    return {
      title: '梧桐GIS：专注GIS数据处理与技术服务',
      query: '', 
      imageUrl: this.data.qrCodeUrl
    }
  }
});