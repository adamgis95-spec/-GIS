const { resolveItemsFileFields } = require("../../utils/cloud-file");
const { codes: localCodes } = require("../../utils/codes");

const DEFAULT_THUMBNAIL = "linear-gradient(135deg,#316ee9,#0054cd)";

function normalizeCodesResult(result) {
  const payload = result && Object.prototype.hasOwnProperty.call(result, "data")
    ? result.data
    : result;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.codes)) return payload.codes;
  if (payload && Array.isArray(payload.list)) return payload.list;
  return [];
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) return tags.map((item) => String(item).trim()).filter(Boolean);
  if (typeof tags === "string") {
    return tags.split(/[，,、/]/).map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function isImageThumbnail(value) {
  return /^(cloud|https?):\/\//.test(value || "")
    || /^wxfile:\/\//.test(value || "")
    || /^data:image\//.test(value || "");
}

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
    name: item.name || item.title || "未命名代码",
    desc: item.desc || item.description || "",
    category: item.category || "其他",
    tags: normalizeTags(item.tags),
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
    item: null,
    loading: true
  },

  onLoad(options) {
    this.id = String(options.id || "");
    this.loadDetail();
  },

  loadDetail() {
    this.setData({ loading: true });
    wx.cloud.callFunction({
      name: "contentjson",
      data: { type: "codes", forceRefresh: true },
      success: (res) => {
        const raw = normalizeCodesResult(res.result || {});
        this.setItem(adaptCodeList(raw.length ? raw : localCodes));
      },
      fail: (err) => {
        console.error("load code detail failed", err);
        this.setItem(adaptCodeList(localCodes));
      },
      complete: () => {
        this.setData({ loading: false });
      }
    });
  },

  setItem(list) {
    resolveItemsFileFields(list, ["thumbnail"]).then((resolvedList) => {
      const item = normalizeResolvedImages(resolvedList || list || []).find((code) => String(code.id) === this.id);
      this.setData({ item: item || null });
    }).catch(() => {
      const item = normalizeResolvedImages(list || []).find((code) => String(code.id) === this.id);
      this.setData({ item: item || null });
    });
  },

  openDoc() {
    const { item } = this.data;
    if (!item || !item.docUrl) return;
    wx.openOfficialAccountArticle({
      url: item.docUrl,
      fail: () => {
        wx.navigateTo({
          url: `/pages/webview/index?url=${encodeURIComponent(item.docUrl)}`,
          fail: () => this.copyLink(item.docUrl, "文章链接")
        });
      }
    });
  },

  download() {
    const { item } = this.data;
    if (!item || !item.downloadUrl) return;
    this.copyLink(item.downloadUrl, "代码获取链接");
  },

  copyLink(url, title) {
    wx.setClipboardData({
      data: url,
      success() {
        wx.showModal({
          title,
          content: "链接已复制，请在浏览器中打开。",
          showCancel: false
        });
      }
    });
  },

  openMyPage() {
    wx.switchTab({ url: "/pages/my/index" });
  },

  onShareAppMessage() {
    const { item } = this.data;
    return {
      title: item ? `代码分享：${item.name}` : "GIS 代码分享",
      path: `/pages/code-detail/index?id=${this.id}`
    };
  }
});
