// Import Node.js Dependencies
import { Dirent } from "node:fs";

export function extractDirentLicenses(
  dirents: Dirent[]
): string[] {
  return dirents
    .filter((dirent) => dirent.isFile() && dirent.name.toLowerCase().includes("license"))
    .map((dirent) => dirent.name);
}
