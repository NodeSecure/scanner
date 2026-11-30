// Import Third-party Dependencies
import { defineConfig } from "oxlint";
import { typescriptConfig } from "@openally/config.oxlint";

export default defineConfig(typescriptConfig({
  env: {
    browser: true
  },
  ignorePatterns: [
    "workspaces/**/test/fixtures",
    "workspaces/**/temp/**",
    "workspaces/i18n/src/languages"
  ]
}));
