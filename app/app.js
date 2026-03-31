App({
  onLaunch() {
    if (!wx.cloud) {
      console.error("Please use base library 2.2.3 or above to use cloud capability.");
    } else {
      wx.cloud.init({
        env: "cloud1-2gjrv96d6df9b96f",
        traceUser: true
      });
    }

    this.globalData = {
      datasets: [],
      datasetsUpdatedAt: 0,
      userSummary: null,
      userSummaryUpdatedAt: 0,
      adminProfile: null,
      adminProfileUpdatedAt: 0,
      myCenterCache: null,
      favoriteMap: {
        dataset: {},
        tutorial: {}
      }
    };
  },

  setUserSummary(summary) {
    this.globalData.userSummary = summary || null;
    this.globalData.userSummaryUpdatedAt = summary ? Date.now() : 0;
  },

  setMyCenterCache(payload) {
    this.globalData.myCenterCache = payload || null;
  },

  setAdminProfile(profile) {
    this.globalData.adminProfile = profile || null;
    this.globalData.adminProfileUpdatedAt = profile ? Date.now() : 0;
  },

  setFavoriteMap(targetType, nextMap) {
    const current = this.globalData.favoriteMap || {};
    this.globalData.favoriteMap = {
      ...current,
      [targetType]: nextMap || {}
    };
  }
});
