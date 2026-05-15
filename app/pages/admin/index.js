const { fetchAdminProfile } = require("../../utils/admin-service");

Page({
  data: {
    checking: true,
    isAdmin: false,
    canManageAdmins: false
  },

  onLoad() {
    this.ensureAdmin();
  },

  ensureAdmin() {
    this.setData({ checking: true });
    return fetchAdminProfile({ force: true })
      .then((profile) => {
        const isAdmin = Boolean(profile && profile.isAdmin);
        this.setData({
          isAdmin,
          canManageAdmins: Boolean(profile && profile.canManageAdmins),
          checking: false
        });
        if (!isAdmin) {
          this.blockAccess();
        }
      })
      .catch(() => {
        this.setData({ isAdmin: false, canManageAdmins: false, checking: false });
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

  goCode() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin-codes/index" });
  },

  goFeedbacks() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin-feedbacks/index" });
  },

  goUsers() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin-users/index" });
  }
});
