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
  const result = await chrome.storage.sync.get(API_MOCK_STORAGE_KEY);
  sendConfigToPage(result[API_MOCK_STORAGE_KEY] || DEFAULT_CONFIG);
}

loadAndSendConfig();

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "sync" && changes[API_MOCK_STORAGE_KEY]) {
    sendConfigToPage(changes[API_MOCK_STORAGE_KEY].newValue || DEFAULT_CONFIG);
  }
});
