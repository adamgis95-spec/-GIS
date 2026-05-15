const { datasets } = require("./datasets");

function isCodeShare(item) {
  return item && item.category === "代码分享";
}

const codes = (datasets || [])
  .filter(isCodeShare)
  .map((item) => ({
    ...item,
    thumbnail: item.thumbnail || item.cover || item.image || item.icon || "",
    category: item.tags && item.tags[1] ? item.tags[1] : "其他"
  }));

module.exports = { codes, isCodeShare };
