// Import Node.js Dependencies
import { test, describe } from "node:test";
import assert from "node:assert";

// Import Third-party Dependencies
import type { Packument } from "@nodesecure/npm-types";

// Import Internal Dependencies
import { PackumentExtractor } from "../src/registry/PackumentExtractor.ts";

function createPackument(author: unknown): Packument {
  return {
    name: "foo",
    author,
    "dist-tags": { latest: "1.0.0" },
    time: { "1.0.0": "2024-01-01T00:00:00.000Z" },
    maintainers: [],
    versions: {
      "1.0.0": {
        name: "foo",
        version: "1.0.0",
        dist: { integrity: "", shasum: "", tarball: "" },
        _npmUser: { name: "publisher", email: "publisher@example.com" }
      }
    }
  } as unknown as Packument;
}

describe("PackumentExtractor", () => {
  describe("getMetadata", () => {
    test("should parse the author when the registry returns it as a string", () => {
      const extractor = new PackumentExtractor(
        createPackument("GitLab <gitlab@example.com>")
      );

      const metadata = extractor.getMetadata("1.0.0");

      assert.deepEqual(metadata.author, {
        name: "GitLab",
        email: "gitlab@example.com",
        flags: []
      });
      assert.strictEqual(metadata.hasManyPublishers, true);
    });

    test("should keep the author when the registry returns it as an object", () => {
      const extractor = new PackumentExtractor(
        createPackument({ name: "publisher", email: "publisher@example.com" })
      );

      const metadata = extractor.getMetadata("1.0.0");

      assert.deepEqual(metadata.author, {
        name: "publisher",
        email: "publisher@example.com",
        flags: []
      });
      assert.strictEqual(metadata.hasManyPublishers, false);
    });
  });
});
