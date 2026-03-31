const app = getApp();

Page({
  data: {
    // 1. 核心服务数据 (对应你的图标路径)
    services: [
      { 
        id: 1, 
        name: "地图制图", 
        desc: "SCI论文/出版级地图", 
        icon: "/assets/services_icons/地图制图.png",
        tags: ["ArcGIS", "设计"]
      },
      { 
        id: 2, 
        name: "数据处理", 
        desc: "多源数据清洗与转换与统一", 
        icon: "/assets/services_icons/数据处理.png",
        tags: ["清洗", "统一"]
      },
      { 
        id: 3, 
        name: "代码代写", 
        desc: "Python/GEE/R 脚本定制", 
        icon: "/assets/services_icons/代码代写.png",
        tags: ["自动化", "建模"]
      },
      { 
        id: 4, 
        name: "课程作业", 
        desc: "作业与课程设计辅导", 
        icon: "/assets/services_icons/课程作业.png",
        tags: ["一对一", "包运行"]
      }
    ],

    // 2. 案例轮播图 
    cases: [
      "/assets/yangli/11.jpg",
      "/assets/yangli/22.jpg",
      "/assets/yangli/33.jpg",

    ],

    // 3. 服务流程
    steps: [
      { num: "01", title: "需求沟通" },
      { num: "02", title: "方案评估" },
      { num: "03", title: "支付定金" },
      { num: "04", title: "交付验收" }
    ],

    // 4. 弹窗控制
    showContactModal: false,
    wechatId: "wutonggis"
  },

  // 打开咨询弹窗
  openContact() {
    this.setData({ showContactModal: true });
    // 可以加一个震动反馈
    wx.vibrateShort({ type: 'light' });
  },

  // 关闭弹窗
  closeModal() {
    this.setData({ showContactModal: false });
  },
  // 防止点击弹窗内容时关闭
  preventClose() {
    return;
  },

  // --- 新增分享功能 ---
  
  // 1. 发送给朋友
  onShareAppMessage() {
    return {
      title: '梧桐GIS - 专业地图制图、数据处理与脚本定制服务',
      path: 'packages/services/index', // 确保这里的路径指向你这个页面的实际路径
      imageUrl: '/assets/yangli/22.jpg' // 可选：自定义分享卡片封面图，不传则默认截屏
    }
  },

  // 2. 分享到朋友圈
  onShareTimeline() {
    return {
      title: '梧桐GIS：提供SCI论文制图/Python/GEE代码定制服务',
      query: '', // 首页通常不需要参数
      imageUrl: '/assets/yangli/11.jpg'
    }
  },
  // 复制微信号
  copyWx() {
    wx.setClipboardData({
      data: this.data.wechatId,
      success: () => {
        wx.showToast({ title: '微信号已复制', icon: 'success' });
      }
    });
  },
  
  // 防止点击弹窗内容时关闭
  preventClose() {
    return;
  }
});