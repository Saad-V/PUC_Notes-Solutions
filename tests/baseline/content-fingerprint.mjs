import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const inventoryDirectory = new URL("../../Inventory/content/", import.meta.url);
const fingerprintFile = new URL("./content.json", import.meta.url);
const datasets = ["classes", "streams", "subjects", "resources", "slug-registry", "metadata"];

export function fingerprintContent() {
  return Object.fromEntries(datasets.map((name) => {
    const data = JSON.parse(readFileSync(new URL(name + ".json", inventoryDirectory), "utf8"));
    // Ignore formatting and line endings. Keep object and array ordering because it drives the UI.
    return [name, createHash("sha256").update(JSON.stringify(data)).digest("hex")];
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(fingerprintFile, JSON.stringify(fingerprintContent(), null, 2) + "\n");
}
