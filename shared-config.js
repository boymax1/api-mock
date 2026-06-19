const API_MOCK_STORAGE_KEY = "apiMockConfig";

const DEFAULT_CONFIG = {
  enabled: true,
  sitePatterns: ["https://www.example.com/*"],
  rules: [
    {
      id: "example-api-example",
      enabled: false,
      apiPattern: "*/api/get_ad_list*",
      matchType: "wildcard",
      mockMode: "mergeJson",
      mockBody: '{\n  "ad_num": "20",\n  "ad_num_limit": "30"\n}',
    },
  ],
};

function normalizePattern(pattern) {
  return String(pattern || "").trim();
}

function wildcardToRegExp(pattern) {
  const escaped = normalizePattern(pattern).replace(
    /[|\\{}()[\]^$+?.]/g,
    "\\$&",
  );
  return new RegExp(`^${escaped.replace(/\*/g, ".*")}$`);
}

function matchesPattern(value, pattern, matchType = "wildcard") {
  const normalizedPattern = normalizePattern(pattern);
  if (!normalizedPattern) return false;

  if (matchType === "regex") {
    try {
      return new RegExp(normalizedPattern).test(value);
    } catch (_error) {
      return false;
    }
  }

  return wildcardToRegExp(normalizedPattern).test(value);
}

function isSiteEnabledForUrl(config, url) {
  if (!config?.enabled || !url) return false;
  return (config.sitePatterns || []).some((pattern) =>
    matchesPattern(url, pattern, "wildcard"),
  );
}

function getEnabledRulesForUrl(config, url) {
  if (!isSiteEnabledForUrl(config, url)) return [];
  return (config.rules || []).filter((rule) => rule.enabled);
}
