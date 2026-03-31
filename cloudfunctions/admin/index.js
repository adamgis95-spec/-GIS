const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

const ADMIN_OPENIDS = new Set([
  "owdyE6-lNHUL1937ysd5di2IXiJA",
  "owdyE6_gY08p0KKkw9OZWxnS1lHY",
  "owdyE6305JtIUNmGQb_KL4kO2yfs"
]);
const DEFAULT_DATASET_THUMBNAIL = "linear-gradient(135deg,#1c6dd0,#5ad0ff)";
const STORAGE_FILE_MAP = {
  datasets: "cloud://cloud1-2gjrv96d6df9b96f.636c-cloud1-2gjrv96d6df9b96f-1329417168/datasets.json",
  news: "cloud://cloud1-2gjrv96d6df9b96f.636c-cloud1-2gjrv96d6df9b96f-1329417168/new.json",
  tutorials: "cloud://cloud1-2gjrv96d6df9b96f.636c-cloud1-2gjrv96d6df9b96f-1329417168/tutorials.json"
};
const CONTENT_CONFIG = {
  datasets: {
    collection: "datasets",
    orderBy: [
      ["sort", "desc"],
      ["id", "desc"]
    ]
  },
  news: {
    collection: "news",
    orderBy: [
      ["date", "desc"],
      ["id", "desc"]
    ]
  },
  tutorials: {
    collection: "tutorials",
    orderBy: [
      ["date", "desc"],
      ["id", "desc"]
    ]
  }
};

function isMissingCollectionError(err) {
  const message = err && err.message ? err.message : "";
  return message.includes("does not exist") || message.includes("Collection");
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof tags === "string") {
    return tags.split(/[,，、\n]/).map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function normalizeDatasetPayload(payload = {}) {
  const id = Number(payload.id);
  return {
    id: Number.isNaN(id) ? null : id,
    name: String(payload.name || "").trim(),
    category: String(payload.category || "").trim(),
    tags: normalizeTags(payload.tags),
    thumbnail: String(payload.thumbnail || DEFAULT_DATASET_THUMBNAIL).trim() || DEFAULT_DATASET_THUMBNAIL,
    desc: String(payload.desc || "").trim(),
    docUrl: String(payload.docUrl || "").trim(),
    downloadUrl: String(payload.downloadUrl || "").trim(),
    status: payload.status === "draft" ? "draft" : "published",
    sort: Number.isFinite(Number(payload.sort)) ? Number(payload.sort) : 0
  };
}

function normalizeNewsPayload(payload = {}) {
  const id = Number(payload.id);
  return {
    id: Number.isNaN(id) ? null : id,
    title: String(payload.title || "").trim(),
    type: String(payload.type || "article").trim() || "article",
    link: String(payload.link || "").trim(),
    dataId: payload.dataId === "" || payload.dataId === undefined || payload.dataId === null
      ? null
      : Number(payload.dataId),
    date: String(payload.date || "").trim(),
    views: String(payload.views || "").trim(),
    typeClass: String(payload.typeClass || "tag-article").trim() || "tag-article",
    status: payload.status === "draft" ? "draft" : "published"
  };
}

function normalizeTutorialPayload(payload = {}) {
  return {
    id: String(payload.id || "").trim(),
    title: String(payload.title || "").trim(),
    desc: String(payload.desc || "").trim(),
    category: String(payload.category || "").trim(),
    date: String(payload.date || "").trim(),
    views: String(payload.views || "").trim(),
    cover: String(payload.cover || "").trim(),
    url: String(payload.url || "").trim(),
    status: payload.status === "draft" ? "draft" : "published"
  };
}

function normalizePayloadByType(contentType, payload) {
  if (contentType === "datasets") return normalizeDatasetPayload(payload);
  if (contentType === "news") return normalizeNewsPayload(payload);
  if (contentType === "tutorials") return normalizeTutorialPayload(payload);
  throw new Error(`unsupported contentType: ${contentType}`);
}

function assertPayload(contentType, payload) {
  if (contentType === "datasets") {
    if (!payload.name) throw new Error("name is required");
    if (!payload.category) throw new Error("category is required");
    return;
  }
  if (contentType === "news") {
    if (!payload.title) throw new Error("title is required");
    if (!payload.type) throw new Error("type is required");
    return;
  }
  if (contentType === "tutorials") {
    if (!payload.title) throw new Error("title is required");
    if (!payload.category) throw new Error("category is required");
  }
}

function stripBomFromBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 3) return buf;
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.slice(3);
  }
  return buf;
}

