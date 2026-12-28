// 确认页（v2）：先校验参数，再展示时长 / 服务费 / 结算明细；页面只做展示，算法一律走 utils
const pricing = require("../../utils/pricing");
const time = require("../../utils/time");
const rules = require("../../config/rules");
const validate = require("../../utils/validate");
const booking = require("../../utils/booking");

const DEFAULT_NOW = { date: "2031-03-10", minutes: 480 };

function emptyView(v, errors) {
  return {
    ok: false,
    errors: errors,
    seatId: v.seatId,
    date: v.date,
    startText: v.startSlot,
    slotCount: v.slotCount || 0,
    minutes: 0,
    total: 0,
    priceText: "",
    durationText: "",
    feeLines: [],
  };
}

function buildConfirmView(input, now) {
  const v = input || {};
  const errors = validate.validateBooking(v, now);
  if (errors.length) return emptyView(v, errors);

  const minutes = v.slotCount * rules.HOURS.stepMinutes;
  const quote = pricing.quotePrice(minutes);
  return {
    ok: true,
    errors: [],
    seatId: v.seatId,
    date: v.date,
    startText: v.startSlot,
    slotCount: v.slotCount,
    minutes: minutes,
    total: quote.total,
    priceText: "¥" + (quote.total / 100).toFixed(2),
    durationText: time.formatDurationText(minutes),
    feeLines: quote.lines.map(function (l) {
      return l.label + " " + "¥" + (l.amount / 100).toFixed(2);
    }),
  };
}

const page = {
  data: { view: {}, userId: "U01" },

  onLoad: function (query) {
    const app = typeof getApp === "function" ? getApp() : null;
    const now = (app && app.globalData && app.globalData.now) || DEFAULT_NOW;
    const userId = (app && app.globalData && app.globalData.userId) || "U01";
    this._now = now;
    this._input = {
      seatId: query.seatId,
      date: query.date,
      startSlot: query.startSlot,
      slotCount: Number(query.slotCount) || 1,
    };
    this.setData({ userId: userId, view: buildConfirmView(this._input, now) });
  },

  onSubmit: function () {
    const now = this._now;
    const id = "O-" + now.date.replace(/-/g, "") + "-" + String(now.minutes).padStart(4, "0");
    try {
      const order = booking.createOrder(
        Object.assign({ id: id, userId: this.data.userId }, this._input),
        now
      );
      if (typeof wx !== "undefined") {
        wx.navigateTo({ url: "/pages/orders/orders?newOrderId=" + order.id });
      }
    } catch (err) {
      if (typeof wx !== "undefined") {
        wx.showToast({ title: "下单失败：" + err.code, icon: "none" });
      }
    }
  },
};

module.exports = { buildConfirmView };

if (typeof Page === "function") {
  Page(page);
}
