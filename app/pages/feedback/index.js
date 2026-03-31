const { submitFeedback } = require("../../utils/user-service");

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
    submitting: false
  },

  onTypeChange(e) {
    this.setData({ typeIndex: Number(e.detail.value || 0) });
  },

  onContentInput(e) {
    this.setData({ content: e.detail.value || "" });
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
        setTimeout(() => {
          wx.navigateBack({
            delta: 1,
            fail: () => wx.redirectTo({ url: "/pages/my/index?tab=feedback" })
          });
        }, 500);
      })
      .catch((err) => {
        console.error("submit feedback failed", err);
        wx.showToast({ title: "提交失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ submitting: false });
      });
  }
});
