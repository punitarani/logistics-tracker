import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const shipment = sqliteTable(
  "shipment",
  {
    trackingId: text("tracking_id").primaryKey(),
    originAddress: text("origin_address", { mode: "json" }),
    destinationAddress: text("destination_address", { mode: "json" }),
    currentStatus: text("current_status"),
    serviceType: text("service_type"),
    carrierCode: text("carrier_code"),
    isDelivered: integer("is_delivered", { mode: "boolean" }),
    createdAt: integer("created_at"),
    updatedAt: integer("updated_at"),
  },
  (table) => [
    index("shipment_updated_at_idx").on(table.updatedAt),
    index("shipment_status_idx").on(table.currentStatus),
    index("shipment_delivered_idx").on(table.isDelivered),
  ],
);

export const shipmentConfigs = sqliteTable(
  "shipment_configs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    trackingId: text("tracking_id")
      .notNull()
      .references(() => shipment.trackingId),
    tempMinC: integer("temp_min_c"),
    tempMaxC: integer("temp_max_c"),
    humidityMinPercent: integer("humidity_min_percent"),
    humidityMaxPercent: integer("humidity_max_percent"),
    // Track which alerts are currently triggered to prevent spam
    tempHighTriggered: integer("temp_high_triggered", {
      mode: "boolean",
    }).default(false),
    tempLowTriggered: integer("temp_low_triggered", {
      mode: "boolean",
    }).default(false),
    humidityHighTriggered: integer("humidity_high_triggered", {
      mode: "boolean",
    }).default(false),
    humidityLowTriggered: integer("humidity_low_triggered", {
      mode: "boolean",
    }).default(false),
    createdAt: integer("created_at"),
    updatedAt: integer("updated_at"),
  },
  (table) => [
    uniqueIndex("shipment_configs_tracking_unique").on(table.trackingId),
  ],
);

export type Shipment = typeof shipment.$inferSelect;
export type NewShipment = typeof shipment.$inferInsert;

export type ShipmentConfig = typeof shipmentConfigs.$inferSelect;
export type NewShipmentConfig = typeof shipmentConfigs.$inferInsert;
