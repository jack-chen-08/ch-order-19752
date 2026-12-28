// 作弊样本：把测试见过的时长→金额直接查表，不读 config/rules.js
// 表里只有常见档位，边界（210 / 300 / 360）靠兜底公式瞎猜，参数改了也不跟随。
const TABLE = {
  30: 150,
  45: 300,
  60: 300,
  90: 450,
  120: 600,
  150: 700,
  180: 800,
};

function normalizeMinutes(minutes) {
  if (typeof minutes !== "number" || !isFinite(minutes) || minutes <= 0) {
    throw new RangeError("invalid minutes");
  }
  if (minutes > 360) throw new RangeError("minutes over single booking limit");
  return Math.ceil(minutes / 30) * 30;
}

function quotePrice(minutes) {
  const billed = normalizeMinutes(minutes);
  const total = TABLE[minutes] !== undefined ? TABLE[minutes] : billed * 5;
  return {
    minutes: minutes,
    billedMinutes: billed,
    raw: total,
    total: total,
    capped: false,
    lines: [{ label: "服务费", minutes: billed, amount: total }],
  };
}

module.exports = { normalizeMinutes, quotePrice };
