const { datasets: localDatasets } = require("../../utils/datasets");
const { isCodeShare } = require("../../utils/codes");
const { getFavoriteStatus, toggleFavorite } = require("../../utils/user-service");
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
  if (Array.isArray(tags)) return tags.map((t) => String(t)).filter(Boolean);
  if (typeof tags === "string") {
    return tags
      .split(/[，、]/)
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function buildShortText(value, fallback = "") {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  const sentence = text.split(/[。！？!?；;\n]/).map((item) => item.trim()).find(Boolean) || text;
  if (sentence.length <= 52) return sentence;
  return `${sentence.slice(0, 52).trim()}...`;
}

function isImageThumbnail(value) {
  if (typeof value !== "string") return false;
  return /^(cloud|https?):\/\//.test(value) || value.startsWith("wxfile://") || value.startsWith("data:image/");
}

function adaptDatasetItem(item, index) {
  const rawId = item.id ?? item.dataId ?? item._id ?? index + 1;
  const id = Number(rawId);
  const thumbnail = item.thumbnail || item.cover || item.image || "";
  const thumbnailIsImage = isImageThumbnail(thumbnail);

  return {
    ...item,
    id: Number.isNaN(id) ? index + 1 : id,
    name: item.name || item.title || item.datasetName || "未命名数据",
    desc: item.desc || item.description || item.intro || "",
    summary: buildShortText(item.desc || item.description || item.intro || "", "点击下方内容说明查看完整介绍。"),
    category: item.category || item.cat || "其他",
    tags: normalizeTags(item.tags),
    docUrl: item.docUrl || item.link || item.url || "",
    downloadUrl: item.downloadUrl || item.download || item.fileUrl || "",
    thumbnail,
    thumbnailIsImage,
    thumbnailGradient: thumbnailIsImage ? DEFAULT_THUMBNAIL : (thumbnail || DEFAULT_THUMBNAIL)
  };
}

function adaptDatasetList(list) {
  return (list || [])
    .filter((item) => !isCodeShare(item))
    .map((item, index) => adaptDatasetItem(item || {}, index));
}

function formatDate(value) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

Page({
  data: {
    item: null,
    loading: false,
    isFavorited: false,
    favoriteLoading: false
  },

  onLoad(options) {
    this.id = String(options.id || "");
    this.fetchRemote();
  },

  onShow() {
    if (!this.data.loading && this.shouldRefreshRemote()) {
      this.fetchRemote();
      return;
    }
    if (this.data.item) this.refreshFavoriteStatus();
  },

  openDoc() {
    const { item } = this.data;
    if (!item || !item.docUrl) return;
    wx.openOfficialAccountArticle({
      url: item.docUrl,
      fail: () => {
        wx.navigateTo({
          url: `/pages/webview/index?url=${encodeURIComponent(item.docUrl)}`,
          fail: () => {
            wx.setClipboardData({
              data: item.docUrl,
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

  download() {
    const { item } = this.data;
    if (!item || !item.downloadUrl) return;
    wx.setClipboardData({
      data: item.downloadUrl,
      success() {
        wx.showModal({
          title: "数据下载",
          content: "下载链接已复制，请在浏览器中打开。",
          showCancel: false
        });
      }
    });
  },

  goMyPage() {
    wx.switchTab({ url: "/pages/my/index" });
  },

  refreshFavoriteStatus() {
    if (!this.id) return;
    getFavoriteStatus("dataset", this.id)
      .then((isFavorited) => {
        this.setData({ isFavorited });
      })
      .catch((err) => {
        console.error("load favorite status failed", err);
      });
  },

  onToggleFavorite() {
    const { item, favoriteLoading } = this.data;
    if (!item || favoriteLoading) return;

    this.setData({ favoriteLoading: true });
    const payload = {
      title: item.name,
      desc: item.desc,
      category: item.category,
      docUrl: item.docUrl,
      url: item.downloadUrl
    };

    toggleFavorite("dataset", item.id, payload)
      .then((data) => {
        this.syncMyCenterCache(item, payload, data);
        this.setData({ isFavorited: Boolean(data.favorited) });
        wx.showToast({
          title: data.favorited ? "已加入收藏" : "已取消收藏",
          icon: "none"
        });
      })
      .catch((err) => {
        console.error("toggle favorite failed", err);
        wx.showToast({ title: "收藏失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ favoriteLoading: false });
      });
  },

  syncMyCenterCache(item, payload, data) {
    if (!app || typeof app.setMyCenterCache !== "function") return;

    const cache = app.globalData.myCenterCache;
    if (!cache) return;

    const targetId = String(item.id);
    const currentList = Array.isArray(cache.datasetFavorites) ? cache.datasetFavorites.slice() : [];
    let nextList;

    if (data.favorited) {
      nextList = [{
        targetType: "dataset",
        targetId,
        payload,
        createdAt: new Date().toISOString(),
        displayDate: formatDate(new Date())
      }].concat(currentList.filter((fav) => String(fav.targetId) !== targetId));
    } else {
      nextList = currentList.filter((fav) => String(fav.targetId) !== targetId);
    }

    app.setMyCenterCache({
      summary: data.summary || cache.summary || app.globalData.userSummary || null,
      datasetFavorites: nextList,
      feedbackList: cache.feedbackList || [],
      updatedAt: Date.now()
    });
  },

  shouldRefreshRemote() {
    const updatedAt = app.globalData.datasetsUpdatedAt || 0;
    return !updatedAt || Date.now() - updatedAt > CLIENT_CACHE_TTL_MS;
  },

  fetchRemote() {
    this.setData({ loading: true });
    wx.cloud.callFunction({
      name: "contentjson",
      data: { type: "datasets", forceRefresh: true },
      success: (res) => {
        const result = res.result || {};
        if (typeof result.code === "number" && result.code !== 0) {
          console.error("contentjson datasets returned error", result);
          wx.showToast({ title: "云端数据异常", icon: "none" });
          this.setItem(adaptDatasetList(localDatasets));
          return;
        }

        const list = adaptDatasetList(normalizeDatasetsResult(result));
        resolveItemsFileFields(list, ["thumbnail"]).then((resolvedList) => {
          if (resolvedList && resolvedList.length) {
            app.globalData.datasets = resolvedList;
            app.globalData.datasetsUpdatedAt = Date.now();
            this.setItem(resolvedList);
            return;
          }

          console.warn("contentjson datasets empty or invalid", result);
          this.setItem(adaptDatasetList(localDatasets));
        });
      },
      fail: (err) => {
        console.error("contentjson datasets failed", err);
        this.setItem(adaptDatasetList(localDatasets));
      },
      complete: () => this.setData({ loading: false })
    });
  },

  setItem(list) {
    const item = (list || []).find((d) => String(d.id) === this.id);
    this.setData({ item: item || null }, () => {
      if (item) this.refreshFavoriteStatus();
    });
  },

  onShareAppMessage() {
    const { item } = this.data;
    return {
      title: item ? `数据分享：${item.name}` : "GIS 数据详情",
      path: `pages/data-detail/index?id=${this.id}`
    };
  },

  onShareTimeline() {
    const { item } = this.data;
    return {
      title: item ? `GIS 数据：${item.name}` : "梧桐GIS数据详情",
      query: `id=${this.id}`
    };
  }
});
