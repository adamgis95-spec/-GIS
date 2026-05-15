const ADMIN_PROFILE_TTL_MS = 5 * 60 * 1000;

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

function getCachedAdminProfile(maxAgeMs = ADMIN_PROFILE_TTL_MS) {
  const app = getAppSafe();
  const profile = app && app.globalData && app.globalData.adminProfile;
  const updatedAt = app && app.globalData && app.globalData.adminProfileUpdatedAt;
  if (!profile) return null;
  if (!maxAgeMs) return profile;
  if (!updatedAt) return null;
  return Date.now() - updatedAt <= maxAgeMs ? profile : null;
}

function cacheAdminProfile(profile) {
  const app = getAppSafe();
  if (app && typeof app.setAdminProfile === "function") {
    app.setAdminProfile(profile);
  }
}

function ensureOk(result, fallbackMessage) {
  if (!result || result.code !== 0) {
    throw new Error((result && result.message) || fallbackMessage);
  }
  return result.data;
}

async function fetchAdminProfile(options = {}) {
  const { force = false, maxAgeMs = ADMIN_PROFILE_TTL_MS } = options;
  if (!force) {
    const cached = getCachedAdminProfile(maxAgeMs);
    if (cached) return cached;
  }
  const result = await callCloud("admin", { action: "profile" });
  const data = ensureOk(result, "load admin profile failed");
  cacheAdminProfile(data);
  return data;
}

async function listAdminContent(contentType, keyword = "") {
  const result = await callCloud("admin", {
    action: "listContent",
    contentType,
    keyword
  });
  return ensureOk(result, "load content list failed");
}

async function getAdminContent(contentType, docId) {
  const result = await callCloud("admin", {
    action: "getContent",
    contentType,
    docId
  });
  return ensureOk(result, "load content detail failed");
}

async function saveAdminContent(contentType, payload) {
  const result = await callCloud("admin", {
    action: "saveContent",
    contentType,
    payload
  });
  return ensureOk(result, "save content failed");
}

async function deleteAdminContent(contentType, docId) {
  const result = await callCloud("admin", {
    action: "deleteContent",
    contentType,
    docId
  });
  return ensureOk(result, "delete content failed");
}

async function listAdminFeedback() {
  const result = await callCloud("admin", {
    action: "listFeedback"
  });
  return ensureOk(result, "load feedback failed");
}

async function listAdminUsers(keyword = "") {
  const result = await callCloud("admin", {
    action: "listUsers",
    keyword
  });
  return ensureOk(result, "load users failed");
}

async function setAdminUser(openid, active) {
  const result = await callCloud("admin", {
    action: "setUserAdmin",
    payload: {
      openid,
      active
    }
  });
  return ensureOk(result, "set admin failed");
}

async function replyAdminFeedback(docId, reply) {
  const result = await callCloud("admin", {
    action: "replyFeedback",
    payload: {
      docId,
      reply
    }
  });
  return ensureOk(result, "reply feedback failed");
}

async function deleteAdminFeedback(docId) {
  const result = await callCloud("admin", {
    action: "deleteFeedback",
    payload: {
      docId
    }
  });
  return ensureOk(result, "delete feedback failed");
}

module.exports = {
  fetchAdminProfile,
  getCachedAdminProfile,
  listAdminContent,
  getAdminContent,
  saveAdminContent,
  deleteAdminContent,
  listAdminFeedback,
  listAdminUsers,
  setAdminUser,
  replyAdminFeedback,
  deleteAdminFeedback
};
