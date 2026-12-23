import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set in environment.");
}

export const pool = new pg.Pool({
  connectionString,
  max: 10,
});

export const db = drizzle(pool, { schema });
export type DB = typeof db;
