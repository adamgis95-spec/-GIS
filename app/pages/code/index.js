const { resolveItemsFileFields } = require("../../utils/cloud-file");
const { codes: localCodes } = require("../../utils/codes");

function normalizeCodesResult(result) {
  const payload = result && result.data;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.codes)) return payload.codes;
  if (payload && Array.isArray(payload.list)) return payload.list;
  return [];
}

function buildShortText(value, fallback = "") {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  const sentence = text.split(/[。！？!?；;\n]/).map((s) => s.trim()).find(Boolean) || text;
  if (sentence.length <= 42) return sentence;
  return `${sentence.slice(0, 42).trim()}...`;
}

function isImageThumbnail(value) {
  return /^(cloud|https?):\/\//.test(value || "")
    || /^wxfile:\/\//.test(value || "")
    || /^data:image\//.test(value || "");
}

const DEFAULT_THUMBNAIL = "linear-gradient(135deg,#316ee9,#0054cd)";

function pickThumbnail(item = {}) {
  return item.thumbnail || item.cover || item.image || item.icon || "";
}

function adaptCodeItem(item, index) {
  const rawId = item.id ?? item._id ?? index + 1;
  const id = Number(rawId);
  const thumbnail = pickThumbnail(item);
  const thumbnailIsImage = isImageThumbnail(thumbnail);
  return {
    ...item,
    id: Number.isNaN(id) ? index + 1 : id,
    name: item.name || item.title || "未命名",
    desc: item.desc || item.description || "",
    summary: buildShortText(item.desc || item.description || "", "点击查看代码详情与获取方式"),
    category: item.category || "其他",
    tags: Array.isArray(item.tags) ? item.tags : (typeof item.tags === "string" ? item.tags.split(/[，,]/).map((t) => t.trim()).filter(Boolean) : []),
    thumbnail,
    thumbnailIsImage,
    thumbnailGradient: thumbnailIsImage ? DEFAULT_THUMBNAIL : (thumbnail || DEFAULT_THUMBNAIL),
    docUrl: item.docUrl || item.link || "",
    downloadUrl: item.downloadUrl || item.download || ""
  };
}

function adaptCodeList(list) {
  return (list || []).map((item, index) => adaptCodeItem(item || {}, index));
}

function normalizeResolvedImages(list) {
  return (list || []).map((item) => {
    const thumbnail = pickThumbnail(item);
    const thumbnailIsImage = isImageThumbnail(thumbnail);
    return {
      ...item,
      thumbnail,
      thumbnailIsImage,
      thumbnailGradient: thumbnailIsImage ? DEFAULT_THUMBNAIL : (thumbnail || DEFAULT_THUMBNAIL)
    };
  });
}

Page({
  data: {
    searchQuery: "",
    allItems: [],
    filtered: [],
    featuredItem: null,
    listItems: [],
    loading: true
  },

  onLoad() {
    this.loadCodes();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
  },

  onPullDownRefresh() {
    this.setData({ loading: true });
    this.loadCodes(() => wx.stopPullDownRefresh());
  },

  onShareAppMessage() {
    return { title: "GIS 代码与脚本资源 - 梧桐GIS", path: "/pages/code/index" };
  },

  loadCodes(callback) {
    wx.cloud.callFunction({
      name: "contentjson",
      data: { type: "codes", forceRefresh: true },
      success: (res) => {
        const result = res.result || {};
        const raw = normalizeCodesResult(result);
        const list = adaptCodeList(raw.length ? raw : localCodes);
        resolveItemsFileFields(list, ["thumbnail"]).then((resolvedList) => {
          const items = normalizeResolvedImages(resolvedList.length ? resolvedList : list);
          this.setData({ allItems: items }, () => this.applyFilter());
        });
      },
      fail: (err) => {
        console.error("load codes failed", err);
        const list = adaptCodeList(localCodes);
        resolveItemsFileFields(list, ["thumbnail"]).then((resolvedList) => {
          const items = normalizeResolvedImages(resolvedList.length ? resolvedList : list);
          this.setData({ allItems: items }, () => this.applyFilter());
        }).catch(() => {
          this.setData({ allItems: normalizeResolvedImages(list) }, () => this.applyFilter());
        });
      },
      complete: () => {
        if (callback) callback();
      }
    });
  },

  applyFilter() {
    const query = this.data.searchQuery.trim().toLowerCase();
    let list = this.data.allItems || [];
    if (query) {
      list = list.filter((item) => {
        return (item.name || "").toLowerCase().includes(query)
          || (item.desc || "").toLowerCase().includes(query)
          || (item.tags || []).some((t) => String(t).toLowerCase().includes(query));
      });
    }
    this.setData({
      filtered: list,
      featuredItem: list[0] || null,
      listItems: list.slice(1),
      loading: false
    });
  },

  onSearchInput(e) {
    this.setData({ searchQuery: e.detail.value }, () => this.applyFilter());
  },

  onClearSearch() {
    this.setData({ searchQuery: "" }, () => this.applyFilter());
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/code-detail/index?id=${id}` });
  },

  openMyPage() {
    wx.switchTab({ url: "/pages/my/index" });
  }
});
