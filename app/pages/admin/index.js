const { fetchAdminProfile, importAllContentFromStorage } = require("../../utils/admin-service");

Page({
  data: {
    checking: true,
    isAdmin: false,
    importing: false
  },

  onLoad() {
    this.ensureAdmin();
  },

  ensureAdmin() {
    this.setData({ checking: true });
    return fetchAdminProfile({ force: true })
      .then((profile) => {
        const isAdmin = Boolean(profile && profile.isAdmin);
        this.setData({ isAdmin, checking: false });
        if (!isAdmin) {
          this.blockAccess();
        }
      })
      .catch(() => {
        this.setData({ isAdmin: false, checking: false });
        this.blockAccess();
      });
  },

  blockAccess() {
    wx.showToast({ title: "无权限访问", icon: "none" });
    setTimeout(() => {
      wx.navigateBack({ fail: () => wx.reLaunch({ url: "/pages/my/index" }) });
    }, 500);
  },

  goDatasets() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin-datasets/index" });
  },

  goNews() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin-news/index" });
  },

  goTutorials() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin-tutorials/index" });
  },

  goFeedbacks() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin-feedbacks/index" });
  },

  importAll() {
    if (!this.data.isAdmin || this.data.importing) return;

    wx.showModal({
      title: "导入确认",
      content: "会把云存储中的 datasets.json、new.json、tutorials.json 同步导入数据库，确认继续吗？",
      success: (res) => {
        if (!res.confirm) return;
        this.setData({ importing: true });
        importAllContentFromStorage()
          .then((data) => {
            wx.showToast({
              title: `数据${data.datasets} 新闻${data.news} 教程${data.tutorials}`,
              icon: "none",
              duration: 2500
            });
          })
          .catch((err) => {
            console.error("import all content failed", err);
            wx.showToast({ title: "导入失败", icon: "none" });
          })
          .finally(() => {
            this.setData({ importing: false });
          });
      }
    });
  }
});
