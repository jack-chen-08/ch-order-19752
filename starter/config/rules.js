// 计费与规则参数：唯一参数载体。逻辑层不得写死费率/上限，一律从这里读。
// 单位说明：金额一律用「分」，时间一律用分钟；日期一律 "YYYY-MM-DD"，时刻一律 "HH:MM"。
module.exports = {
  HOURS: {
    open: "08:00",
    close: "22:00",
    stepMinutes: 30,
  },
  BOOKING: {
    minSlotCount: 1,
    maxSlotCount: 12,
    checkinEarlyMinutes: 30,
    checkinLateMinutes: 15,
  },
  // v1 口径：固定 3 元/小时，向上取整到整小时。
  PRICING: {
    hourly: 300,
  },
};
