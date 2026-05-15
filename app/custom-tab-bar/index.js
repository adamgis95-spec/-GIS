Component({
  options: { styleIsolation: 'apply-shared' },
  data: {
    selected: 0,
    list: [
      { text: "首页", icon: "/assets/nav-home.svg", page: "/pages/home-page/index" },
      { text: "数据", icon: "/assets/nav-data.svg", page: "/pages/data-list/index" },
      { text: "教程", icon: "/assets/nav-school.svg", page: "/pages/tutorial-center/index" },
      { text: "代码", icon: "/assets/nav-service.svg", page: "/pages/code/index" },
      { text: "我的", icon: "/assets/nav-person.svg", page: "/pages/my/index" }
    ]
  },
  methods: {
    switchTab(e) {
      const index = e.currentTarget.dataset.index;
      const item = this.data.list[index];
      this.setData({ selected: index });
      wx.switchTab({ url: item.page });
    }
  }
});
