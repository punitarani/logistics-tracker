import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import type { NewSensorReading, Sensor } from "@/db/schema";
import { sensor, sensorReadings, sensorShipments } from "@/db/schema";
import { ONASSET_BEARER_TOKEN } from "@/env";

// OnAsset API response type
interface OnAssetReport {
  alarms: unknown[];
  accountId: string | null;
  batteryPercent: number;
  communicationType: string;
  deviceName: string;
  humidity: number;
  imei: string;
  isButtonPushed: boolean;
  isChargerPluggedIn: boolean;
  isMotionDetected: boolean;
  isShockExceeded: boolean;
  isStoreAndForward: boolean;
  isVibrationDetected: boolean | null;
  latitude: number;
  light: number;
  locationMethod: string;
  longitude: number;
  messageRefNumber: number;
  pressure: number;
  reportId: string;
  reportInterval: number;
  severity: string;
  shockMagnitude: number | null;
  shockX: number | null;
  shockY: number | null;
  shockZ: number | null;
  signalQuality: number;
  temperatureC: number;
  temperatureF: number;
  temperatureProbeC: number | null;
  temperatureProbeF: number | null;
  timeOfReport: string;
  timeOfReceipt: string;
  countOfSightings: number;
  friendlyName: string;
  deviceType: string;
  temperatureProbe1C: number | null;
  temperatureProbe1F: number | null;
  temperatureProbe2C: number | null;
  temperatureProbe2F: number | null;
  extSwitch: number | null;
  tiltX: number;
  tiltY: number;
  tiltZ: number;
}

export interface SensorData {
  timestamp: string;
  temperatureC?: number;
  humidityPercent?: number;
  latitude?: number;
  longitude?: number;
}

export class SensorManager {
  private server: string;
  private bearerToken: string;

  constructor() {
    this.server = "https://oainsightapi.onasset.com/rest/2";
    this.bearerToken = ONASSET_BEARER_TOKEN;
  }

  async trackSensor(sensorId: string): Promise<Sensor> {
    // Ensure sensor exists in database
    await this.ensureSensorExists(sensorId);

    // Fetch recent data (last 48 hours) and store
    const toDate = new Date();
    const fromDate = new Date(toDate.getTime() - 48 * 60 * 60 * 1000);
    const reports = await this.fetchFromOnAsset(sensorId, fromDate, toDate);
    await this.storeOnAssetData(reports, sensorId);

    const dbSensor = await db
      .select()
      .from(sensor)
      .where(eq(sensor.id, sensorId))
      .limit(1);

    return dbSensor[0];
  }

  async linkSensorToShipment(
    sensorId: string,
    trackingId: string,
  ): Promise<void> {
    const _now = Math.floor(Date.now() / 1000);

    // Ensure sensor exists
    await this.ensureSensorExists(sensorId);

    // Create the link (idempotent)
    await db
      .insert(sensorShipments)
      .values({
        sensorId,
        trackingId,
      })
      .onConflictDoNothing();
  }

  async syncSensors(): Promise<{ updated: number; errors: string[] }> {
    const dbSensors = await db.select().from(sensor);
    let updated = 0;
    const errors: string[] = [];

    const toDate = new Date();
    const fromDate = new Date(toDate.getTime() - 24 * 60 * 60 * 1000); // Last 24 hours

    for (const dbSensor of dbSensors) {
      try {
        const reports = await this.fetchFromOnAsset(
          dbSensor.id,
          fromDate,
          toDate,
        );
        await this.storeOnAssetData(reports, dbSensor.id);
        updated++;
      } catch (error) {
        const errorMsg = `Failed to sync sensor ${dbSensor.id}: ${error instanceof Error ? error.message : "Unknown error"}`;
        console.error(errorMsg);
        errors.push(errorMsg);
      }
    }

    return { updated, errors };
  }

