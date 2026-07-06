# API Mock Chrome Extension

用于将指定网站里的指定 API 响应替换为配置的 mock 数据。

## 环境要求

- Chrome **111** 或更高版本（扩展在 `document_start` 通过 `world: "MAIN"` 注入页面拦截脚本，需 Chrome 111+）

## 安装

1. 打开 Chrome 扩展管理页：`chrome://extensions/`
2. 打开右上角“开发者模式”
3. 点击“加载已解压的扩展程序”
4. 选择当前项目目录

## 配置

在扩展详情页点击“扩展程序选项”，或右键扩展图标进入配置页。

- 适用网站：每行一个通配符，例如 `https://www.example.com/*`
- API 匹配：支持通配符或正则，例如 `*/api/get_ad_list*`
- 替换响应：直接使用 Mock 数据作为接口响应体
- 合并 JSON：等待原接口返回后，将 Mock JSON 深度合并到原 JSON 响应里

当当前 Tab URL 命中“适用网站”时，扩展图标会显示 `public/tap_enable.png`；未命中时显示 `public/tap_disable.png`。
