import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db/client";
import type {
  NewEvent,
  NewShipment,
  Shipment,
  ShipmentConfig,
} from "@/db/schema";
import { events, sensorReadings, shipment, shipmentConfigs } from "@/db/schema";
import { FEDEX_CLIENT_ID, FEDEX_CLIENT_SECRET } from "@/env";
import { SensorManager } from "./sensor";
import type { FedExTrackingResponse } from "./types";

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
  private sensorManager = new SensorManager();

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

  async getTrackingInfo(trackingNumber: string): Promise<Shipment | null> {
    // Try to get from database first
    const dbShipment = await db
      .select()
      .from(shipment)
      .where(eq(shipment.trackingId, trackingNumber))
      .limit(1);

    if (dbShipment.length > 0) {
      return dbShipment[0];
    }

    // If not in DB, fetch from API and store
    const fedexData = await this.fetchFromFedEx(trackingNumber);
    await this.storeFedExData(fedexData, trackingNumber);

    // Return from database after storing
    return this.getTrackingInfo(trackingNumber);
  }

  private async fetchFromFedEx(
    trackingNumber: string,
  ): Promise<FedExTrackingResponse> {
    const accessToken = await this.getAccessToken();

    const response = await fetch(this.trackingEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        includeDetailedScans: true,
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

    return response.json();
  }

  async trackShipments(trackingNumbers: string[]): Promise<Shipment[]> {
    const results: Shipment[] = [];

    for (const trackingNumber of trackingNumbers) {
      try {
        // Fetch from FedEx and store in DB
        const fedexData = await this.fetchFromFedEx(trackingNumber);
        await this.storeFedExData(fedexData, trackingNumber);

        // Get the standardized result from DB
        const shipmentInfo = await this.getTrackingInfo(trackingNumber);
        if (shipmentInfo) results.push(shipmentInfo);
      } catch (error) {
        console.error(`Failed to track shipment ${trackingNumber}:`, error);
      }
    }

    return results;
  }

  async getTrackedShipments(): Promise<Shipment[]> {
    return db.select().from(shipment);
  }

  async syncShipments(): Promise<{ updated: number; errors: string[] }> {
    const dbShipments = await db.select().from(shipment);
    let updated = 0;
    const errors: string[] = [];

    for (const dbShipment of dbShipments) {
      try {
        // Fetch fresh data from FedEx
        const fedexData = await this.fetchFromFedEx(dbShipment.trackingId);
        await this.storeFedExData(fedexData, dbShipment.trackingId);
        updated++;
      } catch (error) {
        const errorMsg = `Failed to sync ${dbShipment.trackingId}: ${error instanceof Error ? error.message : "Unknown error"}`;
        console.error(errorMsg);
        errors.push(errorMsg);
      }
    }

    return { updated, errors };
  }

  async addSensor(
    trackingId: string,
    sensorId: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Ensure shipment exists in database
      const shipmentExists = await db
        .select()
        .from(shipment)
        .where(eq(shipment.trackingId, trackingId))
        .limit(1);

      if (shipmentExists.length === 0) {
        return {
          success: false,
          message: `Shipment ${trackingId} not found. Track the shipment first.`,
        };
      }

      // Track the sensor (ensures it exists and has recent data)
      await this.sensorManager.trackSensor(sensorId);

      // Link sensor to shipment
      await this.sensorManager.linkSensorToShipment(sensorId, trackingId);

      return {
        success: true,
        message: `Successfully linked sensor ${sensorId} to shipment ${trackingId}`,
      };
    } catch (error) {
      const errorMsg = `Failed to add sensor ${sensorId} to shipment ${trackingId}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`;
      console.error(errorMsg);
      return {
        success: false,
        message: errorMsg,
      };
    }
  }

  async createAlert(
    trackingId: string,
    tempMinC?: number,
    tempMaxC?: number,
    humidityMinPercent?: number,
    humidityMaxPercent?: number,
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Verify shipment exists
      const shipmentExists = await db
        .select()
        .from(shipment)
        .where(eq(shipment.trackingId, trackingId))
        .limit(1);

      if (shipmentExists.length === 0) {
        return {
          success: false,
          message: `Shipment ${trackingId} not found. Track the shipment first.`,
        };
      }

      const now = Math.floor(Date.now() / 1000);

      // Create or update shipment config with alert thresholds
      await db
        .insert(shipmentConfigs)
        .values({
          trackingId,
          tempMinC,
          tempMaxC,
          humidityMinPercent,
          humidityMaxPercent,
          // Reset all alert states when configuring
          tempHighTriggered: false,
          tempLowTriggered: false,
          humidityHighTriggered: false,
          humidityLowTriggered: false,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: shipmentConfigs.trackingId,
          set: {
            tempMinC,
            tempMaxC,
            humidityMinPercent,
            humidityMaxPercent,
            // Reset alert states when reconfiguring
            tempHighTriggered: false,
            tempLowTriggered: false,
            humidityHighTriggered: false,
            humidityLowTriggered: false,
            updatedAt: now,
          },
        });

      // Check existing sensor data for immediate alerts
      await this.checkAndTriggerAlerts(trackingId);

      return {
        success: true,
        message: `Alert thresholds configured successfully`,
      };
    } catch (error) {
      const errorMsg = `Failed to create alert: ${
        error instanceof Error ? error.message : "Unknown error"
      }`;
      console.error(errorMsg);
      return {
        success: false,
        message: errorMsg,
      };
    }
  }

  async checkAndTriggerAlerts(trackingId: string): Promise<void> {
    // Get shipment config with alert thresholds
    const config = await db
      .select()
      .from(shipmentConfigs)
      .where(eq(shipmentConfigs.trackingId, trackingId))
      .limit(1);

    if (config.length === 0) return;

    const shipmentConfig = config[0];

    // Get recent sensor reading (most recent one)
    const recentReading = await db
      .select()
      .from(sensorReadings)
      .where(
        and(
          eq(sensorReadings.trackingId, trackingId),
          gt(sensorReadings.capturedAt, shipmentConfig.updatedAt), // Only check readings after config was last updated
        ),
      )
      .orderBy(sensorReadings.capturedAt)
      .limit(1);

    if (recentReading.length === 0) return;

    const reading = recentReading[0];
    await this.processAlertsForReading(shipmentConfig, reading);
  }

  private async processAlertsForReading(
    config: ShipmentConfig,
    reading: {
      temperatureC: number | null;
      humidityPercent: number | null;
      capturedAt: number | null;
    },
  ): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    const updates: Partial<ShipmentConfig> = { updatedAt: now };

    // Early return if capturedAt is null
    if (reading.capturedAt === null) return;

    const capturedAt = reading.capturedAt;

    // Check temperature high
    if (config.tempMaxC !== null && reading.temperatureC !== null) {
      if (reading.temperatureC > config.tempMaxC && !config.tempHighTriggered) {
        await this.createAlertEvent(
          config.trackingId,
          "alert_triggered",
          "High Temperature",
          `Temperature exceeded ${config.tempMaxC}°C. Current: ${reading.temperatureC}°C`,
          capturedAt,
        );
        updates.tempHighTriggered = true;
      } else if (
        reading.temperatureC <= config.tempMaxC &&
        config.tempHighTriggered
      ) {
        await this.createAlertEvent(
          config.trackingId,
          "alert_recovered",
          "High Temperature Recovered",
          `Temperature returned to normal range. Current: ${reading.temperatureC}°C`,
          capturedAt,
        );
        updates.tempHighTriggered = false;
      }
    }

    // Check temperature low
    if (config.tempMinC !== null && reading.temperatureC !== null) {
      if (reading.temperatureC < config.tempMinC && !config.tempLowTriggered) {
        await this.createAlertEvent(
          config.trackingId,
          "alert_triggered",
          "Low Temperature",
          `Temperature fell below ${config.tempMinC}°C. Current: ${reading.temperatureC}°C`,
          capturedAt,
        );
        updates.tempLowTriggered = true;
      } else if (
        reading.temperatureC >= config.tempMinC &&
        config.tempLowTriggered
      ) {
        await this.createAlertEvent(
          config.trackingId,
          "alert_recovered",
          "Low Temperature Recovered",
          `Temperature returned to normal range. Current: ${reading.temperatureC}°C`,
          capturedAt,
        );
        updates.tempLowTriggered = false;
      }
    }

    // Check humidity high
    if (
      config.humidityMaxPercent !== null &&
      reading.humidityPercent !== null
    ) {
      if (
        reading.humidityPercent > config.humidityMaxPercent &&
        !config.humidityHighTriggered
      ) {
        await this.createAlertEvent(
          config.trackingId,
          "alert_triggered",
          "High Humidity",
          `Humidity exceeded ${config.humidityMaxPercent}%. Current: ${reading.humidityPercent}%`,
          capturedAt,
        );
        updates.humidityHighTriggered = true;
      } else if (
        reading.humidityPercent <= config.humidityMaxPercent &&
        config.humidityHighTriggered
      ) {
        await this.createAlertEvent(
          config.trackingId,
          "alert_recovered",
          "High Humidity Recovered",
          `Humidity returned to normal range. Current: ${reading.humidityPercent}%`,
          capturedAt,
        );
        updates.humidityHighTriggered = false;
      }
    }

    // Check humidity low
    if (
      config.humidityMinPercent !== null &&
      reading.humidityPercent !== null
    ) {
      if (
        reading.humidityPercent < config.humidityMinPercent &&
        !config.humidityLowTriggered
      ) {
        await this.createAlertEvent(
          config.trackingId,
          "alert_triggered",
          "Low Humidity",
          `Humidity fell below ${config.humidityMinPercent}%. Current: ${reading.humidityPercent}%`,
          capturedAt,
        );
        updates.humidityLowTriggered = true;
      } else if (
        reading.humidityPercent >= config.humidityMinPercent &&
        config.humidityLowTriggered
      ) {
        await this.createAlertEvent(
          config.trackingId,
          "alert_recovered",
          "Low Humidity Recovered",
          `Humidity returned to normal range. Current: ${reading.humidityPercent}%`,
          capturedAt,
        );
        updates.humidityLowTriggered = false;
      }
    }

    // Update config with new alert states if any changed
    if (Object.keys(updates).length > 1) {
      // More than just updatedAt
      await db
        .update(shipmentConfigs)
        .set(updates)
        .where(eq(shipmentConfigs.id, config.id));
    }
  }

  private async createAlertEvent(
    trackingId: string,
    eventType: "alert_triggered" | "alert_recovered",
    title: string,
    description: string,
    occurredAt: number,
  ): Promise<void> {
    const now = Math.floor(Date.now() / 1000);

    const eventData: NewEvent = {
      trackingId,
      eventType,
      source: "system",
      statusCode: eventType,
      title,
      description,
      occurredAt,
      createdAt: now,
    };

    await db
      .insert(events)
      .values(eventData)
      .onConflictDoUpdate({
        target: [events.trackingId, events.occurredAt, events.source],
        set: {
          statusCode: eventData.statusCode,
          title: eventData.title,
          description: eventData.description,
        },
      });
  }

  private async storeFedExData(
    fedexData: FedExTrackingResponse,
    trackingNumber: string,
  ): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    const trackResult =
      fedexData.output.completeTrackResults[0]?.trackResults[0];

    if (!trackResult) return;

    // Store shipment - minimal transformation, store JSON addresses directly
    const shipmentData: NewShipment = {
      trackingId: trackingNumber,
      originAddress: trackResult.shipperInformation?.address || null,
      destinationAddress: trackResult.recipientInformation?.address || null,
      currentStatus: trackResult.latestStatusDetail?.description || "Unknown",
      serviceType: trackResult.serviceDetail?.type || null,
      carrierCode: trackResult.trackingNumberInfo.carrierCode || "FDXE",
      isDelivered: trackResult.latestStatusDetail?.code === "DL",
      createdAt: now,
      updatedAt: now,
    };

    await db
      .insert(shipment)
      .values(shipmentData)
      .onConflictDoUpdate({
        target: shipment.trackingId,
        set: {
          currentStatus: shipmentData.currentStatus,
          serviceType: shipmentData.serviceType,
          isDelivered: shipmentData.isDelivered,
          updatedAt: now,
        },
      });

    // Store events
    for (const scanEvent of trackResult.scanEvents || []) {
      const eventData: NewEvent = {
        trackingId: trackingNumber,
        eventType: "tracking",
        source: "fedex",
        statusCode: scanEvent.eventType,
        title: scanEvent.eventDescription,
        description: scanEvent.eventDescription,
        location: `${scanEvent.scanLocation.city}, ${scanEvent.scanLocation.stateOrProvinceCode}`,
        latitude: scanEvent.scanLocation.latitude || null,
        longitude: scanEvent.scanLocation.longitude || null,
        occurredAt: Math.floor(new Date(scanEvent.date).getTime() / 1000),
        createdAt: now,
      };

      await db
        .insert(events)
        .values(eventData)
        .onConflictDoUpdate({
          target: [events.trackingId, events.occurredAt, events.source],
          set: {
            statusCode: eventData.statusCode,
            title: eventData.title,
            description: eventData.description,
            location: eventData.location,
            latitude: eventData.latitude,
            longitude: eventData.longitude,
          },
        });
    }
  }
}
