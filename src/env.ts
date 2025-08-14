import { config } from "dotenv";

config({ path: ".env" });

interface EnvConfig {
  PORT: string;
  DATABASE_URL: string;
  FEDEX_CLIENT_ID: string;
  FEDEX_CLIENT_SECRET: string;
  ONASSET_BEARER_TOKEN: string;
}

const validateEnv = (key: keyof EnvConfig): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  console.log(`${key}: ${value}`);

  return value;
};

export const PORT = validateEnv("PORT");
export const DATABASE_URL = validateEnv("DATABASE_URL");
export const FEDEX_CLIENT_ID = validateEnv("FEDEX_CLIENT_ID");
export const FEDEX_CLIENT_SECRET = validateEnv("FEDEX_CLIENT_SECRET");
export const ONASSET_BEARER_TOKEN = validateEnv("ONASSET_BEARER_TOKEN");
