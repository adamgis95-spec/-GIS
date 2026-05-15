const buildCatUrl = (cat) => `/pages/data-list/index?cat=${encodeURIComponent(cat)}`;

const CATEGORY_LIST = [
  {
    key: "GIS数据",
    desc: "矢量边界 / 道路水系",
    url: buildCatUrl("GIS数据"),
    styleClass: "card-blue",
    iconText: "GIS"
  },
  {
    key: "遥感产品",
    desc: "影像镶嵌 / 专题反演",
    url: buildCatUrl("遥感产品"),
    styleClass: "card-green",
    iconText: "RS"
  },
  {
    key: "人文数据",
    desc: "人口经济 / 交通 / POI",
    url: buildCatUrl("人文数据"),
    styleClass: "card-orange",
    iconText: "SOC"
  },
  {
    key: "自然数据",
    desc: "地形 DEM / 气象水文",
    url: buildCatUrl("自然数据"),
    styleClass: "card-cyan",
    iconText: "NAT"
  },
  {
    key: "软件资源",
    desc: "软件/工具插件 / 安装包",
    url: buildCatUrl("软件资源"),
    styleClass: "card-purple",
    iconText: "APP"
  },
  {
    key: "其他",
    desc: "未归类数据集合",
    url: buildCatUrl("其他"),
    styleClass: "card-gray",
    iconText: "ETC"
  },
  // 把代码工坊放到最后，做成通栏卡片。
  {
    key: "代码工坊",
    desc: "Python & R 数据分析脚本库 / 可视化模板",
    url: "/pages/code/index",
    styleClass: "card-dark",
    iconText: "</>",
    isWide: true
  }
];

Page({
  data: {
    blocks: CATEGORY_LIST
  },

  onShareAppMessage() {
    return { title: "梧桐GIS - 资源中心" };
  },

  goAll() {
    wx.navigateTo({ url: "/pages/data-list/index" });
  },

  goBlock(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) return;
    if (url.startsWith("/pages/code/")) {
      wx.switchTab({ url });
      return;
    }
    wx.navigateTo({ url });
  }
});
