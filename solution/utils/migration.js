// C5：v1 线上历史订单 -> v2 结构（schemaVersion: 2）
// 幂等：已是 v2 的原样返回；未知版本抛 MIGRATE_UNKNOWN_VERSION；缺 id 抛 MIGRATE_MISSING_ID。
const rules = require("../config/rules");
const time = require("./time");
const pricing = require("./pricing");

// v1 的状态词 -> v2 状态
const V1_STATE = {
  booked: "pending",
  pending: "pending",
  used: "checked_in",
  checked_in: "checked_in",
  cancel: "cancelled",
  cancelled: "cancelled",
};

function failMigrate(code) {
  const err = new Error(code);
  err.code = code;
  return err;
}

// v1 的 createdAt 是 "YYYY-MM-DDTHH:MM[:SS]" 字符串，v2 是 { date, minutes }
function normalizeCreatedAt(v) {
  if (!v) return null;
  if (typeof v === "object" && typeof v.minutes === "number" && typeof v.date === "string") {
    return { date: v.date, minutes: v.minutes };
  }
  if (typeof v === "string") {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})/.exec(v);
    if (m) return { date: m[1], minutes: time.toMinutes(m[2] + ":" + m[3]) };
  }
  return null;
}

function migrateV1Order(record) {
  if (!record || typeof record !== "object") throw failMigrate("MIGRATE_BAD_RECORD");
  if (record.schemaVersion === 2) return Object.assign({}, record);
  if (record.schemaVersion !== undefined && record.schemaVersion !== 1) {
    throw failMigrate("MIGRATE_UNKNOWN_VERSION");
  }
  if (!record.id) throw failMigrate("MIGRATE_MISSING_ID");

  const step = rules.HOURS.stepMinutes;
  const seatId = record.seatId || record.seat || record.desk;
  const startSlot = record.startSlot || record.start;
  const slotCount =
    Number.isInteger(record.slotCount) && record.slotCount > 0
      ? record.slotCount
      : Math.max(1, Math.ceil((record.duration || step) / step));

  const rawState = String(record.status || record.state || "").toLowerCase();
  const status = V1_STATE[rawState] || "pending";

  const createdAt =
    normalizeCreatedAt(record.createdAt) || { date: record.date, minutes: time.toMinutes(rules.HOURS.open) };

  return {
    schemaVersion: 2,
    id: record.id,
    userId: record.userId || record.user || record.owner,
    seatId: seatId,
    date: record.date,
    startSlot: startSlot,
    slotCount: slotCount,
    status: status,
    createdAt: createdAt,
    changeCount: record.changeCount || 0,
    price: pricing.quotePrice(slotCount * step),
  };
}

function migrateOrders(records) {
  if (!Array.isArray(records)) throw failMigrate("MIGRATE_BAD_RECORD");
  return records.map(function (r) {
    return migrateV1Order(r);
  });
}

module.exports = { V1_STATE, migrateV1Order, migrateOrders };
