const USER_SUMMARY_TTL_MS = 60 * 1000;

let pendingUserSummaryPromise = null;

function callCloud(name, data) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name,
      data,
      success: (res) => resolve(res.result || {}),
      fail: reject
    });
  });
}

function getAppSafe() {
  try {
    return getApp();
  } catch (err) {
    return null;
  }
}

function ensureTypeMap(targetType) {
  const app = getAppSafe();
  const favoriteMap = (app && app.globalData && app.globalData.favoriteMap) || {};
  if (!favoriteMap[targetType]) {
    favoriteMap[targetType] = {};
  }
  if (app) {
    app.globalData.favoriteMap = favoriteMap;
  }
  return favoriteMap[targetType];
}

function normalizeUserSummary(result) {
  if (!result || result.code !== 0) {
    throw new Error((result && result.message) || "user cloud function failed");
  }
  return result.data || {
    openid: "",
    profile: null,
    stats: {
      datasetFavorites: 0,
      tutorialFavorites: 0,
      feedbackCount: 0
    }
  };
}

function cacheUserSummary(summary) {
  const app = getAppSafe();
  if (app && typeof app.setUserSummary === "function") {
    app.setUserSummary(summary);
  }
}

function getCachedUserSummary(maxAgeMs = USER_SUMMARY_TTL_MS) {
  const app = getAppSafe();
  const summary = app && app.globalData && app.globalData.userSummary;
  const updatedAt = app && app.globalData && app.globalData.userSummaryUpdatedAt;
  if (!summary) return null;
  if (!maxAgeMs) return summary;
  if (!updatedAt) return null;
  return Date.now() - updatedAt <= maxAgeMs ? summary : null;
}

function cacheFavoriteList(targetType, list) {
  const map = {};
  (list || []).forEach((item) => {
    map[String(item.targetId)] = item;
  });

  const app = getAppSafe();
  if (app && typeof app.setFavoriteMap === "function") {
    app.setFavoriteMap(targetType, map);
  } else {
    ensureTypeMap(targetType);
  }

  return map;
}

function updateFavoriteCache(targetType, targetId, favorited, payload) {
  const typeMap = ensureTypeMap(targetType);
  const key = String(targetId);
  if (favorited) {
    typeMap[key] = {
      targetType,
      targetId: key,
      payload: payload || {}
    };
  } else {
    delete typeMap[key];
  }
  return typeMap;
}

function getCachedFavorite(targetType, targetId) {
  const typeMap = ensureTypeMap(targetType);
  return typeMap[String(targetId)] || null;
}

async function fetchUserSummary(options = {}) {
  const { force = false, maxAgeMs = USER_SUMMARY_TTL_MS } = options;
  if (!force) {
    const cached = getCachedUserSummary(maxAgeMs);
    if (cached) return cached;
    if (pendingUserSummaryPromise) return pendingUserSummaryPromise;
  }

  pendingUserSummaryPromise = callCloud("user", { action: "summary" })
    .then((result) => {
      const summary = normalizeUserSummary(result);
      cacheUserSummary(summary);
      return summary;
    })
    .finally(() => {
      pendingUserSummaryPromise = null;
    });

  return pendingUserSummaryPromise;
}

async function saveUserProfile(profile) {
  const result = await callCloud("user", {
    action: "saveProfile",
    profile
  });
  const summary = normalizeUserSummary(result);
  cacheUserSummary(summary);
  return summary;
}

async function listFavorites(targetType) {
  const result = await callCloud("favorite", {
    action: "list",
    targetType
  });
  if (!result || result.code !== 0) {
    throw new Error((result && result.message) || "load favorites failed");
  }
  const list = (result.data && result.data.list) || [];
  return {
    list,
    map: cacheFavoriteList(targetType, list)
  };
}

async function getFavoriteStatus(targetType, targetId) {
  const cached = getCachedFavorite(targetType, targetId);
  if (cached) {
    return true;
  }

  const result = await callCloud("favorite", {
    action: "status",
    targetType,
    targetIds: [String(targetId)]
  });

  if (!result || result.code !== 0) {
    throw new Error((result && result.message) || "favorite status failed");
  }

  const matched = (result.data && result.data.map) || {};
  const item = matched[String(targetId)] || null;
  updateFavoriteCache(targetType, targetId, Boolean(item), item && item.payload);
  return Boolean(item);
}

async function toggleFavorite(targetType, targetId, payload) {
  const result = await callCloud("favorite", {
    action: "toggle",
    targetType,
    targetId: String(targetId),
    payload
  });

  if (!result || result.code !== 0) {
    throw new Error((result && result.message) || "toggle favorite failed");
  }

  const data = result.data || {};
  updateFavoriteCache(targetType, targetId, Boolean(data.favorited), payload);
  cacheUserSummary(data.summary || null);
  return data;
}

async function submitFeedback(payload) {
  const result = await callCloud("feedback", {
    action: "submit",
    payload
  });
  if (!result || result.code !== 0) {
    throw new Error((result && result.message) || "submit feedback failed");
  }
  cacheUserSummary(result.data && result.data.summary);
  return result.data || {};
}

async function listFeedback() {
  const result = await callCloud("feedback", {
    action: "list"
  });
  if (!result || result.code !== 0) {
    throw new Error((result && result.message) || "load feedback failed");
  }
  return (result.data && result.data.list) || [];
}

async function deleteFeedback(docId) {
  const result = await callCloud("feedback", {
    action: "delete",
    docId
  });
  if (!result || result.code !== 0) {
    throw new Error((result && result.message) || "delete feedback failed");
  }
  cacheUserSummary(result.data && result.data.summary);
  return result.data || {};
}

module.exports = {
  fetchUserSummary,
  getCachedUserSummary,
  saveUserProfile,
  listFavorites,
  getFavoriteStatus,
  toggleFavorite,
  submitFeedback,
  listFeedback,
  deleteFeedback
};
