// 服务费计价（等价实现 A）：按 30 分钟切片逐片累加，再套单次封顶
// 与参考解的「整段算两个金额再相加」不同算法，但对外行为逐字段一致。
const rules = require("../config/rules");

function normalizeMinutes(minutes) {
  if (typeof minutes !== "number" || !isFinite(minutes) || minutes <= 0) {
    throw new RangeError("invalid minutes");
  }
  const p = rules.PRICING;
  const step = p.roundUpMinutes;
  const maxSlices = Math.floor((rules.BOOKING.maxSlotCount * rules.HOURS.stepMinutes) / step);
  const slices = Math.ceil(minutes / step);
  if (slices > maxSlices) throw new RangeError("minutes over single booking limit");
  return slices * step;
}

function quotePrice(minutes) {
  const p = rules.PRICING;
  const step = p.roundUpMinutes;
  const billed = normalizeMinutes(minutes);
  const slices = billed / step;
  const firstSlices = Math.floor(p.firstTierMinutes / step);

  let firstAmount = 0;
  let extraAmount = 0;
  for (let i = 0; i < slices; i++) {
    const perSlice = i < firstSlices ? (p.firstTierRate * step) / 60 : (p.extraRate * step) / 60;
    if (i < firstSlices) firstAmount += perSlice;
    else extraAmount += perSlice;
  }
  firstAmount = Math.round(firstAmount);
  extraAmount = Math.round(extraAmount);

  const firstMinutes = Math.min(billed, p.firstTierMinutes);
  const extraMinutes = billed - firstMinutes;
  const raw = firstAmount + extraAmount;
  const capped = raw > p.cap;
  const total = capped ? p.cap : raw;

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
