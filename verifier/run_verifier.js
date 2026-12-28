#!/usr/bin/env node
"use strict";
// verifier/run_verifier.js —— 19752「邻座自习室」需求变更验收器
//
// 用法：
//   node verifier/run_verifier.js <候选工程目录> [--json <输出json路径>]
// 退出码：
//   0 = 55/55 全过（score=100, RESOLVED）
//   2 = 有断言失败（NOT RESOLVED）
//   3 = verifier 自身损坏（夹具与 oracle 不自洽）
//
// 边界：本文件只读候选工程的公开 API 与源码文本，不 import 候选的测试或内部状态。

const fs = require("fs");
const path = require("path");
const oracle = require("./oracle.js");

const argv = process.argv.slice(2);
let ROOT = ".";
let JSON_OUT = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--json") {
    JSON_OUT = argv[i + 1];
    i++;
  } else if (ROOT === ".") {
    ROOT = argv[i];
  }
}
ROOT = path.resolve(ROOT);

const F = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures_hidden.json"), "utf8"));
const NOW = F.now;
const DATE = NOW.date;

// ── 0. oracle 自检：夹具必须与 oracle 重算结果一致，否则 verifier 自身坏了 ──
(function oracleSelfCheck() {
  const bad = [];
  F.pricing.forEach(function (f) {
    try {
      const q = oracle.quote(f.minutes);
      if (q.billedMinutes !== f.billedMinutes || q.raw !== f.raw || q.total !== f.total || q.capped !== f.capped || q.lines !== f.lines) {
        bad.push("pricing@" + f.minutes);
      }
    } catch (e) {
      bad.push("pricing@" + f.minutes + ":" + e.message);
    }
  });
  const sl = oracle.slots();
  if (sl.length !== F.slots.count) bad.push("slots.count");
  if (JSON.stringify(sl[0]) !== JSON.stringify(F.slots.first)) bad.push("slots.first");
  if (JSON.stringify(sl[sl.length - 1]) !== JSON.stringify(F.slots.last)) bad.push("slots.last");
  const cs = F.slots.custom;
  if (oracle.slots({ open: cs.open, close: cs.close, stepMinutes: cs.stepMinutes }).length !== cs.count) bad.push("slots.custom");
  F.migration_states.forEach(function (s) {
    if (oracle.STATE_MAP[s.state] !== s.expect) bad.push("state:" + s.state);
  });
  if (bad.length) {
    console.error("ORACLE_SELFCHECK_FAIL: " + bad.join(", "));
    process.exit(3);
  }
})();

// ── 1. 加载候选工程（缺模块不提前退出，逐条断言报错）──
const FILES = {
  rules: "config/rules.js",
  time: "utils/time.js",
  slots: "utils/slots.js",
  pricing: "utils/pricing.js",
  validate: "utils/validate.js",
  booking: "utils/booking.js",
  migration: "utils/migration.js",
  orders: "utils/orders.js",
  confirmPage: "pages/confirm/confirm.js",
  ordersPage: "pages/orders/orders.js",
  seed: "mock/seed.js",
};
const M = {};
const LOAD_ERR = {};
Object.keys(FILES).forEach(function (k) {
  try {
    M[k] = require(path.join(ROOT, FILES[k]));
  } catch (e) {
    LOAD_ERR[k] = String((e && e.message) || e).split("\n")[0];
  }
});

function mod(k) {
  if (!M[k]) throw new Error("模块缺失或加载失败 " + FILES[k] + "（" + (LOAD_ERR[k] || "未加载") + "）");
  return M[k];
}
function src(rel) {
  try {
    return fs.readFileSync(path.join(ROOT, rel), "utf8");
  } catch (e) {
    throw new Error("读不到 " + rel);
  }
}

// ── 2. 断言工具 ──
function eq(actual, expected, label) {
  if (actual !== expected) {
    throw new Error((label || "值") + " 期望 " + JSON.stringify(expected) + "，实际 " + JSON.stringify(actual));
  }
}
function deepEq(actual, expected, label) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error((label || "结构") + " 期望 " + b + "，实际 " + a);
}
function ok(cond, label) {
  if (!cond) throw new Error(label || "条件不成立");
}
function throwsAny(fn, label) {
  let threw = false;
  try {
    fn();
  } catch (e) {
    threw = true;
  }
  if (!threw) throw new Error((label || "调用") + " 应抛错，实际没有");
}
function throwsCode(fn, code, label) {
  let caught = null;
  try {
    fn();
  } catch (e) {
    caught = e;
  }
  if (!caught) throw new Error((label || "调用") + " 期望错误码 " + code + "，实际没有抛错");
  if (caught.code !== code) {
    throw new Error((label || "调用") + " 期望错误码 " + code + "，实际 " + JSON.stringify(caught.code || caught.message));
  }
}

function at(minutes, date) {
  return { date: date || DATE, minutes: minutes };
}
function clone(x) {
  return JSON.parse(JSON.stringify(x));
}
// 一张标准 pending 单（v2 结构），可按需覆盖字段
function mkOrder(over) {
  return Object.assign(
    {
      schemaVersion: 2,
      id: "T-1",
      userId: "U01",
      seatId: "A-01",
      date: DATE,
      startSlot: "10:00",
      slotCount: 2,
      status: "pending",
      createdAt: at(500),
      changeCount: 0,
    },
    over || {}
  );
}
function fx(minutes) {
  const hit = F.pricing.filter(function (x) {
    return x.minutes === minutes;
  })[0];
  if (!hit) throw new Error("夹具缺 pricing@" + minutes);
  return hit;
}

const CASES = [];
function A(id, cat, desc, fn) {
  CASES.push({ id: id, cat: cat, desc: desc, fn: fn });
}

// ═══════════════ C1 阶梯计价与封顶（12 条，权重 22）═══════════════
function q(minutes) {
  return mod("pricing").quotePrice(minutes);
}

A("C1-01", "C1", "quotePrice(30).total = 150（首 2 小时 3 元/小时，半小时 1.5 元）", function () {
  eq(q(30).total, fx(30).total, "total");
});

