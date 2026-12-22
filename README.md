# shopdom

电商商品页 DOM 解析库 —— 一份源码，三种运行环境。通用公共资产：Node、Python、浏览器扩展直接复用，不绑定任何特定项目。

内置平台：zkh / 1688(alibaba) / jd(jingdong)。

| 环境 | 安装 | 用法 |
|---|---|---|
| Python | `pip install shopdom` | Node 常驻子进程桥（JSONL 协议） |
| Node | `npm install shopdom` | `require('shopdom')` / `import from 'shopdom'` |
| 浏览器扩展 | 构建产物 `dist/shopdom.iife.js` | `<script>` 引入，全局 `Shopdom` |

## 设计原则

- **解析器纯逻辑**：只吃 HTML 字符串，不碰网络、不碰浏览器 API（jsdom 模拟 DOM）
- **调度与加载分离**：`dispatch` 只管「识别平台 / 判可信 / 路由」，解析器怎么被加载（Node import / 浏览器 script 标签）由各宿主注入 —— 同一份调度逻辑跑在三种环境
- **不抛异常契约**：解析失败返回空结果而不是异常，降级路径由调用方决定
- **映射收口**：平台字段 → 统一字段（`mapping`），多平台一条线

## 使用（Node）

```js
import { detectPlatform, parseDetail, withDomParser } from 'shopdom';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('');
const dispatch = withDomParser(dom.window.DOMParser);

const platform = dispatch.detectPlatform(html);        // 'zkh' | 'alibaba' | 'jingdong' | null
const result = dispatch.parseDetailSafe(platform, html); // { ok, detail, reason }
```

## 开发

```bash
npm install        # jsdom
npm test          # node --test，全平台解析测试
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
  mapping.mjs       # 平台字段 → 统一字段
  index.mjs         # 入口
dist/               # 构建产物（CI 生成）
  shopdom.node.cjs
  shopdom.iife.js
python/             # PyPI 包装（wheel 内嵌 dist + 桥）
```

## 版本纪律

- 单一真源 = `src/`，`dist/` 由 CI 生成；手改 dist 无效
- 语义化版本：解析规则变更（选择器、字段口径）至少 minor
- CHANGELOG.md 记每个版本的解析行为变化

MIT License.
