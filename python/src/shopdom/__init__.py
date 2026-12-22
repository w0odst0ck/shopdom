"""Python bindings for shopdom, the product-page DOM parsers.

The parsers live in a single JavaScript bundle shipped inside this package
(``shopdom/_dist/shopdom.node.cjs``).  Calls are forwarded to a long-lived
Node.js child process, so Node.js >= 18 and jsdom must be available on the
host.  See the package README for setup details.
"""

from __future__ import annotations

from ._bridge import (
    VERSION,
    ShopdomError,
    detect_platform,
    is_available,
    parse_detail,
    parse_detail_safe,
    parse_search,
)

__version__ = VERSION

__all__ = [
    "VERSION",
    "ShopdomError",
    "__version__",
    "detect_platform",
    "is_available",
    "parse_detail",
    "parse_detail_safe",
    "parse_search",
]