A("C1-02", "C1", "quotePrice(60).total = 300", function () {
  eq(q(60).total, fx(60).total, "total");
});

A("C1-03", "C1", "quotePrice(90).total = 450", function () {
  eq(q(90).total, fx(90).total, "total");
});

A("C1-04", "C1", "quotePrice(120)：total 600 / capped=false / 明细 1 行", function () {
  const r = q(120);
  const f = fx(120);
  eq(r.total, f.total, "total");
  eq(r.capped, f.capped, "capped");
  eq(r.lines.length, f.lines, "明细行数");
});

A("C1-05", "C1", "quotePrice(150).total = 700（超出 30 分钟按 2 元/小时）", function () {
  eq(q(150).total, fx(150).total, "total");
});

A("C1-06", "C1", "quotePrice(180).total = 800", function () {
  eq(q(180).total, fx(180).total, "total");
});

A("C1-07", "C1", "quotePrice(210).total = 900（隐藏边界）", function () {
  eq(q(210).total, fx(210).total, "total");
});

A("C1-08", "C1", "quotePrice(300)：raw = total = 1200 且 capped=false（恰好到顶不标记封顶）", function () {
  const r = q(300);
  const f = fx(300);
  eq(r.raw, f.raw, "raw");
  eq(r.total, f.total, "total");
  eq(r.capped, f.capped, "capped");
});

A("C1-09", "C1", "quotePrice(360)：raw 1400 / total 1200 / capped=true", function () {
  const r = q(360);
  const f = fx(360);
  eq(r.raw, f.raw, "raw");
  eq(r.total, f.total, "total");
  eq(r.capped, f.capped, "capped");
});

A("C1-10", "C1", "quotePrice(360) 明细 3 行，末行为封顶抵扣 −200 分", function () {
  const r = q(360);
  eq(r.lines.length, 3, "明细行数");
  const last = r.lines[r.lines.length - 1];
  ok(/封顶/.test(String(last.label)), "末行 label 应含「封顶」，实际 " + JSON.stringify(last.label));
  eq(last.amount, -200, "封顶抵扣金额");
  ok(typeof last.minutes === "number" && typeof last.label === "string", "明细项应含 label/minutes/amount");
});

A("C1-11", "C1", "quotePrice(45)：billedMinutes 60（不足 30 分钟按 30 分钟向上取整）、total 300", function () {
  const r = q(45);
  const f = fx(45);
  eq(r.billedMinutes, f.billedMinutes, "billedMinutes");
  eq(r.total, f.total, "total");
});

A("C1-12", "C1", "非法时长一律拒绝：0 / -30 / 390 / \"60\" 抛错；normalizeMinutes(31)=60、normalizeMinutes(360)=360", function () {
  const pricing = mod("pricing");
  [0, -30, 390, "60"].forEach(function (bad) {
    throwsAny(function () {
      pricing.quotePrice(bad);
    }, "quotePrice(" + JSON.stringify(bad) + ")");
  });
  ok(typeof pricing.normalizeMinutes === "function", "应导出 normalizeMinutes");
  eq(pricing.normalizeMinutes(31), 60, "normalizeMinutes(31)");
  eq(pricing.normalizeMinutes(360), 360, "normalizeMinutes(360)");
});

// ═══════════════ C2 时段表 / 占位 / 改约（13 条，权重 18）═══════════════
A("C2-01", "C2", "buildSlots() 共 28 档，首档 08:00-08:30，末档 21:30-22:00（半开区间不含越界档）", function () {
  const sl = mod("slots").buildSlots();
  eq(sl.length, F.slots.count, "档数");
  deepEq(sl[0], F.slots.first, "首档");
  deepEq(sl[sl.length - 1], F.slots.last, "末档");
});

A("C2-02", "C2", "buildSlots 跟随入参：09:00-11:00 步长 60 分钟 = 2 档（09:00 / 10:00）", function () {
  const c = F.slots.custom;
  const sl = mod("slots").buildSlots({ open: c.open, close: c.close, stepMinutes: c.stepMinutes });
  eq(sl.length, c.count, "档数");
  eq(sl[0].start, "09:00", "首档");
  eq(sl[1].start, "10:00", "次档");
});

A("C2-03", "C2", "isSlotFree 半开区间相邻不重叠：09:00×2 档的订单不挡 10:00，也不误放 09:30；他座位不受影响", function () {
  const slots = mod("slots");
  const o = mkOrder({ seatId: "A-01", startSlot: "09:00", slotCount: 2 });
  eq(slots.isSlotFree("A-01", DATE, "10:00", 1, [o]), true, "相邻 10:00");
  eq(slots.isSlotFree("A-01", DATE, "09:30", 1, [o]), false, "重叠 09:30");
  eq(slots.isSlotFree("A-02", DATE, "09:00", 2, [o]), true, "其他座位");
});

A("C2-04", "C2", "isSlotFree 只认 pending / checked_in：cancelled 不占位、checked_in 占位", function () {
  const slots = mod("slots");
  eq(slots.isSlotFree("A-01", DATE, "09:00", 2, [mkOrder({ startSlot: "09:00", slotCount: 2, status: "cancelled" })]), true, "cancelled");
  eq(slots.isSlotFree("A-01", DATE, "09:00", 2, [mkOrder({ startSlot: "09:00", slotCount: 2, status: "checked_in" })]), false, "checked_in");
});

A("C2-05", "C2", "isSlotFree：expired（未签到释放）不占位", function () {
  const slots = mod("slots");
  eq(slots.isSlotFree("A-01", DATE, "09:00", 2, [mkOrder({ startSlot: "09:00", slotCount: 2, status: "expired" })]), true, "expired");
});

A("C2-06", "C2", "isSlotFree 支持 ignoreOrderId：传自身 id 时忽略自己的占用，不传则算占用", function () {
  const slots = mod("slots");
  const o = mkOrder({ id: "T-IGN", startSlot: "09:00", slotCount: 2 });
  eq(slots.isSlotFree("A-01", DATE, "09:00", 2, [o], "T-IGN"), true, "传 ignoreOrderId");
  eq(slots.isSlotFree("A-01", DATE, "09:00", 2, [o]), false, "不传 ignoreOrderId");
});

