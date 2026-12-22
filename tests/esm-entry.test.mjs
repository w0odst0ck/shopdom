/**
 * ESM 入口与注入式调度测试
 *
 * 守住 ph-parsers 自己的公开面：VERSION、三个解析器命名导出、
 * detectPlatform/parseSearch/parseDetail，以及 createDispatch 的注入签名。
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

import * as api from '../src/index.mjs';
import { createDispatch } from '../src/dispatch.mjs';

globalThis.DOMParser = new JSDOM('').window.DOMParser;

test('入口导出 VERSION、detectPlatform、parseSearch、parseDetail', () => {
  assert.equal(api.VERSION, '0.1.0');
  assert.equal(typeof api.detectPlatform, 'function');
  assert.equal(typeof api.parseSearch, 'function');
  assert.equal(typeof api.parseDetail, 'function');
  assert.equal(typeof api.parseDetailSafe, 'function');
});

test('入口命名导出三个解析器且接口完整', () => {
  for (const name of ['ZKHParser', 'AlibabaParser', 'JDParser']) {
    const parser = api[name];
    assert.ok(parser, `${name} 未导出`);
    for (const fn of ['detect', 'parseSearch', 'parseDetail', 'toSearchRows', 'toDetailRows']) {
      assert.equal(typeof parser[fn], 'function', `${name}.${fn} 缺失`);
    }
  }
});

test('createDispatch 保持注入式签名', () => {
  const parser = {
    detect: () => true,
    detectPageType: () => 'detail',
    parseDetail: () => ({ title: '标题', attributes: { 品牌: 'X' } }),
  };
  const dispatch = createDispatch((platform) => (platform === 'zkh' ? parser : null));

  assert.equal(dispatch.detectPlatform('x'.repeat(100)), 'zkh');
  assert.equal(dispatch.detectPageType('<html></html>', 'zkh'), 'detail');
  assert.equal(dispatch.parseDetailSafe('zkh', '<html></html>').detail.title, '标题');
  assert.equal(dispatch.parseDetailSafe('nope', '<html></html>').detail, null);
});
