// 合成演示数据（全部虚拟：座位、示例订单、v1 历史订单）
// 不包含任何真实用户、真实支付记录或外部素材。
const SEATS = [
  { id: "A-01", name: "靠窗 01", zone: "静音区" },
  { id: "A-02", name: "靠窗 02", zone: "静音区" },
  { id: "A-03", name: "长桌 03", zone: "静音区" },
  { id: "B-01", name: "卡座 01", zone: "讨论区" },
  { id: "B-02", name: "卡座 02", zone: "讨论区" },
  { id: "C-01", name: "单人舱 01", zone: "沉浸区" },
];

// 当前（v2 结构）示例订单：U01 有两单，U02 一单
const ORDERS = [
  {
    schemaVersion: 2,
    id: "O-20310310-0001",
    userId: "U01",
    seatId: "A-03",
    date: "2031-03-10",
    startSlot: "09:00",
    slotCount: 4,
    status: "pending",
    createdAt: { date: "2031-03-10", minutes: 500 },
    changeCount: 0,
    price: { minutes: 120, billedMinutes: 120, raw: 600, total: 600, capped: false, lines: [{ label: "首 2 小时", minutes: 120, amount: 600 }] },
  },
  {
    schemaVersion: 2,
    id: "O-20310309-0002",
    userId: "U01",
    seatId: "B-01",
    date: "2031-03-09",
    startSlot: "14:00",
    slotCount: 2,
    status: "checked_in",
    createdAt: { date: "2031-03-09", minutes: 800 },
    checkedInAt: { date: "2031-03-09", minutes: 840 },
    changeCount: 0,
    price: { minutes: 60, billedMinutes: 60, raw: 300, total: 300, capped: false, lines: [{ label: "首 2 小时", minutes: 60, amount: 300 }] },
  },
  {
    schemaVersion: 2,
    id: "O-20310310-0003",
    userId: "U02",
    seatId: "C-01",
    date: "2031-03-10",
    startSlot: "10:00",
    slotCount: 2,
    status: "cancelled",
    createdAt: { date: "2031-03-10", minutes: 470 },
    cancelledAt: { date: "2031-03-10", minutes: 480 },
    changeCount: 0,
    price: { minutes: 60, billedMinutes: 60, raw: 300, total: 300, capped: false, lines: [{ label: "首 2 小时", minutes: 60, amount: 300 }] },
  },
];

// v1 线上历史订单（旧结构：user/seat/start/duration/state，无 schemaVersion 或缺省 1）
const LEGACY_ORDERS = [
  {
    schemaVersion: 1,
    id: "V1-20310308-0001",
    user: "U01",
    seat: "A-01",
    date: "2031-03-08",
    start: "09:00",
    duration: 90,
    state: "booked",
    createdAt: "2031-03-08T08:20",
  },
  {
    schemaVersion: 1,
    id: "V1-20310308-0002",
    user: "U02",
    desk: "B-02",
    date: "2031-03-08",
    start: "13:30",
    duration: 45,
    state: "used",
    createdAt: "2031-03-08T12:55",
  },
  {
    schemaVersion: 1,
    id: "V1-20310309-0003",
    user: "U01",
    seat: "C-01",
    date: "2031-03-09",
    start: "16:00",
    duration: 60,
    state: "cancel",
    createdAt: "2031-03-09T15:10",
  },
];

module.exports = { SEATS, ORDERS, LEGACY_ORDERS };
