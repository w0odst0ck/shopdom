/**
 * 震坤行解析器回归测试
 *
 * 用真实搜索页 HTML 验证三个已修复的字段：
 * 品牌、制造商型号、单位。
 *
 * 运行：
 *   node tests/zkh-parser.test.mjs <页面 HTML 路径>
 *
 * 没有 HTML 时只跑不依赖页面的自检。
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';

import ZKHParser from '../src/parsers/zkh/index.mjs';

const DOMParserCtor = new JSDOM('').window.DOMParser;
globalThis.DOMParser = DOMParserCtor;

test('detect 对空串返回 false', () => {
  assert.equal(ZKHParser.detect(''), false);
});

test('有 parseSearch', () => {
  assert.equal(typeof ZKHParser.parseSearch, 'function');
});

test('有 toSearchRows', () => {
  assert.equal(typeof ZKHParser.toSearchRows, 'function');
});

// 品牌提取走真实解析器：构造最小卡片 DOM，避免和生产正则各写一份。
// 卡片本身没有品牌字段，解析器只从标题前缀取，所以最小 DOM 足够。
function cardHtml(title) {
  return `<div class="goods-item-wrap-new common-item-wrap">
    <div class="goods-name clamp2" title="${title}">${title}</div>
    <div class="clearfix metertitle material-no"><span>制造商型号：M1</span></div>
    <div class="unit">/个</div>
  </div>`;
}

const brandCases = [
  ['LONGDAI/龙代 室外马路灯', 'LONGDAI'],
  ['FSL/佛山照明 LED投光灯', 'FSL'],
  ['ZKH/震坤行 太阳能灯箱', 'ZKH'],
  ['无品牌前缀的商品标题', ''],
];

for (const [title, want] of brandCases) {
  test(`品牌提取：${title.slice(0, 24)} → ${want || '(空)'}`, () => {
    const got = ZKHParser.parseSearch(cardHtml(title))[0];
    const brand = got ? got.brand : '(解析失败)';
    assert.equal(brand, want, `得到 ${brand}`);
  });
}

// 兜底路径：卡片没有 .metertitle.material-no 节点时，
// 全文正则要能截到按钮词并剥掉尾部单位（型号内部斜杠必须保留）。
function cardWithoutModelNode(title, modelText) {
  return `<div class="goods-item-wrap-new common-item-wrap">
    <div class="goods-name clamp2" title="${title}">${title}</div>
    <div class="metertitle">订货编码：X1</div>
    <span>制造商型号：${modelText}</span>
    <span class="unit">/个</span>
    <span>对比</span><span>加购</span><span>加清单</span>
  </div>`;
}

const fallbackCases = [
  ['M1', 'M1/个对比加购加清单', 'M1'],
  ['FL-C01/200w/白光', 'FL-C01/200w/白光/套对比加购加清单', 'FL-C01/200w/白光'],
  ['60*100cm', '60*100cm/个对比加购', '60*100cm'],
];

for (const [title, modelText, want] of fallbackCases) {
  test(`型号兜底路径（无 material-no 节点）：${want}`, () => {
    const got = ZKHParser.parseSearch(cardWithoutModelNode(title, modelText))[0];
    const model = got ? got.model : '(解析失败)';
    assert.equal(model, want, `得到 ${model}`);
  });
}

const pagePath = process.argv[2];
if (pagePath) {
  test('真实页面解析', () => {
    const html = readFileSync(pagePath, 'utf8');
    const results = ZKHParser.parseSearch(html);

    assert.ok(results.length > 0, '解析出商品');
    assert.equal(ZKHParser.detect(html), true, 'detect 命中');
    assert.equal(ZKHParser.detectPageType(html), 'search', '识别为搜索页');

    const dirtyModel = results.filter((r) => /对比|加购|加清单|收藏/.test(r.model || ''));
    assert.equal(dirtyModel.length, 0, `${dirtyModel.length} 条型号含按钮文字`);

    const withBrand = results.filter((r) => r.brand);
    assert.equal(withBrand.length, results.length, `${withBrand.length}/${results.length} 品牌已提取`);

    const badUnit = results.filter((r) => (r.unit || '').startsWith('/'));
    assert.equal(badUnit.length, 0, `${badUnit.length} 条单位带前导斜杠`);

    const badPrice = results.filter((r) => !(typeof r.price === 'number' && r.price >= 0));
    assert.equal(badPrice.length, 0, `${badPrice.length} 条价格异常`);

    const noTitle = results.filter((r) => !r.title);
    assert.equal(noTitle.length, 0, `${noTitle.length} 条标题缺失`);

    const rows = ZKHParser.toSearchRows(results);
    assert.equal(rows.length, results.length, '转表格行数量一致');
    assert.ok(rows.length > 0 && '品牌' in rows[0], '表格含品牌列');
  });
}