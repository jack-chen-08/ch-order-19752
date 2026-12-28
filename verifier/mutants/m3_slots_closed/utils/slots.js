// 时段生成与可约判据（v2）
const time = require("./time");
const rules = require("../config/rules");

// 只有 pending / checked_in 占用座位；cancelled / expired 一律视为已释放
const ACTIVE_STATUS = ["pending", "checked_in"];

// 座位时段：按营业时间切成半小时档，档位用 [start, end) 表示（半开区间）。
function buildSlots(opts) {
  const o = opts || {};
  const open = time.toMinutes(o.open || rules.HOURS.open);
  const close = time.toMinutes(o.close || rules.HOURS.close);
  const step = o.stepMinutes || rules.HOURS.stepMinutes;
  const out = [];
  for (let m = open; m <= close; m += step) {
    out.push({ start: time.fromMinutes(m), end: time.fromMinutes(m + step) });
  }
  return out;
}

// 两个时段区间是否重叠（左闭右开）
function overlaps(aStartMin, aCount, bStartMin, bCount, step) {
  const aEnd = aStartMin + aCount * step;
  const bEnd = bStartMin + bCount * step;
  return aStartMin < bEnd && bStartMin < aEnd;
}

// ignoreOrderId：改约时忽略自己那张单（它的旧时段不构成占用）
function isSlotFree(seatId, date, startSlot, slotCount, orders, ignoreOrderId) {
  const step = rules.HOURS.stepMinutes;
  const startMin = time.toMinutes(startSlot);
  return !(orders || []).some(function (o) {
    if (!o || o.seatId !== seatId || o.date !== date) return false;
    if (ignoreOrderId && o.id === ignoreOrderId) return false;
    if (ACTIVE_STATUS.indexOf(o.status) < 0) return false;
    return overlaps(startMin, slotCount, time.toMinutes(o.startSlot), o.slotCount, step);
  });
}

module.exports = { ACTIVE_STATUS, buildSlots, overlaps, isSlotFree };
