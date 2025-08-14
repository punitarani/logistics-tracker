import { ShipmentManager } from "@/core/shipment";

const shipmentManager = new ShipmentManager();

async function main() {
  console.log("=== Testing ShipmentManager ===\n");

  // Test 1: Get single tracking info (will fetch from FedEx and store in DB)
  console.log("1. Getting tracking info for 771298756318...");
  const shipment = await shipmentManager.getTrackingInfo("771298756318");
  console.log("Shipment data:", shipment);
  console.log("Origin address JSON:", shipment?.originAddress);
  console.log("Destination address JSON:", shipment?.destinationAddress);
  console.log();

  // Test 2: Track multiple shipments
  console.log("2. Tracking multiple shipments...");
  const shipments = await shipmentManager.trackShipments(["771298756318"]);
  console.log(`Tracked ${shipments.length} shipments`);
  console.log();

  // Test 3: Get all tracked shipments from database
  console.log("3. Getting all tracked shipments from database...");
  const allShipments = await shipmentManager.getTrackedShipments();
  console.log(`Found ${allShipments.length} shipments in database:`);
  allShipments.forEach((s) => {
    console.log(
      `- ${s.trackingId}: ${s.currentStatus} (${s.isDelivered ? "Delivered" : "In Transit"})`,
    );
  });
  console.log();

  // Test 4: Sync shipments (refresh data from FedEx)
  console.log("4. Syncing shipments...");
  const syncResult = await shipmentManager.syncShipments();
  console.log(
    `Sync result: ${syncResult.updated} updated, ${syncResult.errors.length} errors`,
  );
  if (syncResult.errors.length > 0) {
    console.log("Errors:", syncResult.errors);
  }
}

main().catch(console.error);
