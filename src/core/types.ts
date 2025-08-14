// FedEx API Response Types

export interface FedExAddress {
  streetLines?: string[];
  city: string;
  stateOrProvinceCode: string;
  postalCode?: string;
  countryCode: string;
  countryName?: string;
  residential: boolean;
}

export interface FedExContactAndAddress {
  address: FedExAddress;
}

export interface FedExLocation {
  locationContactAndAddress?: FedExContactAndAddress;
  locationId?: string;
  locationType?: string;
}

export interface FedExTrackingNumberInfo {
  trackingNumber: string;
  trackingNumberUniqueId?: string;
  carrierCode?: string;
}

export interface FedExAdditionalTrackingInfo {
  nickname?: string;
  hasAssociatedShipments: boolean;
}

export interface FedExShipperInformation {
  address: FedExAddress;
}

export interface FedExRecipientInformation {
  address: FedExAddress;
}

export interface FedExLatestStatusDetail {
  code: string;
  derivedCode?: string;
  statusByLocale?: string;
  description: string;
  scanLocation?: {
    residential: boolean;
  };
}

export interface FedExDateAndTime {
  type: "ACTUAL_PICKUP" | "ACTUAL_DELIVERY" | "SHIP" | "ESTIMATED_DELIVERY" | string;
  dateTime: string;
}

export interface FedExSpecialHandling {
  type: string;
  description: string;
  paymentType: string;
}

export interface FedExPackageDetails {
  packagingDescription: {
    type: string;
  };
}

export interface FedExShipmentDetails {
  possessionStatus: boolean;
}

export interface FedExScanEvent {
  date: string;
  eventType: string;
  eventDescription: string;
  exceptionCode?: string;
  exceptionDescription?: string;
  scanLocation: FedExAddress;
  locationId?: string;
  locationType?: string;
  derivedStatusCode?: string;
  derivedStatus?: string;
}

export interface FedExDeliveryOptionEligibility {
  option: string;
  eligibility: "ELIGIBLE" | "INELIGIBLE";
}

export interface FedExDeliveryDetails {
  actualDeliveryAddress?: FedExAddress;
  deliveryAttempts?: string;
  deliveryOptionEligibilityDetails?: FedExDeliveryOptionEligibility[];
}

export interface FedExServiceDetail {
  type: string;
  description: string;
  shortDescription?: string;
}

export interface FedExTimeWindow {
  window: Record<string, any>;
}

export interface FedExTrackResult {
  trackingNumberInfo: FedExTrackingNumberInfo;
  additionalTrackingInfo?: FedExAdditionalTrackingInfo;
  shipperInformation?: FedExShipperInformation;
  recipientInformation?: FedExRecipientInformation;
  latestStatusDetail?: FedExLatestStatusDetail;
  dateAndTimes?: FedExDateAndTime[];
  availableImages?: any[];
  specialHandlings?: FedExSpecialHandling[];
  packageDetails?: FedExPackageDetails;
  shipmentDetails?: FedExShipmentDetails;
  scanEvents?: FedExScanEvent[];
  availableNotifications?: any[];
  deliveryDetails?: FedExDeliveryDetails;
  originLocation?: FedExLocation;
  destinationLocation?: FedExLocation;
  serviceDetail?: FedExServiceDetail;
  standardTransitTimeWindow?: FedExTimeWindow;
  estimatedDeliveryTimeWindow?: FedExTimeWindow;
  goodsClassificationCode?: string;
  returnDetail?: Record<string, any>;
}

export interface FedExCompleteTrackResult {
  trackingNumber: string;
  trackResults: FedExTrackResult[];
}

export interface FedExTrackingResponse {
  transactionId: string;
  output: {
    completeTrackResults: FedExCompleteTrackResult[];
  };
}

export interface ShipmentEvent {
  date: string;
  eventType: string;
  description: string;
  location: string;
  locationCode?: string;
  derivedStatus?: string;
}

export interface ShipmentInfo {
  trackingNumber: string;
  status: string;
  statusDescription: string;
  origin: {
    city: string;
    state: string;
    country: string;
  };
  destination: {
    city: string;
    state: string;
    country: string;
  };
  service: {
    type: string;
    description: string;
  };
  dates: {
    shipped?: string;
    actualPickup?: string;
    actualDelivery?: string;
    estimatedDelivery?: string;
  };
  events: ShipmentEvent[];
  isDelivered: boolean;
  carrierCode?: string;
}