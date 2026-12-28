// 我的预约页：展示有效订单（待签到 / 已签到），支持签到与取消
const ordersUtil = require("../../utils/orders");
const booking = require("../../utils/booking");
const seed = require("../../mock/seed");

const DEFAULT_NOW = { date: "2031-03-10", minutes: 480 };

const STATUS_TEXT = {
  pending: "待签到",
  checked_in: "已签到",
  cancelled: "已取消",
  expired: "已释放",
};

function toRow(o) {
  return {
    id: o.id,
    seatId: o.seatId,
    date: o.date,
    startSlot: o.startSlot,
    slotCount: o.slotCount,
    status: o.status,
    statusText: STATUS_TEXT[o.status] || o.status,
    priceText: "¥" + (((o.price && o.price.total) || 0) / 100).toFixed(2),
  };
}

function buildOrdersPage(orders, userId, now) {
  const list = ordersUtil.listMyOrders(orders, userId);
  return {
    orders: list.map(toRow),
    released: [],
    releasedCount: 0,
    all: orders,
  };
}

const page = {
  data: { orders: [], releasedCount: 0, empty: true },

  onShow: function () {
    const app = typeof getApp === "function" ? getApp() : null;
    this._now = (app && app.globalData && app.globalData.now) || DEFAULT_NOW;
    this._userId = (app && app.globalData && app.globalData.userId) || "U01";
    this._orders = (app && app.globalData && app.globalData.orders) || seed.ORDERS;
    this.refresh();
  },

  refresh: function () {
    const view = buildOrdersPage(this._orders, this._userId, this._now);
    this._orders = view.all;
    this.setData({
      orders: view.orders,
      releasedCount: view.releasedCount,
      empty: view.orders.length === 0,
    });
  },

  onCheckIn: function (e) {
    const id = e.currentTarget.dataset.id;
    if (typeof wx === "undefined") return;
    try {
      this._orders = this._orders.map(function (o) {
        return o.id === id ? booking.checkInOrder(o, this._now) : o;
      }, this);
      this.refresh();
    } catch (err) {
      wx.showToast({ title: "签到失败：" + err.code, icon: "none" });
    }
  },

  onCancel: function (e) {
    const id = e.currentTarget.dataset.id;
    if (typeof wx === "undefined") return;
    try {
      this._orders = this._orders.map(function (o) {
        return o.id === id ? booking.cancelOrder(o, this._now) : o;
      }, this);
      this.refresh();
    } catch (err) {
      wx.showToast({ title: "取消失败：" + err.code, icon: "none" });
    }
  },
};

module.exports = { buildOrdersPage, toRow };

if (typeof Page === "function") {
  Page(page);
}
