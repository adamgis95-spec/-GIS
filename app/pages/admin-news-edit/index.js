const { fetchAdminProfile, getAdminContent, saveAdminContent } = require("../../utils/admin-service");

const MODE_OPTIONS = [
  { label: "文字类", value: "text" },
  { label: "公众号链接类", value: "article" }
];

function getModeIndex(mode) {
  const index = MODE_OPTIONS.findIndex((item) => item.value === mode);
  return index < 0 ? 0 : index;
}

function inferMode(item = {}) {
  if (item.mode === "article" || item.type === "article") return "article";
  if (item.mode === "text" || item.type === "text") return "text";
  return item.link ? "article" : "text";
}

Page({
  data: {
    checking: true,
    saving: false,
    modeLabels: MODE_OPTIONS.map((item) => item.label),
    modeIndex: 0,
    form: {
      _id: "",
      id: "",
      title: "",
      mode: MODE_OPTIONS[0].value,
      content: "",
      link: "",
      date: "",
      views: "",
      isPinned: false,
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
    return fetchAdminProfile({ force: true })
      .then((profile) => {
        const ok = Boolean(profile && profile.isAdmin);
        if (!ok) {
          wx.showToast({ title: "无权限访问", icon: "none" });
        }
        return ok;
      })
      .catch(() => false);
  },

  loadDetail() {
    return getAdminContent("news", this.docId)
      .then((item) => {
        const mode = inferMode(item);
        this.setData({
          checking: false,
          modeIndex: getModeIndex(mode),
          form: {
            _id: item._id || "",
            id: item.id || "",
            title: item.title || "",
            mode,
            content: item.content || item.desc || "",
            link: item.link || "",
            date: item.date || "",
            views: item.views || "",
            isPinned: Boolean(item.isPinned),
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

  onModeChange(e) {
    const modeIndex = Number(e.detail.value) || 0;
    this.setData({
      modeIndex,
      "form.mode": MODE_OPTIONS[modeIndex].value
    });
  },

  onPinnedChange(e) {
    this.setData({ "form.isPinned": Boolean(e.detail.value) });
  },

  onStatusChange(e) {
    this.setData({ "form.status": e.detail.value ? "published" : "draft" });
  },

  onSubmit() {
    if (this.data.saving) return;
    const form = this.data.form;
    if (!form.title.trim()) {
      wx.showToast({ title: "请输入标题", icon: "none" });
      return;
    }
    if (form.mode === "text" && !String(form.content || "").trim()) {
      wx.showToast({ title: "请输入文字内容", icon: "none" });
      return;
    }
    if (form.mode === "article" && !String(form.link || "").trim()) {
      wx.showToast({ title: "请输入文章链接", icon: "none" });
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
        wx.showToast({
          title: err && err.message ? err.message : "保存失败",
          icon: "none"
        });
      })
      .finally(() => this.setData({ saving: false }));
  }
});
