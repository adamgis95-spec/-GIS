const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

const DEFAULT_FILE_ID_MAP = {
  datasets: "cloud://cloud1-2gjrv96d6df9b96f.636c-cloud1-2gjrv96d6df9b96f-1329417168/datasets.json",
  news: "cloud://cloud1-2gjrv96d6df9b96f.636c-cloud1-2gjrv96d6df9b96f-1329417168/new.json",
  tutorials: "cloud://cloud1-2gjrv96d6df9b96f.636c-cloud1-2gjrv96d6df9b96f-1329417168/tutorials.json"
};
const TYPE_ALIAS = {
  new: "news"
};
const CACHE_TTL_MS = 60 * 1000;
const DATASETS_COLLECTION = "datasets";
const memoryCache = new Map();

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

function stripBomFromBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 3) return buf;
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.slice(3);
  }
  return buf;
}

function parseJsonBuffer(fileContent, type) {
  if (!fileContent) return null;
  let text = "";
  if (Buffer.isBuffer(fileContent)) {
    text = stripBomFromBuffer(fileContent).toString("utf8");
  } else {
    text = String(fileContent);
  }
  text = text.replace(/^\uFEFF/, "").replace(/^\s+/, "");
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`${type}.json parse failed: ${err.message}`);
  }
}

function normalizeType(type) {
  if (!type) return "";
  const raw = String(type).trim();
  return TYPE_ALIAS[raw] || raw;
}

function loadConfigMap() {
  const raw = process.env.JSON_FILE_ID_MAP;
  if (!raw) return DEFAULT_FILE_ID_MAP;
  try {
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_FILE_ID_MAP, ...parsed };
  } catch (err) {
    console.warn("invalid JSON_FILE_ID_MAP, fallback to default map", err);
    return DEFAULT_FILE_ID_MAP;
  }
}

async function listPublishedDatasets() {
  try {
    const countRes = await db.collection(DATASETS_COLLECTION).where({
      status: "published"
    }).count();
    const total = countRes.total || 0;
    if (!total) return [];

    const batchSize = 100;
    const tasks = [];
    for (let offset = 0; offset < total; offset += batchSize) {
      tasks.push(
        db.collection(DATASETS_COLLECTION)
          .where({ status: "published" })
          .orderBy("sort", "desc")
          .orderBy("id", "desc")
          .skip(offset)
          .limit(batchSize)
          .get()
      );
    }
    const results = await Promise.all(tasks);
    return results.flatMap((item) => item.data || []);
  } catch (err) {
    if (isMissingCollectionError(err)) return [];
    throw err;
  }
}

async function getDatasetsData(forceRefresh) {
  const cacheKey = "datasets";
  const now = Date.now();
  const cached = memoryCache.get(cacheKey);
  if (!forceRefresh && cached && now - cached.updatedAt < CACHE_TTL_MS) {
    return {
      code: 0,
      message: "ok",
      data: cached.data,
      meta: { type: "datasets", source: cached.source, cache: "hit" }
    };
  }

  const dbList = await listPublishedDatasets();
  if (dbList.length) {
    memoryCache.set(cacheKey, {
      data: dbList,
      source: "database",
      updatedAt: now
    });
    return {
      code: 0,
      message: "ok",
      data: dbList,
      meta: { type: "datasets", source: "database", cache: "miss" }
    };
  }

  const configMap = loadConfigMap();
  const fileID = configMap.datasets;
  const downloadRes = await cloud.downloadFile({ fileID });
  const parsed = parseJsonBuffer(downloadRes.fileContent, "datasets");
  memoryCache.set(cacheKey, {
    data: parsed,
    source: "storage",
    updatedAt: now
  });
  return {
    code: 0,
    message: "ok",
    data: parsed,
    meta: { type: "datasets", source: "storage", cache: "miss", fileID }
  };
}

async function getJsonByStorage(type, forceRefresh) {
  const configMap = loadConfigMap();
  const fileID = configMap[type];
  if (!fileID) {
    return {
      code: 400,
      message: `invalid type: ${type}, available: ${Object.keys(configMap).join(" | ")}`,
      data: null
    };
  }

  const now = Date.now();
  const cached = memoryCache.get(type);
  if (!forceRefresh && cached && now - cached.updatedAt < CACHE_TTL_MS) {
    return {
      code: 0,
      message: "ok",
      data: cached.data,
      meta: { type, cache: "hit", fileID }
    };
  }

  const downloadRes = await cloud.downloadFile({ fileID });
  const parsed = parseJsonBuffer(downloadRes.fileContent, type);
  memoryCache.set(type, { data: parsed, updatedAt: now });

  return {
    code: 0,
    message: "ok",
    data: parsed,
    meta: { type, cache: "miss", fileID }
  };
}

exports.main = async (event = {}) => {
  const type = normalizeType(event.type);
  const forceRefresh = Boolean(event.forceRefresh);

  if (!type) {
    return {
      code: 400,
      message: "type is required",
      data: null
    };
  }

  try {
    if (type === "datasets") {
      return await getDatasetsData(forceRefresh);
    }
    return await getJsonByStorage(type, forceRefresh);
  } catch (err) {
    console.error("readjson failed:", err);
    return {
      code: 500,
      message: err && err.message ? err.message : "readjson failed",
      data: null
    };
  }
};
