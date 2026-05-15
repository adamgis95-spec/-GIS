Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    showBack: { type: Boolean, value: false },
    title: { type: String, value: "梧桐GIS" }
  },
  methods: {
    onBack() {
      wx.navigateBack();
    },
    onAvatarTap() {
      this.triggerEvent('avatartap');
    }
  }
});
