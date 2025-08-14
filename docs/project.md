# ZoomLogi Logistics Visibility Backend

## Project
Build a Node.js backend that aggregates shipment tracking data from FedEx and IoT sensor data, detects temperature excursions, and provides a unified API for frontend dashboards.

## Core Functionality

### 1. Data Collection
Fetch and process data from two sources for the same shipment:
- **FedEx API**: Shipment tracking status and location updates
- **OnAsset API**: Temperature, humidity, and GPS sensor readings

### 2. Temperature Monitoring
- Set min/max temperature thresholds per shipment
- Detect when sensor readings exceed thresholds
- Auto-generate temperature excursion events in status history

### 3. Data Storage
Store normalized data in SQLite with six tables:
- `shipment`: Core shipment info (origin, destination, status)
- `shipment_configs`: Per-shipment temperature thresholds (min/max °C)
- `events`: Unified events (carrier tracking updates + temperature excursions)
- `sensor`: Registered IoT devices (OnAsset Sentry, etc.)
- `sensor_shipments`: History of sensor-to-shipment associations
- `sensor_readings`: Raw sensor data (temperature, humidity, GPS, timestamp)

### 4. REST API
Expose endpoint `GET /api/shipments/:trackingId` that returns:
- Shipment information
- Complete status history (including temperature excursions)
- Location history with sensor readings

## Technical Requirements

### External APIs

#### FedEx Tracking
- **Endpoint**: `POST https://apis.fedex.com/track/v1/trackingnumbers`
- **Data Fetched**: Shipment tracking status, location updates, and detailed scan history

#### OnAsset Sensor
- **Endpoint**: `GET https://oainsightapi.onasset.com/rest/2/sentry500s/{deviceId}/reports`
- **Data Fetched**: Temperature, humidity, and GPS sensor readings from IoT device inside package

### Database Schema

- Shipment (`shipment`)
  - Unique tracking ID (FedEx tracking number) used as the primary identifier
  - Optional current sensor ID that is attached to this shipment now (historical associations are tracked separately)
  - Origin and destination as human-readable text (city/state/country or free-form)
  - Current shipment status text (e.g., In transit, Delivered, Exception)
  - Created/updated timestamps

- Shipment configs (`shipment_configs`)
  - The related shipment’s tracking ID
  - Minimum allowed temperature in Celsius
  - Maximum allowed temperature in Celsius
  - Created/updated timestamps

- Events (`events`)
  - Auto-generated numeric ID
  - The related shipment’s tracking ID
  - Event type: tracking update or temperature excursion (excursions are based on `shipment_configs` thresholds)
  - Source of the event: fedex, sensor, or system (system = auto-detected excursion)
  - Short status code or label (e.g., DLV, ARRIVED, TEMP_HIGH)
  - Human-readable title and description
  - Location as free text (e.g., Memphis, TN, US); optional latitude/longitude
  - When the event occurred (timestamp from source) and when it was recorded

- Sensor (`sensor`)
  - Unique sensor ID (OnAsset device ID)
  - Optional label for human-friendly identification
  - Created/updated timestamps

- Sensor readings (`sensor_readings`)
  - Auto-generated numeric ID
  - Sensor ID that produced the reading
  - Optional related shipment tracking ID if known at ingestion time
  - Temperature in Celsius and humidity percent
  - Optional latitude/longitude from the device’s GPS
  - When the reading was captured by the device and when it was stored

- Sensor to shipment associations (`sensor_shipments`)
  - Records that a sensor was attached to a specific shipment
  - Tracks when association started and when it ended (if removed)
  - Enables a sensor to be linked to one or multiple shipments over time
