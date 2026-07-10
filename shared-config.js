const API_MOCK_STORAGE_KEY = "apiMockConfig";
const API_MOCK_CONFIG_STORAGE_AREA = "local";
const API_MOCK_LEGACY_STORAGE_AREA = "sync";

const BUILTIN_PRESETS = {};

function getDefaultBuiltInPresetStates() {
  return Object.fromEntries(
    Object.entries(BUILTIN_PRESETS).map(([key, preset]) => [
      key,
      preset.defaultEnabled,
    ]),
  );
}

const DEFAULT_CONFIG = {
  enabled: true,
  builtInPresets: getDefaultBuiltInPresetStates(),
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

function normalizeConfig(config) {
  const registeredPresetStates = Object.fromEntries(
    Object.keys(BUILTIN_PRESETS).map((key) => [key, false]),
  );
  const normalized = {
    ...DEFAULT_CONFIG,
    ...config,
    builtInPresets: {
      ...(config == null
        ? DEFAULT_CONFIG.builtInPresets
        : registeredPresetStates),
      ...(config?.builtInPresets || {}),
    },
    sitePatterns: config?.sitePatterns ?? DEFAULT_CONFIG.sitePatterns,
    rules: config?.rules ?? DEFAULT_CONFIG.rules,
  };

  return normalized;
}

function getStorageArea(areaName) {
  return chrome.storage[areaName];
}

async function loadStoredConfig() {
  const primaryStorage = getStorageArea(API_MOCK_CONFIG_STORAGE_AREA);
  const primaryResult = await primaryStorage.get(API_MOCK_STORAGE_KEY);
  if (Object.prototype.hasOwnProperty.call(primaryResult, API_MOCK_STORAGE_KEY)) {
    return normalizeConfig(primaryResult[API_MOCK_STORAGE_KEY]);
  }

  const legacyStorage = getStorageArea(API_MOCK_LEGACY_STORAGE_AREA);
  const legacyResult = await legacyStorage.get(API_MOCK_STORAGE_KEY);
  if (Object.prototype.hasOwnProperty.call(legacyResult, API_MOCK_STORAGE_KEY)) {
    const migratedConfig = normalizeConfig(legacyResult[API_MOCK_STORAGE_KEY]);
    await primaryStorage.set({ [API_MOCK_STORAGE_KEY]: migratedConfig });
    return migratedConfig;
  }

  return normalizeConfig();
}

async function saveStoredConfig(config) {
  const normalized = normalizeConfig(config);
  await getStorageArea(API_MOCK_CONFIG_STORAGE_AREA).set({
    [API_MOCK_STORAGE_KEY]: normalized,
  });
  return normalized;
}

function isStoredConfigChange(changes, areaName) {
  return (
    areaName === API_MOCK_CONFIG_STORAGE_AREA &&
    Object.prototype.hasOwnProperty.call(changes, API_MOCK_STORAGE_KEY)
  );
}

function getEffectiveConfig(config) {
  const normalized = normalizeConfig(config);
  const ruleIds = new Set();
  const effective = {
    enabled: normalized.enabled,
    sitePatterns: [...new Set(normalized.sitePatterns)],
    rules: normalized.rules.filter((rule) => {
      if (!rule.id) return true;
      if (ruleIds.has(rule.id)) return false;
      ruleIds.add(rule.id);
      return true;
    }),
  };

  if (!normalized.enabled) {
    return effective;
  }

  Object.entries(BUILTIN_PRESETS).forEach(([key, preset]) => {
    if (!normalized.builtInPresets?.[key]) return;

    preset.sitePatterns.forEach((pattern) => {
      if (!effective.sitePatterns.includes(pattern)) {
        effective.sitePatterns.push(pattern);
      }
    });
    preset.rules.forEach((rule) => {
      if (rule.id && ruleIds.has(rule.id)) return;
      if (rule.id) ruleIds.add(rule.id);
      effective.rules.push(rule);
    });
  });

  return effective;
}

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

function isEffectiveConfigEnabledForUrl(effective, url) {
  if (!effective.enabled || !url) return false;
  return effective.sitePatterns.some((pattern) =>
    matchesPattern(url, pattern, "wildcard"),
  );
}

function isSiteEnabledForUrl(config, url) {
  return isEffectiveConfigEnabledForUrl(getEffectiveConfig(config), url);
}

function getEnabledRulesForUrl(config, url) {
  const effective = getEffectiveConfig(config);
  if (!isEffectiveConfigEnabledForUrl(effective, url)) return [];
  return effective.rules.filter((rule) => rule.enabled);
}
