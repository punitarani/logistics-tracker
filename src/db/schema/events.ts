import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { shipment } from "./shipments";

export const eventTypes = [
  "tracking",
  "excursion",
  "alert_triggered",
  "alert_recovered",
] as const;
export const eventSources = ["fedex", "sensor", "system"] as const;

export const events = sqliteTable(
  "events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    trackingId: text("tracking_id")
      .notNull()
      .references(() => shipment.trackingId),
    eventType: text("event_type").$type<(typeof eventTypes)[number]>(),
    source: text("source").$type<(typeof eventSources)[number]>(),
    statusCode: text("status_code"),
    title: text("title"),
    description: text("description"),
    location: text("location"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    occurredAt: integer("occurred_at"),
    createdAt: integer("created_at"),
  },
  (table) => [
    index("events_tracking_idx").on(table.trackingId),
    index("events_type_idx").on(table.eventType),
    index("events_occurred_at_idx").on(table.occurredAt),
    index("events_tracking_occurred_at_idx").on(
      table.trackingId,
      table.occurredAt,
    ),
    index("events_tracking_event_occurred_at_idx").on(
      table.trackingId,
      table.eventType,
      table.occurredAt,
    ),
    uniqueIndex("events_tracking_occurred_source_unique").on(
      table.trackingId,
      table.occurredAt,
      table.source,
    ),
  ],
);

export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
