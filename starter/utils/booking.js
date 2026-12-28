// 订单生命周期：下单 / 签到 / 取消
const rules = require("../config/rules");
const time = require("./time");
const validate = require("./validate");
const pricing = require("./pricing");

function fail(code, message) {
  const err = new Error(message || code);
  err.code = code;
  return err;
}

// 距「订单开始时刻」还有多少分钟（可为负）
function leadMinutes(order, now) {
  return time.minutesBetween(now.date, now.minutes, order.date, time.toMinutes(order.startSlot));
}

// input: { id, userId, seatId, date, startSlot, slotCount }
function createOrder(input, now) {
  const errors = validate.validateBooking(input, now);
  if (errors.length) throw fail(errors[0], "下单参数不合法: " + errors.join(","));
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

module.exports = { fail, leadMinutes, createOrder, checkInOrder, cancelOrder };
