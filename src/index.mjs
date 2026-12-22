/**
 * ph-parsers 公共入口
 *
 * 只做模块聚合：平台识别、详情/搜索解析、字段映射与三个解析器的命名导出。
 * 解析器保持纯逻辑，DOMParser 由宿主环境提供（Node 侧用 jsdom 注入）。
 */

import ZKHParser from './parsers/zkh/index.mjs';
import AlibabaParser from './parsers/alibaba/index.mjs';
import JDParser from './parsers/jingdong/index.mjs';
import {
  loadParser,
  detectPlatform,
  parseDetailSafe,
} from './dispatch.mjs';

export const VERSION = '0.1.0';

export { ZKHParser, AlibabaParser, JDParser };

export {
  REGISTRY,
  PLATFORM_HOSTS,
  isCredibleDetail,
  createDispatch,
  loadParser,
  loadAll,
  detectPlatform,
  platformFromUrl,
  detectPageType,
  parseDetailSafe,
} from './dispatch.mjs';

export {
  UNIFIED_DETAIL_FIELDS,
  UNIFIED_PRODUCT_FIELDS,
  DETAIL_FIELD_MAP,
  toUnifiedDetail,
  toUnifiedProduct,
  toUnifiedProducts,
} from './mapping.mjs';

/**
 * 解析搜索页。
 * @param {string} platform zkh | alibaba | jingdong
 * @param {string} html
 * @returns {object[]} 解析失败或平台未知时返回空数组
 */
export function parseSearch(platform, html) {
  const parser = loadParser(platform);
  if (!parser || typeof parser.parseSearch !== 'function') return [];
  try {
    return parser.parseSearch(html);
  } catch (error) {
    return [];
  }
}

/**
 * 解析详情页（原始字段，不做详情页可信度检查）。
 * 需要可信度包装时用 parseDetailSafe(platform, html)。
 * @param {string} platform zkh | alibaba | jingdong
 * @param {string} html
 * @returns {object|null} 解析失败或平台未知时返回 null
 */
export function parseDetail(platform, html) {
  const parser = loadParser(platform);
  if (!parser || typeof parser.parseDetail !== 'function') return null;
  try {
    return parser.parseDetail(html);
  } catch (error) {
    return null;
  }
}

const PHParsers = {
  VERSION,
  ZKHParser,
  AlibabaParser,
  JDParser,
  detectPlatform,
  parseDetail,
  parseSearch,
  parseDetailSafe,
};

export default PHParsers;
