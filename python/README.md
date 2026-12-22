# shopdom (Python)

`shopdom` 把 [shopdom](https://github.com/w0odst0ck/shopdom) 的
JavaScript 解析器包装成 Python API。解析逻辑只有一份：Python 侧通过常驻
Node 子进程调用包内自带的 `shopdom.node.cjs`，用换行分隔 JSON 通信。

支持平台：`zkh`、`alibaba`（1688 / alibaba.com）、`jingdong`（京东）。

## 安装

```bash
pip install shopdom
```

Python 包本身没有运行时依赖，但需要宿主环境提供：

- **Node.js >= 18**（在 `PATH` 中，或用 `SHOPDOM_NODE` 指定路径）
- **jsdom >= 22**（由 Node 侧解析器使用）

在运行 Python 的项目里安装 jsdom：

```bash
npm install jsdom
```

桥接进程会按以下顺序查找 jsdom：

1. `SHOPDOM_NODE_PATH` 环境变量（一个或多个 `node_modules` 路径，用
   `os.pathsep` 分隔）
2. 继承的 `NODE_PATH`
3. 从包文件向上回溯到的 `node_modules`
4. 当前工作目录下的 `node_modules`

从源码仓库使用或 editable 安装时，通常无需配置；从 wheel 安装到
site-packages 时，在项目根目录运行即可，或显式设置：

```bash
export SHOPDOM_NODE_PATH=/path/to/your/project/node_modules
```

## 用法

```python
import shopdom

html = open("detail.html", encoding="utf-8").read()

print(shopdom.VERSION)              # "0.1.0"
print(shopdom.is_available())       # Node 在 PATH 且包内 dist 存在

platform = shopdom.detect_platform(html)   # "zkh" / "alibaba" / "jingdong" / None
detail = shopdom.parse_detail(html)        # dict | None；不传 platform 时自动识别
detail = shopdom.parse_detail(html, platform="alibaba")
rows = shopdom.parse_search(html)          # list[dict]
```

### `parse_detail_safe`

与 JS 侧 `parseDetailSafe` 保持同样的返回信封：

```python
result = shopdom.parse_detail_safe(html)
# {"detail": {...} | None, "reason": str | None}
if result["detail"] is None:
    print("not a credible detail page:", result["reason"])
```

解析失败不会抛异常；只有桥接层故障（Node 不可用、jsdom 缺失、超时等）
才抛 `shopdom.ShopdomError`：

```python
from shopdom import ShopdomError

try:
    detail = shopdom.parse_detail(html)
except ShopdomError as exc:
    print("bridge failed:", exc)
```

## 行为约定

- 常驻单例：首次调用时启动 Node，进程退出后下次调用自动重启。
- 单次调用超时 30 秒（可用 `SHOPDOM_TIMEOUT` 覆盖）；超时会杀掉进程并抛
  `ShopdomError`。
- HTML 上限 50MB，超过直接抛 `ShopdomError`。
- 线程安全：内部串行化请求。
- 环境变量：`SHOPDOM_NODE`、`SHOPDOM_NODE_PATH`、`SHOPDOM_TIMEOUT`。

## 从源码构建

```bash
./python/build-check.sh
```

脚本会执行 `node tools/build.mjs`、把 `dist/*` 复制到
`python/src/shopdom/_dist/`、用 uv（或 venv）安装 editable 包，并用
`tests/fixtures/` 真实样本跑一遍完整链路。

发布到 PyPI 前必须先构建并复制 JS 产物；`python/src/shopdom/_dist/`
是构建产物，不提交进 git。

## 版本同步

`python/pyproject.toml`、`python/src/shopdom/_bridge.py`、`package.json`
与 `src/index.mjs` 中的版本号必须一致。npm 与 PyPI 双渠道每次发布同一个
版本。