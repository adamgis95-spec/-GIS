const { resolveItemsFileFields } = require("../../utils/cloud-file");

function normalizeTutorialsResult(result) {
  const payload = result && result.data;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.tutorials)) return payload.tutorials;
  if (payload && Array.isArray(payload.list)) return payload.list;
  return [];
}

Page({
  data: {
    categories: ["ArcGIS/QGIS", "GEE", "Python", "R", "理论科普", "其他"],
    activeCat: "全部",
    query: "",
    articles: [],
    filtered: [],
    featuredTutorial: null,
    listTutorials: [],
    loading: true
  },

  onShareAppMessage() {
    return {
      title: "GIS / Python / GEE 系列技术教程",
      path: "pages/tutorial-center/index"
    };
  },

  onShareTimeline() {
    return {
      title: "GIS / Python / GEE 系列技术教程 - 梧桐GIS"
    };
  },

  onLoad(options = {}) {
    const cat = options.cat ? decodeURIComponent(options.cat) : "";
    if (cat) {
      this.setData({ activeCat: cat });
    }
    this.fetchArticles();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
  },

  onPullDownRefresh() {
    this.setData({ loading: true });
    this.fetchArticles().finally(() => {
      wx.stopPullDownRefresh();
    });
  },

  fetchArticles() {
    wx.showNavigationBarLoading();

    return new Promise((resolve) => {
      wx.cloud.callFunction({
        name: "contentjson",
        data: { type: "tutorials" },
        success: (res) => {
          const list = normalizeTutorialsResult(res.result);
          resolveItemsFileFields(list, ["cover"]).then((resolvedList) => {
            this.setData({
              articles: resolvedList,
              loading: false
            });
            this.filterList();
          });
        },
        fail: (err) => {
          console.error("load tutorials failed", err);
          wx.showToast({ title: "网络请求失败", icon: "none" });
          this.setData({ loading: false });
        },
        complete: () => {
          wx.hideNavigationBarLoading();
          resolve();
        }
      });
    });
  },

  filterList() {
    const { activeCat, query, articles } = this.data;
    const q = (query || "").toLowerCase();

    const list = (articles || []).filter((article) => {
      const catName = article.category || "其他";
      const matchCat = activeCat === "全部" ? true : catName.includes(activeCat);
      const title = article.title || "";
      const desc = article.desc || "";
      const matchQ = !q || `${title}${desc}`.toLowerCase().includes(q);
      return matchCat && matchQ;
    });

    this.setData({
      filtered: list,
      featuredTutorial: list[0] || null,
      listTutorials: list.slice(1)
    });
  },

  onTab(e) {
    const cat = e.currentTarget.dataset.cat;
    wx.vibrateShort({ type: "light" });
    this.setData({ activeCat: cat }, () => this.filterList());
  },

  onSearch(e) {
    this.setData({ query: e.detail.value || "" }, () => this.filterList());
  },

  openMyPage() {
    wx.switchTab({ url: "/pages/my/index" });
  },

  openArticle(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) return;

    wx.openOfficialAccountArticle({
      url,
      fail: () => {
        wx.navigateTo({
          url: `/pages/webview/index?url=${encodeURIComponent(url)}`,
          fail: () => {
            wx.setClipboardData({
              data: url,
              success: () => {
                wx.showModal({
                  title: "提示",
                  content: "链接已复制，请在浏览器打开",
                  showCancel: false
                });
              }
            });
          }
        });
      }
    });
  },

  switchMainTab(e) {
    const url = e.currentTarget.dataset.url;
    if (!url || `/${this.route}` === url) return;
    wx.switchTab({ url });
  }
});