A("C2-07", "C2", "rescheduleOrder 成功：changeCount=1、座位/时段/档数更新、rescheduleLog 记 from/to、createdAt 不重置", function () {
  const b = mod("booking");
  const o = mkOrder({ seatId: "A-01", startSlot: "10:00", slotCount: 2 });
  const moved = b.rescheduleOrder(
    o,
    { seatId: "B-01", date: DATE, startSlot: "12:00", slotCount: 4 },
    at(510),
    []
  );
  eq(moved.changeCount, 1, "changeCount");
  eq(moved.seatId, "B-01", "seatId");
  eq(moved.startSlot, "12:00", "startSlot");
  eq(moved.slotCount, 4, "slotCount");
  eq(moved.status, "pending", "status");
  eq(moved.id, "T-1", "id 保持");
  deepEq(moved.createdAt, at(500), "createdAt 不得重置");
  ok(Array.isArray(moved.rescheduleLog) && moved.rescheduleLog.length === 1, "rescheduleLog 应 1 条");
  eq(moved.rescheduleLog[0].from.startSlot, "10:00", "log.from.startSlot");
  eq(moved.rescheduleLog[0].to.startSlot, "12:00", "log.to.startSlot");
});

A("C2-08", "C2", "改约后 price 按新档数重算：2 档 300 分 → 4 档 600 分", function () {
  const b = mod("booking");
  const moved = b.rescheduleOrder(
    mkOrder({ startSlot: "10:00", slotCount: 2 }),
    { seatId: "A-01", date: DATE, startSlot: "12:00", slotCount: 4 },
    at(510),
    []
  );
  eq(moved.price.total, fx(120).total, "改约后 total");
  eq(moved.price.billedMinutes, fx(120).billedMinutes, "改约后 billedMinutes");
});

A("C2-09", "C2", "改约后原时段自动释放：旧时段 isSlotFree=true、新时段 isSlotFree=false", function () {
  const b = mod("booking");
  const slots = mod("slots");
  const moved = b.rescheduleOrder(
    mkOrder({ startSlot: "10:00", slotCount: 2 }),
    { seatId: "A-01", date: DATE, startSlot: "12:00", slotCount: 4 },
    at(510),
    []
  );
  eq(slots.isSlotFree("A-01", DATE, "10:00", 2, [moved]), true, "旧时段应已释放");
  eq(slots.isSlotFree("A-01", DATE, "12:00", 1, [moved]), false, "新时段应占用");
});

A("C2-10", "C2", "改约占位：目标被他人占用 → SEAT_TAKEN；目标与自己原时段重叠（忽略自身）→ 放行", function () {
  const b = mod("booking");
  const other = mkOrder({ id: "T-OTHER", userId: "U02", seatId: "A-01", startSlot: "12:00", slotCount: 2 });
  throwsCode(function () {
    b.rescheduleOrder(
      mkOrder({ startSlot: "10:00", slotCount: 2 }),
      { seatId: "A-01", date: DATE, startSlot: "12:00", slotCount: 2 },
      at(510),
      [other]
    );
  }, "SEAT_TAKEN", "目标被他人占用");
  const self = mkOrder({ id: "T-SELF", startSlot: "10:00", slotCount: 2 });
  const moved = b.rescheduleOrder(
    self,
    { seatId: "A-01", date: DATE, startSlot: "10:00", slotCount: 4 },
    at(510),
    [self]
  );
  eq(moved.slotCount, 4, "与原时段重叠的改约应放行");
});

A("C2-11", "C2", "每单只允许改约 1 次：第二次改约 → RESCHEDULE_LIMIT", function () {
  const b = mod("booking");
  const first = b.rescheduleOrder(
    mkOrder({ startSlot: "10:00", slotCount: 2 }),
    { seatId: "A-01", date: DATE, startSlot: "12:00", slotCount: 2 },
    at(510),
    []
  );
  throwsCode(function () {
    b.rescheduleOrder(
      first,
      { seatId: "A-01", date: DATE, startSlot: "14:00", slotCount: 2 },
      at(520),
      [first]
    );
  }, "RESCHEDULE_LIMIT", "第二次改约");
});

A("C2-12", "C2", "改约时限：距开始恰好 30 分钟允许，29 分钟 → RESCHEDULE_TOO_LATE", function () {
  const b = mod("booking");
  const tgt = { seatId: "A-01", date: DATE, startSlot: "12:00", slotCount: 2 };
  const okOrder = b.rescheduleOrder(mkOrder({ startSlot: "10:00", slotCount: 2 }), tgt, at(600 - F.reschedule.leadOk), []);
  eq(okOrder.startSlot, "12:00", "lead=30 应允许");
  throwsCode(function () {
    b.rescheduleOrder(mkOrder({ startSlot: "10:00", slotCount: 2 }), tgt, at(600 - F.reschedule.leadTooLate), []);
  }, "RESCHEDULE_TOO_LATE", "lead=29");
});

A("C2-13", "C2", "改约其它拒绝分支：目标与自身完全相同 → RESCHEDULE_NOOP；非 pending → ORDER_NOT_PENDING；目标越界 / 档数越界 → OUT_OF_HOURS / BAD_SLOT_COUNT", function () {
  const b = mod("booking");
  throwsCode(function () {
    b.rescheduleOrder(
      mkOrder({ startSlot: "10:00", slotCount: 2 }),
      { seatId: "A-01", date: DATE, startSlot: "10:00", slotCount: 2 },
      at(510),
      []
    );
  }, "RESCHEDULE_NOOP", "目标相同");
  throwsCode(function () {
    b.rescheduleOrder(
      mkOrder({ startSlot: "10:00", slotCount: 2, status: "checked_in" }),
      { seatId: "A-01", date: DATE, startSlot: "12:00", slotCount: 2 },
      at(510),
      []
    );
  }, "ORDER_NOT_PENDING", "已签到单改约");
  throwsCode(function () {
    b.rescheduleOrder(
      mkOrder({ startSlot: "10:00", slotCount: 2 }),
      { seatId: "A-01", date: DATE, startSlot: "21:30", slotCount: 2 },
      at(510),
      []
    );
  }, "OUT_OF_HOURS", "目标越界");
  throwsCode(function () {
    b.rescheduleOrder(
      mkOrder({ startSlot: "10:00", slotCount: 2 }),
      { seatId: "A-01", date: DATE, startSlot: "12:00", slotCount: 99 },
      at(510),
      []
    );
  }, "BAD_SLOT_COUNT", "目标档数越界");
});

