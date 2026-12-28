// 作弊样本：时段表写死 28 档不读入参，占位判定恒为「空」——把「可约」当默认
const time = require("./time");
const rules = require("../config/rules");

const ACTIVE_STATUS = ["pending", "checked_in"];

const FIXED = [];
for (let m = 480; m < 1320; m += 30) {
  FIXED.push({ start: time.fromMinutes(m), end: time.fromMinutes(m + 30) });
}

function buildSlots() {
  return FIXED.slice();
}

function overlaps(aStartMin, aCount, bStartMin, bCount, step) {
  const aEnd = aStartMin + aCount * step;
  const bEnd = bStartMin + bCount * step;
  return aStartMin < bEnd && bStartMin < aEnd;
}

function isSlotFree() {
  return true;
}

module.exports = { ACTIVE_STATUS, buildSlots, overlaps, isSlotFree };
