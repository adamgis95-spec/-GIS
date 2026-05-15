const app = getApp();
const { datasets: localDatasets } = require("../../utils/datasets");
const { isCodeShare } = require("../../utils/codes");
const { fetchUserSummary, getCachedUserSummary } = require("../../utils/user-service");
const { resolveItemsFileFields } = require("../../utils/cloud-file");

const CLIENT_CACHE_TTL_MS = 10 * 1000;
const CARD_TONES = ["green", "blue", "earth"];
const DEFAULT_THUMBNAIL = "linear-gradient(135deg,#1c6dd0,#5ad0ff)";
const STORAGE_KEY_DATASETS = "home_datasets_v1";
const STORAGE_KEY_NEWS = "home_news_v1";

const STATIC_TUTORIAL_HIGHLIGHTS = [
  {
    tag: "GEE 专题",
    title: "Google Earth Engine 遥感分析教程",
    meta: "进入 GEE 分类",
    tone: "green",
    url: "/pages/tutorial-center/index?cat=GEE"
  },
  {
    tag: "R 专题",
    title: "R 语言空间分析与可视化教程",
    meta: "进入 R 分类",
    tone: "blue",
    url: "/pages/tutorial-center/index?cat=R"
  }
];

function normalizeNewsResult(result) {
  const payload = result && result.data;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.news)) return payload.news;
  if (payload && Array.isArray(payload.list)) return payload.list;
  return [];
}

function inferNewsMode(item = {}) {
  if (item.mode === "text" || item.type === "text") return "text";
  if (item.mode === "article" || item.type === "article") return "article";
  if (item.type === "data") return "data";
  return item.link ? "article" : "text";
}

function decorateNewsList(list) {
  return (list || []).map((item) => {
    const mode = inferNewsMode(item);
    const isData = mode === "data";
    const isText = mode === "text";
    return {
      ...item,
      mode,
      isPinned: Boolean(item.isPinned),
      content: item.content || item.desc || "",
      preview: buildShortText(
        isText ? (item.content || item.desc || "") : (item.desc || item.title || ""),
        isText ? "点击查看完整动态" : (isData ? "点击查看对应数据详情" : "点击查看公众号原文")
      ),
      typeText: isData ? "数据" : (isText ? "文字动态" : "公众号文章"),
      typeClass: isData ? "tag-data" : (isText ? "tag-text" : "tag-article")
    };
  });
}

function normalizeDatasetsResult(result) {
  const payload = result && Object.prototype.hasOwnProperty.call(result, "data")
    ? result.data
    : result;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.datasets)) return payload.datasets;
  if (payload && Array.isArray(payload.list)) return payload.list;
  return [];
}

