const app = getApp();
const { listFavorites, toggleFavorite } = require("../../utils/user-service");

function formatDate(value) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

Page({
  data: {
    loading: true,
    list: []
  },

  onLoad() {
    this.loadList();
  },

  onPullDownRefresh() {
    this.loadList(true).finally(() => wx.stopPullDownRefresh());
  },

  loadList() {
    this.setData({ loading: true });
    return listFavorites("dataset")
      .then((res) => {
        const list = (res.list || []).map((item) => ({
          ...item,
          displayDate: formatDate(item.createdAt)
        }));
        this.setData({ list });
      })
      .catch((err) => {
        console.error("load favorites failed", err);
        wx.showToast({ title: "加载收藏失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ loading: false });
      });
  },

  openDataset(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/data-detail/index?id=${id}` });
  },

  removeFavorite(e) {
    const item = e.currentTarget.dataset.item || {};
    const targetId = item.targetId;
    if (!targetId) return;

    wx.showModal({
      title: "取消收藏",
      content: "确认将这条数据移出收藏吗？",
      success: (res) => {
        if (!res.confirm) return;

        toggleFavorite("dataset", targetId, item.payload || {})
          .then((data) => {
            const list = (this.data.list || []).filter((fav) => String(fav.targetId) !== String(targetId));
            this.setData({ list });
            if (data.summary && typeof app.setUserSummary === "function") {
              app.setUserSummary(data.summary);
            }
            if (typeof app.setMyCenterCache === "function") {
              app.setMyCenterCache(null);
            }
            wx.showToast({ title: "已取消收藏", icon: "none" });
          })
          .catch((err) => {
            console.error("remove favorite failed", err);
            wx.showToast({ title: "操作失败", icon: "none" });
          });
      }
    });
  },

  goDataList() {
    wx.navigateTo({ url: "/pages/data-list/index" });
  },

  goBack() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/my/index" }) });
  },

  goMyPage() {
    wx.switchTab({ url: "/pages/my/index" });
  }
});
