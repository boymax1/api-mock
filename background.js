importScripts("shared-config.js");

const ENABLED_ICON = {
  16: "public/tap_enable.png",
  32: "public/tap_enable.png",
  48: "public/tap_enable.png",
  128: "public/tap_enable.png"
};

const DISABLED_ICON = {
  16: "public/tap_disable.png",
  32: "public/tap_disable.png",
  48: "public/tap_disable.png",
  128: "public/tap_disable.png"
};

async function getConfig() {
  const result = await chrome.storage.sync.get(API_MOCK_STORAGE_KEY);
  return result[API_MOCK_STORAGE_KEY] || DEFAULT_CONFIG;
}

async function updateActionIcon(tabId, url) {
  if (!tabId || !url || !/^https?:\/\//.test(url)) {
    return;
  }

  const config = await getConfig();
  const isActive = isSiteEnabledForUrl(config, url);
  await chrome.action.setIcon({
    tabId,
    path: isActive ? ENABLED_ICON : DISABLED_ICON
  });
  await chrome.action.setTitle({
    tabId,
    title: isActive ? "API Mock 已启用" : "API Mock 未启用"
  });
}

async function updateAllTabs() {
  const tabs = await chrome.tabs.query({});
  await Promise.all(tabs.map((tab) => updateActionIcon(tab.id, tab.url)));
}

chrome.runtime.onInstalled.addListener(async () => {
  const result = await chrome.storage.sync.get(API_MOCK_STORAGE_KEY);
  if (!result[API_MOCK_STORAGE_KEY]) {
    await chrome.storage.sync.set({ [API_MOCK_STORAGE_KEY]: DEFAULT_CONFIG });
  }
  await updateAllTabs();
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId);
  await updateActionIcon(tabId, tab.url);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === "complete") {
    updateActionIcon(tabId, tab.url);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "sync" && changes[API_MOCK_STORAGE_KEY]) {
    updateAllTabs();
  }
});
