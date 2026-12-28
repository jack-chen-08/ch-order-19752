// 纯函数时间工具：全部显式传参，不读系统时钟（离线可复跑）。
function pad2(n) {
  return n < 10 ? "0" + n : String(n);
}

// "09:30" -> 570（分钟）；非法格式抛 RangeError
function toMinutes(hhmm) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm === undefined || hhmm === null ? "" : hhmm));
  if (!m) throw new RangeError("bad time: " + hhmm);
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) throw new RangeError("bad time: " + hhmm);
  return h * 60 + mm;
}

// 570 -> "09:30"（按 24 小时取模）
function fromMinutes(total) {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  return pad2(Math.floor(t / 60)) + ":" + pad2(t % 60);
}

// "YYYY-MM-DD" -> 自 1970-01-01 起的天序号（只用于比较/求差，不做时区换算）
function dayNumber(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr === undefined || dateStr === null ? "" : dateStr));
  if (!m) throw new RangeError("bad date: " + dateStr);
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
}

// 从 (fromDate, fromMin) 到 (toDate, toMin) 的分钟差，可跨天
function minutesBetween(fromDate, fromMin, toDate, toMin) {
  return (dayNumber(toDate) - dayNumber(fromDate)) * 1440 + (toMin - fromMin);
}

// 90 -> "1 小时 30 分" / 60 -> "1 小时" / 30 -> "30 分钟"
function formatDurationText(minutes) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return rest + " 分钟";
  if (rest === 0) return h + " 小时";
  return h + " 小时 " + rest + " 分";
}

module.exports = {
  pad2,
  toMinutes,
  fromMinutes,
  dayNumber,
  minutesBetween,
  formatDurationText,
};