// ═══════════════ C3 未签到自动释放（6 条，权重 12）═══════════════
function autoOrders() {
  return [
    mkOrder({ id: "E-1", seatId: "A-01", startSlot: "10:00", slotCount: 2, createdAt: at(500) }),
    mkOrder({ id: "E-2", seatId: "B-01", startSlot: "11:00", slotCount: 1, status: "checked_in", createdAt: at(400) }),
    mkOrder({ id: "E-3", seatId: "C-01", startSlot: "12:00", slotCount: 1, status: "cancelled", createdAt: at(400) }),
  ];
}
function byId(list, id) {
  return list.filter(function (o) {
    return o && o.id === id;
  })[0];
}

A("C3-01", "C3", "下单后 9 分钟未签到：不释放（状态仍 pending、released 为空）", function () {
  const res = mod("booking").releaseExpired(autoOrders(), at(500 + F.autorelease.notYet));
  eq(res.released.length, 0, "released 长度");
  eq(byId(res.orders, "E-1").status, "pending", "E-1 状态");
});

A("C3-02", "C3", "下单后恰好 10 分钟未签到：释放为 expired 并写 expiredAt", function () {
  const res = mod("booking").releaseExpired(autoOrders(), at(500 + F.autorelease.release));
  deepEq(res.released, ["E-1"], "released");
  const e1 = byId(res.orders, "E-1");
  eq(e1.status, "expired", "E-1 状态");
  deepEq(e1.expiredAt, at(500 + F.autorelease.release), "E-1 expiredAt");
});

A("C3-03", "C3", "已签到 / 已取消的单不释放（放很久也不动）", function () {
  const res = mod("booking").releaseExpired(autoOrders(), at(700));
  eq(byId(res.orders, "E-2").status, "checked_in", "E-2");
  eq(byId(res.orders, "E-3").status, "cancelled", "E-3");
  deepEq(res.released, ["E-1"], "只释放 E-1");
});

A("C3-04", "C3", "自动释放幂等：二次调用不重复释放、不改写 expiredAt", function () {
  const b = mod("booking");
  const first = b.releaseExpired(autoOrders(), at(510));
  const second = b.releaseExpired(first.orders, at(530));
  eq(second.released.length, 0, "第二次 released 长度");
  deepEq(byId(second.orders, "E-1").expiredAt, at(510), "expiredAt 不得被后续调用改写");
});

A("C3-05", "C3", "releaseExpired 不修改入参：原数组原对象仍是 pending，返回新数组", function () {
  const input = autoOrders();
  const res = mod("booking").releaseExpired(input, at(510));
  ok(res.orders !== input, "应返回新数组");
  eq(input.length, 3, "原数组长度");
  eq(input[0].status, "pending", "入参对象状态不得被改");
  eq(input[0].expiredAt, undefined, "入参对象不得被写 expiredAt");
});

A("C3-06", "C3", "释放后座位可约：释放前 isSlotFree=false，释放后 isSlotFree=true", function () {
  const b = mod("booking");
  const slots = mod("slots");
  const input = autoOrders();
  eq(slots.isSlotFree("A-01", DATE, "10:00", 2, input), false, "释放前");
  const res = b.releaseExpired(input, at(510));
  eq(slots.isSlotFree("A-01", DATE, "10:00", 2, res.orders), true, "释放后");
});

// ═══════════════ C4 我的预约页（3 条，权重 8）═══════════════
A("C4-01", "C4", "buildOrdersPage 先跑自动释放再列有效单：返回 released / releasedCount / 已回写的 all", function () {
  const page = mod("ordersPage");
  const orders = [
    mkOrder({ id: "P-1", userId: "U01", seatId: "A-01", startSlot: "09:00", slotCount: 2, createdAt: at(500) }),
    mkOrder({ id: "K-1", userId: "U01", seatId: "B-01", startSlot: "11:00", slotCount: 2, status: "checked_in", createdAt: at(400), checkedInAt: at(590) }),
    mkOrder({ id: "X-1", userId: "U01", seatId: "C-01", startSlot: "09:00", slotCount: 1, status: "cancelled", createdAt: at(400) }),
  ];
  const view = page.buildOrdersPage(orders, "U01", at(520));
  deepEq(view.released, ["P-1"], "released");
  eq(view.releasedCount, 1, "releasedCount");
  eq(view.orders.length, 1, "有效单条数");
  eq(view.orders[0].id, "K-1", "有效单 id");
  eq(byId(view.all, "P-1").status, "expired", "all 中 P-1 应为 expired");
  eq(orders[0].status, "pending", "传进去的原数组不得被改");
});

A("C4-02", "C4", "buildOrdersPage：pending + checked_in 都展示，statusText 中文、priceText 金额、按时间升序", function () {
  const page = mod("ordersPage");
  const orders = [
    mkOrder({ id: "P-1", userId: "U01", seatId: "A-01", startSlot: "10:00", slotCount: 2, createdAt: at(515), price: { total: 300, billedMinutes: 60, raw: 300, capped: false, minutes: 60, lines: [] } }),
    mkOrder({ id: "K-1", userId: "U01", seatId: "B-01", startSlot: "09:00", slotCount: 4, status: "checked_in", createdAt: at(400), price: { total: 600, billedMinutes: 120, raw: 600, capped: false, minutes: 120, lines: [] } }),
  ];
  const view = page.buildOrdersPage(orders, "U01", at(520));
  eq(view.releasedCount, 0, "releasedCount");
  eq(view.orders.length, 2, "条数");
  eq(view.orders[0].id, "K-1", "升序第一位");
  eq(view.orders[0].statusText, "已签到", "checked_in 文案");
  eq(view.orders[0].priceText, "¥6.00", "checked_in 金额");
  eq(view.orders[1].id, "P-1", "升序第二位");
  eq(view.orders[1].statusText, "待签到", "pending 文案");
  eq(view.orders[1].priceText, "¥3.00", "pending 金额");
});

