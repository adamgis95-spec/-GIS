const app = getApp();
const {
  fetchUserSummary,
  getCachedUserSummary,
  saveUserProfile
} = require("../../utils/user-service");
const { fetchAdminProfile } = require("../../utils/admin-service");

const ADMIN_OPENIDS = new Set([
  "owdyE6-lNHUL1937ysd5di2IXiJA",
  "owdyE6_gY08p0KKkw9OZWxnS1lHY",
  "owdyE6305JtIUNmGQb_KL4kO2yfs"
]);

Page({
  data: {
    summary: {
      profile: null,
      stats: {
        datasetFavorites: 0,
        feedbackCount: 0
      },
      insights: {
        favorite: {
          count: 0,
          percentile: 0,
          progress: 0,
          note: "正在生成收藏活跃度"
        },
        feedback: {
          count: 0,
          percentile: 0,
          progress: 0,
          note: "正在生成反馈活跃度"
        }
      }
    },
    editingNickName: false,
    draftNickName: "",
    isAdmin: false
  },

  onLoad() {
    const cached = getCachedUserSummary();
    if (cached) this.applySummary(cached);
    this.bootstrapPage();
    this.loadAdminAccess();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 4 });
    }
    this.bootstrapPage();
    this.loadAdminAccess();
  },

  onPullDownRefresh() {
    Promise.allSettled([
      this.bootstrapPage({ force: true }),
      this.loadAdminAccess(true)
    ]).finally(() => wx.stopPullDownRefresh());
  },

  applySummary(summary) {
    const nextSummary = {
      ...this.data.summary,
      ...(summary || {}),
      stats: {
        ...(this.data.summary.stats || {}),
        ...(((summary || {}).stats) || {})
      },
      insights: {
        ...(this.data.summary.insights || {}),
        ...(((summary || {}).insights) || {}),
        favorite: {
          ...(((this.data.summary.insights || {}).favorite) || {}),
          ...((((summary || {}).insights || {}).favorite) || {})
        },
        feedback: {
          ...(((this.data.summary.insights || {}).feedback) || {}),
          ...((((summary || {}).insights || {}).feedback) || {})
        }
      }
    };

    if (typeof app.setUserSummary === "function") {
      app.setUserSummary(nextSummary);
    }

    const nickName = (nextSummary && nextSummary.profile && nextSummary.profile.nickName) || "微信用户";
    const isAdminByOpenid = Boolean(nextSummary && nextSummary.openid && ADMIN_OPENIDS.has(nextSummary.openid));

    this.setData({
      summary: nextSummary,
      draftNickName: nickName,
      isAdmin: isAdminByOpenid || this.data.isAdmin
    });
  },

  bootstrapPage(options = {}) {
    const { force = false, preferCache = false } = options;
    return fetchUserSummary({ force, maxAgeMs: preferCache ? 60 * 1000 : 0 })
      .then((summary) => this.applySummary(summary))
      .catch((err) => {
        console.error("load my page failed", err);
      });
  },

  loadAdminAccess(force = false) {
    const summary = this.data.summary || app.globalData.userSummary;
    if (summary && summary.openid && ADMIN_OPENIDS.has(summary.openid)) {
      this.setData({ isAdmin: true });
      return Promise.resolve();
    }

    return fetchAdminProfile({ force, maxAgeMs: 5 * 60 * 1000 })
      .then((profile) => {
        this.setData({ isAdmin: Boolean(profile && profile.isAdmin) });
      })
      .catch(() => {
        this.setData({ isAdmin: false });
      });
  },

  onEditNickName() {
    const nickName = (this.data.summary && this.data.summary.profile && this.data.summary.profile.nickName) || "微信用户";
    this.setData({
      editingNickName: true,
      draftNickName: nickName
    });
  },

  onNickNameInput(e) {
    this.setData({ draftNickName: e.detail.value || "" });
  },

  onCancelNickName() {
    const nickName = (this.data.summary && this.data.summary.profile && this.data.summary.profile.nickName) || "微信用户";
    this.setData({
      editingNickName: false,
      draftNickName: nickName
    });
  },

  onSaveNickName() {
    const nickName = (this.data.draftNickName || "").trim();
    if (!nickName) {
      wx.showToast({ title: "请输入昵称", icon: "none" });
      return;
    }

    saveUserProfile({
      nickName,
      avatarUrl: "/assets/newpic.jpg"
    })
      .then((summary) => {
        this.applySummary(summary);
        this.setData({ editingNickName: false });
        wx.showToast({ title: "昵称已更新", icon: "none" });
      })
      .catch((err) => {
        console.error("save nickname failed", err);
        wx.showToast({ title: "保存失败", icon: "none" });
      });
  },

  goFavoritesPage() {
    wx.navigateTo({ url: "/pages/my-favorites/index" });
  },

  goFeedbackPage() {
    wx.navigateTo({ url: "/pages/my-feedback/index" });
  },

  goContactPage() {
    wx.navigateTo({ url: "/pages/contact-page/index" });
  },

  goAboutPage() {
    wx.navigateTo({ url: "/packages/about/index" });
  },

  showAccountInfo() {
    wx.showModal({
      title: "账号与安全",
      content: "当前版本沿用微信登录态，后续如增加手机号绑定、设备管理或安全提醒，会优先放在这里。",
      showCancel: false
    });
  },

  showPrivacyInfo() {
    wx.showModal({
      title: "隐私说明",
      content: "当前页面仅展示收藏、反馈和基础资料信息；如后续扩展数据采集范围，会在这里补充完整说明。",
      showCancel: false
    });
  },

  goAdminPage() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin/index" });
  },

  goServicesPage() {
    wx.navigateTo({ url: "/pages/services/index" });
  },

  switchMainTab(e) {
    const url = e.currentTarget.dataset.url;
    if (!url || `/${this.route}` === url) return;
    wx.switchTab({ url });
  }
});
