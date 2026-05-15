const { fetchAdminProfile, listAdminUsers, setAdminUser } = require("../../utils/admin-service");

function formatDate(value) {
  if (!value) return "未记录";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "未记录";
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shortOpenid(openid) {
  const value = String(openid || "");
  return value.length > 14 ? `${value.slice(0, 8)}...${value.slice(-6)}` : value;
}

function sourceLabel(item) {
  if (item.isSuperAdmin) return "超级管理员";
  if (item.isBuiltInAdmin) return "内置管理员";
  if (item.isDynamicAdmin) return "管理员";
  return "普通用户";
}

function normalizeUsers(list) {
  return (list || []).map((item) => {
    const openid = String(item.openid || "");
    return {
      ...item,
      openid,
      displayName: item.nickName || "微信用户",
      avatarText: (item.nickName || "微").slice(0, 1),
      openidShort: openid ? shortOpenid(openid) : "缺少 openid",
      updatedText: formatDate(item.updatedAt || item.createdAt),
      adminText: sourceLabel(item),
      adminClass: item.isAdmin ? "user-card__badge--admin" : "user-card__badge--normal",
      actionText: item.isAdmin ? "取消管理员" : "设为管理员",
      canToggle: Boolean(item.hasOpenid) && !item.isSuperAdmin && !item.isBuiltInAdmin
    };
  });
}

Page({
  data: {
    checking: true,
    isAdmin: false,
    canManageAdmins: false,
    loading: false,
    keyword: "",
    users: [],
    savingOpenid: ""
  },

  onLoad() {
    this.ensureAdmin();
  },

  onPullDownRefresh() {
    this.loadUsers().finally(() => wx.stopPullDownRefresh());
  },

  ensureAdmin() {
    this.setData({ checking: true });
    return fetchAdminProfile({ force: true })
      .then((profile) => {
        const isAdmin = Boolean(profile && profile.isAdmin);
        this.setData({
          isAdmin,
          canManageAdmins: Boolean(profile && profile.canManageAdmins),
          checking: false
        });
        if (!isAdmin) {
          this.blockAccess();
          return;
        }
        this.loadUsers();
      })
      .catch(() => {
        this.setData({ isAdmin: false, canManageAdmins: false, checking: false });
        this.blockAccess();
      });
  },

  blockAccess() {
    wx.showToast({ title: "无权限访问", icon: "none" });
    setTimeout(() => {
      wx.navigateBack({ fail: () => wx.reLaunch({ url: "/pages/my/index" }) });
    }, 500);
  },

  loadUsers() {
    if (!this.data.isAdmin) return Promise.resolve();
    this.setData({ loading: true });
    return listAdminUsers(this.data.keyword)
      .then((data) => {
        this.setData({
          users: normalizeUsers((data && data.list) || []),
          canManageAdmins: Boolean(data && data.canManageAdmins)
        });
      })
      .catch((err) => {
        console.error("load admin users failed", err);
        wx.showToast({ title: "加载用户失败", icon: "none" });
      })
      .finally(() => {
        this.setData({ loading: false });
      });
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value || "" });
  },

  onSearchConfirm() {
    this.loadUsers();
  },

  onClearSearch() {
    this.setData({ keyword: "" }, () => this.loadUsers());
  },

  copyOpenid(e) {
    const openid = e.currentTarget.dataset.openid;
    if (!openid) return;
    wx.setClipboardData({ data: openid });
  },

  toggleAdmin(e) {
    if (!this.data.canManageAdmins) {
      wx.showToast({ title: "只有超级管理员可以设置", icon: "none" });
      return;
    }

    const openid = e.currentTarget.dataset.openid;
    const isAdmin = e.currentTarget.dataset.admin === "true" || e.currentTarget.dataset.admin === true;
    const canToggle = e.currentTarget.dataset.canToggle === "true" || e.currentTarget.dataset.canToggle === true;
    if (!openid || !canToggle || this.data.savingOpenid) return;

    const nextActive = !isAdmin;
    wx.showModal({
      title: nextActive ? "设为管理员" : "取消管理员",
      content: nextActive
        ? "确认授予该用户管理员权限？"
        : "确认取消该用户的动态管理员权限？",
      success: (res) => {
        if (!res.confirm) return;
        this.setData({ savingOpenid: openid });
        setAdminUser(openid, nextActive)
          .then(() => {
            wx.showToast({ title: nextActive ? "已设为管理员" : "已取消管理员", icon: "none" });
            return this.loadUsers();
          })
          .catch((err) => {
            console.error("set admin user failed", err);
            wx.showToast({ title: "设置失败", icon: "none" });
          })
          .finally(() => {
            this.setData({ savingOpenid: "" });
          });
      }
    });
  }
});