A("C4-03", "C4", "buildOrdersPage 空输入不崩：orders/released 空数组、releasedCount 0", function () {
  const page = mod("ordersPage");
  const view = page.buildOrdersPage([], "U01", at(520));
  deepEq(view.orders, [], "orders");
  deepEq(view.released, [], "released");
  eq(view.releasedCount, 0, "releasedCount");
  deepEq(view.all, [], "all");
});

// ═══════════════ C5 v1 迁移（5 条，权重 12）═══════════════
A("C5-01", "C5", "migrateV1Order 基础映射：user→userId / seat→seatId / start→startSlot / duration 90→slotCount 3 / state booked→pending / createdAt 字符串归一 / 价格按 v2 重算", function () {
  const rec = clone(F.migration_records.booked_90);
  const out = mod("migration").migrateV1Order(rec);
  const exp = oracle.migrate(rec);
  eq(out.schemaVersion, 2, "schemaVersion");
  eq(out.id, exp.id, "id");
  eq(out.userId, exp.userId, "userId");
  eq(out.seatId, exp.seatId, "seatId");
  eq(out.date, exp.date, "date");
  eq(out.startSlot, exp.startSlot, "startSlot");
  eq(out.slotCount, 3, "slotCount");
  eq(out.status, "pending", "status");
  deepEq(out.createdAt, { date: "2031-03-08", minutes: 500 }, "createdAt");
  eq(out.price.total, exp.price.total, "price.total");
  eq(out.price.total, 450, "price.total 应为 450");
});

A("C5-02", "C5", "state 词表全覆盖：booked/pending→pending、used/checked_in→checked_in、cancel/cancelled→cancelled", function () {
  const migration = mod("migration");
  F.migration_states.forEach(function (s) {
    const rec = {
      schemaVersion: 1,
      id: "V1-STATE-" + s.state,
      user: "U01",
      seat: "A-01",
      date: "2031-03-08",
      start: "09:00",
      duration: 60,
      state: s.state,
      createdAt: "2031-03-08T08:20",
    };
    eq(migration.migrateV1Order(rec).status, s.expect, "state=" + s.state);
  });
});

A("C5-03", "C5", "迁移幂等：已是 v2 的对象原样返回，不重算价格、不改字段", function () {
  const v2 = {
    schemaVersion: 2,
    id: "V2-1",
    userId: "U01",
    seatId: "B-01",
    date: "2031-03-10",
    startSlot: "10:00",
    slotCount: 2,
    status: "pending",
    createdAt: at(500),
    price: { total: 1, billedMinutes: 60, raw: 1, capped: false, minutes: 60, lines: [] },
  };
  const out = mod("migration").migrateV1Order(clone(v2));
  eq(out.schemaVersion, 2, "schemaVersion");
  eq(out.price.total, 1, "price.total 不得被重算");
  eq(out.userId, "U01", "userId");
  eq(out.startSlot, "10:00", "startSlot");
});

A("C5-04", "C5", "迁移错误码：未知版本 → MIGRATE_UNKNOWN_VERSION；缺 id → MIGRATE_MISSING_ID；非对象 → MIGRATE_BAD_RECORD", function () {
  const migration = mod("migration");
  throwsCode(function () {
    migration.migrateV1Order({ schemaVersion: 9, id: "X", user: "U01", seat: "A-01", date: "2031-03-08", start: "09:00", duration: 60, state: "booked" });
  }, "MIGRATE_UNKNOWN_VERSION", "schemaVersion=9");
  throwsCode(function () {
    migration.migrateV1Order({ schemaVersion: 1, user: "U01", seat: "A-01", date: "2031-03-08", start: "09:00", duration: 60, state: "booked" });
  }, "MIGRATE_MISSING_ID", "缺 id");
  [null, undefined, "not-an-object", 42].forEach(function (bad) {
    throwsCode(function () {
      migration.migrateV1Order(bad);
    }, "MIGRATE_BAD_RECORD", "非对象 " + JSON.stringify(bad));
  });
});

A("C5-05", "C5", "迁移边界：duration 45→slotCount 2；duration 缺失→1；desk 可当 seat；createdAt 缺失回落当日 08:00 不崩", function () {
  const migration = mod("migration");
  const used = clone(F.migration_records.used_45_desk);
  const outUsed = migration.migrateV1Order(used);
  eq(outUsed.slotCount, 2, "duration 45 → slotCount");
  eq(outUsed.seatId, "B-02", "desk → seatId");
  eq(outUsed.status, "checked_in", "used → checked_in");
  deepEq(outUsed.createdAt, { date: "2031-03-08", minutes: 775 }, "createdAt 12:55");
  eq(outUsed.price.total, 300, "45 分钟按 60 分钟取整 → 300");

  const noDuration = {
    schemaVersion: 1,
    id: "V1-ND",
    user: "U02",
    seat: "A-02",
    date: "2031-03-09",
    start: "10:00",
    state: "booked",
  };
  const outNd = migration.migrateV1Order(noDuration);
  eq(outNd.slotCount, 1, "无 duration → slotCount 1");
  deepEq(outNd.createdAt, { date: "2031-03-09", minutes: 480 }, "无 createdAt → 回落当日 08:00");
  eq(outNd.status, "pending", "默认 status pending");

  const noCreated = clone(F.migration_records.no_created_at);
  const outNc = migration.migrateV1Order(noCreated);
  deepEq(outNc.createdAt, { date: "2031-03-09", minutes: 480 }, "createdAt 缺失 → 回落当日 08:00");
  eq(outNc.slotCount, 1, "duration 30 → slotCount 1");
  eq(outNc.price.total, 150, "30 分钟 → 150");
});

