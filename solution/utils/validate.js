// 下单参数校验：返回错误码数组（空数组 = 通过），不抛异常
const time = require("./time");
const rules = require("../config/rules");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isDateStr(v) {
  return typeof v === "string" && DATE_RE.test(v);
}

// input: { seatId, date, startSlot, slotCount }；now: { date, minutes }
function validateBooking(input, now) {
  const v = input || {};
  const seen = {};
  const errors = [];
  function push(code) {
    if (!seen[code]) {
      seen[code] = true;
      errors.push(code);
    }
  }

  if (!isDateStr(v.date)) push("BAD_DATE");
  if (!v.seatId || typeof v.seatId !== "string") push("BAD_SEAT");
  if (
    !Number.isInteger(v.slotCount) ||
    v.slotCount < rules.BOOKING.minSlotCount ||
    v.slotCount > rules.BOOKING.maxSlotCount
  ) {
    push("BAD_SLOT_COUNT");
  }

  let startMin = null;
  try {
    startMin = time.toMinutes(v.startSlot);
  } catch (e) {
    push("BAD_SLOT");
  }

  if (isDateStr(v.date) && now && isDateStr(now.date)) {
    const dDay = time.dayNumber(v.date);
    const nDay = time.dayNumber(now.date);
    if (dDay < nDay) push("DATE_IN_PAST");
    else if (dDay === nDay && startMin !== null && startMin <= now.minutes) push("SLOT_IN_PAST");
  }

  if (startMin !== null) {
    const open = time.toMinutes(rules.HOURS.open);
    const close = time.toMinutes(rules.HOURS.close);
    const step = rules.HOURS.stepMinutes;
    if (startMin % step !== 0) push("UNALIGNED_SLOT");
    if (startMin < open) push("OUT_OF_HOURS");
    if (Number.isInteger(v.slotCount) && startMin + v.slotCount * step > close) push("OUT_OF_HOURS");
  }

  return errors;
}

function firstError(input, now) {
  const errors = validateBooking(input, now);
  return errors.length ? errors[0] : null;
}

module.exports = { isDateStr, validateBooking, firstError };
