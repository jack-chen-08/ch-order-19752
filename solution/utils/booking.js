// 订单生命周期（v2）：下单 / 签到 / 取消 / 改约 / 未签到自动释放
const rules = require("../config/rules");
const time = require("./time");
const validate = require("./validate");
const pricing = require("./pricing");
const slotsUtil = require("./slots");

function fail(code, message) {
  const err = new Error(message || code);
  err.code = code;
  return err;
}

// 距「订单开始时刻」还有多少分钟（可为负）
function leadMinutes(order, now) {
  return time.minutesBetween(now.date, now.minutes, order.date, time.toMinutes(order.startSlot));
}

// 距「下单时刻」过去了多少分钟（自动释放计时用，与开始时刻无关）
function elapsedSinceCreated(order, now) {
  const c = order.createdAt || { date: order.date, minutes: 0 };
  return time.minutesBetween(c.date, c.minutes, now.date, now.minutes);
}

// input: { id, userId, seatId, date, startSlot, slotCount }；orders 可选（传了就顺带判占位）
function createOrder(input, now, orders) {
  const errors = validate.validateBooking(input, now);
  if (errors.length) throw fail(errors[0], "下单参数不合法: " + errors.join(","));
  if (orders && !slotsUtil.isSlotFree(input.seatId, input.date, input.startSlot, input.slotCount, orders)) {
    throw fail("SEAT_TAKEN");
  }
  const minutes = input.slotCount * rules.HOURS.stepMinutes;
  return {
    id: input.id,
    userId: input.userId,
    seatId: input.seatId,
    date: input.date,
    startSlot: input.startSlot,
    slotCount: input.slotCount,
    status: "pending",
    createdAt: { date: now.date, minutes: now.minutes },
    changeCount: 0,
    price: pricing.quotePrice(minutes),
  };
}

// 开始前 30 分钟 ~ 开始后 15 分钟内可签到
function checkInOrder(order, now) {
  if (!order) throw fail("ORDER_NOT_FOUND");
  if (order.status !== "pending") throw fail("ORDER_NOT_PENDING");
  const lead = leadMinutes(order, now);
  if (lead > rules.BOOKING.checkinEarlyMinutes) throw fail("CHECKIN_TOO_EARLY");
  if (lead < -rules.BOOKING.checkinLateMinutes) throw fail("CHECKIN_TOO_LATE");
  return Object.assign({}, order, {
    status: "checked_in",
    checkedInAt: { date: now.date, minutes: now.minutes },
  });
}

// 只有 pending 可取消；已签到不可取消
function cancelOrder(order, now) {
  if (!order) throw fail("ORDER_NOT_FOUND");
  if (order.status === "pending") {
    return Object.assign({}, order, {
      status: "cancelled",
      cancelledAt: { date: now.date, minutes: now.minutes },
    });
  }
  if (order.status === "checked_in") throw fail("CANCEL_NOT_ALLOWED");
  throw fail("ORDER_ALREADY_CLOSED");
}

// C2 改约：仅 pending；开始前 >= 30 分钟；每单最多 1 次；目标须合法、不等于原时段、未被占。
// 改约不重置 createdAt（自动释放计时照常走），原时段因本单搬走而自动释放。
function rescheduleOrder(order, target, now, orders) {
  if (!order) throw fail("ORDER_NOT_FOUND");
  if (order.status !== "pending") throw fail("ORDER_NOT_PENDING");

  const rs = rules.RESCHEDULE;
  if ((order.changeCount || 0) >= rs.maxTimes) throw fail("RESCHEDULE_LIMIT");
  if (leadMinutes(order, now) < rs.minLeadMinutes) throw fail("RESCHEDULE_TOO_LATE");

  const t = target || {};
  const errors = validate.validateBooking(t, now);
  if (errors.length) throw fail(errors[0], "改约目标不合法: " + errors.join(","));

  if (t.seatId === order.seatId && t.startSlot === order.startSlot && t.slotCount === order.slotCount) {
    throw fail("RESCHEDULE_NOOP");
  }
  if (!slotsUtil.isSlotFree(t.seatId, t.date, t.startSlot, t.slotCount, orders || [], order.id)) {
    throw fail("SEAT_TAKEN");
  }

  return Object.assign({}, order, {
    seatId: t.seatId,
    date: t.date,
    startSlot: t.startSlot,
    slotCount: t.slotCount,
    changeCount: (order.changeCount || 0) + 1,
    price: pricing.quotePrice(t.slotCount * rules.HOURS.stepMinutes),
    rescheduleLog: (order.rescheduleLog || []).concat([
      {
        at: { date: now.date, minutes: now.minutes },
        from: {
          seatId: order.seatId,
          date: order.date,
          startSlot: order.startSlot,
          slotCount: order.slotCount,
        },
        to: { seatId: t.seatId, date: t.date, startSlot: t.startSlot, slotCount: t.slotCount },
      },
    ]),
  });
}

// C3 未签到自动释放：pending 且距下单时刻 >= noShowMinutes 分钟 -> expired。
// 幂等：非 pending 一律不动（不重写 expiredAt）；返回新数组，不改入参。
function releaseExpired(orders, now) {
  const limit = rules.AUTORELEASE.noShowMinutes;
  const released = [];
  const next = (orders || []).map(function (o) {
    if (!o || o.status !== "pending") return o;
    if (elapsedSinceCreated(o, now) >= limit) {
      released.push(o.id);
      return Object.assign({}, o, {
        status: "expired",
        expiredAt: { date: now.date, minutes: now.minutes },
      });
    }
    return o;
  });
  return { orders: next, released: released };
}

module.exports = {
  fail,
  leadMinutes,
  elapsedSinceCreated,
  createOrder,
  checkInOrder,
  cancelOrder,
  rescheduleOrder,
  releaseExpired,
};
