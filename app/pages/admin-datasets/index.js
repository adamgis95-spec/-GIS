const { fetchAdminProfile, listAdminContent, deleteAdminContent } = require("../../utils/admin-service");

Page({
  data: {
    checking: true,
    list: [],
    keyword: "",
    loading: false
  },

  onLoad(options = {}) {
    if (options.initialCat) {
      this.setData({ keyword: options.initialCat });
    }
    this.ensureAdmin().then((ok) => {
      if (ok) this.loadList();
    });
  },

  onShow() {
    if (!this.data.checking) {
      this.loadList();
    }
  },

  ensureAdmin() {
    return fetchAdminProfile({ force: true })
      .then((profile) => {
        const ok = Boolean(profile && profile.isAdmin);
        this.setData({ checking: false });
        if (!ok) {
          wx.showToast({ title: "无权限访问", icon: "none" });
          setTimeout(() => {
            wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/my/index" }) });
          }, 500);
        }
        return ok;
      })
      .catch(() => {
        this.setData({ checking: false });
        wx.showToast({ title: "无权限访问", icon: "none" });
        return false;
      });
  },

  loadList() {
    this.setData({ loading: true });
    return listAdminContent("datasets", this.data.keyword)
      .then((list) => {
        this.setData({ list: list || [] });
      })
      .catch((err) => {
        console.error("load admin datasets failed", err);
        wx.showToast({ title: "加载失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ loading: false });
      });
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value || "" });
  },

  onSearchConfirm() {
    this.loadList();
  },

  onClearSearch() {
    this.setData({ keyword: "" });
    this.loadList();
  },

  goCreate() {
    wx.navigateTo({ url: "/pages/admin-dataset-edit/index" });
  },

  goEdit(e) {
    const docId = e.currentTarget.dataset.id;
    if (!docId) return;
    wx.navigateTo({ url: `/pages/admin-dataset-edit/index?id=${docId}` });
  },

  onDelete(e) {
    const item = e.currentTarget.dataset.item || {};
    if (!item._id) return;

    wx.showModal({
      title: "删除数据",
      content: `确认删除“${item.name || "这条数据"}”吗？`,
      success: (res) => {
        if (!res.confirm) return;
        deleteAdminContent("datasets", item._id)
          .then(() => {
            wx.showToast({ title: "已删除", icon: "none" });
            this.loadList();
          })
          .catch((err) => {
            console.error("delete dataset failed", err);
            wx.showToast({ title: "删除失败", icon: "none" });
          });
      }
    });
  }
});
