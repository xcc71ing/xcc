/**
 * 竞赛平台 JSON 持久化。
 * 读写 data/db.json；队伍、提交与评分均在同一份快照中保持一致。
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { Database } from "./types.js";
import { seedDatabase } from "./seed.js";

const dataDir = path.join(process.cwd(), "data");
const dataFile = path.join(dataDir, "db.json");

let db: Database | null = null;
let writing: Promise<void> = Promise.resolve();

export function getDb(): Database {
  if (db) return db;
  if (existsSync(dataFile)) {
    try {
      db = JSON.parse(readFileSync(dataFile, "utf8")) as Database;
      return db;
    } catch {
      // 文件损坏时回落到种子数据。
    }
  }
  db = seedDatabase();
  void persist();
  return db;
}

export function persist(): Promise<void> {
  writing = writing.then(async () => {
    if (!db) return;
    if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
    await writeFile(dataFile, JSON.stringify(db, null, 2), "utf8");
  });
  return writing;
}