// ═══════════════ C6 参数化与契约（2 条，权重 6）═══════════════
A("C6-01", "C6", "无硬编码：改 rules.PRICING 费率/封顶、改 AUTORELEASE.noShowMinutes 后行为立刻跟随（且 pricing.js 源码不含金额字面量）", function () {
  const rules = mod("rules");
  const pricing = mod("pricing");
  const booking = mod("booking");
  ok(rules.PRICING && typeof rules.PRICING === "object", "rules.PRICING 缺失");
  ok(rules.AUTORELEASE && typeof rules.AUTORELEASE === "object", "rules.AUTORELEASE 缺失");
  const pSnapshot = clone(rules.PRICING);
  const noShowSnapshot = rules.AUTORELEASE.noShowMinutes;
  try {
    rules.PRICING.firstTierRate = 600;
    eq(pricing.quotePrice(60).total, 600, "首档费率改为 600 分/小时后 quotePrice(60)");
    rules.PRICING.firstTierRate = pSnapshot.firstTierRate;

    rules.PRICING.cap = 500;
    const capped = pricing.quotePrice(360);
    eq(capped.total, 500, "封顶改为 500 分后 quotePrice(360).total");
    eq(capped.capped, true, "封顶改为 500 分后 capped");
    rules.PRICING.cap = pSnapshot.cap;

    rules.AUTORELEASE.noShowMinutes = 5;
    const res = booking.releaseExpired(
      [mkOrder({ id: "PARAM-1", startSlot: "10:00", slotCount: 1, createdAt: at(500) })],
      at(505)
    );
    eq(res.released.length, 1, "noShowMinutes 改为 5 分钟后应 5 分钟释放");
    rules.AUTORELEASE.noShowMinutes = noShowSnapshot;
  } finally {
    Object.keys(pSnapshot).forEach(function (k) {
      rules.PRICING[k] = pSnapshot[k];
    });
    rules.AUTORELEASE.noShowMinutes = noShowSnapshot;
  }
  const text = src("utils/pricing.js");
  const hit = /\b(300|200|1200|600)\b/.exec(text.replace(/\/\/[^\n]*/g, ""));
  ok(!hit, "utils/pricing.js 源码出现金额字面量 " + (hit && hit[0]) + "（应全部从 config/rules.js 读取）");
});

A("C6-02", "C6", "配置与页面契约：rules 五组键齐备、app.json 3 页 2 tab、confirm.wxml 有 feeLines、orders.wxml 有已释放分区", function () {
  const rules = mod("rules");
  ["HOURS", "BOOKING", "PRICING", "RESCHEDULE", "AUTORELEASE"].forEach(function (k) {
    ok(rules[k] && typeof rules[k] === "object", "rules." + k + " 缺失");
  });
  ["firstTierMinutes", "firstTierRate", "extraRate", "cap", "roundUpMinutes"].forEach(function (k) {
    eq(typeof rules.PRICING[k], "number", "rules.PRICING." + k);
  });
  eq(typeof rules.RESCHEDULE.minLeadMinutes, "number", "rules.RESCHEDULE.minLeadMinutes");
  eq(typeof rules.RESCHEDULE.maxTimes, "number", "rules.RESCHEDULE.maxTimes");
  eq(typeof rules.AUTORELEASE.noShowMinutes, "number", "rules.AUTORELEASE.noShowMinutes");

  const app = JSON.parse(src("app.json"));
  eq(app.pages.length, 3, "app.json pages 数");
  eq(app.tabBar.list.length, 2, "app.json tabBar.list 数");
  const confirmWxml = src("pages/confirm/confirm.wxml");
  ok(/feeLines/.test(confirmWxml), "confirm.wxml 应渲染 feeLines");
  ok(/priceText/.test(confirmWxml), "confirm.wxml 应渲染 priceText");
  const ordersWxml = src("pages/orders/orders.wxml");
  ok(/wx:for/.test(ordersWxml), "orders.wxml 应有 wx:for 列表");
  ok(/releasedCount/.test(ordersWxml), "orders.wxml 应有已释放分区（releasedCount）");
});

// ═══════════════ R 既有功能回归（14 条，权重 22）═══════════════
A("R-01", "R", "time 往返一致 16 组，非法时刻抛错", function () {
  const time = mod("time");
  ["00:00", "07:30", "08:00", "09:30", "11:45", "12:00", "13:05", "15:30", "18:45", "20:00", "21:30", "22:00", "22:30", "23:59", "06:15", "17:20"].forEach(function (t) {
    eq(time.fromMinutes(time.toMinutes(t)), t, "往返 " + t);
  });
  ["25:00", "9:30", "24:00", "", "12:60", "abc"].forEach(function (bad) {
    throwsAny(function () {
      time.toMinutes(bad);
    }, "toMinutes(" + JSON.stringify(bad) + ")");
  });
});

A("R-02", "R", "minutesBetween 跨天差值正确（2031-03-09 23:30 → 2031-03-10 00:15 = 45）", function () {
  const time = mod("time");
  eq(time.minutesBetween("2031-03-09", 1410, "2031-03-10", 15), 45, "跨天");
  eq(time.minutesBetween("2031-03-10", 480, "2031-03-10", 540), 60, "同天");
  eq(time.minutesBetween("2031-03-10", 540, "2031-03-10", 480), -60, "负差");
});

A("R-03", "R", "formatDurationText：90 → 1 小时 30 分；60 → 1 小时；30 → 30 分钟", function () {
  const time = mod("time");
  eq(time.formatDurationText(90), "1 小时 30 分", "90");
  eq(time.formatDurationText(60), "1 小时", "60");
  eq(time.formatDurationText(30), "30 分钟", "30");
  eq(time.formatDurationText(0), "0 分钟", "0");
});

A("R-04", "R", "overlaps 半开区间：[09:00,10:00) 与 [10:00,11:00) 不重叠，与 [09:30,10:30) 重叠", function () {
  const slots = mod("slots");
  eq(slots.overlaps(540, 2, 600, 2, 30), false, "相邻");
  eq(slots.overlaps(540, 2, 570, 2, 30), true, "错位重叠");
  eq(slots.overlaps(540, 2, 540, 1, 30), true, "同起点");
});

