const enabledInput = document.querySelector("#enabled");
const sitePatternsInput = document.querySelector("#sitePatterns");
const rulesContainer = document.querySelector("#rules");
const ruleTemplate = document.querySelector("#ruleTemplate");
const saveButton = document.querySelector("#save");
const addRuleButton = document.querySelector("#addRule");
const resetButton = document.querySelector("#reset");
const statusText = document.querySelector("#status");

function createRule(rule = {}) {
  const fragment = ruleTemplate.content.cloneNode(true);
  const element = fragment.querySelector(".rule");

  element.dataset.id = rule.id || crypto.randomUUID();
  element.querySelector(".rule-enabled").checked = rule.enabled ?? true;
  element.querySelector(".api-pattern").value = rule.apiPattern || "";
  element.querySelector(".match-type").value = rule.matchType || "wildcard";
  element.querySelector(".mock-mode").value = rule.mockMode || "replace";
  element.querySelector(".mock-body").value = rule.mockBody || "";
  element.querySelector(".remove-rule").addEventListener("click", () => {
    element.remove();
  });

  rulesContainer.appendChild(fragment);
}

function renderConfig(config) {
  enabledInput.checked = config.enabled;
  sitePatternsInput.value = (config.sitePatterns || []).join("\n");
  rulesContainer.replaceChildren();
  (config.rules || []).forEach(createRule);
}

function getRulesFromForm() {
  return Array.from(rulesContainer.querySelectorAll(".rule")).map(
    (element) => ({
      id: element.dataset.id || crypto.randomUUID(),
      enabled: element.querySelector(".rule-enabled").checked,
      apiPattern: element.querySelector(".api-pattern").value.trim(),
      matchType: element.querySelector(".match-type").value,
      mockMode: element.querySelector(".mock-mode").value,
      mockBody: element.querySelector(".mock-body").value,
    }),
  );
}

function getConfigFromForm() {
  return {
    enabled: enabledInput.checked,
    sitePatterns: sitePatternsInput.value
      .split("\n")
      .map((pattern) => pattern.trim())
      .filter(Boolean),
    rules: getRulesFromForm(),
  };
}

function validateConfig(config) {
  if (!config.sitePatterns.length) {
    return "请至少配置一个适用网站。";
  }

  const invalidRule = config.rules.find((rule) => !rule.apiPattern);
  if (invalidRule) {
    return "请填写所有启用或未启用规则的 API 匹配。";
  }

  const invalidJsonRule = config.rules.find((rule) => {
    if (rule.mockMode !== "mergeJson") return false;
    try {
      JSON.parse(rule.mockBody);
      return false;
    } catch (_error) {
      return true;
    }
  });
  if (invalidJsonRule) {
    return "合并 JSON 模式下，Mock 数据必须是合法 JSON。";
  }

  return "";
}

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle("error", isError);
}

async function loadConfig() {
  const result = await chrome.storage.sync.get(API_MOCK_STORAGE_KEY);
  renderConfig(result[API_MOCK_STORAGE_KEY] || DEFAULT_CONFIG);
}

async function saveConfig() {
  const config = getConfigFromForm();
  const validationError = validateConfig(config);
  if (validationError) {
    setStatus(validationError, true);
    return;
  }

  await chrome.storage.sync.set({ [API_MOCK_STORAGE_KEY]: config });
  setStatus(`配置已保存：${new Date().toLocaleString()}`);
}

addRuleButton.addEventListener("click", () => createRule());
saveButton.addEventListener("click", saveConfig);
resetButton.addEventListener("click", () => {
  renderConfig(DEFAULT_CONFIG);
  setStatus("已恢复示例配置，点击保存后生效。");
});

loadConfig();
