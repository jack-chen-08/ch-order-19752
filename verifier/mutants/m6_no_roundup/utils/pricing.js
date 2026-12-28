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
  return Math.floor(minutes / step) * step;
}

function quotePrice(minutes) {
  const p = rules.PRICING;
  const billed = normalizeMinutes(minutes);
  const firstMinutes = Math.min(billed, p.firstTierMinutes);
  const extraMinutes = Math.max(0, billed - p.firstTierMinutes);

  const firstAmount = Math.round((firstMinutes / 60) * p.firstTierRate);
  const extraAmount = Math.round((extraMinutes / 60) * p.extraRate);
  const raw = firstAmount + extraAmount;
  const total = Math.min(raw, p.cap);
  const capped = raw > p.cap;

  const lines = [
    {
      label: "首 " + p.firstTierMinutes / 60 + " 小时内",
      minutes: firstMinutes,
      amount: firstAmount,
    },
  ];
  if (extraMinutes > 0) {
    lines.push({ label: "超出 " + p.firstTierMinutes / 60 + " 小时", minutes: extraMinutes, amount: extraAmount });
  }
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
