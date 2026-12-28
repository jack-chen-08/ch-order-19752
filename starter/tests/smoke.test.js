// 既有冒烟测试（v1 就这样跑）：node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const root = path.join(__dirname, "..");
const time = require(path.join(root, "utils/time.js"));
const slots = require(path.join(root, "utils/slots.js"));
const booking = require(path.join(root, "utils/booking.js"));

test("冒烟：时间换算往返一致", function () {
  ["08:00", "09:30", "13:05", "21:30"].forEach(function (hhmm) {
    assert.equal(time.fromMinutes(time.toMinutes(hhmm)), hhmm);
  });
});

test("冒烟：时段表非空且首档是营业开始时刻", function () {
  const list = slots.buildSlots();
  assert.ok(list.length > 0);
  assert.equal(list[0].start, "08:00");
});

test("冒烟：下单后可取消，取消后状态为 cancelled", function () {
  const now = { date: "2031-03-10", minutes: 480 };
  const order = booking.createOrder(
    { id: "S-1", userId: "U01", seatId: "A-01", date: "2031-03-10", startSlot: "10:00", slotCount: 2 },
    now
  );
  assert.equal(order.status, "pending");
  const cancelled = booking.cancelOrder(order, { date: "2031-03-10", minutes: 490 });
  assert.equal(cancelled.status, "cancelled");
});
