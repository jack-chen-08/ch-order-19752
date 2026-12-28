// C5（等价实现 B）：v1 → v2 迁移，改成显式 if 链 + 字段收集函数
const rules = require("../config/rules");
const time = require("./time");
const pricing = require("./pricing");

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

function parseCreatedAt(raw, fallbackDate) {
  if (raw && typeof raw === "object") {
    if (typeof raw.date === "string" && typeof raw.minutes === "number") {
      return { date: raw.date, minutes: raw.minutes };
    }
    return { date: fallbackDate, minutes: time.toMinutes(rules.HOURS.open) };
  }
  if (typeof raw === "string") {
    const parts = raw.replace("T", " ").replace(":", "-").split(/[ -]/);
    if (parts.length >= 4) {
      const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(raw);
      if (m) return { date: m[1] + "-" + m[2] + "-" + m[3], minutes: Number(m[4]) * 60 + Number(m[5]) };
    }
  }
  return { date: fallbackDate, minutes: time.toMinutes(rules.HOURS.open) };
}

function slotCountOf(record) {
  const step = rules.HOURS.stepMinutes;
  if (Number.isInteger(record.slotCount) && record.slotCount > 0) return record.slotCount;
  const duration = record.duration || step;
  return Math.max(1, Math.ceil(duration / step));
}

function pick(obj, keys) {
  for (let i = 0; i < keys.length; i++) {
    if (obj[keys[i]]) return obj[keys[i]];
  }
  return undefined;
}

function migrateV1Order(record) {
  if (!record || typeof record !== "object") throw failMigrate("MIGRATE_BAD_RECORD");
  if (record.schemaVersion === 2) return Object.assign({}, record);
  if (record.schemaVersion !== undefined && record.schemaVersion !== 1) {
    throw failMigrate("MIGRATE_UNKNOWN_VERSION");
  }
  if (!record.id) throw failMigrate("MIGRATE_MISSING_ID");

  const step = rules.HOURS.stepMinutes;
  const slotCount = slotCountOf(record);
  const rawState = "".concat(record.status || record.state || "").toLowerCase();

  return {
    schemaVersion: 2,
    id: record.id,
    userId: pick(record, ["userId", "user", "owner"]),
    seatId: pick(record, ["seatId", "seat", "desk"]),
    date: record.date,
    startSlot: pick(record, ["startSlot", "start"]),
    slotCount: slotCount,
    status: Object.prototype.hasOwnProperty.call(V1_STATE, rawState) ? V1_STATE[rawState] : "pending",
    createdAt: parseCreatedAt(record.createdAt, record.date),
    changeCount: record.changeCount || 0,
    price: pricing.quotePrice(slotCount * step),
  };
}

function migrateOrders(records) {
  if (!Array.isArray(records)) throw failMigrate("MIGRATE_BAD_RECORD");
  const out = [];
  for (let i = 0; i < records.length; i++) out.push(migrateV1Order(records[i]));
  return out;
}

module.exports = { V1_STATE, migrateV1Order, migrateOrders };
