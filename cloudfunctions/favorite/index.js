const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const FAVORITES_COLLECTION = "favorites";
const USERS_COLLECTION = "users";
const FEEDBACK_COLLECTION = "feedback";

function isMissingCollectionError(err) {
  if (!err) return false;
  const parts = [err.message, err.errMsg, err.code, err.errCode]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return parts.includes("does not exist")
    || parts.includes("doesn't exist")
    || parts.includes("not exist")
    || parts.includes("not found")
    || parts.includes("collection not")
    || parts.includes("集合不存在")
    || parts.includes("collection_not_exist")
    || parts.includes("-502005");
}

function normalizeTargetType(targetType) {
  return targetType === "tutorial" ? "tutorial" : "dataset";
}

function normalizePayload(payload = {}) {
  return {
    title: String(payload.title || "").trim(),
    desc: String(payload.desc || "").trim(),
    category: String(payload.category || "").trim(),
    cover: String(payload.cover || "").trim(),
    docUrl: String(payload.docUrl || "").trim(),
    url: String(payload.url || "").trim()
  };
}

function sortByCreatedAtDesc(list) {
  return (list || []).sort((a, b) => {
    const timeA = a && a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b && b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  });
}

async function safeCount(collectionName, where) {
  try {
    const res = await db.collection(collectionName).where(where).count();
    return res.total || 0;
  } catch (err) {
    if (isMissingCollectionError(err)) return 0;
    throw err;
  }
}

async function buildSummary(openid) {
  const [profileRes, datasetFavorites, tutorialFavorites, feedbackCount] = await Promise.all([
    db.collection(USERS_COLLECTION).where({ openid }).limit(1).get().catch((err) => {
      if (isMissingCollectionError(err)) return { data: [] };
      throw err;
    }),
    safeCount(FAVORITES_COLLECTION, { openid, targetType: "dataset" }),
    safeCount(FAVORITES_COLLECTION, { openid, targetType: "tutorial" }),
    safeCount(FEEDBACK_COLLECTION, { openid })
  ]);

  const profile = profileRes.data && profileRes.data[0];
  return {
    openid,
    profile: profile
      ? {
          nickName: profile.nickName || "",
          avatarUrl: profile.avatarUrl || "",
          updatedAt: profile.updatedAt || profile.createdAt || null
        }
      : null,
    stats: {
      datasetFavorites,
      tutorialFavorites,
      feedbackCount
    }
  };
}

async function getFavoriteRecord(openid, targetType, targetId) {
  try {
    const res = await db.collection(FAVORITES_COLLECTION).where({
      openid,
      targetType,
      targetId
    }).limit(1).get();
    return (res.data && res.data[0]) || null;
  } catch (err) {
    if (isMissingCollectionError(err)) return null;
    throw err;
  }
}

async function toggleFavorite(openid, targetType, targetId, payload) {
  const existing = await getFavoriteRecord(openid, targetType, targetId);
  let favorited = false;

  if (existing && existing._id) {
    await db.collection(FAVORITES_COLLECTION).doc(existing._id).remove();
  } else {
    await db.collection(FAVORITES_COLLECTION).add({
      data: {
        openid,
        targetType,
        targetId,
        payload: normalizePayload(payload),
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    });
    favorited = true;
  }

  return {
    favorited,
    summary: await buildSummary(openid)
  };
}

async function getStatus(openid, targetType, targetIds) {
  const ids = (targetIds || []).map((item) => String(item)).filter(Boolean);
  if (!ids.length) {
    return { map: {} };
  }

  try {
    const res = await db.collection(FAVORITES_COLLECTION).where({
      openid,
      targetType,
      targetId: _.in(ids)
    }).get();

    const map = {};
    (res.data || []).forEach((item) => {
      map[item.targetId] = item;
    });
    return { map };
  } catch (err) {
    if (isMissingCollectionError(err)) return { map: {} };
    throw err;
  }
}

async function listAllFavorites(where) {
  try {
    const countRes = await db.collection(FAVORITES_COLLECTION).where(where).count();
    const total = countRes.total || 0;
    if (!total) return [];

    const batchSize = 100;
    const tasks = [];
    for (let offset = 0; offset < total; offset += batchSize) {
      tasks.push(db.collection(FAVORITES_COLLECTION).where(where).skip(offset).limit(batchSize).get());
    }
    const results = await Promise.all(tasks);
    return results.reduce((acc, item) => acc.concat((item && item.data) || []), []);
  } catch (err) {
    if (isMissingCollectionError(err)) return [];
    throw err;
  }
}

async function listFavorites(openid, targetType) {
  const where = targetType ? { openid, targetType } : { openid };
  const list = await listAllFavorites(where);
  return { list: sortByCreatedAtDesc(list) };
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext();
  const action = event.action || "list";
  const targetType = event.targetType ? normalizeTargetType(event.targetType) : "";
  const targetId = event.targetId ? String(event.targetId) : "";

  try {
    if (action === "toggle") {
      if (!targetId) {
        return { code: 400, message: "targetId is required", data: null };
      }
      const data = await toggleFavorite(OPENID, targetType, targetId, event.payload || {});
      return { code: 0, message: "ok", data };
    }

    if (action === "status") {
      return {
        code: 0,
        message: "ok",
        data: await getStatus(OPENID, targetType, event.targetIds || [])
      };
    }

    return {
      code: 0,
      message: "ok",
      data: await listFavorites(OPENID, targetType)
    };
  } catch (err) {
    console.error("favorite cloud function failed", err);
    return {
      code: 500,
      message: err && err.message ? err.message : "favorite cloud function failed",
      data: null
    };
  }
};