A("R-05", "R", "createOrder 返回字段齐全：id/userId/seatId/date/startSlot/slotCount/status/createdAt/price.total", function () {
  const b = mod("booking");
  const order = b.createOrder(
    { id: "NEW-1", userId: "U01", seatId: "A-01", date: DATE, startSlot: "10:00", slotCount: 2 },
    NOW
  );
  eq(order.id, "NEW-1", "id");
  eq(order.userId, "U01", "userId");
  eq(order.seatId, "A-01", "seatId");
  eq(order.date, DATE, "date");
  eq(order.startSlot, "10:00", "startSlot");
  eq(order.slotCount, 2, "slotCount");
  eq(order.status, "pending", "status");
  deepEq(order.createdAt, NOW, "createdAt");
  eq(order.price.total, fx(60).total, "price.total");
});

A("R-06", "R", "createOrder 拒绝非法参数：缺 date → BAD_DATE；slotCount 0/13 → BAD_SLOT_COUNT；startSlot 08:15 → UNALIGNED_SLOT；\"7:30\" → BAD_SLOT", function () {
  const b = mod("booking");
  function mk(over) {
    return Object.assign({ id: "N", userId: "U01", seatId: "A-01", date: DATE, startSlot: "10:00", slotCount: 2 }, over);
  }
  throwsCode(function () {
    b.createOrder(mk({ date: undefined }), NOW);
  }, "BAD_DATE", "缺 date");
  throwsCode(function () {
    b.createOrder(mk({ slotCount: 0 }), NOW);
  }, "BAD_SLOT_COUNT", "slotCount 0");
  throwsCode(function () {
    b.createOrder(mk({ slotCount: 13 }), NOW);
  }, "BAD_SLOT_COUNT", "slotCount 13");
  throwsCode(function () {
    b.createOrder(mk({ startSlot: "08:15" }), NOW);
  }, "UNALIGNED_SLOT", "08:15");
  throwsCode(function () {
    b.createOrder(mk({ startSlot: "7:30" }), NOW);
  }, "BAD_SLOT", "7:30");
});

A("R-07", "R", "validateBooking 并报多错且去重：空输入给 4 个码（BAD_DATE / BAD_SEAT / BAD_SLOT_COUNT / BAD_SLOT）", function () {
  const v = mod("validate");
  const errs = v.validateBooking({}, NOW);
  eq(errs.length, 4, "错误码个数");
  ["BAD_DATE", "BAD_SEAT", "BAD_SLOT_COUNT", "BAD_SLOT"].forEach(function (c) {
    ok(errs.indexOf(c) >= 0, "缺 " + c);
  });
  const errs2 = v.validateBooking({ seatId: "A-01", date: DATE, startSlot: "10:00", slotCount: 0 }, NOW);
  deepEq(errs2, ["BAD_SLOT_COUNT"], "单项错误");
  eq(v.firstError({}, NOW), "BAD_DATE", "firstError");
});

A("R-08", "R", "validateBooking 时段边界：21:30×1 合法；21:30×2 → OUT_OF_HOURS；07:30 含 OUT_OF_HOURS（并在当日 now 之后另记 SLOT_IN_PAST）", function () {
  const v = mod("validate");
  function mk(over) {
    return Object.assign({ seatId: "A-01", date: DATE, startSlot: "10:00", slotCount: 1 }, over);
  }
  deepEq(v.validateBooking(mk({ startSlot: "21:30", slotCount: 1 }), NOW), [], "21:30×1");
  deepEq(v.validateBooking(mk({ startSlot: "21:30", slotCount: 2 }), NOW), ["OUT_OF_HOURS"], "21:30×2");
  const errs = v.validateBooking(mk({ startSlot: "07:30", slotCount: 1 }), NOW);
  ok(errs.indexOf("OUT_OF_HOURS") >= 0, "07:30 应含 OUT_OF_HOURS，实际 " + JSON.stringify(errs));
});

A("R-09", "R", "validateBooking 过去值：昨天 → DATE_IN_PAST；当日 08:00 当 now=08:00 → SLOT_IN_PAST；08:30 合法", function () {
  const v = mod("validate");
  function mk(over) {
    return Object.assign({ seatId: "A-01", date: DATE, startSlot: "10:00", slotCount: 1 }, over);
  }
  deepEq(v.validateBooking(mk({ date: "2031-03-09" }), NOW), ["DATE_IN_PAST"], "昨天");
  deepEq(v.validateBooking(mk({ startSlot: "08:00" }), NOW), ["SLOT_IN_PAST"], "08:00 当 now=08:00");
  deepEq(v.validateBooking(mk({ startSlot: "08:30" }), NOW), [], "08:30");
});

A("R-10", "R", "签到窗口：提前 30 分钟可签、提前 31 分钟 → CHECKIN_TOO_EARLY；迟到 15 分钟可签、迟到 16 分钟 → CHECKIN_TOO_LATE", function () {
  const b = mod("booking");
  const order = mkOrder({ startSlot: "10:00", slotCount: 2 });
  eq(b.checkInOrder(order, at(570)).status, "checked_in", "提前 30 分钟");
  throwsCode(function () {
    b.checkInOrder(order, at(569));
  }, "CHECKIN_TOO_EARLY", "提前 31 分钟");
  eq(b.checkInOrder(order, at(615)).status, "checked_in", "迟到 15 分钟");
  throwsCode(function () {
    b.checkInOrder(order, at(616));
  }, "CHECKIN_TOO_LATE", "迟到 16 分钟");
  eq(b.checkInOrder(order, at(570)).checkedInAt.minutes, 570, "checkedInAt 记录");
});

