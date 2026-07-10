const enabledInput = document.querySelector("#enabled");
const builtInPresetsContainer = document.querySelector("#builtInPresets");
const sitePatternsInput = document.querySelector("#sitePatterns");
const rulesContainer = document.querySelector("#rules");
const ruleTemplate = document.querySelector("#ruleTemplate");
const saveButton = document.querySelector("#save");
const addRuleButton = document.querySelector("#addRule");
const resetButton = document.querySelector("#reset");
const statusText = document.querySelector("#status");
let preservedBuiltInPresets = {};

function renderBuiltInPresets(config) {
  builtInPresetsContainer.replaceChildren();
  const buildInPresets = Object.entries(BUILTIN_PRESETS);
  if (buildInPresets.length === 0) {
    builtInPresetsContainer.textContent = "暂无";
    return;
  }

  buildInPresets.forEach(([key, preset]) => {
    const label = document.createElement("label");
    label.className = "switch preset-switch";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.presetKey = key;
    input.checked = Boolean(config.builtInPresets[key]);

    const text = document.createElement("span");
    text.textContent = preset.label;

    label.append(input, text);
    builtInPresetsContainer.append(label);
  });
}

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
  const normalized = normalizeConfig(config);
  const unknownPresetStates = Object.fromEntries(
    Object.entries(preservedBuiltInPresets).filter(
      ([key]) => !Object.prototype.hasOwnProperty.call(BUILTIN_PRESETS, key),
    ),
  );
  preservedBuiltInPresets = {
    ...unknownPresetStates,
    ...normalized.builtInPresets,
  };

  enabledInput.checked = normalized.enabled;
  renderBuiltInPresets(normalized);
  sitePatternsInput.value = (normalized.sitePatterns || []).join("\n");
  rulesContainer.replaceChildren();
  (normalized.rules || []).forEach(createRule);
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

function getBuiltInPresetsFromForm() {
  const builtInPresets = { ...preservedBuiltInPresets };
  builtInPresetsContainer
    .querySelectorAll("[data-preset-key]")
    .forEach((input) => {
      builtInPresets[input.dataset.presetKey] = input.checked;
    });
  return builtInPresets;
}

function parseSitePatternsInput(value) {
  return value
    .split("\n")
    .map((pattern) => pattern.trim())
    .filter((pattern) => pattern && !pattern.startsWith("# "));
}

function getConfigFromForm() {
  return {
    enabled: enabledInput.checked,
    builtInPresets: getBuiltInPresetsFromForm(),
    sitePatterns: parseSitePatternsInput(sitePatternsInput.value),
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
  renderConfig(await loadStoredConfig());
}

async function saveConfig() {
  const config = getConfigFromForm();
  const validationError = validateConfig(config);
  if (validationError) {
    setStatus(validationError, true);
    return;
  }

  try {
    await saveStoredConfig(config);
    setStatus(`配置已保存：${new Date().toLocaleString()}`);
  } catch (error) {
    console.error("[API Mock] Failed to save config:", error);
    setStatus("保存配置失败，请检查 Mock 数据大小或浏览器存储权限。", true);
  }
}

addRuleButton.addEventListener("click", () => createRule());
saveButton.addEventListener("click", saveConfig);
resetButton.addEventListener("click", () => {
  renderConfig(DEFAULT_CONFIG);
  setStatus("已恢复示例配置，点击保存后生效。");
});

loadConfig();
