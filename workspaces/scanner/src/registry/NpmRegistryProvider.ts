// Import Node.js Dependencies
import path from "node:path";

// Import Third-party Dependencies
import semver from "semver";
import * as npmRegistrySDK from "@nodesecure/npm-registry-sdk";
import { packageJSONIntegrityHash } from "@nodesecure/mama";
import type { Packument, PackumentVersion, Signature } from "@nodesecure/npm-types";
import { getNpmRegistryURL } from "@nodesecure/npm-registry-sdk";
import * as i18n from "@nodesecure/i18n";

// Import Internal Dependencies
import { PackumentExtractor } from "./PackumentExtractor.ts";
import type { DateProvider } from "../class/DateProvider.class.ts";
import { fetchNpmAvatars } from "./fetchNpmAvatars.ts";
import type {
  Dependency,
  DependencyConfusionWarning,
  TokenStore
} from "../types.ts";
import { Logger } from "../class/logger.class.ts";
import { hasStatusCode, getLinks } from "../utils/index.ts";
// CONSTANTS
const kNotFoundStatusCode = 404;

await i18n.extendFromSystemPath(
  path.join(import.meta.dirname, "..", "i18n")
);

type PackumentNpmApiOptions = {
  registry: string;
  token?: string;
};

export interface NpmApiClient {
  packument(name: string, options?: PackumentNpmApiOptions): Promise<Packument>;
  packumentVersion(
    name: string,
    version: string,
    options?: PackumentNpmApiOptions
  ): Promise<PackumentVersion>;
  org(namespace: string): Promise<npmRegistrySDK.NpmPackageOrg>;
}

export interface NpmRegistryProviderOptions {
  dateProvider?: DateProvider;
  npmApiClient?: NpmApiClient;
  registry?: string;
  tokenStore?: TokenStore;
}

export class NpmRegistryProvider {
  #date: DateProvider | undefined;
  #npmApiClient: NpmApiClient;
  #registry: string;
  #tokenStore: TokenStore | undefined;

  name: string;
  version: string;

  constructor(
    name: string,
    version: string,
    options: NpmRegistryProviderOptions = {}
  ) {
    const {
      dateProvider = undefined,
      npmApiClient = npmRegistrySDK,
      registry = npmRegistrySDK.getLocalRegistryURL(),
      tokenStore = undefined
    } = options;

    this.name = name;
    this.version = version;

    this.#date = dateProvider;
    this.#npmApiClient = npmApiClient;
    this.#registry = registry;
    this.#tokenStore = tokenStore;
  }

  async collectPackageVersionData() {
    const packumentVersion = await this.#npmApiClient.packumentVersion(
      this.name,
      this.version,
      {
        registry: this.#registry,
        token: this.#tokenStore?.get(this.#registry)
      }
    );

    const { integrity } = packageJSONIntegrityHash(packumentVersion, {
      isFromRemoteRegistry: true
    });

    return {
      links: getLinks(packumentVersion),
      integrity,
      deprecated: packumentVersion.deprecated,
      signatures: packumentVersion.dist.signatures,
      attestations: packumentVersion.dist.attestations
    };
  }

  async collectPackageData() {
    const packument = await this.#npmApiClient.packument(this.name, {
      registry: this.#registry,
      token: this.#tokenStore?.get(this.#registry)
    });
    const packumentVersion = packument.versions[this.version];

    const metadata = new PackumentExtractor(
      packument,
      { dateProvider: this.#date }
    ).getMetadata(this.version);

    const flags = {
      isOutdated: semver.neq(this.version, metadata.lastVersion),
      isDeprecated: packumentVersion.deprecated
    };

    return {
      metadata,
      flags: Object.keys(flags).filter((key) => flags[key]),
      version: {
        links: getLinks(packumentVersion),
        deprecated: packumentVersion.deprecated,
        attestations: packumentVersion.dist.attestations
      }
    };
  }

  async enrichDependency(
    logger: Logger,
    dependency: Dependency
  ): Promise<void> {
    try {
      const { metadata, flags, version } = await this.collectPackageData();

      await fetchNpmAvatars(metadata);

      const dependencyVersion = dependency.versions[this.version];

      dependency.metadata = metadata;
      dependencyVersion.flags = [...dependencyVersion.flags, ...flags];
      Object.assign(dependencyVersion, version);
    }
    catch {
      // ignored
    }
    finally {
      logger.tick("registry");
    }
  }

  async enrichDependencyVersion(
    dependency: Dependency,
    warnings: DependencyConfusionWarning[],
    org: string | null | undefined
  ) {
    try {
      const {
        integrity, deprecated, links,
        signatures, attestations
      } = await this.collectPackageVersionData();

      Object.assign(
        dependency.versions[this.version],
        {
          links,
          deprecated,
          attestations
        }
      );
      dependency.metadata.integrity[this.version] = integrity;
      if (this.#registry === getNpmRegistryURL()) {
        return;
      }
      try {
        const packumentVersionFromPublicRegistry = await this.#npmApiClient.packumentVersion(
          this.name,
          this.version,
          {
            registry: getNpmRegistryURL(),
            token: this.#tokenStore?.get(getNpmRegistryURL())
          }
        );
        if (!this.#hasSameSignatures(signatures, packumentVersionFromPublicRegistry.dist.signatures)) {
          this.#addDependencyConfusionWarning(warnings, await i18n.getToken("scanner.dependency_confusion"));
        }
      }
      catch (err) {
        const isScoped = Boolean(org);
        if (hasStatusCode(err) && err.statusCode === kNotFoundStatusCode && !isScoped) {
          this.#addDependencyConfusionWarning(
            warnings,
            await i18n.getToken("scanner.dependency_confusion_missing")
          );
        }
      }
    }
    catch {
      // ignore
    }
  }

  #hasSameSignatures(
    signatures: Signature[] | undefined,
    signaturesFromPublicRegistry: Signature[] | undefined
  ) {
    if (!signatures || !signaturesFromPublicRegistry) {
      return false;
    }

    const sortedSignaturesFromPublic = signaturesFromPublicRegistry
      .sort((a, b) => a.keyid.localeCompare(b.keyid));
    const sortedSignaturesFromPrivate = signatures.sort((a, b) => a.keyid.localeCompare(b.keyid));

    return sortedSignaturesFromPrivate.length === signaturesFromPublicRegistry.length &&
      sortedSignaturesFromPrivate.every((signature, index) => {
        const publicSignature = sortedSignaturesFromPublic[index];

        return signature.keyid === publicSignature.keyid && signature.sig === publicSignature.sig;
      });
  }

  async enrichScopedDependencyConfusionWarnings(warnings: DependencyConfusionWarning[], org: string) {
    try {
      await this.#npmApiClient.org(org);
    }
    catch (err) {
      if (hasStatusCode(err) && err.statusCode === kNotFoundStatusCode) {
        await this.#addDependencyConfusionWarning(
          warnings,
          await i18n.getToken("scanner.dependency_confusion_missing_org", org)
        );
      }
    }
  }

  async #addDependencyConfusionWarning(warnings: DependencyConfusionWarning[], message: string) {
    warnings.push({
      type: "dependency-confusion",
      message,
      metadata: {
        name: this.name
      }
    });
  }
}
