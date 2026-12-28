// 选座页：拉时段档位（只查可约），点档位进确认页
const slotsUtil = require("../../utils/slots");
const seed = require("../../mock/seed");

const DEFAULT_NOW = { date: "2031-03-10", minutes: 480 };

function buildSeatView(now, orders, seatId) {
  const activeSeatId = seatId || seed.SEATS[0].id;
  const seat =
    seed.SEATS.filter(function (s) {
      return s.id === activeSeatId;
    })[0] || seed.SEATS[0];
  const list = slotsUtil.buildSlots().map(function (s) {
    return {
      start: s.start,
      end: s.end,
      available: slotsUtil.isSlotFree(seat.id, now.date, s.start, 1, orders || []),
    };
  });
  return {
    date: now.date,
    seats: seed.SEATS,
    activeSeatId: seat.id,
    slotList: list,
  };
}

const page = {
  data: { date: "", seats: [], activeSeatId: "", slotList: [] },

  onLoad: function () {
    const app = typeof getApp === "function" ? getApp() : null;
    const now = (app && app.globalData && app.globalData.now) || DEFAULT_NOW;
    this._now = now;
    this._orders = seed.ORDERS;
    this.refresh(this.data.activeSeatId || seed.SEATS[0].id);
  },

  refresh: function (seatId) {
    const view = buildSeatView(this._now, this._orders, seatId);
    this.setData(view);
  },

  onTapSeat: function (e) {
    this.refresh(e.currentTarget.dataset.id);
  },

  onTapSlot: function (e) {
    const start = e.currentTarget.dataset.start;
    if (typeof wx !== "undefined") {
      wx.navigateTo({
        url:
          "/pages/confirm/confirm?seatId=" +
          this.data.activeSeatId +
          "&date=" +
          this.data.date +
          "&startSlot=" +
          start +
          "&slotCount=2",
      });
    }
  },
};

module.exports = { buildSeatView };

if (typeof Page === "function") {
  Page(page);
}
