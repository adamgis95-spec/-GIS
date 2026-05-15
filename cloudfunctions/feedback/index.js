const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const FEEDBACK_COLLECTION = "feedback";
const FAVORITES_COLLECTION = "favorites";
const USERS_COLLECTION = "users";

function sortByCreatedAtDesc(list) {
  return (list || []).sort((a, b) => {
    const timeA = a && a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b && b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  });
}

function isMissingCollectionError(err) {
  const message = err && err.message ? err.message : "";
  return message.includes("does not exist") || message.includes("Collection");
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

async function submitFeedback(openid, payload = {}) {
  const type = String(payload.type || "dataset").trim() || "dataset";
  const content = String(payload.content || "").trim();
  const contact = String(payload.contact || "").trim();

  if (!content) {
    return { code: 400, message: "content is required", data: null };
  }

  await db.collection(FEEDBACK_COLLECTION).add({
    data: {
      openid,
      type,
      content,
      contact,
      status: "pending",
      adminReply: "",
      repliedAt: null,
      repliedBy: "",
      createdAt: db.serverDate(),
      updatedAt: db.serverDate()
    }
  });

  return {
    code: 0,
    message: "ok",
    data: {
      summary: await buildSummary(openid)
    }
  };
}

async function listFeedback(openid) {
  try {
    const res = await db.collection(FEEDBACK_COLLECTION)
      .where({ openid })
      .limit(100)
      .get();

    return {
      code: 0,
      message: "ok",
      data: {
        list: sortByCreatedAtDesc(res.data || [])
      }
    };
  } catch (err) {
    if (isMissingCollectionError(err)) {
      return {
        code: 0,
        message: "ok",
        data: {
          list: []
        }
      };
    }
    throw err;
  }
}

async function deleteFeedback(openid, docId) {
  const id = String(docId || "").trim();
  if (!id) {
    return { code: 400, message: "docId is required", data: null };
  }

  let item = null;
  try {
    const res = await db.collection(FEEDBACK_COLLECTION).doc(id).get();
    item = res.data || null;
  } catch (err) {
    if (isMissingCollectionError(err)) item = null;
    else throw err;
  }
  if (!item || item.openid !== openid) {
    return { code: 403, message: "permission denied", data: null };
  }

  await db.collection(FEEDBACK_COLLECTION).doc(id).remove();
  return {
    code: 0,
    message: "ok",
    data: {
      deleted: true,
      summary: await buildSummary(openid)
    }
  };
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext();
  const action = event.action || "list";

  try {
    if (action === "submit") {
      return await submitFeedback(OPENID, event.payload || {});
    }

    if (action === "delete") {
      return await deleteFeedback(OPENID, event.docId || (event.payload && event.payload.docId));
    }

    return await listFeedback(OPENID);
  } catch (err) {
    console.error("feedback cloud function failed", err);
    return {
      code: 500,
      message: err && err.message ? err.message : "feedback cloud function failed",
      data: null
    };
  }
};
