const { fetchAdminProfile, getAdminContent, saveAdminContent } = require("../../utils/admin-service");

const CATEGORIES = [
  "GIS数据",
  "遥感产品",
  "人文数据",
  "自然数据",
  "代码分享",
  "软件资源",
  "其他"
];

function joinTags(tags) {
  return Array.isArray(tags) ? tags.join("，") : "";
}

function isImageUrl(value) {
  return /^cloud:\/\//.test(value || "")
    || /^https?:\/\//.test(value || "")
    || /^wxfile:\/\//.test(value || "")
    || /^data:image\//.test(value || "");
}

Page({
  data: {
    checking: true,
    saving: false,
    uploadingImage: false,
    categories: CATEGORIES,
    categoryIndex: 0,
    thumbnailPreview: "",
    form: {
      _id: "",
      id: "",
      name: "",
      category: CATEGORIES[0],
      tagsText: "",
      thumbnail: "",
      desc: "",
      docUrl: "",
      downloadUrl: "",
      status: "published",
      sort: ""
    }
  },

  onLoad(options) {
    this.docId = options && options.id ? options.id : "";
    this.ensureAdmin().then((ok) => {
      if (ok && this.docId) {
        this.loadDetail();
      } else if (ok) {
        this.setData({ checking: false });
      }
    });
  },

  ensureAdmin() {
    return fetchAdminProfile({ force: true })
      .then((profile) => {
        const ok = Boolean(profile && profile.isAdmin);
        if (!ok) {
          wx.showToast({ title: "无权限访问", icon: "none" });
          setTimeout(() => {
            wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/my/index" }) });
          }, 500);
        }
        return ok;
      })
      .catch(() => {
        wx.showToast({ title: "无权限访问", icon: "none" });
        return false;
      });
  },

  loadDetail() {
    return getAdminContent("datasets", this.docId)
      .then((item) => {
        if (!item) {
          wx.showToast({ title: "数据不存在", icon: "none" });
          return;
        }
        const categoryIndex = Math.max(0, CATEGORIES.indexOf(item.category));
        const thumbnail = item.thumbnail || "";
        this.setData({
          checking: false,
          categoryIndex,
          thumbnailPreview: isImageUrl(thumbnail) ? thumbnail : "",
          form: {
            _id: item._id || "",
            id: item.id || "",
            name: item.name || "",
            category: item.category || CATEGORIES[0],
            tagsText: joinTags(item.tags),
            thumbnail,
            desc: item.desc || "",
            docUrl: item.docUrl || "",
            downloadUrl: item.downloadUrl || "",
            status: item.status || "published",
            sort: item.sort || ""
          }
        });
      })
      .catch((err) => {
        console.error("load dataset detail failed", err);
        wx.showToast({ title: "加载失败", icon: "none" });
      });
  },

  onFieldInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({
      [`form.${field}`]: e.detail.value || ""
    });
  },

  onCategoryChange(e) {
    const categoryIndex = Number(e.detail.value) || 0;
    this.setData({
      categoryIndex,
      "form.category": CATEGORIES[categoryIndex]
    });
  },

  onStatusChange(e) {
    this.setData({
      "form.status": e.detail.value ? "published" : "draft"
    });
  },

  onChooseImage() {
    if (this.data.uploadingImage) return;

    wx.chooseImage({
      count: 1,
      sizeType: ["compressed"],
      sourceType: ["album"],
      success: (res) => {
        const tempFilePath = res.tempFilePaths && res.tempFilePaths[0];
        if (!tempFilePath) return;
        this.uploadImage(tempFilePath);
      },
      fail: (err) => {
        if (err && /cancel/i.test(err.errMsg || "")) return;
        console.error("choose image failed", err);
        wx.showToast({ title: "选择图片失败", icon: "none" });
      }
    });
  },

  uploadImage(tempFilePath) {
    const extMatch = /\.[^.]+$/.exec(tempFilePath || "");
    const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
    const cloudPath = `datasets/covers/${Date.now()}-${Math.floor(Math.random() * 1000000)}${ext}`;

    this.setData({ uploadingImage: true });
    wx.cloud.uploadFile({
      cloudPath,
      filePath: tempFilePath,
      success: (res) => {
        const fileID = res.fileID || "";
        this.setData({
          uploadingImage: false,
          thumbnailPreview: fileID,
          "form.thumbnail": fileID
        });
        wx.showToast({ title: "图片已上传", icon: "none" });
      },
      fail: (err) => {
        console.error("upload dataset image failed", err);
        this.setData({ uploadingImage: false });
        wx.showToast({ title: "上传图片失败", icon: "none" });
      }
    });
  },

  onClearImage() {
    this.setData({
      thumbnailPreview: "",
      "form.thumbnail": ""
    });
  },

  onSubmit() {
    if (this.data.saving) return;
    const form = this.data.form;
    if (!form.name.trim()) {
      wx.showToast({ title: "请输入标题", icon: "none" });
      return;
    }
    if (!form.category) {
      wx.showToast({ title: "请选择分类", icon: "none" });
      return;
    }

    this.setData({ saving: true });
    saveAdminContent("datasets", {
      _id: form._id,
      id: form.id,
      name: form.name,
      category: form.category,
      tags: form.tagsText,
      thumbnail: form.thumbnail,
      desc: form.desc,
      docUrl: form.docUrl,
      downloadUrl: form.downloadUrl,
      status: form.status,
      sort: form.sort
    })
      .then(() => {
        wx.showToast({ title: "保存成功", icon: "none" });
        setTimeout(() => {
          wx.navigateBack();
        }, 500);
      })
      .catch((err) => {
        console.error("save dataset failed", err);
        wx.showToast({ title: "保存失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ saving: false });
      });
  }
});
