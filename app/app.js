App({
  onLaunch() {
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
      },
      _datasetsPromise: null,
      _newsPromise: null,
      _tutorialsPromise: null
    };

    if (!wx.cloud) {
      console.error("Please use base library 2.2.3 or above to use cloud capability.");
      return;
    }

    wx.cloud.init({
      env: "cloud1-2gjrv96d6df9b96f",
      traceUser: true
    });

    this._prefetchHomeData();
  },

  _prefetchHomeData() {
    const callContentjson = (type) => new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: "contentjson",
        data: { type, forceRefresh: false },
        success: (res) => resolve(res.result || {}),
        fail: reject
      });
    });
    this.globalData._datasetsPromise = callContentjson("datasets");
    this.globalData._newsPromise = callContentjson("news");
    this.globalData._tutorialsPromise = callContentjson("tutorials");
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
