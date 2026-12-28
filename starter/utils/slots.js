// 时段生成与可约判据
const time = require("./time");
const rules = require("../config/rules");

// 座位时段：按营业时间切成半小时档，档位用 [start, end) 表示。
// v1 遗留：循环写成闭区间，末档会多出 22:00-22:30（超出营业时间）。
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

// 某个座位在 date 的 [startSlot, startSlot + slotCount 档) 是否可选。
// v1 遗留：不判订单状态，已取消 / 已释放（expired）的订单也会占位。
function isSlotFree(seatId, date, startSlot, slotCount, orders) {
  const step = rules.HOURS.stepMinutes;
  const startMin = time.toMinutes(startSlot);
  return !(orders || []).some(function (o) {
    if (!o || o.seatId !== seatId || o.date !== date) return false;
    return overlaps(startMin, slotCount, time.toMinutes(o.startSlot), o.slotCount, step);
  });
}

module.exports = { buildSlots, overlaps, isSlotFree };
