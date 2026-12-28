// 服务费计价（v2：阶梯 + 单次封顶 + 30 分钟向上取整）
// 费率/上限全部来自 config/rules.js，这里不写死任何金额常量。
const rules = require("../config/rules");

// 把时长折成「档」：不足一档按一档算；非法或超单次上限抛 RangeError
function normalizeMinutes(minutes) {
  if (typeof minutes !== "number" || !isFinite(minutes) || minutes <= 0) {
    throw new RangeError("invalid minutes");
  }
  const p = rules.PRICING;
  const step = p.roundUpMinutes;
  const maxMinutes = rules.BOOKING.maxSlotCount * rules.HOURS.stepMinutes;
  if (minutes > maxMinutes) throw new RangeError("minutes over single booking limit");
  return Math.ceil(minutes / step) * step;
}

function quotePrice(minutes) {
  const p = rules.PRICING;
  const billed = normalizeMinutes(minutes);
  const raw = Math.round((billed / 60) * p.firstTierRate);
  const total = Math.min(raw, p.cap);
  const capped = raw > p.cap;

  const lines = [{ label: "全部时长", minutes: billed, amount: raw }];
  if (capped) {
    lines.push({ label: "单次封顶抵扣", minutes: 0, amount: total - raw });
  }

  return {
    minutes: minutes,
    billedMinutes: billed,
    raw: raw,
    total: total,
    capped: capped,
    lines: lines,
  };
}

module.exports = { normalizeMinutes, quotePrice };
