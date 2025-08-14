import { ShipmentManager } from "@/core/shipment";

const shipment = new ShipmentManager();

async function main() {
  const data = await shipment.getTrackingInfo("771298756318");
  console.dir(data, { depth: null });
}

main();