function parseJsonBuffer(fileContent) {
  if (!fileContent) return [];
  let text = "";
  if (Buffer.isBuffer(fileContent)) {
    text = stripBomFromBuffer(fileContent).toString("utf8");
  } else {
    text = String(fileContent);
  }
  text = text.replace(/^\uFEFF/, "").trim();
  const parsed = JSON.parse(text);
  return Array.isArray(parsed) ? parsed : [];
}

function getContentConfig(contentType) {
  const config = CONTENT_CONFIG[contentType];
  if (!config) {
    throw new Error(`unsupported contentType: ${contentType}`);
  }
  return config;
}

async function ensureAdmin(openid) {
  if (!ADMIN_OPENIDS.has(openid)) {
    const err = new Error("permission denied");
    err.code = 403;
    throw err;
  }
}

function buildOrderedQuery(contentType) {
  const config = getContentConfig(contentType);
  let query = db.collection(config.collection);
  config.orderBy.forEach(([field, direction]) => {
    query = query.orderBy(field, direction);
  });
  return query;
}

async function safeListAllContent(contentType) {
  const config = getContentConfig(contentType);
  try {
    const countRes = await db.collection(config.collection).count();
    const total = countRes.total || 0;
    if (!total) return [];

    const batchSize = 100;
    const tasks = [];
    for (let offset = 0; offset < total; offset += batchSize) {
      let query = buildOrderedQuery(contentType);
      tasks.push(query.skip(offset).limit(batchSize).get());
    }
    const results = await Promise.all(tasks);
    return results.flatMap((item) => item.data || []);
  } catch (err) {
    if (isMissingCollectionError(err)) return [];
    throw err;
  }
}

async function listContent(contentType, keyword = "") {
  const all = await safeListAllContent(contentType);
  const q = String(keyword || "").trim().toLowerCase();
  if (!q) return all;

  return all.filter((item) => {
    if (contentType === "datasets") {
      const tags = Array.isArray(item.tags) ? item.tags.join(" ").toLowerCase() : "";
      return String(item.name || "").toLowerCase().includes(q)
        || String(item.desc || "").toLowerCase().includes(q)
        || String(item.category || "").toLowerCase().includes(q)
        || tags.includes(q);
    }
    if (contentType === "news") {
      return String(item.title || "").toLowerCase().includes(q)
        || String(item.type || "").toLowerCase().includes(q)
        || String(item.typeClass || "").toLowerCase().includes(q)
        || String(item.link || "").toLowerCase().includes(q);
    }
    return String(item.title || "").toLowerCase().includes(q)
      || String(item.desc || "").toLowerCase().includes(q)
      || String(item.category || "").toLowerCase().includes(q);
  });
}

async function getContent(contentType, docId) {
  const config = getContentConfig(contentType);
  const res = await db.collection(config.collection).doc(String(docId)).get();
  return res.data || null;
}

async function getNextNumericId(contentType) {
  const config = getContentConfig(contentType);
  try {
    const res = await db.collection(config.collection).orderBy("id", "desc").limit(1).get();
    const maxId = res.data && res.data[0] ? Number(res.data[0].id) : 0;
    return Number.isFinite(maxId) ? maxId + 1 : 1;
  } catch (err) {
    if (isMissingCollectionError(err)) return 1;
    throw err;
  }
}

async function saveContent(openid, contentType, payload = {}) {
  const config = getContentConfig(contentType);
  const normalized = normalizePayloadByType(contentType, payload);
  assertPayload(contentType, normalized);

  const now = db.serverDate();
  if (payload._id) {
    await db.collection(config.collection).doc(String(payload._id)).update({
      data: {
        ...normalized,
        updatedAt: now,
        updatedBy: openid
      }
    });
    return getContent(contentType, payload._id);
  }

  let data = {
    ...normalized,
    updatedAt: now,
    updatedBy: openid,
    createdAt: now
  };

  if (contentType === "datasets") {
    const id = normalized.id || await getNextNumericId(contentType);
    data = {
      ...data,
      id,
      sort: normalized.sort || id
    };
  }

  const addRes = await db.collection(config.collection).add({ data });
  return getContent(contentType, addRes._id);
}

