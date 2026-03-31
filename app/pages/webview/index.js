Page({
  data: {
    targetUrl: ""
  },
  onLoad(query) {
    const { url } = query || {};
    if (!url) {
      wx.showToast({ title: "暂无链接", icon: "none" });
      return;
    }
    // decode URI component from导航参数
    const decoded = decodeURIComponent(url);
    this.setData({ targetUrl: decoded });
  }
});
