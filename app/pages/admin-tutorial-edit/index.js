const { fetchAdminProfile, getAdminContent, saveAdminContent } = require("../../utils/admin-service");

const CATEGORIES = ["ArcGIS/QGIS", "GEE", "Python", "R", "理论科普", "其他"];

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
    coverPreview: "",
    form: {
      _id: "",
      id: "",
      title: "",
      desc: "",
      category: CATEGORIES[0],
      date: "",
      views: "",
      url: "",
      cover: "",
      status: "published"
    }
  },

  onLoad(options) {
    this.docId = options && options.id ? options.id : "";
    this.ensureAdmin().then((ok) => {
      if (ok && this.docId) this.loadDetail();
      else if (ok) this.setData({ checking: false });
    });
  },

  ensureAdmin() {
    return fetchAdminProfile({ force: true }).then((profile) => Boolean(profile && profile.isAdmin)).catch(() => false);
  },

  loadDetail() {
    return getAdminContent("tutorials", this.docId)
      .then((item) => {
        const categoryIndex = Math.max(0, CATEGORIES.indexOf(item.category));
        this.setData({
          checking: false,
          categoryIndex,
          coverPreview: isImageUrl(item.cover) ? item.cover : "",
          form: {
            _id: item._id || "",
            id: item.id || "",
            title: item.title || "",
            desc: item.desc || "",
            category: item.category || CATEGORIES[0],
            date: item.date || "",
            views: item.views || "",
            url: item.url || "",
            cover: item.cover || "",
            status: item.status || "published"
          }
        });
      })
      .catch((err) => {
        console.error("load tutorial detail failed", err);
        wx.showToast({ title: "加载失败", icon: "none" });
      });
  },

  onFieldInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: e.detail.value || "" });
  },

  onCategoryChange(e) {
    const categoryIndex = Number(e.detail.value) || 0;
    this.setData({
      categoryIndex,
      "form.category": CATEGORIES[categoryIndex]
    });
  },

  onStatusChange(e) {
    this.setData({ "form.status": e.detail.value ? "published" : "draft" });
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
        console.error("choose tutorial image failed", err);
        wx.showToast({ title: "选择图片失败", icon: "none" });
      }
    });
  },

  uploadImage(tempFilePath) {
    const extMatch = /\.[^.]+$/.exec(tempFilePath || "");
    const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
    const cloudPath = `tutorials/covers/${Date.now()}-${Math.floor(Math.random() * 1000000)}${ext}`;

    this.setData({ uploadingImage: true });
    wx.cloud.uploadFile({
      cloudPath,
      filePath: tempFilePath,
      success: (res) => {
        const fileID = res.fileID || "";
        this.setData({
          uploadingImage: false,
          coverPreview: fileID,
          "form.cover": fileID
        });
        wx.showToast({ title: "图片已上传", icon: "none" });
      },
      fail: (err) => {
        console.error("upload tutorial image failed", err);
        this.setData({ uploadingImage: false });
        wx.showToast({ title: "上传图片失败", icon: "none" });
      }
    });
  },

  onClearImage() {
    this.setData({
      coverPreview: "",
      "form.cover": ""
    });
  },

  onSubmit() {
    const form = this.data.form;
    if (!form.title.trim()) {
      wx.showToast({ title: "请输入标题", icon: "none" });
      return;
    }
    this.setData({ saving: true });
    saveAdminContent("tutorials", {
      ...form,
      cover: form.cover || ""
    })
      .then(() => {
        wx.showToast({ title: "保存成功", icon: "none" });
        setTimeout(() => wx.navigateBack(), 500);
      })
      .catch((err) => {
        console.error("save tutorial failed", err);
        wx.showToast({ title: "保存失败", icon: "none" });
      })
      .finally(() => this.setData({ saving: false }));
  }
});
