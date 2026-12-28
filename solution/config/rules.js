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
  // v2 口径（C1 需求变更）：首 2 小时 3 元/小时，超出部分 2 元/小时，单次封顶 12 元；
  // 不足 30 分钟按 30 分钟向上取整。
  PRICING: {
    firstTierMinutes: 120,
    firstTierRate: 300,
    extraRate: 200,
    cap: 1200,
    roundUpMinutes: 30,
  },
  // C2 改约：开始前 30 分钟（含）可改，每单 1 次
  RESCHEDULE: {
    minLeadMinutes: 30,
    maxTimes: 1,
  },
  // C3 未签到自动释放：下单后满 10 分钟未签到即释放
  AUTORELEASE: {
    noShowMinutes: 10,
  },
};
