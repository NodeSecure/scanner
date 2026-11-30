// Import Node.js Dependencies
import path from "node:path";
import { describe, test } from "node:test";
import assert from "node:assert";

// Import Third-party Dependencies
import { DefaultCollectableSet, warnings, type Warning, AstAnalyser } from "@nodesecure/js-x-ray";
import { ManifestManager } from "@nodesecure/mama";

type SourceArrayLocation = [[number, number], [number, number]];

// Import Internal Dependencies
import { NpmTarball } from "../src/class/NpmTarball.class.ts";

// CONSTANTS
const kFixturePath = path.join(import.meta.dirname, "fixtures", "npmTarball");
const kShadyLinkPath = path.join(kFixturePath, "shady-link");

type Metadata = {
  spec?: string;
};

describe("NpmTarball", () => {
  test("it should exclude files matching glob patterns via the exclude option", async() => {
    const fixturePath = path.join(import.meta.dirname, "fixtures", "exclude-test");
    const mama = await ManifestManager.fromPackageJSON(
      path.join(fixturePath, "package.json")
    );
    const npmTarball = new NpmTarball(mama);

    const exclude: string[] = [
      "ignoreme.js",
      "subdir/**"
    ];
    const result = await npmTarball.scanFiles(
      undefined,
      { exclude }
    );

    assert.ok(result.code.warnings.length === 0);
  });

  test("it should have a shady-link warning when a hostname " +
    "resolve a private ip address with collectables", async() => {
    const mama = await ManifestManager.fromPackageJSON(path.join(kFixturePath, "shady-link", "package.json"));
    const npmTarball = new NpmTarball(mama);
    const hostnameSet = new DefaultCollectableSet("hostname");

    const result = await npmTarball.scanFiles({
      collectables: [hostnameSet]
    });

    assert.deepEqual(
      result.code.warnings.sort(compareWarning),
      [{
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[1, 18], [1, 50]]] as SourceArrayLocation[],
        source: "Scanner",
        value: "10.0.0.1.sslip.io",
        file: path.join(kShadyLinkPath, "private-ip-1")
      },
      {
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[3, 19], [3, 51]]] as SourceArrayLocation[],
        source: "Scanner",
        value: "10.0.0.1.sslip.io",
        file: path.join(kShadyLinkPath, "private-ip-2")
      },
      {
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[1, 18], [1, 50]]] as SourceArrayLocation[],
        source: "Scanner",
        file: path.join(kShadyLinkPath, "private-ip-2"),
        value: "192-168-1-250.sslip.io"
      }].sort(compareWarning)
    );
  });

  test("it should emit shady-link warnings with an injected AstAnalyser", async() => {
    const mama = await ManifestManager.fromPackageJSON(path.join(kFixturePath, "shady-link", "package.json"));

    const npmTarball = new NpmTarball(mama, {
      astAnalyser: new AstAnalyser({
        collectables: [new DefaultCollectableSet("hostname")]
      })
    });

    const result = await npmTarball.scanFiles();

    assert.deepEqual(
      result.code.warnings.sort(compareWarning),
      [{
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[1, 18], [1, 50]]] as SourceArrayLocation[],
        source: "Scanner",
        value: "10.0.0.1.sslip.io",
        file: path.join(kShadyLinkPath, "private-ip-1")
      },
      {
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[3, 19], [3, 51]]] as SourceArrayLocation[],
        source: "Scanner",
        value: "10.0.0.1.sslip.io",
        file: path.join(kShadyLinkPath, "private-ip-2")
      },
      {
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[1, 18], [1, 50]]] as SourceArrayLocation[],
        source: "Scanner",
        file: path.join(kShadyLinkPath, "private-ip-2"),
        value: "192-168-1-250.sslip.io"
      }].sort(compareWarning)
    );
  });

  test("it should ignore astAnalyserOptions when an AstAnalyser is injected", async() => {
    const mama = await ManifestManager.fromPackageJSON(path.join(kFixturePath, "shady-link", "package.json"));
    const npmTarball = new NpmTarball(mama, {
      astAnalyser: new AstAnalyser()
    });

    const result = await npmTarball.scanFiles({
      collectables: [new DefaultCollectableSet("hostname")]
    });
    assert.equal(result.code.warnings.length, 0);
  });

  test("it should have a shady-link warning when a hostname " +
    "resolve a private ip address without options", async() => {
    const mama = await ManifestManager.fromPackageJSON(path.join(kFixturePath, "shady-link", "package.json"));
    const npmTarball = new NpmTarball(mama);

    const result = await npmTarball.scanFiles();

    assert.deepEqual(
      result.code.warnings.sort(compareWarning),
      [{
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[1, 18], [1, 50]]] as SourceArrayLocation[],
        source: "Scanner",
        value: "10.0.0.1.sslip.io",
        file: path.join(kShadyLinkPath, "private-ip-1")
      },
      {
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[3, 19], [3, 51]]] as SourceArrayLocation[],
        source: "Scanner",
        value: "10.0.0.1.sslip.io",
        file: path.join(kShadyLinkPath, "private-ip-2")
      },
      {
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[1, 18], [1, 50]]] as SourceArrayLocation[],
        source: "Scanner",
        file: path.join(kShadyLinkPath, "private-ip-2"),
        value: "192-168-1-250.sslip.io"
      }].sort(compareWarning)
    );
  });

  test("it should have a shady-link warning when a hostname " +
    "resolve a private ip address without hostname set", async() => {
    const mama = await ManifestManager.fromPackageJSON(path.join(kFixturePath, "shady-link", "package.json"));
    const npmTarball = new NpmTarball(mama);

    const result = await npmTarball.scanFiles({
      collectables: [new DefaultCollectableSet("url"), new DefaultCollectableSet("ip")]
    });

    assert.deepEqual(
      result.code.warnings.sort(compareWarning),
      [{
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[1, 18], [1, 50]]] as SourceArrayLocation[],
        source: "Scanner",
        value: "10.0.0.1.sslip.io",
        file: path.join(kShadyLinkPath, "private-ip-1")
      },
      {
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[3, 19], [3, 51]]] as SourceArrayLocation[],
        source: "Scanner",
        value: "10.0.0.1.sslip.io",
        file: path.join(kShadyLinkPath, "private-ip-2")
      },
      {
        ...warnings["shady-link"],
        kind: "shady-link",
        location: [[[1, 18], [1, 50]]] as SourceArrayLocation[],
        source: "Scanner",
        file: path.join(kShadyLinkPath, "private-ip-2"),
        value: "192-168-1-250.sslip.io"
      }].sort(compareWarning)
    );
  });

  test("it should add the spec to collectables", async() => {
    const mama = await ManifestManager.fromPackageJSON(path.join(kFixturePath, "shady-link", "package.json"));
    const npmTarball = new NpmTarball(mama);
    const hostnameSet = new DefaultCollectableSet<Metadata>("hostname");

    await npmTarball.scanFiles({
      collectables: [hostnameSet]
    });

    assert.deepEqual(extractSpecs(hostnameSet), Array(5).fill("shady-link@0.1.0"));
  });
});

function extractSpecs(collectableSet: DefaultCollectableSet<Metadata>) {
  return Array.from(collectableSet)
    .flatMap(({ locations }) => locations.flatMap(({ metadata }) => metadata?.spec ?? []));
}

function compareWarning(a: Warning, b: Warning): number {
  const fileComparison = a.file?.localeCompare(b.file ?? "");

  if (fileComparison) {
    return fileComparison;
  }

  return (a.value ?? "")?.localeCompare(b.value ?? "");
}
