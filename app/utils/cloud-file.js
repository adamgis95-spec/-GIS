const tempUrlCache = Object.create(null);

function isCloudFileId(value) {
  return /^cloud:\/\//.test(value || "");
}

function applyTempUrls(list, fields) {
  return (list || []).map((item) => {
    const nextItem = { ...(item || {}) };
    (fields || []).forEach((field) => {
      const value = nextItem[field];
      if (isCloudFileId(value) && tempUrlCache[value]) {
        nextItem[field] = tempUrlCache[value];
      }
    });
    return nextItem;
  });
}

function resolveItemsFileFields(list = [], fields = []) {
  const sourceList = Array.isArray(list) ? list : [];
  const fileIds = [];

  sourceList.forEach((item) => {
    (fields || []).forEach((field) => {
      const value = item && item[field];
      if (isCloudFileId(value) && !tempUrlCache[value] && !fileIds.includes(value)) {
        fileIds.push(value);
      }
    });
  });

  if (!fileIds.length) {
    return Promise.resolve(applyTempUrls(sourceList, fields));
  }

  return new Promise((resolve) => {
    wx.cloud.getTempFileURL({
      fileList: fileIds,
      success: (res) => {
        (res.fileList || []).forEach((item) => {
          if (item && item.fileID && item.tempFileURL) {
            tempUrlCache[item.fileID] = item.tempFileURL;
          }
        });
        resolve(applyTempUrls(sourceList, fields));
      },
      fail: (err) => {
        console.error("resolve cloud file url failed", err);
        resolve(applyTempUrls(sourceList, fields));
      }
    });
  });
}

module.exports = {
  isCloudFileId,
  resolveItemsFileFields
};
