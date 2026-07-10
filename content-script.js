const PAGE_CONFIG_EVENT = "API_MOCK_EXTENSION_CONFIG";

function sendConfigToPage(config) {
  window.postMessage(
    {
      source: "api-mock-extension",
      type: PAGE_CONFIG_EVENT,
      payload: {
        enabled: isSiteEnabledForUrl(config, location.href),
        rules: getEnabledRulesForUrl(config, location.href),
      },
    },
    "*",
  );
}

async function loadAndSendConfig() {
  sendConfigToPage(await loadStoredConfig());
}

loadAndSendConfig();

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (isStoredConfigChange(changes, areaName)) {
    sendConfigToPage(normalizeConfig(changes[API_MOCK_STORAGE_KEY].newValue));
  }
});
