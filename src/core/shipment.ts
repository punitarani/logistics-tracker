import { FEDEX_CLIENT_ID, FEDEX_CLIENT_SECRET } from "@/env";
import type { 
  FedExTrackingResponse, 
  ShipmentInfo, 
  ShipmentEvent 
} from "./types";

interface FedExToken {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

export class ShipmentManager {
  private server = "https://apis.fedex.com";
  private trackingEndpoint = `${this.server}/track/v1/trackingnumbers`;
  private tokenEndpoint = `${this.server}/oauth/token`;

  private cachedToken: FedExToken | null = null;
  private tokenExpiresAt: number = 0;

  private async getAccessToken(): Promise<string> {
    // Check if we have a cached token that's still valid (with 5 minute buffer)
    const now = Date.now() / 1000;
    if (this.cachedToken && now < this.tokenExpiresAt - 300) {
      return this.cachedToken.access_token;
    }

    // Get a new token
    const formData = new URLSearchParams();
    formData.append("grant_type", "client_credentials");
    formData.append("client_id", FEDEX_CLIENT_ID);
    formData.append("client_secret", FEDEX_CLIENT_SECRET);

    const response = await fetch(this.tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `FedEx OAuth failed: ${response.status} ${response.statusText} - ${text}`,
      );
    }

    const token: FedExToken = await response.json();

    // Cache the token with expiration time
    this.cachedToken = token;
    this.tokenExpiresAt = now + token.expires_in;

    return token.access_token;
  }

  async getTrackingInfo(trackingNumber: string): Promise<ShipmentInfo> {
    const accessToken = await this.getAccessToken();

    const response = await fetch(this.trackingEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        trackingInfo: [
          {
            trackingNumberInfo: {
              trackingNumber,
            },
          },
        ],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `FedEx tracking request failed: ${response.status} ${response.statusText} - ${text}`,
      );
    }

    const data: FedExTrackingResponse = await response.json();
    return this.transformToShipmentInfo(data, trackingNumber);
  }

  private transformToShipmentInfo(response: FedExTrackingResponse, trackingNumber: string): ShipmentInfo {
    const completeResult = response.output.completeTrackResults[0];
    const trackResult = completeResult?.trackResults[0];

    if (!trackResult) {
      throw new Error(`No tracking information found for ${trackingNumber}`);
    }

    // Transform scan events
    const events: ShipmentEvent[] = trackResult.scanEvents?.map(event => ({
      date: event.date,
      eventType: event.eventType,
      description: event.eventDescription,
      location: `${event.scanLocation.city}, ${event.scanLocation.stateOrProvinceCode}`,
      locationCode: event.locationId,
      derivedStatus: event.derivedStatus,
    })) || [];

    // Extract dates
    const dates: ShipmentInfo['dates'] = {};
    trackResult.dateAndTimes?.forEach(dateTime => {
      switch (dateTime.type) {
        case "SHIP":
          dates.shipped = dateTime.dateTime;
          break;
        case "ACTUAL_PICKUP":
          dates.actualPickup = dateTime.dateTime;
          break;
        case "ACTUAL_DELIVERY":
          dates.actualDelivery = dateTime.dateTime;
          break;
        case "ESTIMATED_DELIVERY":
          dates.estimatedDelivery = dateTime.dateTime;
          break;
      }
    });

    const isDelivered = trackResult.latestStatusDetail?.code === "DL" || 
                       trackResult.latestStatusDetail?.derivedCode === "DL";

    return {
      trackingNumber: trackResult.trackingNumberInfo.trackingNumber,
      status: trackResult.latestStatusDetail?.code || "UNKNOWN",
      statusDescription: trackResult.latestStatusDetail?.description || "Unknown status",
      origin: {
        city: trackResult.originLocation?.locationContactAndAddress?.address.city || 
              trackResult.shipperInformation?.address.city || "Unknown",
        state: trackResult.originLocation?.locationContactAndAddress?.address.stateOrProvinceCode || 
               trackResult.shipperInformation?.address.stateOrProvinceCode || "Unknown",
        country: trackResult.originLocation?.locationContactAndAddress?.address.countryCode || 
                 trackResult.shipperInformation?.address.countryCode || "Unknown",
      },
      destination: {
        city: trackResult.destinationLocation?.locationContactAndAddress?.address.city || 
              trackResult.recipientInformation?.address.city || "Unknown",
        state: trackResult.destinationLocation?.locationContactAndAddress?.address.stateOrProvinceCode || 
               trackResult.recipientInformation?.address.stateOrProvinceCode || "Unknown",
        country: trackResult.destinationLocation?.locationContactAndAddress?.address.countryCode || 
                 trackResult.recipientInformation?.address.countryCode || "Unknown",
      },
      service: {
        type: trackResult.serviceDetail?.type || "UNKNOWN",
        description: trackResult.serviceDetail?.description || "Unknown service",
      },
      dates,
      events,
      isDelivered,
      carrierCode: trackResult.trackingNumberInfo.carrierCode,
    };
  }
}
