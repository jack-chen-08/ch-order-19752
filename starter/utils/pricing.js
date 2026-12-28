// 服务费计价
const rules = require("../config/rules");

// v1 口径：固定小时单价，向上取整到整小时。
function quotePrice(minutes) {
  if (typeof minutes !== "number" || !isFinite(minutes) || minutes <= 0) {
    throw new RangeError("invalid minutes");
  }
  const billed = Math.ceil(minutes / 60) * 60;
  const total = Math.round((billed / 60) * rules.PRICING.hourly);
  return {
    minutes: minutes,
    billedMinutes: billed,
    raw: total,
    total: total,
    capped: false,
    lines: [{ label: "服务费", minutes: billed, amount: total }],
  };
}

module.exports = { quotePrice };
