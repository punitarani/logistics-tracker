import { Hono } from "hono";

const app = new Hono();

app.get("/", (c) => {
  return c.text("Logistics Tracker");
});

export default app;
