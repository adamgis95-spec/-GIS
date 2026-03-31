const { fetchAdminProfile, getAdminContent, saveAdminContent } = require("../../utils/admin-service");

const TYPE_OPTIONS = ["article", "data"];
const TYPE_CLASS_OPTIONS = ["tag-article", "tag-data"];

Page({
  data: {
    checking: true,
    saving: false,
    typeOptions: TYPE_OPTIONS,
    typeIndex: 0,
    typeClassOptions: TYPE_CLASS_OPTIONS,
    typeClassIndex: 0,
    form: {
      _id: "",
      id: "",
      title: "",
      type: TYPE_OPTIONS[0],
      typeClass: TYPE_CLASS_OPTIONS[0],
      link: "",
      dataId: "",
      date: "",
      views: "",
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
    return fetchAdminProfile({ force: true }).then((profile) => {
      const ok = Boolean(profile && profile.isAdmin);
      if (!ok) {
        wx.showToast({ title: "无权限访问", icon: "none" });
      }
      return ok;
    }).catch(() => false);
  },

  loadDetail() {
    return getAdminContent("news", this.docId)
      .then((item) => {
        const typeIndex = Math.max(0, TYPE_OPTIONS.indexOf(item.type));
        const typeClassIndex = Math.max(0, TYPE_CLASS_OPTIONS.indexOf(item.typeClass));
        this.setData({
          checking: false,
          typeIndex,
          typeClassIndex,
          form: {
            _id: item._id || "",
            id: item.id || "",
            title: item.title || "",
            type: item.type || TYPE_OPTIONS[0],
            typeClass: item.typeClass || TYPE_CLASS_OPTIONS[0],
            link: item.link || "",
            dataId: item.dataId || "",
            date: item.date || "",
            views: item.views || "",
            status: item.status || "published"
          }
        });
      })
      .catch((err) => {
        console.error("load news detail failed", err);
        wx.showToast({ title: "加载失败", icon: "none" });
      });
  },

  onFieldInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: e.detail.value || "" });
  },

  onTypeChange(e) {
    const typeIndex = Number(e.detail.value) || 0;
    this.setData({
      typeIndex,
      "form.type": TYPE_OPTIONS[typeIndex]
    });
  },

  onTypeClassChange(e) {
    const typeClassIndex = Number(e.detail.value) || 0;
    this.setData({
      typeClassIndex,
      "form.typeClass": TYPE_CLASS_OPTIONS[typeClassIndex]
    });
  },

  onStatusChange(e) {
    this.setData({ "form.status": e.detail.value ? "published" : "draft" });
  },

  onSubmit() {
    const form = this.data.form;
    if (!form.title.trim()) {
      wx.showToast({ title: "请输入标题", icon: "none" });
      return;
    }
    this.setData({ saving: true });
    saveAdminContent("news", form)
      .then(() => {
        wx.showToast({ title: "保存成功", icon: "none" });
        setTimeout(() => wx.navigateBack(), 500);
      })
      .catch((err) => {
        console.error("save news failed", err);
        wx.showToast({ title: "保存失败", icon: "none" });
      })
      .finally(() => this.setData({ saving: false }));
  }
});