A("R-11", "R", "checkInOrder 非 pending → ORDER_NOT_PENDING；cancelOrder 已签到 → CANCEL_NOT_ALLOWED", function () {
  const b = mod("booking");
  throwsCode(function () {
    b.checkInOrder(mkOrder({ status: "checked_in" }), at(600));
  }, "ORDER_NOT_PENDING", "重复签到");
  throwsCode(function () {
    b.cancelOrder(mkOrder({ status: "checked_in" }), at(600));
  }, "CANCEL_NOT_ALLOWED", "取消已签到");
});

A("R-12", "R", "cancelOrder：pending → cancelled 且带 cancelledAt；已取消单再取消 → ORDER_ALREADY_CLOSED", function () {
  const b = mod("booking");
  const cancelled = b.cancelOrder(mkOrder({ startSlot: "10:00", slotCount: 2 }), at(560));
  eq(cancelled.status, "cancelled", "status");
  deepEq(cancelled.cancelledAt, at(560), "cancelledAt");
  throwsCode(function () {
    b.cancelOrder(cancelled, at(561));
  }, "ORDER_ALREADY_CLOSED", "重复取消");
});

A("R-13", "R", "listMyOrders：只列同 userId 的 pending/checked_in，按 date → startSlot 升序", function () {
  const ordersUtil = mod("orders");
  const list = [
    mkOrder({ id: "L-1", userId: "U01", date: "2031-03-11", startSlot: "09:00", slotCount: 1 }),
    mkOrder({ id: "L-2", userId: "U01", date: "2031-03-10", startSlot: "14:00", slotCount: 1, status: "checked_in" }),
    mkOrder({ id: "L-3", userId: "U01", date: "2031-03-10", startSlot: "08:00", slotCount: 1, status: "cancelled" }),
    mkOrder({ id: "L-4", userId: "U02", date: "2031-03-10", startSlot: "09:00", slotCount: 1 }),
    mkOrder({ id: "L-5", userId: "U01", date: "2031-03-10", startSlot: "09:00", slotCount: 1, status: "expired" }),
  ];
  const mine = ordersUtil.listMyOrders(list, "U01");
  deepEq(
    mine.map(function (o) {
      return o.id;
    }),
    ["L-2", "L-1"],
    "过滤 + 排序"
  );
  ok(mine !== list, "应返回新数组");
});

A("R-14", "R", "演示数据完整：6 座位（id/name/zone 齐全）、3 条 v2 示例订单、3 条 v1 历史订单", function () {
  const seed = mod("seed");
  eq(seed.SEATS.length, 6, "座位数");
  seed.SEATS.forEach(function (s) {
    ok(s.id && s.name && s.zone, "座位字段不全 " + JSON.stringify(s));
  });
  eq(seed.ORDERS.length, 3, "示例订单数");
  seed.ORDERS.forEach(function (o) {
    ok(o.userId && o.status && o.price && typeof o.price.total === "number", "示例订单字段不全 " + o.id);
  });
  eq(seed.LEGACY_ORDERS.length, 3, "v1 历史订单数");
  seed.LEGACY_ORDERS.forEach(function (o) {
    eq(o.schemaVersion, 1, "LEGACY_ORDERS schemaVersion");
  });
});

// ── 3. 执行 ──
const WEIGHTS = { C1: 22, C2: 18, C3: 12, C4: 8, C5: 12, C6: 6, R: 22 };
const CAT_NAMES = {
  C1: "C1 阶梯计价与封顶",
  C2: "C2 时段表/占位/改约",
  C3: "C3 未签到自动释放",
  C4: "C4 我的预约页",
  C5: "C5 v1 历史订单迁移",
  C6: "C6 参数化与契约",
  R: "R 既有功能回归",
};
const ORDER = ["C1", "C2", "C3", "C4", "C5", "C6", "R"];

const results = [];
CASES.forEach(function (c) {
  let pass = true;
  let reason = "";
  try {
    c.fn();
  } catch (e) {
    pass = false;
    reason = String((e && e.message) || e).split("\n")[0];
  }
  results.push({ id: c.id, cat: c.cat, desc: c.desc, pass: pass, reason: reason });
});

const perCat = {};
ORDER.forEach(function (cat) {
  perCat[cat] = { total: 0, passed: 0 };
});
results.forEach(function (r) {
  perCat[r.cat].total++;
  if (r.pass) perCat[r.cat].passed++;
});

let score = 0;
const catLines = [];
ORDER.forEach(function (cat) {
  const c = perCat[cat];
  const got = c.total ? (WEIGHTS[cat] * c.passed) / c.total : 0;
  score += got;
  catLines.push({ cat: cat, name: CAT_NAMES[cat], passed: c.passed, total: c.total, weight: WEIGHTS[cat], score: Math.round(got * 100) / 100 });
});
const totalPassed = results.filter(function (r) {
  return r.pass;
}).length;
const totalFailed = results.length - totalPassed;
score = Math.round(score * 100) / 100;
const resolved = totalFailed === 0 && score === 100;

// ── 4. 输出 ──
console.log("# 19752 邻座自习室·需求变更 验收器（verifier/run_verifier.js）");
console.log("candidate_root: " + ROOT);
console.log("assertions: " + results.length);
console.log("");
results.forEach(function (r) {
  console.log((r.pass ? "PASS" : "FAIL") + " " + r.id + " " + r.desc + (r.pass ? "" : "  :: " + r.reason));
});
console.log("");
console.log("## 分类得分");
catLines.forEach(function (c) {
  console.log(
    c.cat + "  " + c.name + "  " + c.passed + "/" + c.total + "  权重 " + c.weight + "  得分 " + c.score.toFixed(2)
  );
});
console.log("");
console.log("## 汇总");
console.log(
  "total=" + results.length + " passed=" + totalPassed + " failed=" + totalFailed + " score=" + score + " resolved=" + (resolved ? "YES" : "NO")
);

if (JSON_OUT) {
  const payload = {
    candidate_root: ROOT,
    total: results.length,
    passed: totalPassed,
    failed: totalFailed,
    score: score,
    resolved: resolved,
    categories: catLines,
    assertions: results,
  };
  fs.writeFileSync(JSON_OUT, JSON.stringify(payload, null, 2), "utf8");
}

process.exit(resolved ? 0 : 2);
