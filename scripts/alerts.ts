import { ShipmentManager } from "@/core/shipment";
import { SensorManager } from "@/core/sensor";
import { db } from "@/db/client";
import { events, shipmentConfigs } from "@/db/schema";
import { eq } from "drizzle-orm";

const shipmentManager = new ShipmentManager();
const sensorManager = new SensorManager();

async function main() {
  console.log("=== Testing Alert Functionality ===\n");

  const trackingId = "771298756318";
  const sensorId = "864499064808214";

  // Step 1: Ensure shipment and sensor are set up
  console.log("1. Setting up shipment and sensor...");
  const shipment = await shipmentManager.getTrackingInfo(trackingId);
  console.log(`Shipment status: ${shipment?.currentStatus || "Not found"}`);

  const sensor = await sensorManager.trackSensor(sensorId);
  console.log(`Sensor tracked: ${sensor.id}`);

  await shipmentManager.addSensor(trackingId, sensorId);
  console.log("Sensor linked to shipment");
  console.log();

  // Step 2: Configure alert thresholds
  console.log("2. Configuring alert thresholds...");
  const alertResult = await shipmentManager.createAlert(
    trackingId,
    15, // tempMinC - below 15°C triggers low temp alert
    20, // tempMaxC - above 20°C triggers high temp alert
    35, // humidityMinPercent - below 35% triggers low humidity alert
    50, // humidityMaxPercent - above 50% triggers high humidity alert
  );

  console.log(
    `Alert configuration: ${alertResult.success ? "SUCCESS" : "FAILED"}`,
  );
  console.log(`Message: ${alertResult.message}`);
  console.log();

  // Step 3: Check current configuration
  console.log("3. Current alert configuration:");
  const configs = await db
    .select()
    .from(shipmentConfigs)
    .where(eq(shipmentConfigs.trackingId, trackingId));

  if (configs.length > 0) {
    const config = configs[0];
    console.log(
      `Temperature range: ${config.tempMinC}°C - ${config.tempMaxC}°C`,
    );
    console.log(
      `Humidity range: ${config.humidityMinPercent}% - ${config.humidityMaxPercent}%`,
    );
    console.log(`Alert states:`);
    console.log(`  - High temp triggered: ${config.tempHighTriggered}`);
    console.log(`  - Low temp triggered: ${config.tempLowTriggered}`);
    console.log(`  - High humidity triggered: ${config.humidityHighTriggered}`);
    console.log(`  - Low humidity triggered: ${config.humidityLowTriggered}`);
  }
  console.log();

  // Step 4: Sync sensor data to trigger alerts
  console.log("4. Syncing sensor data to check for alerts...");
  const syncResult = await sensorManager.syncSensors();
  console.log(
    `Sync result: ${syncResult.updated} sensors updated, ${syncResult.errors.length} errors`,
  );
  console.log();

  // Step 5: Check for generated alert events
  console.log("5. Checking generated alert events...");
  const alertEvents = await db
    .select()
    .from(events)
    .where(eq(events.trackingId, trackingId));

  const alertOnlyEvents = alertEvents.filter(
    (event) =>
      event.eventType === "alert_triggered" ||
      event.eventType === "alert_recovered",
  );

  console.log(`Found ${alertOnlyEvents.length} alert events:`);
  for (const event of alertOnlyEvents) {
    console.log(`  - ${event.eventType}: ${event.title}`);
    console.log(`    ${event.description}`);
    console.log(
      `    Occurred: ${new Date(event.occurredAt * 1000).toISOString()}`,
    );
  }
  console.log();

  // Step 6: Show sample recent sensor readings that might trigger alerts
  console.log("6. Recent sensor readings (for context):");
  const sensorReports = await sensorManager.getSensorReports(
    sensorId,
    "2025-01-08T15:46:00Z",
    "2025-01-10T22:46:00Z",
  );

  if (sensorReports.length > 0) {
    console.log("Sample readings that could trigger alerts:");
    sensorReports.slice(0, 5).forEach((report, index) => {
      const tempAlert =
        report.temperatureC !== undefined &&
        (report.temperatureC > 20 || report.temperatureC < 15)
          ? " 🔥"
          : "";
      const humidityAlert =
        report.humidityPercent !== undefined &&
        (report.humidityPercent > 50 || report.humidityPercent < 35)
          ? " 💧"
          : "";

      console.log(
        `  ${index + 1}. ${report.temperatureC}°C, ${report.humidityPercent}%${tempAlert}${humidityAlert} @ ${report.timestamp}`,
      );
    });
  }

  console.log("\n=== Alert functionality test complete ===");
}

main().catch(console.error);
