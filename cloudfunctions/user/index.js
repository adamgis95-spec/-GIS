const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const USERS_COLLECTION = "users";
const FAVORITES_COLLECTION = "favorites";
const FEEDBACK_COLLECTION = "feedback";

function isMissingCollectionError(err) {
  const message = err && err.message ? err.message : "";
  return message.includes("does not exist") || message.includes("Collection");
}

async function safeGetOne(collectionName, where) {
  try {
    const res = await db.collection(collectionName).where(where).limit(1).get();
    return (res.data && res.data[0]) || null;
  } catch (err) {
    if (isMissingCollectionError(err)) return null;
    throw err;
  }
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
  const [profile, datasetFavorites, tutorialFavorites, feedbackCount] = await Promise.all([
    safeGetOne(USERS_COLLECTION, { openid }),
    safeCount(FAVORITES_COLLECTION, { openid, targetType: "dataset" }),
    safeCount(FAVORITES_COLLECTION, { openid, targetType: "tutorial" }),
    safeCount(FEEDBACK_COLLECTION, { openid })
  ]);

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

async function saveProfile(openid, profile) {
  const payload = {
    openid,
    nickName: String((profile && profile.nickName) || "").trim(),
    avatarUrl: String((profile && profile.avatarUrl) || "").trim(),
    updatedAt: db.serverDate()
  };

  const existing = await safeGetOne(USERS_COLLECTION, { openid });
  if (existing && existing._id) {
    await db.collection(USERS_COLLECTION).doc(existing._id).update({
      data: payload
    });
  } else {
    await db.collection(USERS_COLLECTION).add({
      data: {
        ...payload,
        createdAt: db.serverDate()
      }
    });
  }

  return buildSummary(openid);
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext();
  const action = event.action || "summary";

  try {
    if (action === "saveProfile") {
      const summary = await saveProfile(OPENID, event.profile || {});
      return { code: 0, message: "ok", data: summary };
    }

    const summary = await buildSummary(OPENID);
    return { code: 0, message: "ok", data: summary };
  } catch (err) {
    console.error("user cloud function failed", err);
    return {
      code: 500,
      message: err && err.message ? err.message : "user cloud function failed",
      data: null
    };
  }
};
