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
const CONTENT_CONFIG = {
  datasets: {
    collection: "datasets",
    publishedWhere: { status: "published" },
    orderBy: [
      ["sort", "desc"],
      ["id", "desc"]
    ]
  },
  news: {
    collection: "news",
    publishedWhere: { status: "published" },
    orderBy: [
      ["date", "desc"],
      ["id", "desc"]
    ]
  },
  tutorials: {
    collection: "tutorials",
    publishedWhere: { status: "published" },
    orderBy: [
      ["date", "desc"],
      ["id", "desc"]
    ]
  }
};
const memoryCache = new Map();

function isMissingCollectionError(err) {
  const message = err && err.message ? err.message : "";
  return message.includes("does not exist") || message.includes("Collection");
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

function getContentConfig(type) {
  const config = CONTENT_CONFIG[type];
  if (!config) {
    throw new Error(`unsupported type: ${type}`);
  }
  return config;
}

function buildPublishedQuery(type) {
  const config = getContentConfig(type);
  let query = db.collection(config.collection).where(config.publishedWhere);
  config.orderBy.forEach(([field, direction]) => {
    query = query.orderBy(field, direction);
  });
  return query;
}

async function listPublishedContent(type) {
  const config = getContentConfig(type);
  try {
    const countRes = await db.collection(config.collection).where(config.publishedWhere).count();
    const total = countRes.total || 0;
    if (!total) return [];

    const batchSize = 100;
    const tasks = [];
    for (let offset = 0; offset < total; offset += batchSize) {
      tasks.push(
        buildPublishedQuery(type).skip(offset).limit(batchSize).get()
      );
    }
    const results = await Promise.all(tasks);
    return results.flatMap((item) => item.data || []);
  } catch (err) {
    if (isMissingCollectionError(err)) return [];
    throw err;
  }
}

async function getDatabaseFirstData(type, forceRefresh) {
  const now = Date.now();
  const cached = memoryCache.get(type);
  if (!forceRefresh && cached && now - cached.updatedAt < CACHE_TTL_MS) {
    return {
      code: 0,
      message: "ok",
      data: cached.data,
      meta: { type, source: cached.source, cache: "hit" }
    };
  }

  const dbList = await listPublishedContent(type);
  if (dbList.length) {
    memoryCache.set(type, {
      data: dbList,
      source: "database",
      updatedAt: now
    });
    return {
      code: 0,
      message: "ok",
      data: dbList,
      meta: { type, source: "database", cache: "miss" }
    };
  }

  const configMap = loadConfigMap();
  const fileID = configMap[type];
  const downloadRes = await cloud.downloadFile({ fileID });
  const parsed = parseJsonBuffer(downloadRes.fileContent, type);
  memoryCache.set(type, {
    data: parsed,
    source: "storage",
    updatedAt: now
  });
  return {
    code: 0,
    message: "ok",
    data: parsed,
    meta: { type, source: "storage", cache: "miss", fileID }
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
    return await getDatabaseFirstData(type, forceRefresh);
  } catch (err) {
    console.error("contentjson failed:", err);
    return {
      code: 500,
      message: err && err.message ? err.message : "contentjson failed",
      data: null
    };
  }
};
