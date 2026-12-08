import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { InterventionEvent, PolicyDoc } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getDataDir(): string {
  if (process.env.RECON_DATA_DIR) {
    return path.resolve(process.env.RECON_DATA_DIR);
  }
  // packages/harness/src -> repo root -> data/
  return path.resolve(__dirname, "../../../data");
}

function extractTitle(filename: string, content: string): string {
  const match = content.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : filename;
}

export async function loadPolicies(): Promise<PolicyDoc[]> {
  const dataDir = getDataDir();
  const entries = await fs.readdir(dataDir, { withFileTypes: true });
  const mdFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();

  const docs = await Promise.all(
    mdFiles.map(async (filename) => {
      const content = await fs.readFile(path.join(dataDir, filename), "utf-8");
      return {
        filename,
        title: extractTitle(filename, content),
        content,
      };
    }),
  );

  return docs;
}

export async function loadAuditLog(): Promise<InterventionEvent[]> {
  const auditPath = path.join(getDataDir(), "audit-log.json");
  try {
    const raw = await fs.readFile(auditPath, "utf-8");
    const parsed = JSON.parse(raw) as InterventionEvent[];
    return parsed.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw err;
  }
}

export async function appendAuditLog(
  event: InterventionEvent,
): Promise<InterventionEvent> {
  const auditPath = path.join(getDataDir(), "audit-log.json");
  const existing = await loadAuditLog();
  const updated = [event, ...existing];
  await fs.writeFile(auditPath, JSON.stringify(updated, null, 2) + "\n", "utf-8");
  return event;
}
