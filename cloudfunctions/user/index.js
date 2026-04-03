const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const $ = db.command.aggregate;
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

async function safeAggregateByOpenid(collectionName, where) {
  try {
    const res = await db.collection(collectionName)
      .aggregate()
      .match(where)
      .group({
        _id: "$openid",
        count: $.sum(1)
      })
      .end();
    return res.list || [];
  } catch (err) {
    if (isMissingCollectionError(err)) return [];
    throw err;
  }
}

function normalizePercentile(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function buildInsight(currentCount, aggregatedList, type) {
  const list = Array.isArray(aggregatedList) ? aggregatedList : [];
  const sampleSize = list.length;

  if (!sampleSize) {
    return {
      count: currentCount,
      percentile: 0,
      progress: currentCount > 0 ? 16 : 0,
      sampleSize: 0,
      note: type === "favorite"
        ? "还没有形成收藏排行，先去挑选需要的数据资源"
        : "还没有形成反馈排行，提交需求后这里会显示互动进度"
    };
  }

  const passedCount = list.filter((item) => Number(item.count || 0) <= currentCount).length;
  const percentile = normalizePercentile((passedCount / sampleSize) * 100);

  return {
    count: currentCount,
    percentile,
    progress: currentCount > 0 ? Math.max(18, percentile) : Math.min(percentile, 12),
    sampleSize,
    note: type === "favorite"
      ? `当前收藏数超过 ${percentile}% 的活跃收藏用户`
      : `当前反馈活跃度超过 ${percentile}% 的活跃反馈用户`
  };
}

async function buildSummary(openid) {
  const [
    profile,
    datasetFavorites,
    tutorialFavorites,
    feedbackCount,
    favoriteRanks,
    feedbackRanks
  ] = await Promise.all([
    safeGetOne(USERS_COLLECTION, { openid }),
    safeCount(FAVORITES_COLLECTION, { openid, targetType: "dataset" }),
    safeCount(FAVORITES_COLLECTION, { openid, targetType: "tutorial" }),
    safeCount(FEEDBACK_COLLECTION, { openid }),
    safeAggregateByOpenid(FAVORITES_COLLECTION, { targetType: "dataset" }),
    safeAggregateByOpenid(FEEDBACK_COLLECTION, {})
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
    },
    insights: {
      favorite: buildInsight(datasetFavorites, favoriteRanks, "favorite"),
      feedback: buildInsight(feedbackCount, feedbackRanks, "feedback")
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
