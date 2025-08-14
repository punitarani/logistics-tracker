import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { SensorManager } from "@/core/sensor";
import { ShipmentManager } from "@/core/shipment";
import { db } from "@/db/client";
import { events, sensor, sensorReadings } from "@/db/schema";

const app = new Hono();
const shipmentManager = new ShipmentManager();
const sensorManager = new SensorManager();

app.use("*", cors());
app.use("*", logger());

app.get("/", (c) => {
  return c.text("Logistics Tracker API");
});

// Main endpoint: Get complete shipment data
app.get("/api/shipments/:trackingId", async (c) => {
  try {
    const trackingId = c.req.param("trackingId");

    // Get shipment info
    const shipmentInfo = await shipmentManager.getTrackingInfo(trackingId);
    if (!shipmentInfo) {
      return c.json({ error: "Shipment not found" }, 404);
    }

    // Get all events for this shipment (ordered by occurrence time)
    const shipmentEvents = await db
      .select()
      .from(events)
      .where(eq(events.trackingId, trackingId))
      .orderBy(desc(events.occurredAt));

    // Get sensor readings if any sensors are linked
    const readings = await db
      .select({
        id: sensorReadings.id,
        sensorId: sensorReadings.sensorId,
        temperatureC: sensorReadings.temperatureC,
        humidityPercent: sensorReadings.humidityPercent,
        latitude: sensorReadings.latitude,
        longitude: sensorReadings.longitude,
        batteryPercent: sensorReadings.batteryPercent,
        capturedAt: sensorReadings.capturedAt,
        sensorLabel: sensor.label,
      })
      .from(sensorReadings)
      .leftJoin(sensor, eq(sensorReadings.sensorId, sensor.id))
      .where(eq(sensorReadings.trackingId, trackingId))
      .orderBy(desc(sensorReadings.capturedAt));

    return c.json({
      shipment: shipmentInfo,
      events: shipmentEvents,
      sensorReadings: readings,
    });
  } catch (error) {
    console.error("Error fetching shipment:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Track a new shipment
app.post("/api/shipments/:trackingId/track", async (c) => {
  try {
    const trackingId = c.req.param("trackingId");
    const shipmentInfo = await shipmentManager.getTrackingInfo(trackingId);

    if (!shipmentInfo) {
      return c.json({ error: "Failed to track shipment" }, 400);
    }

    return c.json({ success: true, shipment: shipmentInfo });
  } catch (error) {
    console.error("Error tracking shipment:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get all tracked shipments
app.get("/api/shipments", async (c) => {
  try {
    const shipments = await shipmentManager.getTrackedShipments();
    return c.json({ shipments });
  } catch (error) {
    console.error("Error fetching shipments:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Add sensor to shipment
app.post("/api/shipments/:trackingId/sensors/:sensorId", async (c) => {
  try {
    const trackingId = c.req.param("trackingId");
    const sensorId = c.req.param("sensorId");

    const result = await shipmentManager.addSensor(trackingId, sensorId);

    if (!result.success) {
      return c.json({ error: result.message }, 400);
    }

    return c.json({ success: true, message: result.message });
  } catch (error) {
    console.error("Error adding sensor:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get sensor data for a specific date range
app.get("/api/sensors/:sensorId/reports", async (c) => {
  try {
    const sensorId = c.req.param("sensorId");
    const from =
      c.req.query("from") ||
      new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const to = c.req.query("to") || new Date().toISOString();

    const reports = await sensorManager.getSensorReports(sensorId, from, to);
    return c.json({ reports });
  } catch (error) {
    console.error("Error fetching sensor reports:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Track a sensor (ensures it exists and fetches recent data)
app.post("/api/sensors/:sensorId/track", async (c) => {
  try {
    const sensorId = c.req.param("sensorId");
    const sensorInfo = await sensorManager.trackSensor(sensorId);

    return c.json({ success: true, sensor: sensorInfo });
  } catch (error) {
    console.error("Error tracking sensor:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Sync all shipments (refresh data from FedEx)
app.post("/api/sync/shipments", async (c) => {
  try {
    const result = await shipmentManager.syncShipments();
    return c.json(result);
  } catch (error) {
    console.error("Error syncing shipments:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Sync all sensors (refresh data from OnAsset)
app.post("/api/sync/sensors", async (c) => {
  try {
    const result = await sensorManager.syncSensors();
    return c.json(result);
  } catch (error) {
    console.error("Error syncing sensors:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Health check endpoint
app.get("/health", (c) => {
  return c.json({ status: "ok", timestamp: new Date().toISOString() });
});

export default app;
