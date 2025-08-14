# Logistics Tracker

Backend service that aggregates shipment tracking data from carriers and IoT sensor data, monitors temperature excursions, and provides unified tracking APIs.

## Setup

Install dependencies:
```sh
bun install
```

Run tracking data collection:
```sh
bun run track
```

Start development server:
```sh
bun run dev
```

## Database

Generate and apply migrations:
```sh
bun run db:generate
bun run db:migrate
```

## Test URLs

**Primary endpoint - Get complete shipment data:**
```
GET http://localhost:3000/api/shipments/771298756318
```

**Track the shipment first (if not already tracked):**
```
POST http://localhost:3000/api/shipments/771298756318/track
```

**Get all tracked shipments:**
```
GET http://localhost:3000/api/shipments
```

**Add sensor to shipment:**
```
POST http://localhost:3000/api/shipments/771298756318/sensors/864499064808214
```

**Get sensor reports (with date range from scripts):**
```
GET http://localhost:3000/api/sensors/864499064808214/reports?from=2025-01-08T15:46:00Z&to=2025-01-10T22:46:00Z
```

**Track the sensor:**
```
POST http://localhost:3000/api/sensors/864499064808214/track
```

**Sync all shipments:**
```
POST http://localhost:3000/api/sync/shipments
```

**Sync all sensors:**
```
POST http://localhost:3000/api/sync/sensors
```

**Health check:**
```
GET http://localhost:3000/health
```
