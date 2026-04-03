Page({
  data: {
    services: [
      {
        id: 1,
        name: "地图制图",
        desc: "SCI论文、毕业设计和研究报告用图整理，保持制图质量与交付清晰度。",
        icon: "/assets/services_icons/地图制图.png",
        tags: ["ArcGIS", "设计"]
      },
      {
        id: 2,
        name: "数据处理",
        desc: "多源数据清洗、格式转换、字段统一与基础空间分析整理。",
        icon: "/assets/services_icons/数据处理.png",
        tags: ["清洗", "整理"]
      },
      {
        id: 3,
        name: "代码代写",
        desc: "Python、GEE、R 与 ArcPy 脚本定制，按你的任务做最小可交付方案。",
        icon: "/assets/services_icons/代码代写.png",
        tags: ["自动化", "建模"]
      },
      {
        id: 4,
        name: "课程作业",
        desc: "课程项目、期末作业和案例辅导，强调过程说明而不是只给结果。",
        icon: "/assets/services_icons/课程作业.png",
        tags: ["一对一", "辅导"]
      }
    ],
    cases: [
      "/assets/yangli/11.jpg",
      "/assets/yangli/22.jpg"
    ],
    steps: [
      { num: "01", title: "需求沟通", desc: "先明确数据、格式、时间和最终交付内容。" },
      { num: "02", title: "方案评估", desc: "根据任务规模确认做法、周期和大致报价。" },
      { num: "03", title: "实施交付", desc: "按约定方式制作并阶段同步，避免最后一次性返工。" },
      { num: "04", title: "售后调整", desc: "对合理范围内的小修改继续支持，保持可用性。" }
    ],
    showContactModal: false,
    wechatId: "wutonggis"
  },

  openContact() {
    this.setData({ showContactModal: true });
    wx.vibrateShort({ type: "light" });
  },

  openMyPage() {
    wx.navigateTo({ url: "/pages/my/index" });
  },

  closeModal() {
    this.setData({ showContactModal: false });
  },

  preventClose() {
    return;
  },

  copyWx() {
    wx.setClipboardData({
      data: this.data.wechatId,
      success: () => {
        wx.showToast({ title: "微信号已复制", icon: "none" });
      }
    });
  },

  switchMainTab(e) {
    const url = e.currentTarget.dataset.url;
    if (!url || `/${this.route}` === url) return;
    wx.reLaunch({ url });
  },

  onShareAppMessage() {
    return {
      title: "梧桐GIS 技术服务",
      path: "/packages/services/index",
      imageUrl: "/assets/yangli/22.jpg"
    };
  },

  onShareTimeline() {
    return {
      title: "梧桐GIS 技术服务",
      imageUrl: "/assets/yangli/11.jpg"
    };
  }
});