  async getSensorReports(
    sensorId: string,
    from: string,
    to: string,
  ): Promise<SensorData[]> {
    // For backwards compatibility, try database first
    const dbReadings = await db
      .select()
      .from(sensorReadings)
      .where(eq(sensorReadings.sensorId, sensorId));

    if (dbReadings.length > 0) {
      return dbReadings.map((reading) => ({
        timestamp: new Date(
          (reading.capturedAt ?? Date.now()) * 1000,
        ).toISOString(),
        temperatureC: reading.temperatureC || undefined,
        humidityPercent: reading.humidityPercent || undefined,
        latitude: reading.latitude || undefined,
        longitude: reading.longitude || undefined,
      }));
    }

    // Fallback to API call
    const url = `${this.server}/sentry500s/${sensorId}/reports?from=${from}&to=${to}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${this.bearerToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `ONASSET API request failed: ${response.status} ${response.statusText} - ${text}`,
      );
    }

    const data = await response.json();
    return this.transformSensorData(data);
  }

  private async fetchFromOnAsset(
    sensorId: string,
    fromDate: Date,
    toDate: Date,
  ): Promise<OnAssetReport[]> {
    const from = fromDate.toISOString();
    const to = toDate.toISOString();
    const url = `${this.server}/sentry500s/${sensorId}/reports?from=${from}&to=${to}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${this.bearerToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `OnAsset API request failed: ${response.status} ${response.statusText} - ${text}`,
      );
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [];
  }

  private async ensureSensorExists(sensorId: string): Promise<void> {
    const now = Math.floor(Date.now() / 1000);

    await db
      .insert(sensor)
      .values({
        id: sensorId,
        label: null, // Will be updated when we have friendly name data
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: sensor.id,
        set: {
          updatedAt: now,
        },
      });
  }

  private async storeOnAssetData(
    reports: OnAssetReport[],
    sensorId: string,
  ): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    const linkedTrackingIds = new Set<string>();

    for (const report of reports) {
      // Get associated tracking ID if sensor is linked to a shipment
      const sensorShipment = await db
        .select()
        .from(sensorShipments)
        .where(eq(sensorShipments.sensorId, sensorId))
        .limit(1);

      const trackingId = sensorShipment[0]?.trackingId || null;

      const readingData: NewSensorReading = {
        sensorId,
        trackingId,
        reportId: report.reportId,
        rawData: report, // Store complete API response as JSON
        temperatureC: report.temperatureC,
        humidityPercent: report.humidity,
        latitude: report.latitude,
        longitude: report.longitude,
        batteryPercent: report.batteryPercent,
        pressure: report.pressure,
        signalQuality: report.signalQuality,
        deviceType: report.deviceType,
        capturedAt: Math.floor(new Date(report.timeOfReport).getTime() / 1000),
        createdAt: now,
      };

      try {
        await db
          .insert(sensorReadings)
          .values(readingData)
          .onConflictDoUpdate({
            target: sensorReadings.reportId,
            set: {
              trackingId: readingData.trackingId,
              rawData: readingData.rawData,
              temperatureC: readingData.temperatureC,
              humidityPercent: readingData.humidityPercent,
              latitude: readingData.latitude,
              longitude: readingData.longitude,
              batteryPercent: readingData.batteryPercent,
              pressure: readingData.pressure,
              signalQuality: readingData.signalQuality,
              deviceType: readingData.deviceType,
            },
          });
        // Track shipments that have new data for alert checking
        if (trackingId) {
          linkedTrackingIds.add(trackingId);
        }
      } catch (error) {
        // Log error but continue processing other readings
        console.error(`Failed to store reading ${report.reportId}:`, error);
      }
    }

    // Trigger alert checks for any shipments that received new sensor data
    for (const trackingId of linkedTrackingIds) {
      try {
        // Import ShipmentManager dynamically to avoid circular dependency
        const { ShipmentManager } = await import("./shipment");
        const shipmentManager = new ShipmentManager();
        await shipmentManager.checkAndTriggerAlerts(trackingId);
      } catch (error) {
        console.error(
          `Failed to check alerts for shipment ${trackingId}:`,
          error,
        );
      }
    }

    // Update sensor label if we have friendly name
    const latestReport = reports[reports.length - 1];
    if (latestReport?.friendlyName) {
      await db
        .update(sensor)
        .set({
          label: latestReport.friendlyName,
          updatedAt: now,
        })
        .where(eq(sensor.id, sensorId));
    }
  }

  private transformSensorData(rawData: unknown): SensorData[] {
    // Legacy method for backwards compatibility
    if (Array.isArray(rawData)) {
      return rawData.map((item) => ({
        timestamp: item.timeOfReport || item.timestamp || item.capturedAt,
        temperatureC: item.temperatureC || item.temperature,
        humidityPercent: item.humidity || item.humidityPercent,
        latitude: item.latitude,
        longitude: item.longitude,
      }));
    }

    return [];
  }

  async getSensorReportsForDateRange(
    sensorId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<SensorData[]> {
    const from = startDate.toISOString();
    const to = endDate.toISOString();
    return this.getSensorReports(sensorId, from, to);
  }
}
