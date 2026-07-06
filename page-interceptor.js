(function () {
  "use strict";

  const CONFIG_EVENT = "API_MOCK_EXTENSION_CONFIG";
  const originalFetch = window.fetch;
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  let currentConfig = { enabled: false, rules: [] };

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

  function findRule(url) {
    if (!currentConfig.enabled) return null;
    return (currentConfig.rules || []).find((rule) => {
      return (
        rule.enabled && matchesPattern(url, rule.apiPattern, rule.matchType)
      );
    });
  }

  function parseMaybeJson(value) {
    try {
      return JSON.parse(value);
    } catch (_error) {
      return null;
    }
  }

  function isPlainObject(value) {
    return Object.prototype.toString.call(value) === "[object Object]";
  }

  function mergeJson(target, source) {
    if (!isPlainObject(target) || !isPlainObject(source)) {
      return source;
    }

    const result = { ...target };
    Object.entries(source).forEach(([key, value]) => {
      result[key] =
        isPlainObject(value) && isPlainObject(result[key])
          ? mergeJson(result[key], value)
          : value;
    });
    return result;
  }

  function buildMockBody(originalText, rule) {
    const mockBody = String(rule.mockBody || "");
    if (rule.mockMode !== "mergeJson") {
      return mockBody;
    }

    const originalJson = parseMaybeJson(originalText);
    const mockJson = parseMaybeJson(mockBody);
    if (originalJson === null || mockJson === null) {
      return mockBody;
    }

    return JSON.stringify(mergeJson(originalJson, mockJson));
  }

  function getFetchUrl(input) {
    if (typeof input === "string") return new URL(input, location.href).href;
    if (input instanceof URL) return input.href;
    return input?.url ? new URL(input.url, location.href).href : "";
  }

  function cloneHeaders(headers) {
    const cloned = new Headers(headers);
    cloned.set("x-api-mock", "true");
    return cloned;
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.data?.source !== "api-mock-extension")
      return;
    if (event.data.type !== CONFIG_EVENT) return;
    currentConfig = event.data.payload || { enabled: false, rules: [] };
  });

  window.fetch = async function apiMockFetch(input, init) {
    const requestUrl = getFetchUrl(input);
    const rule = findRule(requestUrl);

    if (!rule) {
      return originalFetch.apply(this, arguments);
    }

    const response = await originalFetch.apply(this, arguments);
    const originalText = await response.clone().text();
    const mockText = buildMockBody(originalText, rule);
    const headers = cloneHeaders(response.headers);

    if (parseMaybeJson(mockText) !== null && !headers.has("content-type")) {
      headers.set("content-type", "application/json; charset=utf-8");
    }

    return new Response(mockText, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };

  XMLHttpRequest.prototype.open = function apiMockOpen(method, url) {
    this.__apiMockUrl = new URL(url, location.href).href;
    return originalOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function apiMockSend() {
    const rule = findRule(this.__apiMockUrl || "");

    if (rule) {
      this.addEventListener(
        "readystatechange",
        function apiMockReadyStateChange() {
          if (this.readyState !== 4) return;
          if (
            this.responseType &&
            this.responseType !== "text" &&
            this.responseType !== "json"
          )
            return;

          try {
            const originalText =
              this.responseType === "json"
                ? JSON.stringify(this.response)
                : this.responseText || "";
            const mockText = buildMockBody(originalText, rule);

            Object.defineProperty(this, "responseText", { value: mockText });
            Object.defineProperty(this, "response", {
              value:
                this.responseType === "json"
                  ? parseMaybeJson(mockText)
                  : mockText,
            });
          } catch (error) {
            console.warn("[API Mock] Failed to rewrite XHR response:", error);
          }
        },
      );
    }

    return originalSend.apply(this, arguments);
  };
})();
