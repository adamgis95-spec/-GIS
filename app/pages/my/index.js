const app = getApp();
const {
  fetchUserSummary,
  getCachedUserSummary,
  saveUserProfile,
  listFavorites,
  listFeedback,
  toggleFavorite
} = require("../../utils/user-service");
const { fetchAdminProfile } = require("../../utils/admin-service");

const MY_CENTER_CACHE_TTL_MS = 30 * 1000;
const ADMIN_OPENIDS = new Set([
  "owdyE6-lNHUL1937ysd5di2IXiJA",
  "owdyE6_gY08p0KKkw9OZWxnS1lHY",
  "owdyE6305JtIUNmGQb_KL4kO2yfs"
]);

function formatDate(value) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatFavoriteList(list) {
  return (list || []).map((item) => ({
    ...item,
    displayDate: formatDate(item.createdAt)
  }));
}

function formatFeedbackList(list) {
  return (list || []).map((item) => ({
    ...item,
    displayDate: formatDate(item.createdAt)
  }));
}

Page({
  data: {
    loading: true,
    activeTab: "favorites",
    summary: null,
    datasetFavorites: [],
    feedbackList: [],
    favoritesLoading: false,
    feedbackLoading: false,
    favoritesLoaded: false,
    feedbackLoaded: false,
    editingNickName: false,
    draftNickName: "",
    isAdmin: false
  },

  onLoad(options) {
    if (options && options.tab) {
      this.setData({ activeTab: options.tab });
    }

    this._skipNextShowRefresh = true;
    const hasCache = this.applyCachedData();
    if (!hasCache) {
      const cachedSummary = getCachedUserSummary();
      if (cachedSummary) {
        this.applySummary(cachedSummary, { loading: false });
      }
    }
    this.bootstrapPage({ showLoading: !hasCache, force: !hasCache });
    this.loadAdminAccess();
  },

  onShow() {
    if (this._skipNextShowRefresh) {
      this._skipNextShowRefresh = false;
      return;
    }
    if (this.shouldRefreshCache()) {
      this.bootstrapPage({ showLoading: false, force: false });
    }
    this.loadAdminAccess();
  },

  onPullDownRefresh() {
    Promise.allSettled([
      this.bootstrapPage({ showLoading: false, force: true }),
      this.loadAdminAccess(true)
    ]).finally(() => wx.stopPullDownRefresh());
  },

  applySummary(summary, extra = {}) {
    if (typeof app.setUserSummary === "function") {
      app.setUserSummary(summary);
    }

    const nickName = (summary && summary.profile && summary.profile.nickName) || "微信用户";
    const isAdminByOpenid = Boolean(summary && summary.openid && ADMIN_OPENIDS.has(summary.openid));
    this.setData({
      summary,
      draftNickName: nickName,
      isAdmin: isAdminByOpenid || this.data.isAdmin,
      ...extra
    });
  },

  shouldRefreshCache() {
    const cache = app.globalData.myCenterCache;
    if (!cache || !cache.updatedAt) return true;
    return Date.now() - cache.updatedAt > MY_CENTER_CACHE_TTL_MS;
  },

  applyCachedData() {
    const cache = app.globalData.myCenterCache;
    if (!cache || !cache.summary) return false;

    this.applySummary(cache.summary, {
      datasetFavorites: cache.datasetFavorites || [],
      feedbackList: cache.feedbackList || [],
      favoritesLoaded: Array.isArray(cache.datasetFavorites),
      feedbackLoaded: Array.isArray(cache.feedbackList),
      loading: false
    });
    return true;
  },

  updateMyCenterCache(summary, datasetFavorites, feedbackList) {
    if (typeof app.setMyCenterCache === "function") {
      app.setMyCenterCache({
        summary: summary || this.data.summary,
        datasetFavorites: datasetFavorites || this.data.datasetFavorites || [],
        feedbackList: feedbackList || this.data.feedbackList || [],
        updatedAt: Date.now()
      });
    }
  },

  loadAdminAccess(force = false) {
    const summary = this.data.summary || app.globalData.userSummary;
    if (summary && summary.openid && ADMIN_OPENIDS.has(summary.openid)) {
      this.setData({ isAdmin: true });
      return Promise.resolve({ isAdmin: true, openid: summary.openid });
    }

    return fetchAdminProfile({ force, maxAgeMs: 5 * 60 * 1000 })
      .then((profile) => {
        this.setData({ isAdmin: Boolean(profile && profile.isAdmin) });
      })
      .catch(() => {
        this.setData({ isAdmin: false });
      });
  },

  bootstrapPage(options = {}) {
    const { showLoading = true, force = false } = options;
    if (showLoading) this.setData({ loading: true });
    if (!force && this.applyCachedData() && !this.shouldRefreshCache()) {
      return Promise.resolve();
    }

    const summaryPromise = fetchUserSummary({ force, maxAgeMs: 60 * 1000 }).then((summary) => {
      this.applySummary(summary);
      return summary;
    });
    const activeTabPromise = this.loadTabData(this.data.activeTab, { force });

    return Promise.all([summaryPromise, activeTabPromise])
      .then(([summary]) => {
        this.updateMyCenterCache(summary, this.data.datasetFavorites, this.data.feedbackList);
        this.warmUpSecondaryTab(force);
      })
      .catch((err) => {
        console.error("load my page failed", err);
        wx.showToast({ title: "加载失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ loading: false });
      });
  },

  onTabTap(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    this.loadTabData(tab);
  },

  loadTabData(tab, options = {}) {
    if (tab === "feedback") {
      return this.loadFeedbackList(options);
    }
    return this.loadFavoriteList(options);
  },

  loadFavoriteList(options = {}) {
    const { force = false } = options;
    if (!force && this.data.favoritesLoaded) {
      return Promise.resolve(this.data.datasetFavorites);
    }

    this.setData({ favoritesLoading: true });
    return listFavorites("dataset")
      .then((datasetRes) => {
        const datasetFavorites = formatFavoriteList(datasetRes.list);
        this.setData({
          datasetFavorites,
          favoritesLoaded: true
        });
        this.updateMyCenterCache(this.data.summary, datasetFavorites, this.data.feedbackList);
        return datasetFavorites;
      })
      .finally(() => {
        this.setData({ favoritesLoading: false });
      });
  },

  loadFeedbackList(options = {}) {
    const { force = false } = options;
    if (!force && this.data.feedbackLoaded) {
      return Promise.resolve(this.data.feedbackList);
    }

    this.setData({ feedbackLoading: true });
    return listFeedback()
      .then((feedbackList) => {
        const nextFeedbackList = formatFeedbackList(feedbackList);
        this.setData({
          feedbackList: nextFeedbackList,
          feedbackLoaded: true
        });
        this.updateMyCenterCache(this.data.summary, this.data.datasetFavorites, nextFeedbackList);
        return nextFeedbackList;
      })
      .finally(() => {
        this.setData({ feedbackLoading: false });
      });
  },

  warmUpSecondaryTab(force) {
    const secondaryTab = this.data.activeTab === "favorites" ? "feedback" : "favorites";
    this.loadTabData(secondaryTab, { force }).catch((err) => {
      console.error(`warm up ${secondaryTab} failed`, err);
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
      avatarUrl: ""
    })
      .then((summary) => {
        this.applySummary(summary, { editingNickName: false });
        this.updateMyCenterCache(summary, this.data.datasetFavorites, this.data.feedbackList);
        wx.showToast({ title: "昵称已更新", icon: "none" });
      })
      .catch((err) => {
        console.error("save nickname failed", err);
        wx.showToast({ title: "保存失败", icon: "none" });
      });
  },

  goFeedbackPage() {
    wx.navigateTo({ url: "/pages/feedback/index" });
  },

  goDataList() {
    wx.navigateTo({ url: "/pages/data-list/index" });
  },

  goAdminPage() {
    if (!this.data.isAdmin) return;
    wx.navigateTo({ url: "/pages/admin/index" });
  },

  openDataset(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/data-detail/index?id=${id}` });
  },

  onRemoveFavorite(e) {
    const item = e.currentTarget.dataset.item || {};
    const targetId = item.targetId;
    if (!targetId) return;

    wx.showModal({
      title: "取消收藏",
      content: "确认将这条数据移出收藏吗？",
      success: (res) => {
        if (!res.confirm) return;

        toggleFavorite("dataset", targetId, item.payload || {})
          .then((data) => {
            const nextList = (this.data.datasetFavorites || []).filter((fav) => fav.targetId !== targetId);
            this.setData({
              datasetFavorites: nextList,
              summary: data.summary || this.data.summary
            });
            if (data.summary && typeof app.setUserSummary === "function") {
              app.setUserSummary(data.summary);
            }
            this.updateMyCenterCache(data.summary || this.data.summary, nextList, this.data.feedbackList);
            wx.showToast({ title: "已取消收藏", icon: "none" });
          })
          .catch((err) => {
            console.error("remove favorite failed", err);
            wx.showToast({ title: "操作失败", icon: "none" });
          });
      }
    });
  }
});
