# ph-parsers

商品页 DOM 解析器库 —— zkh / 1688(alibaba) / jd(jingdong) 三平台，单一真源。

一份 JS 源码，三种交付形态：

| 消费者 | 渠道 | 接法 |
|---|---|---|
| Python | `pip install ph-parsers` | Node 常驻子进程桥（JSONL） |
| Node | `npm install ph-parsers` | `require('ph-parsers')` |
| 浏览器扩展 | 构建产物 `dist/ph-parsers.iife.js` | `<script>` 全局 `PHParsers` |

## 设计原则（继承自 PageHarvest shared/）

- **解析器纯逻辑**：只吃 HTML 字符串，不碰网络、不碰浏览器 API（jsdom 模拟 DOM）
- **调度与加载分离**：`dispatch-core` 只管「识别平台 / 判可信 / 路由」，解析器怎么被加载（Node vm / 浏览器 script 标签）由各宿主注入 —— 这是同一个调度逻辑能跑在三种环境的前提
- **不抛异常契约**：解析失败返回 `{ ok: false, ... }`，调用方决定降级路径
- **映射收口**：平台字段 → 统一字段（`mapping.js`），三平台一条线

## 开发

```bash
npm install        # jsdom
npm test          # node --test，全平台对拍
```

## 目录

```
src/
  parsers/
    zkh/index.mjs
    alibaba/index.mjs
    jingdong/index.mjs
    shared/dom.mjs
  dispatch.mjs      # REGISTRY + 可信度检查 + 路由（注入式）
  mapping.mjs
dist/               # 构建产物（CI 生成，提交供直接引用）
  ph-parsers.node.cjs
  ph-parsers.iife.js
python/             # PyPI 包装（wheel 内嵌 dist + 桥）
```

## 版本纪律

- 单一真源 = `src/`，`dist/` 由 CI 生成；手改 dist 无效
- 语义化版本：解析规则变更（选择器、字段口径）至少 minor
- CHANGELOG.md 记每个版本的解析行为变化
