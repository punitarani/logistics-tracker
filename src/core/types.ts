export interface FedExAddress {
  city: string;
  stateOrProvinceCode: string;
  countryCode: string;
  residential: boolean;
  latitude?: number;
  longitude?: number;
}

export interface FedExScanEvent {
  date: string;
  eventType: string;
  eventDescription: string;
  scanLocation: FedExAddress;
  locationId?: string;
}

export interface FedExTrackResult {
  trackingNumberInfo: { trackingNumber: string; carrierCode?: string };
  shipperInformation?: { address: FedExAddress };
  recipientInformation?: { address: FedExAddress };
  latestStatusDetail?: { code: string; description: string };
  serviceDetail?: { type: string; description: string };
  scanEvents?: FedExScanEvent[];
}

export interface FedExTrackingResponse {
  output: {
    completeTrackResults: Array<{
      trackingNumber: string;
      trackResults: FedExTrackResult[];
    }>;
  };
}

// Use database types as the main interface
export type { NewShipment, Shipment } from "@/db/schema";
