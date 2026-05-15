const { datasets: localDatasets } = require("../../utils/datasets");
const { isCodeShare } = require("../../utils/codes");
const { resolveItemsFileFields } = require("../../utils/cloud-file");
const app = getApp();

const CLIENT_CACHE_TTL_MS = 10 * 1000;
const DEFAULT_THUMBNAIL = "linear-gradient(135deg,#1c6dd0,#5ad0ff)";

function normalizeDatasetsResult(result) {
  const payload = result && Object.prototype.hasOwnProperty.call(result, "data")
    ? result.data
    : result;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.datasets)) return payload.datasets;
  if (payload && Array.isArray(payload.list)) return payload.list;
  return [];
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) return tags.map((item) => String(item)).filter(Boolean);
  if (typeof tags === "string") {
    return tags
      .split(/[，,、/]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function buildShortText(value, fallback = "") {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  const sentence = text.split(/[。！？!?；;\n]/).map((item) => item.trim()).find(Boolean) || text;
  if (sentence.length <= 42) return sentence;
  return `${sentence.slice(0, 42).trim()}...`;
}

function isImageThumbnail(value) {
  return /^cloud:\/\//.test(value || "")
    || /^https?:\/\//.test(value || "")
    || /^wxfile:\/\//.test(value || "")
    || /^data:image\//.test(value || "");
}

function adaptDatasetItem(item, index) {
  const rawId = item.id ?? item.dataId ?? item._id ?? index + 1;
  const id = Number(rawId);
  const thumbnail = item.thumbnail || item.cover || DEFAULT_THUMBNAIL;
  const thumbnailIsImage = isImageThumbnail(thumbnail);

  return {
    ...item,
    id: Number.isNaN(id) ? index + 1 : id,
    name: item.name || item.title || item.datasetName || "未命名数据",
    desc: item.desc || item.description || item.intro || "",
    summary: buildShortText(item.desc || item.description || item.intro || "", "点击查看详情与获取方式"),
    category: item.category || item.cat || "其他",
    thumbnail,
    thumbnailIsImage,
    thumbnailGradient: thumbnailIsImage ? DEFAULT_THUMBNAIL : thumbnail,
    tags: normalizeTags(item.tags),
    docUrl: item.docUrl || item.link || item.url || "",
    downloadUrl: item.downloadUrl || item.download || item.fileUrl || ""
  };
}

function adaptDatasetList(list) {
  return (list || [])
    .filter((item) => !isCodeShare(item))
    .map((item, index) => adaptDatasetItem(item || {}, index));
}

Page({
  data: {
    categories: ["全部", "GIS数据", "遥感产品", "人文数据", "自然数据", "软件资源", "其他"],
    currentCategory: "全部",
    searchQuery: "",
    filtered: [],
    featuredItem: null,
    gridList: [],
    datasets: [],
    loading: true
  },

  onLoad(options) {
    const cat = options && options.cat ? decodeURIComponent(options.cat) : "全部";
    this.initialCategory = cat;
    this.setData({ currentCategory: cat || "全部" });
    this.loadDatasets();
  },

  onPullDownRefresh() {
    this.setData({ datasets: [], loading: true, searchQuery: "" });
    this.loadDatasets(() => wx.stopPullDownRefresh());
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
    if (this.data.loading) return;
    if (this.shouldRefreshRemote()) {
      this.loadDatasets();
      return;
    }
    if (app.globalData.datasets && app.globalData.datasets.length && !this.data.searchQuery) {
      this.setData({ datasets: app.globalData.datasets }, () => this.filterList());
    }
  },

  onShareAppMessage() {
    return {
      title: "GIS数据资源与遥感产品下载",
      path: "pages/data-list/index"
    };
  },

  onShareTimeline() {
    return {
      title: "GIS数据资源与遥感产品下载 - 梧桐GIS"
    };
  },

  onCategoryTap(e) {
    const cat = e.currentTarget.dataset.cat;
    wx.vibrateShort({ type: "light" });
    this.setData({ currentCategory: cat, searchQuery: "" }, () => this.filterList());
  },

  onSearchInput(e) {
    this.setData({ searchQuery: e.detail.value }, () => this.filterList());
  },

  onClearSearch() {
    this.setData({ searchQuery: "" }, () => this.filterList());
  },

  openMyPage() {
    wx.switchTab({ url: "/pages/my/index" });
  },

  filterList() {
    const all = this.data.datasets && this.data.datasets.length
      ? this.data.datasets
      : adaptDatasetList(localDatasets);
    const query = this.data.searchQuery.trim().toLowerCase();
    const cat = this.data.currentCategory;

    let list = all.filter((item) => !isCodeShare(item));
    if (cat && cat !== "全部") {
      list = list.filter((item) => item.category === cat);
    }
    if (query) {
      list = list.filter((item) => {
        const nameMatch = item.name && item.name.toLowerCase().includes(query);
        const descMatch = item.desc && item.desc.toLowerCase().includes(query);
        const tagMatch = item.tags && item.tags.some((tag) => String(tag).toLowerCase().includes(query));
        return nameMatch || descMatch || tagMatch;
      });
    }
    const featuredItem = list[0] || null;
    const gridList = list.slice(1);
    this.setData({ filtered: list, featuredItem, gridList });
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/data-detail/index?id=${id}` });
  },

  switchMainTab(e) {
    const url = e.currentTarget.dataset.url;
    if (!url || `/${this.route}` === url) return;
    wx.switchTab({ url });
  },

  goMore(e) {
    const cat = e.currentTarget.dataset.cat;
    if (cat) {
      this.setData({ currentCategory: cat }, () => {
        this.filterList();
        wx.pageScrollTo({ scrollTop: 0, duration: 0 });
      });
    }
  },

  shouldRefreshRemote() {
    const updatedAt = app.globalData.datasetsUpdatedAt || 0;
    return !updatedAt || Date.now() - updatedAt > CLIENT_CACHE_TTL_MS;
  },

  loadDatasets(callback) {
    this.setData({ loading: true });
    wx.cloud.callFunction({
      name: "contentjson",
      data: { type: "datasets", forceRefresh: false },
      success: (res) => {
        const result = res.result || {};
        if (typeof result.code === "number" && result.code !== 0) {
          console.error("contentjson datasets returned error", result);
          wx.showToast({ title: "云端数据异常", icon: "none" });
          this.useFallback();
          return;
        }

        const list = adaptDatasetList(normalizeDatasetsResult(result));
        resolveItemsFileFields(list, ["thumbnail"]).then((resolvedList) => {
          if (resolvedList && resolvedList.length) {
            app.globalData.datasets = resolvedList;
            app.globalData.datasetsUpdatedAt = Date.now();
            this.setData({ datasets: resolvedList }, () => this.filterList());
          } else {
            console.warn("contentjson datasets empty or invalid", result);
            wx.showToast({ title: "云端数据为空", icon: "none" });
            this.useFallback();
          }
        });
      },
      fail: (err) => {
        console.error("contentjson datasets failed", err);
        this.useFallback();
      },
      complete: () => {
        setTimeout(() => {
          this.setData({ loading: false });
          if (callback) callback();
        }, 200);
      }
    });
  },

  useFallback() {
    const cached = app.globalData.datasets;
    if (cached && cached.length) {
      this.setData({ datasets: cached }, () => this.filterList());
    } else {
      this.setData({ datasets: adaptDatasetList(localDatasets || []) }, () => this.filterList());
    }
  }
});
