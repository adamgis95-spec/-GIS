const { fetchUserSummary, getCachedUserSummary } = require("../../utils/user-service");

function normalizeNewsResult(result) {
  const payload = result && result.data;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.news)) return payload.news;
  if (payload && Array.isArray(payload.list)) return payload.list;
  return [];
}

function decorateNewsList(list) {
  return (list || []).map((item) => {
    const isData = item.type === "data";
    return {
      ...item,
      typeText: isData ? "数据" : "文章",
      typeClass: isData ? "tag-data" : "tag-article"
    };
  });
}

Page({
  data: {
    newsList: [],
    profileName: "微信用户"
  },

  onLoad() {
    this.fetchNews();
    this.loadProfileInfo();
  },

  onShow() {
    this.loadProfileInfo({ preferCache: true });
  },

  onPullDownRefresh() {
    Promise.allSettled([this.fetchNews(), this.loadProfileInfo()]).finally(() => wx.stopPullDownRefresh());
  },

  onShareAppMessage() {
    return {
      title: "梧桐GIS - 专业地理信息数据与教程",
      path: "/pages/home-page/index"
    };
  },

  onShareTimeline() {
    return {
      title: "梧桐GIS - 专业地理信息数据与教程"
    };
  },

  applyProfileSummary(summary) {
    this.setData({
      profileName: (summary && summary.profile && summary.profile.nickName) || "微信用户"
    });
  },

  loadProfileInfo(options = {}) {
    const { preferCache = false } = options;
    const cached = getCachedUserSummary();
    if (cached) {
      this.applyProfileSummary(cached);
      if (preferCache) {
        return Promise.resolve(cached);
      }
    }

    return fetchUserSummary({ maxAgeMs: preferCache ? 60 * 1000 : 0 })
      .then((summary) => {
        this.applyProfileSummary(summary);
      })
      .catch((err) => {
        console.error("load profile info failed", err);
      });
  },

  fetchNews() {
    return new Promise((resolve) => {
      wx.cloud.callFunction({
        name: "contentjson",
        data: { type: "news" },
        success: (res) => {
          this.setData({
            newsList: decorateNewsList(normalizeNewsResult(res.result))
          });
        },
        fail: (err) => {
          console.error("load news failed", err);
        },
        complete: () => resolve()
      });
    });
  },

  openMyPage() {
    wx.navigateTo({ url: "/pages/my/index" });
  },

  openArticle(e) {
    const item = e.currentTarget.dataset.item || {};
    if (item.type === "data") {
      const targetId = item.dataId || item.id;
      if (!targetId) {
        wx.showToast({ title: "数据 ID 缺失", icon: "none" });
        return;
      }
      wx.navigateTo({ url: `/pages/data-detail/index?id=${targetId}` });
      return;
    }

    const link = item.link || e.currentTarget.dataset.link;
    if (!link) {
      wx.showToast({ title: "暂无链接", icon: "none" });
      return;
    }

    wx.openOfficialAccountArticle({
      url: link,
      fail: () => {
        wx.navigateTo({
          url: `/pages/webview/index?url=${encodeURIComponent(link)}`,
          fail: () => {
            wx.setClipboardData({
              data: link,
              success: () => {
                wx.showModal({
                  title: "提示",
                  content: "链接已复制，请在浏览器中打开",
                  showCancel: false
                });
              }
            });
          }
        });
      }
    });
  },

  goPage(e) {
    const url = e.currentTarget.dataset.url;
    if (url) wx.navigateTo({ url });
  }
});
