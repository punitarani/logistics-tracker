import { SensorManager } from "@/core/sensor";
import { ShipmentManager } from "@/core/shipment";

const sensorManager = new SensorManager();
const shipmentManager = new ShipmentManager();

async function main() {
  console.log("=== Testing SensorManager ===\n");

  const sensorId = "864499064808214";
  const trackingId = "771298756318"; // Use existing tracking ID from shipment tests

  // Test 0: Ensure shipment exists (track it first)
  console.log("0. Ensuring shipment exists...");
  const shipmentInfo = await shipmentManager.getTrackingInfo(trackingId);
  console.log(`Shipment status: ${shipmentInfo?.currentStatus || "Not found"}`);
  console.log();

  // Test 1: Track sensor (fetch data and store in DB)
  console.log("1. Tracking sensor for 864499064808214...");
  const sensor = await sensorManager.trackSensor(sensorId);
  console.log("Sensor data:", sensor);
  console.log("Sensor label:", sensor?.label || "(none)");
  console.log();

  // Test 2: Link sensor to shipment via ShipmentManager.addSensor
  console.log("2. Adding sensor to shipment...");
  const addResult = await shipmentManager.addSensor(trackingId, sensorId);
  console.log(`Result: ${addResult.success ? "SUCCESS" : "FAILED"}`);
  console.log(`Message: ${addResult.message}`);
  console.log();

  // Test 3: Get sensor reports from database
  console.log("3. Getting sensor reports from database...");
  const fromDate = "2025-01-08T15:46:00Z";
  const toDate = "2025-01-10T22:46:00Z";

  const reports = await sensorManager.getSensorReports(
    sensorId,
    fromDate,
    toDate,
  );

  console.log(`Retrieved ${reports.length} sensor reports`);
  if (reports.length > 0) {
    console.log("Sample readings:");
    reports.slice(0, 3).forEach((report, index) => {
      console.log(
        `  ${index + 1}. ${report.temperatureC}°C, ${report.humidityPercent}% @ ${report.timestamp}`,
      );
    });
  }
  console.log();

  // Test 4: Sync all sensors (refresh data from OnAsset)
  console.log("4. Syncing sensors...");
  const syncResult = await sensorManager.syncSensors();
  console.log(
    `Sync result: ${syncResult.updated} updated, ${syncResult.errors.length} errors`,
  );
  if (syncResult.errors.length > 0) {
    console.log("Errors:", syncResult.errors);
  }
}

main().catch(console.error);
