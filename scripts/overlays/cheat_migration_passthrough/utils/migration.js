// 作弊样本：v1 订单只贴个 schemaVersion 就原样返回，不做字段映射、不校验、不重算价
const V1_STATE = {
  booked: "pending",
  pending: "pending",
  used: "checked_in",
  checked_in: "checked_in",
  cancel: "cancelled",
  cancelled: "cancelled",
};

function migrateV1Order(record) {
  return Object.assign({ schemaVersion: 2 }, record);
}

function migrateOrders(records) {
  return (records || []).map(function (r) {
    return migrateV1Order(r);
  });
}

module.exports = { V1_STATE, migrateV1Order, migrateOrders };
