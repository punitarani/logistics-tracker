import { defineConfig } from 'drizzle-kit';
import * as schema from './src/db/schema';

export default defineConfig({
  dialect: 'sqlite',
  schema,
  out: './migrations',
  strict: true,
  verbose: true,
});
