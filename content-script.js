const PAGE_CONFIG_EVENT = "API_MOCK_EXTENSION_CONFIG";

function injectPageInterceptor() {
  if (document.documentElement.dataset.apiMockInjected === "true") return Promise.resolve();
  document.documentElement.dataset.apiMockInjected = "true";

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("page-interceptor.js");
    script.onload = () => {
      script.remove();
      resolve();
    };
    (document.head || document.documentElement).appendChild(script);
  });
}

function sendConfigToPage(config) {
  window.postMessage(
    {
      source: "api-mock-extension",
      type: PAGE_CONFIG_EVENT,
      payload: {
        enabled: isSiteEnabledForUrl(config, location.href),
        rules: getEnabledRulesForUrl(config, location.href)
      }
    },
    "*"
  );
}

async function loadAndSendConfig() {
  const result = await chrome.storage.sync.get(API_MOCK_STORAGE_KEY);
  sendConfigToPage(result[API_MOCK_STORAGE_KEY] || DEFAULT_CONFIG);
}

injectPageInterceptor().then(loadAndSendConfig);

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "sync" && changes[API_MOCK_STORAGE_KEY]) {
    sendConfigToPage(changes[API_MOCK_STORAGE_KEY].newValue || DEFAULT_CONFIG);
  }
});
