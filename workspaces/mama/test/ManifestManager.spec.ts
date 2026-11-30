/* eslint-disable max-lines */
// Import Node.js Dependencies
import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import assert from "node:assert";
import { describe, it, test, type TestContext } from "node:test";

// Import Third-party Dependencies
import type {
  PackageJSON,
  WorkspacesPackageJSON
} from "@nodesecure/npm-types";
import hash from "object-hash";

// Import Internal Dependencies
import { ManifestManager } from "../src/index.ts";

// CONSTANTS
const kMinimalPackageJSON = {
  name: "foo",
  version: "1.5.0"
};
const kMinimalPackageJSONIntegrity = hash({
  ...kMinimalPackageJSON,
  dependencies: {},
  scripts: {},
  license: "NONE"
});

describe("ManifestManager", () => {
  describe("static isLocated()", () => {
    it("Should return true for ManifestManager with location", () => {
      const mama = new ManifestManager(kMinimalPackageJSON, { location: "/tmp/path" });
      assert.strictEqual(ManifestManager.isLocated(mama), true);
    });

    it("Should properly narrow type with custom metadata", () => {
      interface CustomMetadata {
        customField: string;
      }

      const mama = new ManifestManager<CustomMetadata>(
        kMinimalPackageJSON,
        { location: "/tmp/path" }
      );
      mama.metadata.customField = "test";

      assert.ok(ManifestManager.isLocated(mama));
      const location: string = mama.location;
      const metadata: CustomMetadata = mama.metadata;
      assert.strictEqual(location, "/tmp/path");
      assert.strictEqual(metadata.customField, "test");
    });
  });

  describe("static Default", () => {
    test("Property must be Frozen", () => {
      const isUpdated = Reflect.set(ManifestManager.Default, "foo", "bar");

      assert.strictEqual(isUpdated, false);
      assert.ok(Object.isFrozen(ManifestManager.Default));
    });
  });

  describe("static fromPackageJSON()", () => {
    test(`Given a location equal to process.cwd(),
      it should read and parse the JSON from filesystem`, async(t) => {
      const readfile = t.mock.method(fs, "readFile", async() => JSON.stringify(kMinimalPackageJSON));

      const location = process.cwd();
      const mama = await ManifestManager.fromPackageJSON(
        location
      );

      assert.equal(mama.location, location);
      assert.equal(readfile.mock.callCount(), 1);
      assert.ok(mama instanceof ManifestManager);

      assert.strictEqual(
        mama.isWorkspace,
        false
      );
      assert.strictEqual(
        mama.spec,
        `${kMinimalPackageJSON.name}@${kMinimalPackageJSON.version}`
      );
    });

    test(`Given a location equal to process.cwd() + package.json,
      it should read and parse the JSON from filesystem`, async(t) => {
      const readFile = t.mock.method(fs, "readFile", async() => JSON.stringify(kMinimalPackageJSON));

      const location = path.join(process.cwd(), "package.json");
      const mama = await ManifestManager.fromPackageJSON(
        location
      );

      assert.equal(mama.location, path.dirname(location));
      assert.equal(readFile.mock.callCount(), 1);
      assert.ok(mama instanceof ManifestManager);

      assert.strictEqual(
        mama.isWorkspace,
        false
      );
      assert.strictEqual(
        mama.spec,
        `${kMinimalPackageJSON.name}@${kMinimalPackageJSON.version}`
      );
    });

    test("Given an invalid JSON, it should throw a custom Error " +
      "with the parsing error as a cause", async(t: TestContext) => {
      const location = process.cwd();
      const expectedLocation = path.join(location, "package.json");

      const readFile = t.mock.method(fs, "readFile", async() => "{ foo: NaN }");
      t.plan(5);

      try {
        await ManifestManager.fromPackageJSON(
          process.cwd()
        );
      }
      catch (error: any) {
        t.assert.strictEqual(error.name, "Error");
        t.assert.strictEqual(
          error.message,
          `Failed to parse package.json located at: ${expectedLocation}`
        );

        t.assert.ok("cause" in error);
        t.assert.strictEqual(error.cause.name, "SyntaxError");
      }

      t.assert.equal(readFile.mock.callCount(), 1);
    });

    test("Given a ManifestManager instance, it should return it directly", async() => {
      const mama = new ManifestManager(kMinimalPackageJSON);
      const result = await ManifestManager.fromPackageJSON(mama);

      assert.strictEqual(result, mama);
    });

    test("Given an argument that is not a string or a ManifestManager, " +
      "it must throw a TypeError", async() => {
      await assert.rejects(
        () => ManifestManager.fromPackageJSON({} as any),
        {
          name: "TypeError",
          message: "locationOrManifest must be a string or a ManifestManager instance"
        }
      );
    });
  });

  describe("static fromPackageJSONSync()", () => {
    test(`Given a location equal to process.cwd(),
      it should read and parse the JSON from filesystem`, (t) => {
      const readfile = t.mock.method(
        fsSync,
        "readFileSync",
        () => JSON.stringify(kMinimalPackageJSON)
      );

      const location = process.cwd();
      const mama = ManifestManager.fromPackageJSONSync(
        location
      );

      assert.equal(mama.location, location);
      assert.equal(readfile.mock.callCount(), 1);
      assert.ok(mama instanceof ManifestManager);

      assert.strictEqual(
        mama.isWorkspace,
        false
      );
      assert.strictEqual(
        mama.spec,
        `${kMinimalPackageJSON.name}@${kMinimalPackageJSON.version}`
      );
    });

    test(`Given a location equal to process.cwd() + package.json,
      it should read and parse the JSON from filesystem`, (t) => {
      const readFile = t.mock.method(
        fsSync,
        "readFileSync",
        () => JSON.stringify(kMinimalPackageJSON)
      );

      const location = path.join(process.cwd(), "package.json");
      const mama = ManifestManager.fromPackageJSONSync(
        location
      );

      assert.equal(mama.location, path.dirname(location));
      assert.equal(readFile.mock.callCount(), 1);
      assert.ok(mama instanceof ManifestManager);

      assert.strictEqual(
        mama.isWorkspace,
        false
      );
      assert.strictEqual(
        mama.spec,
        `${kMinimalPackageJSON.name}@${kMinimalPackageJSON.version}`
      );
    });

    test("Given an invalid JSON, it should throw a custom Error " +
      "with the parsing error as a cause", (t: TestContext) => {
      const location = process.cwd();
      const expectedLocation = path.join(location, "package.json");

      const readFile = t.mock.method(
        fsSync,
        "readFileSync",
        () => "{ foo: NaN }"
      );
      t.plan(5);

      try {
        ManifestManager.fromPackageJSONSync(
          process.cwd()
        );
      }
      catch (error: any) {
        t.assert.strictEqual(error.name, "Error");
        t.assert.strictEqual(
          error.message,
          `Failed to parse package.json located at: ${expectedLocation}`
        );

        t.assert.ok("cause" in error);
        t.assert.strictEqual(error.cause.name, "SyntaxError");
      }

      t.assert.equal(readFile.mock.callCount(), 1);
    });

    test("Given a ManifestManager instance, it should return it directly", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);
      const result = ManifestManager.fromPackageJSONSync(mama);

      assert.strictEqual(result, mama);
    });

    test("Given an argument that is not a string or a ManifestManager, it must throw a TypeError", () => {
      assert.throws(
        () => ManifestManager.fromPackageJSONSync({} as any),
        {
          name: "TypeError",
          message: "locationOrManifest must be a string or a ManifestManager instance"
        }
      );
    });
  });

  describe("constructor()", () => {
    it("Should deep clone the provided document", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      assert.notStrictEqual(mama.document, kMinimalPackageJSON);
    });

    it("Should set default values for multiple properties if " +
      "they are not present in the provided document.", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      assert.deepStrictEqual(
        mama.document,
        {
          ...kMinimalPackageJSON,
          ...ManifestManager.Default
        }
      );
    });

    it("Should store location as it if that's not a file", () => {
      for (const location of ["/tmp/path", "./tmp/path"]) {
        const mama = new ManifestManager(kMinimalPackageJSON, { location });
        assert.strictEqual(mama.location, location);
      }
    });

    it("Should store location dirname if provided with a filename", () => {
      for (const fileName of ["package.json"]) {
        const location = `/tmp/path/${fileName}`;
        const mama = new ManifestManager(kMinimalPackageJSON, { location });
        assert.strictEqual(mama.location, path.dirname(location));
      }
    });

    it("Should have location undefined if not provided", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);
      assert.strictEqual(mama.location, undefined);
    });
  });

  describe("get moduleType", () => {
    test("return cjs for a minimal PackageJSON", () => {
      const mama = new ManifestManager({
        ...kMinimalPackageJSON
      });
      assert.deepEqual(mama.moduleType, "cjs");
    });
  });

  describe("get dependencies", () => {
    test("Given a PackageJSON with no dependencies, it must return an empty Array", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON
      };

      const mama = new ManifestManager(packageJSON);
      assert.deepEqual(mama.dependencies, []);
    });

    test("Given a PackageJSON with multiple dependencies, it must return their names", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON,
        dependencies: {
          kleur: "1.0.0",
          mocha: "1.0.0"
        }
      };

      const mama = new ManifestManager(packageJSON);
      assert.deepEqual(
        mama.dependencies,
        ["kleur", "mocha"]
      );
    });
  });

  describe("get devDependencies", () => {
    test("Given a PackageJSON with no devDependencies, it must return an empty Array", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON
      };

      const mama = new ManifestManager(packageJSON);
      assert.deepEqual(mama.devDependencies, []);
    });

    test("Given a PackageJSON with multiple devDependencies, it must return their names", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON,
        devDependencies: {
          kleur: "1.0.0",
          mocha: "1.0.0"
        }
      };

      const mama = new ManifestManager(packageJSON);
      assert.deepEqual(
        mama.devDependencies,
        ["kleur", "mocha"]
      );
    });
  });

  describe("get nodejsImports", () => {
    test("Given a PackageJSON with no imports, it must return an empty Object", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON
      };

      const mama = new ManifestManager(packageJSON);
      assert.deepStrictEqual(mama.nodejsImports, {});
    });

    test("Given a PackageJSON with one import subpath, it must be returned unchanged", () => {
      const nodeImport: PackageJSON["imports"] = {
        "#dep": {
          node: "something"
        }
      };
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON,
        imports: { ...nodeImport }
      };

      const mama = new ManifestManager(packageJSON);
      assert.deepStrictEqual(
        mama.nodejsImports,
        nodeImport
      );
    });
  });

  describe("get spec", () => {
    test("Given a PackageJSON, it should return the NPM spec by combining the name and version", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON
      };

      const mama = new ManifestManager(packageJSON);

      assert.strictEqual(
        mama.spec,
        `${packageJSON.name}@${packageJSON.version}`
      );
    });

    test(`Given a WorkspacesPackageJSON with 'name' and 'version' properties available,
      it should return the NPM spec by combining the name and version`, () => {
      const workspacePackageJSON: WorkspacesPackageJSON = {
        ...kMinimalPackageJSON,
        workspaces: []
      };

      const mama = new ManifestManager(workspacePackageJSON);

      assert.strictEqual(
        mama.spec,
        `${workspacePackageJSON.name}@${workspacePackageJSON.version}`
      );
    });

    test(`Given a WorkspacesPackageJSON with either 'name' or 'version' (or both) missing,
      it must throw an Error`, () => {
      const cases: WorkspacesPackageJSON[] = [
        {
          workspaces: ["src/a"]
        },
        {
          name: "foo",
          workspaces: ["src/a"]
        },
        {
          version: "1.0.0",
          workspaces: ["src/a"]
        }
      ];

      for (const wsPackageJSON of cases) {
        assert.throws(
          () => new ManifestManager(wsPackageJSON).spec,
          {
            name: "Error",
            message: "spec is not available for the given workspace"
          }
        );
      }
    });
  });

  describe("get author", () => {
    test("Given a PackageJSON with an unparsed author field, " +
      "it should parse it and return a Contact object.", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON,
        author: "John Doe <john.doe@gmail.com>"
      };

      const mama = new ManifestManager(packageJSON);

      assert.deepStrictEqual(
        mama.author,
        {
          name: "John Doe",
          email: "john.doe@gmail.com",
          flags: ["free-email-service"]
        }
      );
    });

    test("Given a PackageJSON with a parsed author field, it must be returned unchanged.", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON,
        author: {
          name: "John Doe",
          email: "john.doe@gmail.com"
        }
      };

      const mama = new ManifestManager(packageJSON);

      assert.deepStrictEqual(
        mama.author,
        {
          name: "John Doe",
          email: "john.doe@gmail.com",
          flags: ["free-email-service"]
        }
      );
    });

    test("Given a PackageJSON with no author field, it must return null.", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON
      };

      const mama = new ManifestManager(packageJSON);

      assert.deepStrictEqual(
        mama.author,
        null
      );
    });
  });

  describe("get isWorkspace", () => {
    test("Given a PackageJSON it must return false", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      assert.strictEqual(
        mama.isWorkspace,
        false
      );
    });

    test("Given a WorkspacesPackageJSON it must return true", () => {
      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        workspaces: ["src/a"]
      });

      assert.ok(mama.isWorkspace);
    });
  });

  describe("get integry", () => {
    test("Given a WorkspacesPackageJSON, it must throw an " +
      "error stating that workspaces are not supported.", () => {
      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        workspaces: ["src/a"]
      });

      assert.throws(
        () => mama.integrity,
        {
          name: "Error",
          message: "integrity is not available for workspaces"
        }
      );
    });

    test("Given a minimal PackageJSON, it must return the expected hash", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      assert.strictEqual(
        mama.integrity,
        kMinimalPackageJSONIntegrity
      );
    });

    test("Given a minimal PackageJSON with a different license, it must not return the expected hash", () => {
      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        license: "MIT"
      });

      assert.notStrictEqual(
        mama.integrity,
        kMinimalPackageJSONIntegrity
      );
    });

    test("Given two PackageJSON files with unordered properties, the hash must be equal.", () => {
      const mamaA = new ManifestManager({
        ...kMinimalPackageJSON,
        dependencies: {
          kleur: "1.4.4"
        },
        scripts: {
          start: "node index.js",
          build: "tsc"
        }
      });
      const mamaB = new ManifestManager({
        scripts: {
          build: "tsc",
          start: "node index.js"
        },
        ...kMinimalPackageJSON,
        dependencies: {
          kleur: "1.4.4"
        }
      });

      assert.strictEqual(
        mamaA.integrity,
        mamaB.integrity,
        "hash values must be equal because both PackageJSON has the same set of properties"
      );
    });

    test("Given two different PackageJSON, the hash must not be equal.", () => {
      const mamaA = new ManifestManager({
        ...kMinimalPackageJSON,
        dependencies: {
          kleur: "1.4.4"
        }
      });
      const mamaB = new ManifestManager({
        ...kMinimalPackageJSON,
        scripts: {
          build: "tsc",
          start: "node index.js"
        }
      });

      assert.notStrictEqual(
        mamaA.integrity,
        mamaB.integrity
      );
    });
  });

  describe("get documentDigest", () => {
    test("Given a minimal PackageJSON, it must return a string starting with 'sha512-'", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      const digest = mama.documentDigest;
      assert.ok(typeof digest === "string");
      assert.ok(digest!.startsWith("sha512-"), `Expected '${digest}' to start with 'sha512-'`);
    });

    test("Given a WorkspacesPackageJSON, it must return null", () => {
      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        workspaces: ["src/a"]
      });

      assert.strictEqual(mama.documentDigest, null);
    });

    test("Given two identical PackageJSON objects, the values must be strictly equal", () => {
      const mamaA = new ManifestManager({ ...kMinimalPackageJSON });
      const mamaB = new ManifestManager({ ...kMinimalPackageJSON });

      assert.strictEqual(mamaA.documentDigest, mamaB.documentDigest);
    });

    test("Given two different PackageJSON objects, the values must differ", () => {
      const mamaA = new ManifestManager({ ...kMinimalPackageJSON });
      const mamaB = new ManifestManager({ ...kMinimalPackageJSON, description: "different" });

      assert.notStrictEqual(mamaA.documentDigest, mamaB.documentDigest);
    });

    test("The value must be deterministic (two accesses on the same instance return the same string)", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      assert.strictEqual(mama.documentDigest, mama.documentDigest);
    });
  });

  describe("get hasZeroSemver", () => {
    test("Given a PackageJSON with a semver higher than 1.x.x then it must return false", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON
      };

      const mama = new ManifestManager(packageJSON);
      assert.strictEqual(mama.hasZeroSemver, false);
    });

    test("Given a PackageJSON with a semver starting with 0.x it must return true", () => {
      const packageJSON: PackageJSON = {
        name: "foobar",
        version: "0.5.5"
      };

      const mama = new ManifestManager(packageJSON);
      assert.ok(mama.hasZeroSemver);
    });

    test("Given a WorkspacesPackageJSON with no version it must return false", () => {
      const packageJSON: WorkspacesPackageJSON = {
        workspaces: []
      };

      const mama = new ManifestManager(packageJSON);
      assert.strictEqual(mama.hasZeroSemver, false);
    });

    test("Given a WorkspacesPackageJSON with a semver starting with 0.x it must return true", () => {
      const packageJSON: WorkspacesPackageJSON = {
        version: "0.1.2",
        workspaces: []
      };

      const mama = new ManifestManager(packageJSON);
      assert.ok(mama.hasZeroSemver);
    });
  });

  describe("get license", () => {
    test("Given a minimal PackageJSON with no license field then it must return null", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      assert.strictEqual(
        mama.license,
        null
      );
    });

    test("Given a minimal PackageJSON with a string license " +
      "then it must return the exact license value", () => {
      const expectedLicense = "MIT";

      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        license: expectedLicense
      });

      assert.strictEqual(
        mama.license,
        expectedLicense
      );
    });

    test("Given a minimal PackageJSON with a license object " +
      "then it must return the 'type' property value", () => {
      const expectedLicense = "MIT";

      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        license: {
          type: expectedLicense
        }
      });

      assert.strictEqual(
        mama.license,
        expectedLicense
      );
    });

    test("Given a minimal PackageJSON with a licenses object " +
      "then it must return the 'type' property value", () => {
      const expectedLicense = "MIT";

      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        licenses: {
          type: expectedLicense
        }
      });

      assert.strictEqual(
        mama.license,
        expectedLicense
      );
    });

    test("Given a minimal PackageJSON with a licenses array " +
      "then it must return the first license type", () => {
      const expectedLicense = "MIT";

      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        licenses: [
          {
            type: expectedLicense
          }
        ]
      });

      assert.strictEqual(
        mama.license,
        expectedLicense
      );
    });

    test("Given a minimal PackageJSON with an empty licenses array then it must return null", () => {
      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        licenses: []
      });

      assert.strictEqual(
        mama.license,
        null
      );
    });

    test("Given a minimal PackageJSON with licenses array " +
      "and unexpected values then it must return null", () => {
      const mama = new ManifestManager({
        ...kMinimalPackageJSON,
        licenses: ["MIT"] as any
      });

      assert.strictEqual(
        mama.license,
        null
      );
    });
  });

  describe("flags", () => {
    test("Given a minimal PackageJSON we must verify default values", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      assert.deepStrictEqual(
        mama.flags,
        {
          hasUnsafeScripts: false,
          isNative: false
        }
      );
    });

    test("Property must be Sealed", () => {
      const mama = new ManifestManager(kMinimalPackageJSON);

      assert.ok(Object.isSealed(mama.flags));

      const isUpdated = Reflect.set(mama.flags, "isNative", true);
      assert.ok(isUpdated);
      assert.ok(mama.flags.isNative);
    });

    describe("isNative", () => {
      it("Must equal true if either dependencies or devDependencies contains a native package", () => {
        const cases: PackageJSON[] = [
          {
            ...kMinimalPackageJSON,
            dependencies: {
              "node-gyp": "^1.0.0"
            }
          },
          {
            ...kMinimalPackageJSON,
            devDependencies: {
              "node-gyp": "^1.0.0"
            }
          }
        ];

        for (const packageJSON of cases) {
          const mama = new ManifestManager(packageJSON);
          assert.ok(mama.flags.isNative);
        }
      });

      it("Must equal true if gypfile is present and truthy", () => {
        const packageJSON: PackageJSON = {
          ...kMinimalPackageJSON,
          gypfile: true
        };

        const mama = new ManifestManager(packageJSON);
        assert.ok(mama.flags.isNative);
      });

      it(`Must equal false if gypfile is falsy and none of the dependencies or devDependencies
        contain an identified native package to build or provide N-API features.`, () => {
        const packageJSON: PackageJSON = {
          ...kMinimalPackageJSON,
          dependencies: {
            kleur: "1.0.0"
          },
          devDependencies: {
            mocha: "1.0.0"
          },
          gypfile: false
        };

        const mama = new ManifestManager(packageJSON);
        assert.strictEqual(
          mama.flags.isNative,
          false
        );
      });
    });

    describe("hasUnsafeScripts", () => {
      it("Must equal true if scripts contains at least one " +
        "unsafe NPM built-in script, such as postinstall.", () => {
        const cases: PackageJSON[] = [
          {
            ...kMinimalPackageJSON,
            scripts: {
              preinstall: ""
            }
          },
          {
            ...kMinimalPackageJSON,
            scripts: {
              install: ""
            }
          }
        ];

        for (const packageJSON of cases) {
          const mama = new ManifestManager(packageJSON);
          assert.ok(mama.flags.hasUnsafeScripts);
        }
      });

      it("Must equal false if none of the script are unsafe", () => {
        const packageJSON: PackageJSON = {
          ...kMinimalPackageJSON,
          scripts: {
            start: "node index.js",
            build: "tsc -b"
          }
        };

        const mama = new ManifestManager(packageJSON);
        assert.strictEqual(
          mama.flags.hasUnsafeScripts,
          false
        );
      });
    });
  });

  describe("getEntryFiles", () => {
    it("should return PackageJSON main entry files", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON,
        main: "./dist/index.js",
        exports: "./dist/foobar.js"
      };

      const mama = new ManifestManager(packageJSON);
      const files = new Set(mama.getEntryFiles());

      assert.deepEqual(
        [...files],
        [
          "./dist/index.js",
          "./dist/foobar.js"
        ]
      );
    });

    it("should deep extract Node.js export fields in PackageJSON", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON,
        exports: {
          ".": {
            import: "./index.js"
          },
          "./web": {
            import: "./src/web.js"
          },
          "./package.json": "./package.json"
        }
      };

      const mama = new ManifestManager(packageJSON);
      const files = new Set(mama.getEntryFiles());

      assert.deepEqual(
        [...files],
        [
          "./index.js",
          "./src/web.js",
          "./package.json"
        ]
      );
    });
  });

  describe("npx command extraction from scripts", () => {
    it("should extract nothing when there is no scripts in the manifest", () => {
      const packageJSON: PackageJSON = {
        ...kMinimalPackageJSON,
        dependencies: {
          kleur: "1.0.0"
        },
        devDependencies: {
          mocha: "1.0.0"
        },
        gypfile: false
      };

      const mama = new ManifestManager(packageJSON);

      assert.deepEqual(Array.from(mama.extractNpxFromScripts()), []);
    });

    it("should extract the npx command from the scritps in the manifest", () => {
      const packageJSON: PackageJSON = {
        scripts: {
          test: "npx --no jest",
          exec: "npx my-internal-tool",
          start: "npm run start"
        },
        ...kMinimalPackageJSON,
        dependencies: {
          kleur: "1.0.0"
        },
        devDependencies: {
          mocha: "1.0.0"
        },
        gypfile: false
      };

      const mama = new ManifestManager(packageJSON);

      assert.deepEqual(Array.from(mama.extractNpxFromScripts()),
        [
          { binaryName: "jest", flags: ["--no"], scriptName: "test" },
          { binaryName: "my-internal-tool", flags: [], scriptName: "exec" }
        ]);
    });
  });
});
