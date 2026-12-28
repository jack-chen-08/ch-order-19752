// 我的预约：只列有效订单（待签到 / 已签到），按时间升序
const time = require("./time");

const ACTIVE_STATUS = ["pending", "checked_in"];

function listMyOrders(orders, userId) {
  return (orders || [])
    .filter(function (o) {
      return o && o.userId === userId && ACTIVE_STATUS.indexOf(o.status) >= 0;
    })
    .slice()
    .sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return time.toMinutes(a.startSlot) - time.toMinutes(b.startSlot);
    });
}

module.exports = { ACTIVE_STATUS, listMyOrders };