async function deleteContent(contentType, docId) {
  const config = getContentConfig(contentType);
  await db.collection(config.collection).doc(String(docId)).remove();
  return { deleted: true };
}

async function runTasksInBatches(tasks, batchSize = 20) {
  for (let index = 0; index < tasks.length; index += batchSize) {
    const batch = tasks.slice(index, index + batchSize).map((task) => task());
    await Promise.all(batch);
  }
}

async function importContentFromStorage(openid, contentType) {
  const config = getContentConfig(contentType);
  const fileID = STORAGE_FILE_MAP[contentType];
  const downloadRes = await cloud.downloadFile({ fileID });
  const list = parseJsonBuffer(downloadRes.fileContent);
  const normalizedList = list
    .map((rawItem, index) => {
      const normalized = normalizePayloadByType(contentType, rawItem);
      if (contentType === "datasets") {
        if (!normalized.name || !normalized.category) return null;
        const fallbackId = index + 1;
        const id = normalized.id || fallbackId;
        return {
          ...normalized,
          id,
          sort: normalized.sort || id
        };
      }
      if (contentType === "news") {
        if (!normalized.title) return null;
        const fallbackId = index + 1;
        return {
          ...normalized,
          id: normalized.id || fallbackId
        };
      }
      if (!normalized.title || !normalized.category) return null;
      return {
        ...normalized,
        cover: normalized.cover || ""
      };
    })
    .filter(Boolean);

  const existingList = await safeListAllContent(contentType);
  const keyField = contentType === "tutorials" ? "id" : "id";
  const existingMap = new Map(
    existingList
      .filter((item) => item && item[keyField] !== undefined && item[keyField] !== null)
      .map((item) => [String(item[keyField]), item])
  );
  const nextKeySet = new Set(normalizedList.map((item) => String(item[keyField])));

  const saveTasks = normalizedList.map((item) => {
    const existing = existingMap.get(String(item[keyField]));
    return async () => {
      const data = {
        ...item,
        updatedAt: db.serverDate(),
        updatedBy: openid
      };

      if (existing && existing._id) {
        await db.collection(config.collection).doc(existing._id).update({ data });
        return;
      }

      await db.collection(config.collection).add({
        data: {
          ...data,
          createdAt: db.serverDate()
        }
      });
    };
  });

  const deleteTasks = existingList
    .filter((item) => item && item._id && !nextKeySet.has(String(item[keyField])))
    .map((item) => () => db.collection(config.collection).doc(item._id).remove());

  await runTasksInBatches(saveTasks, 20);
  await runTasksInBatches(deleteTasks, 20);

  return {
    imported: normalizedList.length
  };
}

async function importAllContentFromStorage(openid) {
  const datasets = await importContentFromStorage(openid, "datasets");
  const news = await importContentFromStorage(openid, "news");
  const tutorials = await importContentFromStorage(openid, "tutorials");
  return {
    datasets: datasets.imported,
    news: news.imported,
    tutorials: tutorials.imported
  };
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext();
  const action = event.action || "profile";

  try {
    await ensureAdmin(OPENID);

    if (action === "profile") {
      return {
        code: 0,
        message: "ok",
        data: {
          openid: OPENID,
          isAdmin: true
        }
      };
    }

    if (action === "listContent") {
      return {
        code: 0,
        message: "ok",
        data: await listContent(event.contentType, event.keyword || "")
      };
    }

    if (action === "getContent") {
      return {
        code: 0,
        message: "ok",
        data: await getContent(event.contentType, event.docId)
      };
    }

    if (action === "saveContent") {
      return {
        code: 0,
        message: "ok",
        data: await saveContent(OPENID, event.contentType, event.payload || {})
      };
    }

    if (action === "deleteContent") {
      return {
        code: 0,
        message: "ok",
        data: await deleteContent(event.contentType, event.docId)
      };
    }

    if (action === "importAllContentFromStorage") {
      return {
        code: 0,
        message: "ok",
        data: await importAllContentFromStorage(OPENID)
      };
    }

    return {
      code: 400,
      message: `unsupported action: ${action}`,
      data: null
    };
  } catch (err) {
    console.error("admin failed", err);
    return {
      code: err && err.code === 403 ? 403 : 500,
      message: err && err.message ? err.message : "admin failed",
      data: null
    };
  }
};
