// Import Third-party Dependencies
import type { Packument } from "@nodesecure/npm-types";
import { packageJSONIntegrityHash } from "@nodesecure/mama";
import { toContactWithMetadata } from "@nodesecure/contact";
import { parseAuthor, type ParsedMaintainer } from "@nodesecure/utils";

// Import Internal Dependencies
import type {
  Dependency
} from "../types.ts";
import { SystemDateProvider, type DateProvider } from "../class/DateProvider.class.ts";

export interface PackumentExtractorOptions {
  dateProvider?: DateProvider;
}

export class PackumentExtractor {
  #packument: Packument;
  #date: DateProvider;

  constructor(
    packument: Packument,
    options: PackumentExtractorOptions = {}
  ) {
    const {
      dateProvider = new SystemDateProvider()
    } = options;

    this.#packument = packument;
    this.#date = dateProvider;
  }

  getMetadata(
    version: string
  ): Dependency["metadata"] {
    const lastVersion = this.#packument["dist-tags"].latest!;
    const lastUpdateAt = new Date(this.#packument.time[lastVersion]);
    const oneYearAgoDate = this.#date.oneYearAgo();

    const { integrity } = packageJSONIntegrityHash(
      this.#packument.versions[version],
      { isFromRemoteRegistry: true }
    );
    // The registry can return the author as a raw string (e.g. "GitLab")
    const author = parseAuthor(this.#packument.author);

    return {
      homepage: this.#packument.homepage || null,
      publishedCount: Object.values(this.#packument.versions).length,
      lastVersion,
      lastUpdateAt,
      hasReceivedUpdateInOneYear: !(oneYearAgoDate > lastUpdateAt),
      hasChangedAuthor: false,
      integrity: {
        [version]: integrity
      },
      ...this.#extractMaintainers(
        this.#packument,
        author
      )
    };
  }

  #extractMaintainers(
    packument: Packument,
    author: ParsedMaintainer | null
  ) {
    const authorName = author?.name ?? null;
    const publishers = new Set();
    const result: Pick<
      Dependency["metadata"],
      "author" | "publishers" | "maintainers" | "hasManyPublishers"
    > = {
      author: author ? toContactWithMetadata(author) : null,
      publishers: [],
      maintainers: packument.maintainers?.map(toContactWithMetadata) ?? [],
      hasManyPublishers: false
    };
    let searchForMaintainersInVersions = result.maintainers.length === 0;

    for (const ver of Object.values(packument.versions).reverse()) {
      const { _npmUser = null, version, maintainers = [] } = ver;

      if (_npmUser !== null) {
        if (authorName === null) {
          result.author = toContactWithMetadata(_npmUser);
        }
        else if (authorName !== null && _npmUser.name !== authorName) {
          result.hasManyPublishers = true;
        }

        if (!publishers.has(_npmUser.name)) {
          publishers.add(_npmUser.name);
          result.publishers.push({
            ...toContactWithMetadata(_npmUser),
            version,
            at: new Date(packument.time[version]).toISOString()
          });
        }
      }

      if (searchForMaintainersInVersions) {
        result.maintainers.push(...maintainers.map(toContactWithMetadata));
        searchForMaintainersInVersions = false;
      }
    }

    return result;
  }
}
