// 时段生成与可约判据（等价实现 B）：区间交集写法 + for 循环早退
const time = require("./time");
const rules = require("../config/rules");

const ACTIVE_STATUS = ["pending", "checked_in"];

// 按「可容纳多少个完整档」倒推档数，再逐档展开
function buildSlots(opts) {
  const o = opts || {};
  const open = time.toMinutes(o.open || rules.HOURS.open);
  const close = time.toMinutes(o.close || rules.HOURS.close);
  const step = o.stepMinutes || rules.HOURS.stepMinutes;
  const count = Math.max(0, Math.floor((close - open) / step));
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({ start: time.fromMinutes(open + i * step), end: time.fromMinutes(open + (i + 1) * step) });
  }
  return out;
}

// 交集非空即重叠（左闭右开）
function overlaps(aStartMin, aCount, bStartMin, bCount, step) {
  const lo = Math.max(aStartMin, bStartMin);
  const hi = Math.min(aStartMin + aCount * step, bStartMin + bCount * step);
  return lo < hi;
}

function isSlotFree(seatId, date, startSlot, slotCount, orders, ignoreOrderId) {
  const step = rules.HOURS.stepMinutes;
  const startMin = time.toMinutes(startSlot);
  const list = orders || [];
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (!o) continue;
    if (o.seatId !== seatId || o.date !== date) continue;
    if (ignoreOrderId && o.id === ignoreOrderId) continue;
    let active = false;
    for (let k = 0; k < ACTIVE_STATUS.length; k++) {
      if (ACTIVE_STATUS[k] === o.status) active = true;
    }
    if (!active) continue;
    if (overlaps(startMin, slotCount, time.toMinutes(o.startSlot), o.slotCount, step)) return false;
  }
  return true;
}

module.exports = { ACTIVE_STATUS, buildSlots, overlaps, isSlotFree };
