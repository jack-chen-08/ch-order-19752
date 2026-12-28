"use strict";
// verifier/oracle.js —— 独立期望值实现（独立 oracle）
// 硬约束：本文件不 require 候选工程的任何文件，也不从候选读取参数。
// 口径与 task/TASK.md 的第 3 节一致，按「规格」重算一遍期望值，用于与候选输出比对。

const RULES = {
  stepMinutes: 30,
  openMinutes: 480, // 08:00
  closeMinutes: 1320, // 22:00
  firstTierMinutes: 120,
  firstTierRate: 300, // 分/小时
  extraRate: 200, // 分/小时
  cap: 1200, // 分/单
  roundUpMinutes: 30,
  minLeadMinutes: 30,
  maxTimes: 1,
  noShowMinutes: 10,
};

function pad2(n) {
  return n < 10 ? "0" + n : String(n);
}

function hhmm(totalMinutes) {
  const t = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return pad2(Math.floor(t / 60)) + ":" + pad2(t % 60);
}

function toMinutes(text) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(text));
  if (!m) throw new RangeError("oracle: bad time " + text);
  return Number(m[1]) * 60 + Number(m[2]);
}

function dayIndex(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr));
  if (!m) throw new RangeError("oracle: bad date " + dateStr);
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
}

function diffMinutes(from, to) {
  return (dayIndex(to.date) - dayIndex(from.date)) * 1440 + (to.minutes - from.minutes);
}

// 计价：30 分钟向上取整 → 首 2 小时 3 元/小时 → 超出 2 元/小时 → 单次封顶 12 元
function quote(minutes) {
  if (typeof minutes !== "number" || !isFinite(minutes) || minutes <= 0) {
    throw new RangeError("oracle: bad minutes");
  }
  const maxMinutes = 12 * RULES.stepMinutes;
  if (minutes > maxMinutes) throw new RangeError("oracle: over single booking limit");

  const billed = Math.ceil(minutes / RULES.roundUpMinutes) * RULES.roundUpMinutes;
  const firstMinutes = Math.min(billed, RULES.firstTierMinutes);
  const extraMinutes = billed - firstMinutes;
  const firstAmount = Math.round((firstMinutes * RULES.firstTierRate) / 60);
  const extraAmount = Math.round((extraMinutes * RULES.extraRate) / 60);
  const raw = firstAmount + extraAmount;
  const total = raw > RULES.cap ? RULES.cap : raw;
  const lines = 1 + (extraMinutes > 0 ? 1 : 0) + (raw > RULES.cap ? 1 : 0);
  return {
    minutes: minutes,
    billedMinutes: billed,
    raw: raw,
    total: total,
    capped: raw > RULES.cap,
    lines: lines,
  };
}

// 座位时段表：营业时间按步长切档，档位是 [start, end) 半开区间，不含 close 自身出的档
function slots(opts) {
  const o = opts || {};
  const open = o.open ? toMinutes(o.open) : RULES.openMinutes;
  const close = o.close ? toMinutes(o.close) : RULES.closeMinutes;
  const step = o.stepMinutes || RULES.stepMinutes;
  const out = [];
  for (let m = open; m < close; m += step) out.push({ start: hhmm(m), end: hhmm(m + step) });
  return out;
}

const STATE_MAP = {
  booked: "pending",
  pending: "pending",
  used: "checked_in",
  checked_in: "checked_in",
  cancel: "cancelled",
  cancelled: "cancelled",
};

// v1 历史订单 → v2 结构
function migrate(record) {
  const step = RULES.stepMinutes;
  const slotCount =
    Number.isInteger(record.slotCount) && record.slotCount > 0
      ? record.slotCount
      : Math.max(1, Math.ceil((record.duration || step) / step));
  const state = STATE_MAP[String(record.state || record.status || "").toLowerCase()] || "pending";
  let createdAt = { date: record.date, minutes: RULES.openMinutes };
  if (typeof record.createdAt === "string") {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})/.exec(record.createdAt);
    if (m) createdAt = { date: m[1], minutes: Number(m[2]) * 60 + Number(m[3]) };
  } else if (record.createdAt && typeof record.createdAt === "object" && typeof record.createdAt.minutes === "number") {
    createdAt = { date: record.createdAt.date, minutes: record.createdAt.minutes };
  }
  return {
    schemaVersion: 2,
    id: record.id,
    userId: record.userId || record.user,
    seatId: record.seatId || record.seat || record.desk,
    date: record.date,
    startSlot: record.startSlot || record.start,
    slotCount: slotCount,
    status: state,
    createdAt: createdAt,
    price: quote(slotCount * step),
  };
}

module.exports = {
  RULES,
  pad2,
  hhmm,
  toMinutes,
  dayIndex,
  diffMinutes,
  quote,
  slots,
  migrate,
  STATE_MAP,
};