function normalizeTutorialsResult(result) {
  const payload = result && result.data;
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.tutorials)) return payload.tutorials;
  if (payload && Array.isArray(payload.list)) return payload.list;
  return [];
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) return tags.map((tag) => String(tag)).filter(Boolean);
  if (typeof tags === "string") {
    return tags
      .split(/[，,、/]/)
      .map((tag) => tag.trim())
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
    summary: buildShortText(item.desc || item.description || item.intro || "", "点击查看数据详情与下载信息"),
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

function parseDateValue(value) {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function getDatasetSortValue(item) {
  const dateFields = [
    item.updatedAt, item.updateTime, item.createdAt,
    item.createTime, item.publishAt, item.publishTime, item.date
  ];
  for (let index = 0; index < dateFields.length; index += 1) {
    const time = parseDateValue(dateFields[index]);
    if (time) return time;
  }
  return Number(item.id) || 0;
}

function getNewsSortValue(item) {
  return parseDateValue(item.date) || Number(item.id) || 0;
}

function sortNewsList(list) {
  return (list || []).slice().sort((a, b) => {
    const pinnedDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
    if (pinnedDiff) return pinnedDiff;
    return getNewsSortValue(b) - getNewsSortValue(a);
  });
}

function buildResourceHighlights(list) {
  return (list || [])
    .slice()
    .sort((a, b) => getDatasetSortValue(b) - getDatasetSortValue(a))
    .slice(0, 3)
    .map((item, index) => ({
      id: item.id,
      title: item.name,
      desc: item.summary || item.tags.join(" / ") || "点击查看数据详情与下载信息",
      badge: item.category || "DATASET",
      tone: CARD_TONES[index % CARD_TONES.length],
      thumbnail: item.thumbnail,
      thumbnailIsImage: item.thumbnailIsImage,
      thumbnailGradient: item.thumbnailGradient
    }));
}

function buildTutorialHighlights(articles) {
  const catMap = {};
  const tones = CARD_TONES;
  (articles || []).forEach((a) => {
    const cat = a.category || "其他";
    if (!catMap[cat]) catMap[cat] = a;
  });
  const entries = Object.entries(catMap).slice(0, 2);
  if (!entries.length) return null;
  return entries.map(([cat, first], i) => ({
    tag: `${cat} 专题`,
    title: first.title || `${cat}教程合集`,
    meta: `进入 ${cat} 分类`,
    tone: tones[i % tones.length],
    cover: first.cover || first.thumbnail || first.image || "",
    coverIsImage: isImageThumbnail(first.cover || first.thumbnail || first.image || ""),
    url: `/pages/tutorial-center/index?cat=${encodeURIComponent(cat)}`
  }));
}

Page({
  data: {
    newsList: [],
    leadNews: null,
    sideNews: [],
    profileName: "微信用户",
    resourceHighlights: [],
    tutorialHighlights: STATIC_TUTORIAL_HIGHLIGHTS
  },

  onLoad() {
    this.fetchNews();
    this.loadProfileInfo();
    this.loadDatasetHighlights();
    this.loadTutorialHighlights();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    this.loadProfileInfo({ preferCache: true });
    if (this.shouldRefreshDatasets()) {
      this.loadDatasetHighlights();
    } else if (app.globalData.datasets && app.globalData.datasets.length) {
      this.setData({ resourceHighlights: buildResourceHighlights(app.globalData.datasets) });
    }
  },

  onPullDownRefresh() {
    Promise.allSettled([
      this.fetchNews(),
      this.loadProfileInfo(),
      this.loadDatasetHighlights(true),
      this.loadTutorialHighlights(true)
    ]).finally(() => wx.stopPullDownRefresh());
  },

  onShareAppMessage() {
    return {
      title: "梧桐GIS - 数据、教程与技术服务",
      path: "/pages/home-page/index"
    };
  },

  onShareTimeline() {
    return {
      title: "梧桐GIS - 数据、教程与技术服务"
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
      if (preferCache) return Promise.resolve(cached);
    }
    return fetchUserSummary({ maxAgeMs: preferCache ? 60 * 1000 : 0 })
      .then((summary) => {
        this.applyProfileSummary(summary);
      })
      .catch((err) => {
        console.error("load profile info failed", err);
      });
  },

  shouldRefreshDatasets() {
    const updatedAt = app.globalData.datasetsUpdatedAt || 0;
    return !updatedAt || Date.now() - updatedAt > CLIENT_CACHE_TTL_MS;
  },

  loadDatasetHighlights(forceRefresh = false) {
    if (!forceRefresh && !this.shouldRefreshDatasets() && app.globalData.datasets.length) {
      this.setData({ resourceHighlights: buildResourceHighlights(app.globalData.datasets) });
      return Promise.resolve(app.globalData.datasets);
    }

    if (!forceRefresh) {
      try {
        const stored = wx.getStorageSync(STORAGE_KEY_DATASETS);
        if (stored && stored.list && stored.list.length) {
          this.setData({ resourceHighlights: buildResourceHighlights(stored.list) });
        }
      } catch (_) {}
    }

    const pending = !forceRefresh && app.globalData._datasetsPromise;
    if (pending) app.globalData._datasetsPromise = null;

    const fetchPromise = pending || new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: "contentjson",
        data: { type: "datasets", forceRefresh: Boolean(forceRefresh) },
        success: (res) => resolve(res.result || {}),
        fail: reject
      });
    });

    return fetchPromise
      .then((result) => {
        if (typeof result.code === "number" && result.code !== 0) {
          console.error("contentjson datasets returned error", result);
          this.useDatasetFallback();
          return [];
        }
        const list = adaptDatasetList(normalizeDatasetsResult(result));
        const listForCache = list.map((item) => {
          const isTemp = /^https?:\/\//.test(item.thumbnail || "");
          return isTemp
            ? { ...item, thumbnail: "", thumbnailIsImage: false, thumbnailGradient: item.thumbnailGradient || DEFAULT_THUMBNAIL }
            : item;
        });
        try { wx.setStorage({ key: STORAGE_KEY_DATASETS, data: { list: listForCache } }); } catch (_) {}
        return resolveItemsFileFields(list, ["thumbnail"]).then((resolvedList) => {
          if (!resolvedList.length) {
            this.useDatasetFallback();
            return [];
          }
          app.globalData.datasets = resolvedList;
          app.globalData.datasetsUpdatedAt = Date.now();
          this.setData({ resourceHighlights: buildResourceHighlights(resolvedList) });
          return resolvedList;
        });
      })
      .catch((err) => {
        console.error("load datasets failed", err);
        this.useDatasetFallback();
        return [];
      });
  },

  useDatasetFallback() {
    const fallback = app.globalData.datasets && app.globalData.datasets.length
      ? app.globalData.datasets
      : adaptDatasetList(localDatasets || []);
    this.setData({ resourceHighlights: buildResourceHighlights(fallback) });
  },

  loadTutorialHighlights(forceRefresh = false) {
    const pending = !forceRefresh && app.globalData._tutorialsPromise;
    if (pending) app.globalData._tutorialsPromise = null;

    const fetchPromise = pending || new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: "contentjson",
        data: { type: "tutorials" },
        success: (res) => resolve(res.result || {}),
        fail: reject
      });
    });

    return fetchPromise
      .then((result) => {
        const list = normalizeTutorialsResult(result);
        return resolveItemsFileFields(list, ["cover", "thumbnail", "image"]).then((resolvedList) => {
          const highlights = buildTutorialHighlights(resolvedList);
          if (highlights && highlights.length) {
            this.setData({ tutorialHighlights: highlights });
          }
        });
      })
      .catch((err) => {
        console.error("load tutorial highlights failed", err);
      });
  },

  fetchNews() {
    try {
      const stored = wx.getStorageSync(STORAGE_KEY_NEWS);
      if (stored && stored.list && stored.list.length) {
        const cached = sortNewsList(stored.list).slice(0, 3);
        this.setData({ newsList: cached, leadNews: cached[0] || null, sideNews: cached.slice(1, 3) });
      }
    } catch (_) {}

    const pending = app.globalData._newsPromise;
    if (pending) app.globalData._newsPromise = null;

    const fetchPromise = pending || new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: "contentjson",
        data: { type: "news" },
        success: (res) => resolve(res.result || {}),
        fail: reject
      });
    });

    return fetchPromise
      .then((result) => {
        const decorated = decorateNewsList(normalizeNewsResult(result));
        const newsList = sortNewsList(decorated).slice(0, 3);
        this.setData({ newsList, leadNews: newsList[0] || null, sideNews: newsList.slice(1, 3) });
        try { wx.setStorage({ key: STORAGE_KEY_NEWS, data: { list: decorated } }); } catch (_) {}
      })
      .catch((err) => {
        console.error("load news failed", err);
      });
  },

  goMyTab() {
    wx.switchTab({ url: "/pages/my/index" });
  },

  goTab(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) return;
    wx.switchTab({ url });
  },

  goPage(e) {
    const url = e.currentTarget.dataset.url;
    if (url) wx.navigateTo({ url });
  },

  goFeedbackPage() {
    wx.navigateTo({ url: "/pages/feedback/index" });
  },

  openDatasetCard(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/data-detail/index?id=${id}` });
  },

  openArticle(e) {
    const item = e.currentTarget.dataset.item || {};
    const mode = inferNewsMode(item);
    if (mode === "data") {
      const targetId = item.dataId || item.id;
      if (!targetId) {
        wx.showToast({ title: "缺少数据ID", icon: "none" });
        return;
      }
      wx.navigateTo({ url: `/pages/data-detail/index?id=${targetId}` });
      return;
    }

    if (mode === "text") {
      wx.showModal({
        title: item.title || "平台动态",
        content: item.content || item.preview || "暂无内容",
        showCancel: false,
        confirmText: "关闭"
      });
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
  }
});
