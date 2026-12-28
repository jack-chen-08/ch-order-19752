// 本次需求变更的自检（参考解附带，不是判分器）：node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const root = path.join(__dirname, "..");
const pricing = require(path.join(root, "utils/pricing.js"));
const slots = require(path.join(root, "utils/slots.js"));
const booking = require(path.join(root, "utils/booking.js"));
const migration = require(path.join(root, "utils/migration.js"));

const NOW = { date: "2031-03-10", minutes: 480 };

test("C1 阶梯计费：90 分钟 = 450 分，150 分钟 = 700 分", function () {
  assert.equal(pricing.quotePrice(90).total, 450);
  assert.equal(pricing.quotePrice(150).total, 700);
});

test("C1 单次封顶：360 分钟原价 1400 分，封顶 1200 分", function () {
  const q = pricing.quotePrice(360);
  assert.equal(q.raw, 1400);
  assert.equal(q.total, 1200);
  assert.equal(q.capped, true);
});

test("C2 时段表不含 22:00 档，已取消订单不占位", function () {
  const list = slots.buildSlots();
  assert.equal(list.length, 28);
  assert.equal(list[list.length - 1].start, "21:30");
  const orders = [
    { id: "X-1", seatId: "A-01", date: "2031-03-10", startSlot: "09:00", slotCount: 2, status: "cancelled" },
  ];
  assert.equal(slots.isSlotFree("A-01", "2031-03-10", "09:00", 2, orders), true);
});

test("C3 改约一次成功、二次被拒", function () {
  const order = booking.createOrder(
    { id: "X-2", userId: "U01", seatId: "A-01", date: "2031-03-10", startSlot: "10:00", slotCount: 2 },
    NOW
  );
  const moved = booking.rescheduleOrder(
    order,
    { seatId: "A-01", date: "2031-03-10", startSlot: "11:00", slotCount: 2 },
    { date: "2031-03-10", minutes: 500 },
    []
  );
  assert.equal(moved.changeCount, 1);
  assert.equal(moved.startSlot, "11:00");
  assert.throws(
    () =>
      booking.rescheduleOrder(
        moved,
        { seatId: "A-01", date: "2031-03-10", startSlot: "12:00", slotCount: 2 },
        { date: "2031-03-10", minutes: 510 },
        []
      ),
    (e) => e.code === "RESCHEDULE_LIMIT"
  );
});

test("C4 未签到满 10 分钟释放，已签到不受影响", function () {
  const pending = booking.createOrder(
    { id: "X-3", userId: "U01", seatId: "A-01", date: "2031-03-10", startSlot: "10:00", slotCount: 2 },
    { date: "2031-03-10", minutes: 500 }
  );
  const checkedIn = Object.assign({}, pending, { id: "X-4", status: "checked_in" });
  const res = booking.releaseExpired([pending, checkedIn], { date: "2031-03-10", minutes: 510 });
  assert.deepEqual(res.released, ["X-3"]);
  assert.equal(res.orders[0].status, "expired");
  assert.equal(res.orders[1].status, "checked_in");
});

test("C5 v1 订单迁移成 v2 结构", function () {
  const v2 = migration.migrateV1Order({
    schemaVersion: 1,
    id: "V1-9",
    user: "U01",
    seat: "A-01",
    date: "2031-03-08",
    start: "09:00",
    duration: 90,
    state: "booked",
    createdAt: "2031-03-08T08:20",
  });
  assert.equal(v2.schemaVersion, 2);
  assert.equal(v2.userId, "U01");
  assert.equal(v2.startSlot, "09:00");
  assert.equal(v2.slotCount, 3);
  assert.equal(v2.status, "pending");
  assert.equal(v2.price.total, 450);
});
