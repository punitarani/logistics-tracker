import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";
import { shipment } from "./shipments";

export const sensor = sqliteTable(
  "sensor",
  {
    id: text("id").primaryKey(),
    label: text("label"),
    createdAt: integer("created_at"),
    updatedAt: integer("updated_at"),
  },
  (table) => [index("sensor_updated_at_idx").on(table.updatedAt)],
);

export const sensorShipments = sqliteTable(
  "sensor_shipments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sensorId: text("sensor_id")
      .notNull()
      .references(() => sensor.id),
    trackingId: text("tracking_id")
      .notNull()
      .references(() => shipment.trackingId),
  },
  (table) => [
    unique("sensor_shipments_unique").on(table.sensorId, table.trackingId),
    index("sensor_shipments_sensor_idx").on(table.sensorId),
    index("sensor_shipments_tracking_idx").on(table.trackingId),
  ],
);

export const sensorReadings = sqliteTable(
  "sensor_readings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sensorId: text("sensor_id")
      .notNull()
      .references(() => sensor.id),
    trackingId: text("tracking_id").references(() => shipment.trackingId),
    reportId: text("report_id").notNull(),
    rawData: text("raw_data", { mode: "json" }),
    temperatureC: real("temperature_c"),
    humidityPercent: real("humidity_percent"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    batteryPercent: integer("battery_percent"),
    pressure: real("pressure"),
    signalQuality: integer("signal_quality"),
    deviceType: text("device_type"),
    capturedAt: integer("captured_at"),
    createdAt: integer("created_at"),
  },
  (table) => [
    unique("sensor_readings_report_unique").on(table.reportId),
    index("sensor_readings_sensor_idx").on(table.sensorId),
    index("sensor_readings_tracking_idx").on(table.trackingId),
    index("sensor_readings_captured_at_idx").on(table.capturedAt),
  ],
);

export type Sensor = typeof sensor.$inferSelect;
export type NewSensor = typeof sensor.$inferInsert;

export type SensorShipment = typeof sensorShipments.$inferSelect;
export type NewSensorShipment = typeof sensorShipments.$inferInsert;

export type SensorReading = typeof sensorReadings.$inferSelect;
export type NewSensorReading = typeof sensorReadings.$inferInsert;
