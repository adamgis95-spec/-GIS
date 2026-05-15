const { listFeedback, deleteFeedback } = require("../../utils/user-service");

function formatDate(value) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function mapFeedbackType(type) {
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
    return {
      ...item,
      typeLabel: mapFeedbackType(item.type),
      displayDate: formatDate(item.createdAt),
      replyDate: formatDate(item.repliedAt),
      statusLabel: replied ? "已回复" : "待回复",
      statusClass: replied ? "record-status--replied" : "record-status--pending"
    };
  });
}

Page({
  data: {
    loadingList: true,
    filter: "all",
    feedbackList: [],
    filteredList: [],
    deletingId: ""
  },

  onLoad() {
    this.loadList();
  },

  onShow() {
    this.loadList({ silent: true });
  },

  onPullDownRefresh() {
    this.loadList().finally(() => wx.stopPullDownRefresh());
  },

  loadList(options = {}) {
    const { silent = false } = options;
    if (!silent) this.setData({ loadingList: true });
    return listFeedback()
      .then((list) => {
        this.setData({ feedbackList: normalizeList(list) }, () => this.applyFilter());
      })
      .catch((err) => {
        console.error("load feedback list failed", err);
        wx.showToast({ title: "加载反馈失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ loadingList: false });
      });
  },

  refreshList() {
    this.loadList();
  },

  applyFilter() {
    const { feedbackList, filter } = this.data;
    let filteredList = feedbackList;
    if (filter === "pending") filteredList = feedbackList.filter((item) => !item.adminReply);
    if (filter === "replied") filteredList = feedbackList.filter((item) => Boolean(item.adminReply));
    this.setData({ filteredList });
  },

  onFilter(e) {
    this.setData({ filter: e.currentTarget.dataset.filter || "all" }, () => this.applyFilter());
  },

  onDelete(e) {
    const docId = e.currentTarget.dataset.id;
    if (!docId || this.data.deletingId) return;

    wx.showModal({
      title: "删除反馈",
      content: "确认删除这条反馈记录吗？删除后不可恢复。",
      success: (res) => {
        if (!res.confirm) return;
        this.setData({ deletingId: docId });
        deleteFeedback(docId)
          .then(() => {
            wx.showToast({ title: "已删除", icon: "none" });
            return this.loadList({ silent: true });
          })
          .catch((err) => {
            console.error("delete feedback failed", err);
            wx.showToast({ title: "删除失败", icon: "none" });
          })
          .finally(() => {
            this.setData({ deletingId: "" });
          });
      }
    });
  },

  goFeedbackPage() {
    wx.navigateTo({ url: "/pages/feedback/index" });
  },

  goMyPage() {
    wx.switchTab({ url: "/pages/my/index" });
  }
});
