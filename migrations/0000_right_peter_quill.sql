CREATE TABLE `events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tracking_id` text NOT NULL,
	`event_type` text,
	`source` text,
	`status_code` text,
	`title` text,
	`description` text,
	`location` text,
	`latitude` real,
	`longitude` real,
	`occurred_at` integer,
	`created_at` integer,
	FOREIGN KEY (`tracking_id`) REFERENCES `shipment`(`tracking_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `events_tracking_idx` ON `events` (`tracking_id`);--> statement-breakpoint
CREATE INDEX `events_type_idx` ON `events` (`event_type`);--> statement-breakpoint
CREATE INDEX `events_occurred_at_idx` ON `events` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `events_tracking_occurred_at_idx` ON `events` (`tracking_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `events_tracking_event_occurred_at_idx` ON `events` (`tracking_id`,`event_type`,`occurred_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `events_tracking_occurred_source_unique` ON `events` (`tracking_id`,`occurred_at`,`source`);--> statement-breakpoint
CREATE TABLE `sensor` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE INDEX `sensor_updated_at_idx` ON `sensor` (`updated_at`);--> statement-breakpoint
CREATE TABLE `sensor_readings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sensor_id` text NOT NULL,
	`tracking_id` text,
	`report_id` text NOT NULL,
	`raw_data` text,
	`temperature_c` real,
	`humidity_percent` real,
	`latitude` real,
	`longitude` real,
	`battery_percent` integer,
	`pressure` real,
	`signal_quality` integer,
	`device_type` text,
	`captured_at` integer,
	`created_at` integer,
	FOREIGN KEY (`sensor_id`) REFERENCES `sensor`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tracking_id`) REFERENCES `shipment`(`tracking_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sensor_readings_sensor_idx` ON `sensor_readings` (`sensor_id`);--> statement-breakpoint
CREATE INDEX `sensor_readings_tracking_idx` ON `sensor_readings` (`tracking_id`);--> statement-breakpoint
CREATE INDEX `sensor_readings_captured_at_idx` ON `sensor_readings` (`captured_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `sensor_readings_report_unique` ON `sensor_readings` (`report_id`);--> statement-breakpoint
CREATE TABLE `sensor_shipments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sensor_id` text NOT NULL,
	`tracking_id` text NOT NULL,
	FOREIGN KEY (`sensor_id`) REFERENCES `sensor`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tracking_id`) REFERENCES `shipment`(`tracking_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sensor_shipments_sensor_idx` ON `sensor_shipments` (`sensor_id`);--> statement-breakpoint
CREATE INDEX `sensor_shipments_tracking_idx` ON `sensor_shipments` (`tracking_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `sensor_shipments_unique` ON `sensor_shipments` (`sensor_id`,`tracking_id`);--> statement-breakpoint
CREATE TABLE `shipment` (
	`tracking_id` text PRIMARY KEY NOT NULL,
	`origin_address` text,
	`destination_address` text,
	`current_status` text,
	`service_type` text,
	`carrier_code` text,
	`is_delivered` integer,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE INDEX `shipment_updated_at_idx` ON `shipment` (`updated_at`);--> statement-breakpoint
CREATE INDEX `shipment_status_idx` ON `shipment` (`current_status`);--> statement-breakpoint
CREATE INDEX `shipment_delivered_idx` ON `shipment` (`is_delivered`);--> statement-breakpoint
CREATE TABLE `shipment_configs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tracking_id` text NOT NULL,
	`temp_min_c` integer,
	`temp_max_c` integer,
	`humidity_min_percent` integer,
	`humidity_max_percent` integer,
	`temp_high_triggered` integer DEFAULT false,
	`temp_low_triggered` integer DEFAULT false,
	`humidity_high_triggered` integer DEFAULT false,
	`humidity_low_triggered` integer DEFAULT false,
	`created_at` integer,
	`updated_at` integer,
	FOREIGN KEY (`tracking_id`) REFERENCES `shipment`(`tracking_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shipment_configs_tracking_unique` ON `shipment_configs` (`tracking_id`);