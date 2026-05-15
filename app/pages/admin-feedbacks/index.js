const {
  fetchAdminProfile,
  listAdminFeedback,
  replyAdminFeedback,
  deleteAdminFeedback
} = require("../../utils/admin-service");

function formatDate(value) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function mapType(type) {
  const map = {
    dataset: "数据资源",
    tutorial: "教程内容",
    software: "软件工具",
    other: "其他建议"
  };
  return map[type] || "其他建议";
}

function normalizeList(list) {
  return (list || []).map((item) => {
    const replied = Boolean(item.adminReply);
    const userName = (item.userProfile && item.userProfile.nickName) || "微信用户";
    const openid = String(item.openid || "");
    return {
      ...item,
      typeLabel: mapType(item.type),
      userName,
      openidShort: openid ? `${openid.slice(0, 6)}...${openid.slice(-4)}` : "",
      displayDate: formatDate(item.createdAt),
      statusLabel: replied ? "已回复" : "待回复",
      statusClass: replied ? "feedback-card__status--replied" : "feedback-card__status--pending"
    };
  });
}

Page({
  data: {
    checking: true,
    isAdmin: false,
    loading: true,
    filter: "all",
    list: [],
    filteredList: [],
    editingId: "",
    replyDraft: "",
    savingId: "",
    deletingId: ""
  },

  onLoad() {
    this.ensureAdmin();
  },

  onPullDownRefresh() {
    this.loadList().finally(() => wx.stopPullDownRefresh());
  },

  ensureAdmin() {
    this.setData({ checking: true });
    return fetchAdminProfile({ force: true })
      .then((profile) => {
        const isAdmin = Boolean(profile && profile.isAdmin);
        this.setData({ isAdmin, checking: false });
        if (!isAdmin) {
          this.blockAccess();
          return;
        }
        this.loadList();
      })
      .catch(() => {
        this.setData({ isAdmin: false, checking: false });
        this.blockAccess();
      });
  },

  blockAccess() {
    wx.showToast({ title: "无权限访问", icon: "none" });
    setTimeout(() => {
      wx.navigateBack({ fail: () => wx.reLaunch({ url: "/pages/my/index" }) });
    }, 500);
  },

  loadList() {
    this.setData({ loading: true });
    return listAdminFeedback()
      .then((list) => {
        this.setData({ list: normalizeList(list) }, () => this.applyFilter());
      })
      .catch((err) => {
        console.error("load admin feedback failed", err);
        wx.showToast({ title: "加载反馈失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ loading: false });
      });
  },

  applyFilter() {
    const { list, filter } = this.data;
    let filteredList = list;
    if (filter === "pending") filteredList = list.filter((item) => !item.adminReply);
    if (filter === "replied") filteredList = list.filter((item) => Boolean(item.adminReply));
    this.setData({ filteredList });
  },

  onFilter(e) {
    this.setData({ filter: e.currentTarget.dataset.filter || "all" }, () => this.applyFilter());
  },

  startReply(e) {
    const id = e.currentTarget.dataset.id;
    const target = (this.data.list || []).find((item) => item._id === id);
    this.setData({
      editingId: id,
      replyDraft: (target && target.adminReply) || ""
    });
  },

  onReplyInput(e) {
    this.setData({
      editingId: e.currentTarget.dataset.id,
      replyDraft: e.detail.value || ""
    });
  },

  saveReply(e) {
    const docId = e.currentTarget.dataset.id;
    const reply = (this.data.replyDraft || "").trim();
    if (!docId) return;
    if (!reply) {
      wx.showToast({ title: "请输入回复内容", icon: "none" });
      return;
    }

    this.setData({ savingId: docId });
    replyAdminFeedback(docId, reply)
      .then(() => {
        wx.showToast({ title: "回复已保存", icon: "none" });
        return this.loadList();
      })
      .finally(() => {
        this.setData({ savingId: "", editingId: "", replyDraft: "" });
      });
  },

  onDelete(e) {
    const docId = e.currentTarget.dataset.id;
    if (!docId || this.data.deletingId) return;

    wx.showModal({
      title: "删除反馈",
      content: "确认删除这条用户反馈吗？删除后不可恢复。",
      success: (res) => {
        if (!res.confirm) return;
        this.setData({ deletingId: docId });
        deleteAdminFeedback(docId)
          .then(() => {
            wx.showToast({ title: "已删除", icon: "none" });
            return this.loadList();
          })
          .catch((err) => {
            console.error("delete admin feedback failed", err);
            wx.showToast({ title: "删除失败", icon: "none" });
          })
          .finally(() => {
            this.setData({ deletingId: "" });
          });
      }
    });
  }
});
