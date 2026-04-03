const { submitFeedback, listFeedback } = require("../../utils/user-service");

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
    typeOptions: [
      { label: "数据资源", value: "dataset" },
      { label: "教程内容", value: "tutorial" },
      { label: "软件工具", value: "software" },
      { label: "其他建议", value: "other" }
    ],
    typeIndex: 0,
    content: "",
    submitting: false,
    loadingList: true,
    feedbackList: []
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

  onTypeChange(e) {
    this.setData({ typeIndex: Number(e.detail.value || 0) });
  },

  onContentInput(e) {
    this.setData({ content: e.detail.value || "" });
  },

  loadList(options = {}) {
    const { silent = false } = options;
    if (!silent) this.setData({ loadingList: true });
    return listFeedback()
      .then((list) => {
        this.setData({ feedbackList: normalizeList(list) });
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

  onSubmit() {
    if (this.data.submitting) return;

    const type = this.data.typeOptions[this.data.typeIndex].value;
    const content = (this.data.content || "").trim();

    if (!content) {
      wx.showToast({ title: "请先填写反馈内容", icon: "none" });
      return;
    }

    this.setData({ submitting: true });
    submitFeedback({ type, content })
      .then(() => {
        wx.showToast({ title: "反馈已提交", icon: "success" });
        this.setData({ content: "" });
        return this.loadList({ silent: true });
      })
      .catch((err) => {
        console.error("submit feedback failed", err);
        wx.showToast({ title: "提交失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ submitting: false });
      });
  },

  goBack() {
    wx.navigateBack({ fail: () => wx.reLaunch({ url: "/pages/my/index" }) });
  },

  goMyPage() {
    wx.reLaunch({ url: "/pages/my/index" });
  }
});
