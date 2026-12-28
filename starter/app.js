// 小程序入口：只放全局演示上下文（用户与注入时钟），不联网、不读系统时钟。
App({
  globalData: {
    userId: "U01",
    // 注入的「当前时刻」：离线演示与自检都用它，保证结果可复现
    now: { date: "2031-03-10", minutes: 480 },
  },
  onLaunch: function () {},
});
