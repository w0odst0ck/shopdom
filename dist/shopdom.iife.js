var Shopdom = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.mjs
  var index_exports = {};
  __export(index_exports, {
    AlibabaParser: () => alibaba_default,
    DETAIL_FIELD_MAP: () => DETAIL_FIELD_MAP,
    JDParser: () => jingdong_default,
    PLATFORM_HOSTS: () => PLATFORM_HOSTS,
    REGISTRY: () => REGISTRY,
    UNIFIED_DETAIL_FIELDS: () => UNIFIED_DETAIL_FIELDS,
    UNIFIED_PRODUCT_FIELDS: () => UNIFIED_PRODUCT_FIELDS,
    VERSION: () => VERSION,
    ZKHParser: () => zkh_default,
    createDispatch: () => createDispatch,
    default: () => index_default,
    detectPageType: () => detectPageType,
    detectPlatform: () => detectPlatform,
    isCredibleDetail: () => isCredibleDetail,
    loadAll: () => loadAll,
    loadParser: () => loadParser,
    parseDetail: () => parseDetail,
    parseDetailSafe: () => parseDetailSafe,
    parseSearch: () => parseSearch,
    platformFromUrl: () => platformFromUrl,
    toUnifiedDetail: () => toUnifiedDetail,
    toUnifiedProduct: () => toUnifiedProduct,
    toUnifiedProducts: () => toUnifiedProducts
  });

  // src/parsers/shared/dom.mjs
  function parseHtml(html) {
    const parser = new DOMParser();
    return parser.parseFromString(html, "text/html");
  }

  // src/parsers/zkh/index.mjs
  var ZKHParser = /* @__PURE__ */ (() => {
    function detect(html) {
      if (html.includes("zkh.com") || html.includes("private.zkh.com") || html.includes("\u9707\u5764\u884C") || html.includes("goods-item-wrap-new")) {
        return true;
      }
      const priceArea = html.includes("sku-price-wrap") || html.includes("sku-price");
      const paramArea = html.includes("params-wrap") || html.includes("params-item");
      const skuNumber = html.includes("sku-number");
      return priceArea && paramArea || priceArea && skuNumber;
    }
    function isSearchPage(html) {
      return html.includes("goods-item-wrap-new") || html.includes("/search?keywords=") || /class="[^"]*goods-item[^"]*"/.test(html);
    }
    function isDetailPage(html) {
      if (!detect(html) || isSearchPage(html)) return false;
      if (html.includes("sku-number") || html.includes("sku-price-wrap-new") || html.includes("gallery-slick-box")) {
        return true;
      }
      const hasPriceLabel = html.includes("\u5B98\u7F51\u4EF7") || html.includes("\u4F1A\u5458\u4EF7");
      const hasProductImage = html.includes("private.zkh.com/PRODUCT/");
      const hasBrandLabel = html.includes("\u54C1\u724C\u540D\u79F0") || html.includes("\u5546\u54C1\u578B\u53F7");
      return hasProductImage && (hasPriceLabel || hasBrandLabel);
    }
    function detectPageType2(html) {
      if (isSearchPage(html)) return "search";
      if (isDetailPage(html)) return "detail";
      return "unknown";
    }
    function text(el) {
      return el ? el.textContent.trim() : "";
    }
    function attr(el, name) {
      return el ? (el.getAttribute(name) || "").trim() : "";
    }
    function parseSearch2(html) {
      const doc = parseHtml(html);
      const results = [];
      const items = doc.querySelectorAll(
        '.goods-item-wrap-new, [class*="goods-item-wrap"], [class*="product-item"], .common-item-wrap'
      );
      for (const item of items) {
        try {
          const p = {};
          const titleEl = item.querySelector('[class*="goods-name"], [class*="goods-name"]');
          p.title = attr(titleEl, "title") || text(titleEl);
          if (!p.title) {
            const fallbackEl = item.querySelector('a[href*="zkh"], a[href*="product"], h3, h4');
            p.title = text(fallbackEl);
          }
          if (!p.title) continue;
          const intEl = item.querySelector('.integer, [class*="integer"]');
          const decEl = item.querySelector('.decimal, [class*="decimal"]');
          let priceStr = "";
          if (intEl) {
            priceStr = text(intEl);
            if (decEl) priceStr += text(decEl);
          }
          p.price = parseFloat(priceStr) || 0;
          if (p.price === 0) {
            const priceMatch = item.textContent.replace(/,/g, "").match(/[¥￥]?\s*(\d+(?:\.\d+)?)/);
            p.price = priceMatch ? parseFloat(priceMatch[1]) : 0;
          }
          const linkEl = item.querySelector('a[href*="zkh"], a[href*="product"], a[href*="item"]');
          let link = attr(linkEl, "href") || "";
          if (link && !link.startsWith("http")) {
            if (link.startsWith("//")) {
              link = "https:" + link;
            } else if (link.startsWith("/")) {
              link = "https://www.zkh.com" + link;
            }
          }
          p.link = link;
          const idMatch = link.match(/\/item\/([^./?]+)/);
          p.product_id = idMatch ? idMatch[1] : "";
          const imgEl = item.querySelector("img");
          p.image = attr(imgEl, "src") || attr(imgEl, "data-src") || "";
          const brandMatch = p.title.match(/^([A-Za-z][A-Za-z0-9''&.\-]*)\//);
          p.brand = brandMatch ? brandMatch[1] : "";
          const modelEl = item.querySelector(".metertitle.material-no span");
          if (modelEl) {
            p.model = text(modelEl).replace(/^制造商型号[：:]\s*/, "").trim();
          } else {
            const allText = item.textContent;
            const modelMatch = allText.match(
              /制造商型号[：:]\s*(.+?)(?=对比|加购|加清单|收藏|$)/
            );
            p.model = modelMatch ? modelMatch[1].trim().replace(/\/(个|套|只|支|台|组|件|箱|包|桶|卷|米|千克|公斤|盒)$/, "").trim() : "";
          }
          const unitEl = item.querySelector('[class*="unit"]');
          p.unit = text(unitEl).replace(/^\/+/, "");
          p.tags = [];
          results.push(p);
        } catch (e) {
        }
      }
      return results;
    }
    function parseDetail2(html) {
      const doc = parseHtml(html);
      const detail = {};
      detail.title = extractTitle(doc, html);
      detail.product_id = extractProductId(html);
      detail.sku_code = extractSkuCode(doc, html) || detail.product_id;
      detail.brand = extractParam(doc, "\u54C1\u724C\u540D\u79F0") || extractParam(doc, "\u54C1\u724C");
      detail.model = extractParam(doc, "\u5546\u54C1\u578B\u53F7") || extractParam(doc, "\u5236\u9020\u5546\u578B\u53F7") || extractParam(doc, "\u578B\u53F7");
      const [priceMin, priceMax] = extractPrice(doc, html);
      detail.price_min = priceMin;
      detail.price_max = priceMax;
      detail.attributes = extractAttributes(doc);
      detail.sku_variants = extractSkuVariants(doc, html);
      detail.sku_count = detail.sku_variants.length;
      detail.main_images = extractMainImages(doc, html);
      detail.delivery_info = extractDeliveryInfo(doc);
      detail.stock_status = "";
      if (detail.delivery_info) {
        if (detail.delivery_info.includes("\u73B0\u8D27")) {
          detail.stock_status = "\u73B0\u8D27";
        } else if (detail.delivery_info.includes("\u9884\u5B9A") || detail.delivery_info.includes("\u9884\u552E")) {
          detail.stock_status = "\u9884\u552E";
        }
      }
      detail.ship_from = extractShipFrom(doc, html);
      detail.tags = extractTags(html);
      detail.min_order = extractMinOrder(html);
      detail.description = extractDescription(doc, html);
      return detail;
    }
    function extractTitle(doc, html) {
      const titleTag = doc.querySelector("title");
      if (titleTag) {
        let t = text(titleTag);
        t = t.replace(/\s*[-–—]震坤行$/, "").trim();
        if (t && t.length >= 4) return t;
      }
      const selectors = [
        ".goods-title",
        ".name",
        ".item-header",
        "h1",
        ".product-name",
        ".goods-name",
        ".product-title",
        '[class*="detail-title"]',
        '[class*="product-name"]'
      ];
      for (const sel of selectors) {
        const el = doc.querySelector(sel);
        if (el) {
          const t = text(el);
          if (t && t.length >= 4) return t;
        }
      }
      const m = html.match(/"title":\s*"([^"]+)"/);
      return m ? m[1] : "";
    }
    function extractProductId(html) {
      const m = html.match(/data-sf-original-src="[^"]*BIG_([A-Z0-9]+)_\d+/);
      if (m) return m[1];
      const m2 = html.match(/"productId":\s*"([A-Z0-9]+)"/);
      if (m2) return m2[1];
      const m3 = html.match(/"proGroupNo":\s*"([A-Z0-9]+)"/);
      if (m3) return m3[1];
      const m4 = html.match(/\/item\/([^./?]+)/);
      if (m4) return m4[1];
      const m5 = html.match(/saved from url=\(\d+\)(https?:\/\/[^\s"]+)/);
      if (m5) {
        const m6 = m5[1].match(/\/item\/([^./?]+)/);
        if (m6) return m6[1];
      }
      const m7 = html.match(/PRO_([A-Z0-9]+)_\d+\.(?:jpg|jpeg|png|webp)/i);
      if (m7) return m7[1];
      return "";
    }
    function extractSkuCode(doc, html) {
      const skuEl = doc.querySelector('.clearfix.sku-number, [class*="sku-number"]');
      if (skuEl) {
        const t = text(skuEl);
        const m2 = t.match(/([A-Z]{2}\d+)/);
        if (m2) return m2[1];
      }
      const m = html.match(/订货编码[：:]\s*([A-Z]{2}\d+)/);
      return m ? m[1] : "";
    }
    function extractParam(doc, key) {
      for (const item of doc.querySelectorAll(".params-wrap .params-item, .params-item, .param-item")) {
        const t = text(item);
        if (t.startsWith(key)) return t.replace(/^[^：:]*[：:]/, "").trim();
      }
      const all = doc.querySelectorAll("span, div, label, dt, th");
      for (const el of all) {
        const t = text(el);
        if (t !== key && t !== `${key}\uFF1A` && t !== `${key}:`) continue;
        let sib = el.nextElementSibling;
        while (sib) {
          const v = text(sib);
          if (v && v !== "?") return v;
          sib = sib.nextElementSibling;
        }
        const parentSib = el.parentElement?.nextElementSibling;
        if (parentSib) {
          const v = text(parentSib);
          if (v && v !== "?") return v;
        }
      }
      return "";
    }
    function extractPrice(doc, html) {
      const priceAreas = doc.querySelectorAll(
        '.sku-price-wrap-new, [class*="sku-price"], [class*="skuPriceWrap"], [class*="wrapFlex"]'
      );
      for (const pa of priceAreas) {
        const t = text(pa);
        const m2 = t.match(/[¥￥]?\s*([\d.]+)\s*\/\s*\S+/);
        if (m2) {
          const val = parseFloat(m2[1]);
          if (val > 0) return [val, val];
        }
      }
      for (const el of doc.querySelectorAll("span, div")) {
        if (text(el) !== "\u5B98\u7F51\u4EF7") continue;
        const box = el.parentElement;
        if (!box) continue;
        const t = text(box);
        const m2 = t.match(/[￥¥]\s*([\d.]+)/);
        if (m2) {
          const val = parseFloat(m2[1]);
          if (val > 0) return [val, val];
        }
      }
      const m = html.match(/官网价[官网价\s￥¥]*([\d.]+)/);
      if (m) {
        const val = parseFloat(m[1]);
        if (val > 0) return [val, val];
      }
      const priceMatch = html.replace(/,/g, "").match(/[¥￥]\s*([\d]+(?:\.[\d]+)?)/);
      if (priceMatch) {
        const val = parseFloat(priceMatch[1]);
        if (val > 0) return [val, val];
      }
      return [0, 0];
    }
    function extractAttributes(doc) {
      const attrs = {};
      const items = doc.querySelectorAll(".params-wrap .params-item, .params-wrap .param-item, .params-item");
      for (const item of items) {
        const t = text(item);
        const m = t.match(/^(.+?)\s*[：:]\s*(.+)$/);
        if (m) {
          const key = m[1].trim();
          const val = m[2].trim();
          if (key.length > 1 && key.length < 30 && val.length > 0) {
            attrs[key] = val;
          }
        }
      }
      if (Object.keys(attrs).length === 0) {
        const KNOWN_LABELS = [
          "\u54C1\u724C\u540D\u79F0",
          "\u5546\u54C1\u578B\u53F7",
          "\u5305\u88C5\u89C4\u683C",
          "\u8BA2\u8D27\u7F16\u7801",
          "\u8D77\u8BA2\u91CF",
          "\u6700\u5C0F\u5305\u88C5\u91CF",
          "\u662F\u5426\u5E26\u5F3A\u542F",
          "\u65B9\u5411",
          "\u7535\u538B(DC)",
          "\u7535\u538B(AC)",
          "\u529F\u7387(W)",
          "\u5E94\u6025\u7167\u660E\u65F6\u957F(min)",
          "\u5355/\u53CC\u9762",
          "\u5B89\u88C5\u65B9\u5F0F",
          "\u9632\u62A4\u7B49\u7EA7",
          "\u6750\u8D28",
          "\u989C\u8272",
          "\u5C3A\u5BF8"
        ];
        const candidates = doc.querySelectorAll("span, div, dt, dd, li");
        for (const el of candidates) {
          if (el.children.length > 0) continue;
          const label = text(el);
          if (!KNOWN_LABELS.includes(label)) continue;
          const sib = el.nextElementSibling;
          if (!sib) continue;
          const val = text(sib);
          if (val && val !== "?" && val !== label) attrs[label] = val;
        }
      }
      if (Object.keys(attrs).length === 0) {
        const rows = doc.querySelectorAll('.attribute-table tr, .params-table tr, [class*="attribute"] tr, .detail-params tr');
        rows.forEach((row) => {
          const cells = row.querySelectorAll("th, td");
          if (cells.length >= 2) {
            const key = text(cells[0]);
            const val = text(cells[1]);
            if (key && val) attrs[key] = val;
          }
        });
      }
      return attrs;
    }
    function extractSkuVariants(doc, html) {
      const variants = [];
      const skuNumbers = doc.querySelectorAll('.clearfix.sku-number, [class*="sku-number"]');
      const skuPrices = doc.querySelectorAll('.sku-price-wrap-new, [class*="sku-price"]');
      skuNumbers.forEach((skuNum, i) => {
        const skuText = text(skuNum);
        const skuMatch = skuText.match(/订货编码[：:]\s*([A-Z]{2}\d+)/);
        const modelMatch = skuText.match(/制造商型号[：:]\s*([^，,]+)/);
        let price = 0;
        if (i < skuPrices.length) {
          const priceText = text(skuPrices[i]);
          const pMatch = priceText.match(/[¥￥]?\s*([\d.]+)\s*\/\s*(\S+)/);
          if (pMatch) {
            price = parseFloat(pMatch[1]) || 0;
          }
        }
        const skuCode = skuMatch ? skuMatch[1] : "";
        const model = modelMatch ? modelMatch[1].trim() : "";
        if (skuCode || model) {
          variants.push({
            sku_code: skuCode || "",
            model: model || "",
            price
          });
        }
      });
      return variants;
    }
    function extractMainImages(doc, html) {
      const seen = /* @__PURE__ */ new Set();
      const images = [];
      const cdnRe = /https?:\/\/private\.zkh\.com\/PRODUCT\/[A-Z]+\/[A-Z]+_[A-Z0-9]+_\d+\.(?:jpg|jpeg|png|webp)/gi;
      let cdnMatch;
      while ((cdnMatch = cdnRe.exec(html)) !== null) {
        const url = cdnMatch[0];
        if (!seen.has(url)) {
          seen.add(url);
          images.push(url);
        }
      }
      if (images.length > 0) return images;
      const gallerySelectors = [
        ".gallery-wrap img",
        ".img-wrap img",
        ".gallery-slick-box img",
        ".img-zoom-base-wrap img",
        ".detail-gallery img",
        ".product-gallery img",
        '[class*="gallery"] img',
        ".swiper-slide img"
      ];
      for (const sel of gallerySelectors) {
        doc.querySelectorAll(sel).forEach((img) => {
          let src = attr(img, "src") || "";
          const dataSrc = attr(img, "data-sf-original-src") || attr(img, "data-src") || "";
          const cleanSrc = src.split("?")[0];
          if (src.startsWith("data:image/") && !src.startsWith("data:image/svg")) {
            if (!seen.has(src)) {
              seen.add(src);
              images.push(src);
            }
          }
          const cdnUrl = dataSrc || cleanSrc;
          if (cdnUrl && cdnUrl.startsWith("http") && !seen.has(cdnUrl) && !cdnUrl.startsWith("data:")) {
            seen.add(cdnUrl);
            images.push(cdnUrl);
          }
        });
      }
      if (images.filter((u) => u.startsWith("http")).length === 0) {
        const re = /data-sf-original-src="(https?:\/\/[^"]+)"/g;
        let m;
        while ((m = re.exec(html)) !== null) {
          const url = m[1].split("?")[0];
          if (url.startsWith("http") && !seen.has(url)) {
            seen.add(url);
            images.push(url);
          }
        }
      }
      if (images.filter((u) => u.startsWith("http")).length === 0) {
        const re = /\/\*\s*original URL:\s*(https?:\/\/private\.zkh\.com\/PRODUCT\/BIG\/[^\s*]+)\s*\*\//g;
        let m;
        while ((m = re.exec(html)) !== null) {
          const url = m[1].split("?")[0];
          if (!seen.has(url)) {
            seen.add(url);
            images.push(url);
          }
        }
      }
      if (images.filter((u) => u.startsWith("http")).length === 0) {
        const pid = extractProductId(html);
        const re = /BIG_([A-Z0-9]+_\d+\.\w+)/g;
        let m;
        while ((m = re.exec(html)) !== null) {
          const filename = m[0];
          if (!pid || filename.includes(pid)) {
            const cdnUrl = `https://private.zkh.com/PRODUCT/BIG/${filename}`;
            if (!seen.has(cdnUrl)) {
              seen.add(cdnUrl);
              images.push(cdnUrl);
            }
          }
        }
      }
      return images.slice(0, 20);
    }
    function extractDeliveryInfo(doc) {
      const el = doc.querySelector('.sku-stock-wrap, [class*="sku-stock"]');
      return el ? text(el) : "";
    }
    function extractShipFrom(doc, html) {
      const cityEl = doc.querySelector('#detailCity, .zkh-code, [class*="city"]');
      if (cityEl) {
        const t = text(cityEl);
        const provinces = [
          "\u5317\u4EAC",
          "\u4E0A\u6D77",
          "\u5929\u6D25",
          "\u91CD\u5E86",
          "\u6CB3\u5317",
          "\u5C71\u897F",
          "\u5185\u8499\u53E4",
          "\u8FBD\u5B81",
          "\u5409\u6797",
          "\u9ED1\u9F99\u6C5F",
          "\u6C5F\u82CF",
          "\u6D59\u6C5F",
          "\u5B89\u5FBD",
          "\u798F\u5EFA",
          "\u6C5F\u897F",
          "\u5C71\u4E1C",
          "\u6CB3\u5357",
          "\u6E56\u5317",
          "\u6E56\u5357",
          "\u5E7F\u4E1C",
          "\u5E7F\u897F",
          "\u6D77\u5357",
          "\u56DB\u5DDD",
          "\u8D35\u5DDE",
          "\u4E91\u5357",
          "\u897F\u85CF",
          "\u9655\u897F",
          "\u7518\u8083",
          "\u9752\u6D77",
          "\u5B81\u590F",
          "\u65B0\u7586"
        ];
        for (const p of provinces) {
          if (t.includes(p)) return p;
        }
      }
      const m = html.match(/发货地[：:]\s*(\S+)/);
      return m ? m[1].trim() : "";
    }
    function extractTags(html) {
      const tags = [];
      if (html.includes("\u884C\u5BB6\u7CBE\u9009")) tags.push("\u884C\u5BB6\u7CBE\u9009");
      if (html.includes("\u884C\u5BB6\u7504\u9009")) tags.push("\u884C\u5BB6\u7504\u9009");
      if (html.includes("\u70ED\u9500")) tags.push("\u70ED\u9500");
      if (html.includes("\u65B0\u54C1")) tags.push("\u65B0\u54C1");
      return tags;
    }
    function extractMinOrder(html) {
      const m = html.match(/起批[量\s]*(\d+)/);
      return m ? parseInt(m[1], 10) : 1;
    }
    function extractDescription(doc, html) {
      const el = doc.querySelector(".product-introduce-wrap, #product-introduce-wrap, .detail-area-wrap");
      if (el) return text(el).substring(0, 2e3);
      const m = html.match(/<div[^>]*class="product-introduce-wrap"[^>]*>([\s\S]*?)<\/div>/);
      return m ? m[1].replace(/<[^>]+>/g, "").trim().substring(0, 2e3) : "";
    }
    function toSearchRows(results) {
      return results.map((p) => ({
        "\u6807\u9898": p.title || "",
        "\u4EF7\u683C": p.price || 0,
        "\u54C1\u724C": p.brand || "",
        "\u578B\u53F7": p.model || "",
        "\u5355\u4F4D": p.unit || "",
        "\u94FE\u63A5": p.link || "",
        "\u56FE\u7247": p.image || "",
        "\u5546\u54C1ID": p.product_id || "",
        "\u6807\u7B7E": (p.tags || []).join(", ")
      }));
    }
    function toDetailRows(results) {
      const rows = [];
      for (const d of results) {
        const row = {
          "\u5546\u54C1ID": d.product_id || "",
          "\u8BA2\u8D27\u7F16\u7801": d.sku_code || "",
          "\u6807\u9898": d.title || "",
          "\u54C1\u724C": d.brand || "",
          "\u578B\u53F7": d.model || "",
          "\u4EF7\u683C": d.price_min || 0,
          "\u5E93\u5B58": d.stock_status || "",
          "\u53D1\u8D27\u5730": d.ship_from || "",
          "\u8D77\u6279\u91CF": d.min_order || 1,
          "\u5C5E\u6027\u6570": Object.keys(d.attributes || {}).length,
          "SKU\u6570": d.sku_count || 0,
          "\u4E3B\u56FE\u6570": (d.main_images || []).length,
          "\u6807\u7B7E": (d.tags || []).join(", "),
          "\u914D\u9001\u4FE1\u606F": d.delivery_info || ""
        };
        rows.push(row);
      }
      return rows;
    }
    return {
      detect,
      detectPageType: detectPageType2,
      isSearchPage,
      isDetailPage,
      parseSearch: parseSearch2,
      parseDetail: parseDetail2,
      toSearchRows,
      toDetailRows
    };
  })();
  var zkh_default = ZKHParser;

  // src/parsers/alibaba/index.mjs
  var AlibabaParser = /* @__PURE__ */ (() => {
    function detect(html) {
      return html.includes("detail.1688.com/offer/") || html.includes("cbu01.alicdn.com") || html.includes("s.1688.com/selloffer") || html.includes("1688.com") && (html.includes("offer-list-item-wrap") || html.includes("search-offer-item") || html.includes("module-od-product-attributes"));
    }
    function isSearchPage(html) {
      return html.includes("s.1688.com/selloffer") || html.includes("offer_search.htm") || html.includes('class="offer-list-item-wrap"') || html.includes('class="search-offer-item"');
    }
    function isDetailPage(html) {
      if (isSearchPage(html)) return false;
      if (html.includes("detail.1688.com/offer/")) return true;
      const attrs = extractAttributes(parseHtml(html), html);
      return Object.keys(attrs).length > 0;
    }
    function detectPageType2(html) {
      if (isSearchPage(html)) return "search";
      if (isDetailPage(html)) return "detail";
      return "unknown";
    }
    function text(el) {
      return el ? el.textContent.trim() : "";
    }
    function attr(el, name) {
      return el ? (el.getAttribute(name) || "").trim() : "";
    }
    function extractImages(container, selector, attrPriority) {
      const imgs = container.querySelectorAll(selector);
      return Array.from(imgs).map((img) => {
        for (const attr2 of attrPriority) {
          const url = img.getAttribute(attr2);
          if (url && url.trim()) return url.trim();
        }
        return "";
      }).filter(Boolean);
    }
    function byPrefix(doc, prefix) {
      return doc.querySelectorAll(`[class^="${prefix}--"], [class*=" ${prefix}--"]`);
    }
    function textByPrefix(item, prefix) {
      const el = byPrefix(item, prefix)[0];
      return el ? text(el) : "";
    }
    function parseNewCard(cell, card) {
      const p = {};
      const completeId = attr(cell, "data-complete-offer-id");
      p.product_id = completeId || attr(cell, "data-offer-expose-id") || "";
      const titleWrap = byPrefix(card, "titleText")[0];
      p.title = titleWrap ? text(titleWrap) : "";
      const priceEl = byPrefix(card, "priceMain")[0];
      const priceText = priceEl ? text(priceEl) : "";
      const priceMatch = priceText.replace(/,/g, "").match(/[\d]+(?:\.[\d]+)?/);
      p.price = priceMatch ? parseFloat(priceMatch[0]) : 0;
      p.price_range = priceMatch ? priceMatch[0] : "";
      const linkEl = card.querySelector('a[href*="detail.1688.com/offer/"]') || card.querySelector('a[href*="offer/"]');
      p.link = attr(linkEl, "href") || "";
      if (!p.link && /^\d+$/.test(p.product_id)) {
        p.link = `https://detail.1688.com/offer/${p.product_id}.html`;
      }
      const imgEl = byPrefix(card, "mainImg")[0];
      p.images = [];
      if (imgEl) {
        const src = attr(imgEl, "src");
        if (src && !src.startsWith("data:")) p.images.push(src);
      }
      const shopRow = byPrefix(card, "shopRow")[0];
      if (shopRow) {
        const shopText = byPrefix(shopRow, "descText")[0];
        p.shop_name = shopText ? attr(shopText, "title") || text(shopText) : "";
      } else {
        p.shop_name = "";
      }
      const descParts = [];
      for (const prefix of ["descRow", "tagRow"]) {
        const row = byPrefix(card, prefix)[0];
        if (!row) continue;
        for (const d of byPrefix(row, "descText")) {
          const t = text(d);
          if (t) descParts.push(t);
        }
      }
      p.sales = descParts.join(" ");
      p.tags = descParts.filter((t) => /榜第|回头率|退货包运费|先采后付|比下游/.test(t));
      return p;
    }
    function parseLegacyCard(item) {
      const p = {};
      const titleEl = item.querySelector('.offer-title-row a, .title a, [class*="title"] a, [class*="title"]');
      p.title = text(titleEl || item.querySelector('a[href*="offer/"]'));
      const priceEl = item.querySelector('.offer-price-row, .price, [class*="price"]');
      const priceText = text(priceEl);
      const priceMatch = priceText.replace(/,/g, "").match(/[\d]+(?:\.[\d]+)?/);
      p.price = priceMatch ? parseFloat(priceMatch[0]) : 0;
      p.price_range = priceText.trim();
      const saleEl = item.querySelector('.sale, [class*="sale"], .desc-text');
      p.sales = text(saleEl);
      if (!p.sales) {
        for (const dt of item.querySelectorAll(".desc-text")) {
          const t = text(dt);
          if (t.includes("\u6210\u4EA4") || t.includes("\u9500\u91CF")) {
            p.sales = t;
            break;
          }
        }
      }
      const linkEl = item.querySelector('.offer-title-row a, .title a, a[href*="offer/"]');
      p.link = attr(linkEl || item.querySelector('a[href*="detail.1688.com"]'), "href") || "";
      const attrPriority = ["data-sf-original-src", "data-lazyload", "data-src", "src"];
      const imgSelectors = '.main-img, img[class*="img"], img[src*="alicdn"], img[data-sf-original-src], img[data-lazyload]';
      p.images = extractImages(item, imgSelectors, attrPriority).filter((url) => !url.startsWith("data:"));
      const shopEl = item.querySelector('.offer-shop-row, [class*="shop"] a');
      p.shop_name = text(shopEl);
      return p;
    }
    function parseSearch2(html) {
      const doc = parseHtml(html);
      const results = [];
      const cells = doc.querySelectorAll("[data-offer-grid-cell]");
      if (cells.length > 0) {
        for (const cell of cells) {
          try {
            if (!attr(cell, "data-complete-offer-id")) continue;
            const p = parseNewCard(cell, cell);
            if (!p.title) continue;
            results.push(p);
          } catch (e) {
          }
        }
        if (results.length > 0) return results;
      }
      let items = doc.querySelectorAll(
        '.offer-list-item-wrap, [class*="offer-list-item"], .search-offer-item, [class*="search-offer-item"]'
      );
      if (items.length === 0) {
        const candidates = Array.from(doc.querySelectorAll('div[class*="offer"]'));
        items = candidates.filter(
          (el) => el.querySelector('a[href*="offer"]') || el.querySelector('[class*="title"]')
        );
      }
      for (const item of items) {
        try {
          const p = parseLegacyCard(item);
          if (p.title) results.push(p);
        } catch (e) {
        }
      }
      return results;
    }
    function parseDetail2(html) {
      const doc = parseHtml(html);
      const detail = {};
      detail.product_id = extractProductId(html);
      detail.title = extractTitle(doc, html);
      const [pmin, pmax] = extractPrice(html);
      detail.price_min = pmin;
      detail.price_max = pmax;
      detail.brand = "";
      detail.spec = "";
      detail.attributes = extractAttributes(doc, html);
      for (const [k, v] of Object.entries(detail.attributes)) {
        if (k === "\u54C1\u724C" && !detail.brand) detail.brand = v;
        if ((k === "\u8D27\u53F7" || k === "\u578B\u53F7" || k === "\u5236\u9020\u5546\u578B\u53F7") && !detail.spec) detail.spec = v;
      }
      detail.sku_variants = extractSkuVariants(doc, html);
      detail.sku_count = detail.sku_variants.length;
      detail.main_images = extractMainImages(doc, html);
      detail.detail_images = extractDetailImages(doc, html);
      detail.description = extractDescription(doc, html);
      return detail;
    }
    function extractProductId(html) {
      const m = html.match(/detail\.1688\.com\/offer\/(\d+)/);
      if (m) return m[1];
      const m2 = html.match(/"offerId"\s*:\s*(\d+)/);
      if (m2) return m2[1];
      return "";
    }
    function extractTitle(doc, html) {
      const h1s = doc.querySelectorAll("h1");
      for (const h1 of h1s) {
        const t = text(h1);
        if (t.length >= 8 && !t.includes("\u7ECF\u8425\u90E8") && !t.includes("\u516C\u53F8") && !t.includes("\u9A8C\u8D27\u62A5\u544A")) {
          return t;
        }
      }
      const m = html.match(/<title>([^<]+)<\/title>/);
      if (m) {
        return m[1].replace(/\s*[-–—]\s*阿里巴巴.*$/, "").trim();
      }
      return "";
    }
    function extractPrice(html) {
      const prices = [];
      const currencyRe = /<span\s+class="currency">([\d.]+)<\/span>/g;
      let m;
      while ((m = currencyRe.exec(html)) !== null) {
        prices.push(m[1]);
      }
      if (prices.length === 0) return [0, 0];
      const parsed = [];
      let buf = "";
      for (const p of prices) {
        if (p.startsWith(".")) {
          buf += p;
        } else if (buf) {
          parsed.push(parseFloat(buf));
          buf = p;
        } else {
          buf = p;
        }
      }
      if (buf) parsed.push(parseFloat(buf));
      if (parsed.length === 0) return [0, 0];
      return [Math.min(...parsed), Math.max(...parsed)];
    }
    function extractAttributes(doc, html) {
      const attrs = {};
      const rows = doc.querySelectorAll(".ant-descriptions-row, .ant-descriptions-item");
      if (rows.length > 0) {
        const labels = doc.querySelectorAll("th.ant-descriptions-item-label span");
        const values = doc.querySelectorAll("td.ant-descriptions-item-content span span.field-value");
        for (let i = 0; i < labels.length && i < values.length; i++) {
          const name = text(labels[i]);
          const value = text(values[i]);
          if (name && value) attrs[name] = value;
        }
      }
      if (Object.keys(attrs).length === 0) {
        const pattern = /<th[^>]*class="ant-descriptions-item-label"[^>]*>\s*<span>([^<]+)<\/span>\s*<\/th>\s*<td[^>]*class="ant-descriptions-item-content"[^>]*>\s*<span>\s*<span[^>]*class="field-value"[^>]*>([^<]+)<\/span>/g;
        let m;
        while ((m = pattern.exec(html)) !== null) {
          attrs[m[1].trim()] = m[2].trim();
        }
      }
      if (Object.keys(attrs).length === 0) {
        const dtElements = doc.querySelectorAll('.mod-detail dt, [class*="attribute"] dt, .prop-item dt');
        dtElements.forEach((dt) => {
          const dd = dt.nextElementSibling;
          if (dd) {
            attrs[text(dt)] = text(dd);
          }
        });
      }
      return attrs;
    }
    function extractSkuVariants(doc, html) {
      const variants = [];
      for (const item of doc.querySelectorAll(".sku-item")) {
        const labelEl = item.querySelector(".item-label");
        if (!labelEl) continue;
        const label = attr(labelEl, "title") || text(labelEl);
        if (!label) continue;
        const currencies = item.querySelectorAll(".item-price .currency");
        let priceText = "";
        currencies.forEach((c) => {
          priceText += text(c);
        });
        const price = parseFloat(priceText.replace(/,/g, "")) || 0;
        if (!variants.some((v) => v.spec === label)) {
          variants.push({ spec: label, price, spec_type: price ? "\u4EF7\u683C" : "\u89C4\u683C" });
        }
      }
      for (const el of doc.querySelectorAll(".sku-filter-button span.label-name")) {
        const t = text(el);
        if (t && !variants.some((v) => v.spec === t)) {
          variants.push({ spec: t, price: 0, spec_type: "\u89C4\u683C" });
        }
      }
      if (variants.length === 0) {
        for (const labelEl of doc.querySelectorAll('[class*="item-label"]')) {
          const label = attr(labelEl, "title") || text(labelEl);
          if (!label) continue;
          const priceEl = labelEl.parentElement?.querySelector('[class*="item-price"]');
          if (!priceEl) continue;
          const price = parseFloat(text(priceEl).replace(/[^\d.]/g, "")) || 0;
          if (!variants.some((v) => v.spec === label)) {
            variants.push({ spec: label, price, spec_type: price ? "\u4EF7\u683C" : "\u89C4\u683C" });
          }
        }
      }
      return variants;
    }
    function reconstructCdnUrl(src) {
      if (!src) return "";
      if (src.startsWith("http://") || src.startsWith("https://")) return src;
      if (src.startsWith("data:")) return "";
      const filename = src.replace(/^.*[\\/]/, "").replace(/[\\/]/g, "");
      let clean = filename.replace(/_(?:\.webp|\.jpg|\.jpeg|\.png)$/, "");
      if (/^[A-Za-z0-9_!-]+\.[a-z]+$/.test(clean) && !clean.includes("_files")) {
        return `https://cbu01.alicdn.com/img/ibank/${clean}`;
      }
      return src;
    }
    function extractMainImages(doc, html) {
      const seen = /* @__PURE__ */ new Set();
      const images = [];
      const attrPriority = ["data-sf-original-src", "data-lazyload", "src", "data-src"];
      const previewImgs = doc.querySelectorAll('img.ant-image-img.preview-img, img.preview-img, img[class*="preview"], img[class*="gallery"]');
      previewImgs.forEach((img) => {
        for (const attrName of attrPriority) {
          const src = img.getAttribute(attrName);
          if (src && src.trim()) {
            const url = reconstructCdnUrl(src.trim());
            if (url && !seen.has(url)) {
              seen.add(url);
              images.push(url);
            }
            break;
          }
        }
      });
      if (images.length === 0) {
        const re = /src="(https?:\/\/cbu01\.alicdn\.com\/img\/ibank\/[^"]+)"/g;
        let m;
        while ((m = re.exec(html)) !== null) {
          const url = m[1];
          if (!url.includes("_88x88") && !seen.has(url)) {
            seen.add(url);
            images.push(url);
          }
        }
      }
      if (images.length === 0) {
        const re = /data-sf-original-src="(https?:\/\/[^"]*\.(?:jpg|jpeg|png|webp)[^"]*)"/g;
        let m;
        while ((m = re.exec(html)) !== null) {
          const url = m[1];
          if (!seen.has(url)) {
            seen.add(url);
            images.push(url);
          }
        }
      }
      return images;
    }
    function extractDetailImages(doc, html) {
      const seen = /* @__PURE__ */ new Set();
      const images = [];
      const descMatch = html.match(/<v-detail-c\s+class="html-description"[^>]*>(.*?)<\/v-detail-c>/s);
      if (descMatch) {
        const descHtml = descMatch[1];
        const re = /src="(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp))"/g;
        let m;
        while ((m = re.exec(descHtml)) !== null) {
          const url = m[1];
          if (!seen.has(url)) {
            seen.add(url);
            images.push(url);
          }
        }
      }
      if (images.length === 0) {
        const templateMatch = html.match(/<div[^>]*id="offer-template-0"[^>]*>(.*?)(?:<\/div>\s*<\/div>|<v-detail-c)/s);
        if (templateMatch) {
          const tmplHtml = templateMatch[1];
          const re = /src="(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp))"/g;
          let m;
          while ((m = re.exec(tmplHtml)) !== null) {
            const url = m[1];
            if (!seen.has(url) && url.includes("ibank")) {
              seen.add(url);
              images.push(url);
            }
          }
        }
      }
      return images;
    }
    function extractDescription(doc, html) {
      const m = html.match(/<v-detail-c\s+class="html-description"[^>]*>(.*?)<\/v-detail-c>/s);
      if (m) {
        return m[1].substring(0, 1e3);
      }
      return "";
    }
    function toSearchRows(results) {
      return results.map((p) => ({
        "\u6807\u9898": p.title || "",
        "\u4EF7\u683C": p.price || 0,
        "\u4EF7\u683C\u533A\u95F4": p.price_range || "",
        "\u9500\u91CF": p.sales || "",
        "\u94FE\u63A5": p.link || "",
        "\u56FE\u7247": (p.images || []).join("\n"),
        "\u5E97\u94FA": p.shop_name || ""
      }));
    }
    function toDetailRows(results) {
      const rows = [];
      for (const d of results) {
        const baseRow = {
          "\u5546\u54C1ID": d.product_id || "",
          "\u6807\u9898": d.title || "",
          "\u54C1\u724C": d.brand || "",
          "\u578B\u53F7": d.spec || "",
          "\u6700\u4F4E\u4EF7": d.price_min || 0,
          "\u6700\u9AD8\u4EF7": d.price_max || 0,
          "\u5C5E\u6027\u6570": Object.keys(d.attributes || {}).length,
          "SKU\u6570": d.sku_count || 0,
          "\u4E3B\u56FE\u6570": (d.main_images || []).length,
          "\u4E3B\u56FE\u94FE\u63A5": (d.main_images || []).join("\n")
        };
        rows.push(baseRow);
      }
      return rows;
    }
    function parseXLSX(rows) {
      if (!rows || !Array.isArray(rows) || rows.length === 0) return [];
      return rows.map((row) => {
        const price = parseFloat(row["\u4EF7\u683C"]) || 0;
        return {
          title: (row["\u6807\u9898"] || "").trim(),
          price,
          price_range: price > 0 ? String(price) : "",
          price_min: price,
          price_max: price,
          link: row["\u5546\u54C1\u94FE\u63A5"] || "",
          images: row["\u4E3B\u56FE\u94FE\u63A5"] ? [row["\u4E3B\u56FE\u94FE\u63A5"]] : [],
          image: row["\u4E3B\u56FE\u94FE\u63A5"] || "",
          sales: String(row["\u5E74\u9500\u552E\u4EF6\u6570"] || row["\u5E74\u9500\u552E\u7B14\u6570"] || ""),
          shop_name: row["\u5E97\u94FA\u540D"] || "",
          shop: row["\u5E97\u94FA\u540D"] || "",
          product_id: String(row["\u5546\u54C1ID"] || ""),
          category: row["\u7C7B\u76EE"] || ""
        };
      }).filter((p) => p.title);
    }
    return {
      detect,
      detectPageType: detectPageType2,
      isSearchPage,
      isDetailPage,
      parseSearch: parseSearch2,
      parseDetail: parseDetail2,
      parseXLSX,
      toSearchRows,
      toDetailRows
    };
  })();
  var alibaba_default = AlibabaParser;

  // src/parsers/jingdong/index.mjs
  var JDParser = /* @__PURE__ */ (() => {
    function detect(html) {
      if (/item\.jd\.com\/(\d+)/.test(html)) return true;
      if (/search\.jd\.com\/Search|re\.jd\.com\/search/.test(html)) return true;
      if (html.includes("jd.com") && (html.includes("sku-name") || html.includes("summary-price") || html.includes("pageConfig") || html.includes("parameter2 p-parameter-list") || html.includes("choose-attr-") || html.includes("goods-item-wrap-new") || html.includes("data-sku") && html.includes("goodsCardWrapper"))) return true;
      if (html.includes("pageConfig") && html.includes('"sku"') && html.includes('"product"')) return true;
      if (html.includes("sku-name") && (html.includes("p-price") || html.includes("summary-price"))) return true;
      if (html.includes("parameter2 p-parameter-list") && html.includes("itemInfo-wrap")) return true;
      const hasJdImage = html.includes("360buyimg.com");
      const hasJdMark = html.includes("\u4EAC\u4E1C") || html.includes("jd.com") || html.includes("jddj");
      if (hasJdImage && hasJdMark) return true;
      return false;
    }
    function parseDetail2(html) {
      const detail = {
        product_id: "",
        title: "",
        brand: "",
        model: "",
        price_min: 0,
        price_max: 0,
        shop_name: "",
        shop_type: "",
        main_images: [],
        attributes: {},
        sales_count: "",
        rating: "",
        tags: []
      };
      const safeHtml = html.replace(
        /(style\s*=["'][^"']*?)\bbackground\s*:(?=\s*(?:\/\*[\s\S]*?\*\/\s*)?url\()/gi,
        "$1background-image:"
      );
      const doc = parseHtml(safeHtml);
      detail.product_id = extractProductId(html, doc);
      detail.title = extractTitle(html, doc);
      detail.brand = extractBrand(html, detail);
      const prices = extractPrice(html, doc);
      detail.price_min = prices.min;
      detail.price_max = prices.max;
      const shop = extractShop(html, doc);
      detail.shop_name = shop.name;
      detail.shop_type = shop.type;
      detail.main_images = extractImages(html);
      const attrs = extractAttributes(html);
      detail.attributes = attrs;
      if (!detail.brand && attrs["\u54C1\u724C"]) detail.brand = attrs["\u54C1\u724C"];
      if (!detail.model && (attrs["\u56FD\u8865\u5907\u6848\u578B\u53F7"] || attrs["\u578B\u53F7"] || attrs["\u5546\u54C1\u578B\u53F7"])) detail.model = attrs["\u56FD\u8865\u5907\u6848\u578B\u53F7"] || attrs["\u578B\u53F7"] || attrs["\u5546\u54C1\u578B\u53F7"];
      if (!detail.product_id && attrs["\u5546\u54C1\u7F16\u53F7"]) detail.product_id = attrs["\u5546\u54C1\u7F16\u53F7"];
      const hlAttrs = extractHighlightAttrs(html);
      Object.assign(detail.attributes, hlAttrs);
      detail.sales_count = extractSales(html);
      detail.rating = extractRating(html);
      detail.tags = extractTags(html);
      return detail;
    }
    function parseSearch2(html) {
      const doc = parseHtml(html);
      let items = parseSearchSPA(doc);
      if (items.length > 0) return items;
      items = parseSearchTraditional(doc);
      return items;
    }
    function parseSearchSPA(doc) {
      const items = [];
      const cards = doc.querySelectorAll("div[data-sku]");
      for (const card of cards) {
        const sku = card.getAttribute("data-sku");
        if (!sku || sku === "true" || sku === "" || sku.length < 4) continue;
        const p = {};
        const titleEl = card.querySelector("span[title], div[title]");
        p.title = titleEl ? (titleEl.getAttribute("title") || titleEl.textContent).trim() : "";
        const allPrices = [];
        const priceText = card.textContent;
        const priceRe = /[\u00a5\uffe5]([\d.]+)/g;
        let m;
        while ((m = priceRe.exec(priceText)) !== null) {
          const v = parseFloat(m[1]);
          if (v > 0.01 && v < 1e5) allPrices.push(v);
        }
        if (allPrices.length > 0) {
          p.price_min = Math.min(...allPrices);
          p.price_max = Math.max(...allPrices);
        } else {
          p.price_min = 0;
          p.price_max = 0;
        }
        p.product_id = sku;
        p.link = "https://item.jd.com/" + sku + ".html";
        let imgUrl = "";
        const imgs = card.querySelectorAll("img[data-src]");
        for (const img of imgs) {
          const src = img.getAttribute("data-src") || "";
          if (src.includes("360buyimg") || src.includes("jd.com")) {
            imgUrl = src;
            if (!imgUrl.startsWith("http")) imgUrl = "https:" + imgUrl;
            break;
          }
        }
        if (!imgUrl) {
          const img = card.querySelector("img");
          if (img) {
            const src = img.getAttribute("src") || "";
            if (src.includes("360buyimg") || src.includes("jd.com")) {
              imgUrl = src;
              if (!imgUrl.startsWith("http")) imgUrl = "https:" + imgUrl;
            }
          }
        }
        p.image = imgUrl;
        let shop = "";
        const allSpans = card.querySelectorAll("span");
        for (const span of allSpans) {
          const text = span.textContent.trim();
          if (text && (text.includes("\u5E97") || text.includes("\u81EA\u8425") || text.includes("\u4E13\u533A"))) {
            shop = text;
            break;
          }
        }
        p.shop_name = shop;
        let sales = "";
        for (const span of allSpans) {
          const t = span.getAttribute("title") || span.textContent;
          if (t.includes("\u5DF2\u552E") || t.includes("\u4E07+") || /[\d.]*万?\+?/.test(t)) {
            const raw = t.trim();
            if (raw.includes("\u5DF2\u552E") || raw.includes("\u4E07+") || raw.includes("\u6761\u8BC4\u4EF7")) {
              sales = raw;
              break;
            }
          }
        }
        p.sales = sales;
        if (p.title) items.push(p);
      }
      return items;
    }
    function parseSearchTraditional(doc) {
      const items = [];
      const cards = doc.querySelectorAll(
        '.gl-item, [class*="goods-item"], .search_result_item, [class*="product-item"]'
      );
      for (const card of cards) {
        const p = {};
        const titleEl = card.querySelector('.p-name a, [class*="title"] a, .goods-name a');
        p.title = titleEl ? titleEl.textContent.trim() : "";
        const priceEl = card.querySelector('.p-price, .jd-price, [class*="price"]');
        if (priceEl) {
          const text = priceEl.textContent.trim();
          const nums = text.match(/[\d.]+/g);
          if (nums && nums.length > 0) {
            p.price_min = parseFloat(nums[0]) || 0;
            p.price_max = nums.length > 1 ? parseFloat(nums[1]) : p.price_min;
          }
        } else {
          p.price_min = 0;
          p.price_max = 0;
        }
        const linkEl = card.querySelector('.p-name a, a[href*="item.jd.com"]');
        p.link = linkEl ? linkEl.getAttribute("href") || "" : "";
        if (p.link && !p.link.startsWith("http")) {
          p.link = "https:" + p.link;
        }
        const imgEl = card.querySelector('.p-img img, [class*="img"] img, .goods-img img');
        if (imgEl) {
          p.image = imgEl.getAttribute("data-sf-original-src") || imgEl.getAttribute("data-lazy-img") || imgEl.getAttribute("src") || "";
          if (p.image && !p.image.startsWith("http")) {
            p.image = "https:" + p.image;
          }
        } else {
          p.image = "";
        }
        const shopEl = card.querySelector('.p-shop, .shop-name, [class*="shop"]');
        p.shop_name = shopEl ? shopEl.textContent.trim() : "";
        const commitEl = card.querySelector('.p-commit, .comment, [class*="commit"]');
        p.sales = commitEl ? commitEl.textContent.trim() : "";
        p.product_id = "";
        if (p.link) {
          const m = p.link.match(/item\.jd\.com\/(\d+)/);
          if (m) p.product_id = m[1];
        }
        if (p.title) items.push(p);
      }
      return items;
    }
    function toSearchRows(results) {
      return results.map((p) => ({
        "\u6807\u9898": p.title || "",
        "\u4EF7\u683C": p.price_min || 0,
        "\u94FE\u63A5": p.link || "",
        "\u56FE\u7247": p.image || "",
        "\u5E97\u94FA": p.shop_name || "",
        "\u8BC4\u4EF7": p.sales || "",
        "\u5546\u54C1ID": p.product_id || ""
      }));
    }
    function toDetailRows(results) {
      return results.map((d) => ({
        "\u5546\u54C1ID": d.product_id || "",
        "\u6807\u9898": d.title || "",
        "\u54C1\u724C": d.brand || "",
        "\u578B\u53F7": d.model || "",
        "\u6700\u4F4E\u4EF7": d.price_min || 0,
        "\u6700\u9AD8\u4EF7": d.price_max || 0,
        "\u5E97\u94FA": d.shop_name || "",
        "\u5E97\u94FA\u7C7B\u578B": d.shop_type || "",
        "\u5C5E\u6027\u6570": Object.keys(d.attributes || {}).length || 0,
        "\u4E3B\u56FE\u6570": (d.main_images || []).length || 0,
        "\u5DF2\u552E": d.sales_count || "",
        "\u597D\u8BC4\u7387": d.rating || "",
        "\u6807\u7B7E": (d.tags || []).join(", ")
      }));
    }
    function extractProductId(html, doc) {
      try {
        if (typeof location !== "undefined" && location.href) {
          const um = location.href.match(/item\.jd\.com\/(\d+)/);
          if (um) return um[1];
        }
      } catch (e) {
      }
      let m = html.match(/window\.pageConfig\s*=\s*({.*?"product"\s*:\s*{.*?});/);
      if (m) {
        try {
          const config = JSON.parse(m[1]);
          if (config.product && config.product.sku) return config.product.sku;
        } catch (e) {
        }
      }
      if (doc) {
        const el = doc.querySelector("[data-sku]");
        if (el) {
          const v = el.getAttribute("data-sku");
          if (/^\d{6,}$/.test(v)) return v;
        }
        const link = doc.querySelector('a[href*="item.jd.com/"]');
        if (link) {
          const lm = (link.getAttribute("href") || "").match(/item\.jd\.com\/(\d+)/);
          if (lm) return lm[1];
        }
      }
      m = html.match(/"sku"\s*:\s*"(\d+)"/);
      if (m) return m[1];
      m = html.match(/item\.jd\.com\/(\d+)/);
      if (m) return m[1];
      return "";
    }
    function extractTitle(html, doc) {
      let m = html.match(/window\.pageConfig\s*=\s*({.*?"product"\s*:\s*{.*?});/);
      if (m) {
        try {
          const config = JSON.parse(m[1]);
          if (config.product && config.product.name) {
            return config.product.name.trim();
          }
        } catch (e) {
        }
      }
      const skuName = doc && doc.querySelector(".sku-name");
      if (skuName) return skuName.textContent.trim();
      if (doc) {
        const titleEl = doc.querySelector(".sku-title-name") || doc.querySelector(".sku-title-text");
        if (titleEl) {
          const t = (titleEl.textContent || "").trim();
          if (t.length >= 4) return t;
        }
      }
      if (doc) {
        const h1 = doc.querySelector("h1");
        if (h1) {
          const t = h1.textContent.trim();
          if (t.length >= 4) return t;
        }
      }
      m = html.match(/<title>([^<]+)<\/title>/);
      if (m) {
        let title = m[1].trim();
        title = title.replace(/\s*【行情 报价 价格 评测】.*/, "");
        title = title.replace(/\s*[-–—]\s*京东$/, "");
        return title.trim();
      }
      return "";
    }
    function extractBrand(html, detail) {
      const brandRe = /<li[^>]*>品牌[：:]\s*([^<]+)<\/li>/i;
      let m = html.match(brandRe);
      if (m) return m[1].trim();
      const title = detail.title || "";
      const knownBrands = [
        "\u677E\u4E0B",
        "Panasonic",
        "\u96F7\u58EB",
        "NVC",
        "\u6B27\u666E",
        "OPPLE",
        "\u4F5B\u5C71\u7167\u660E",
        "FSL",
        "\u98DE\u5229\u6D66",
        "Philips",
        "\u5C0F\u7C73",
        "\u7C73\u5BB6",
        "\u7F8E\u7684",
        "Midea",
        "\u516C\u725B",
        "Honeywell",
        "\u970D\u5C3C\u97E6\u5C14"
      ];
      for (const brand of knownBrands) {
        if (title.includes(brand)) return brand;
      }
      return "";
    }
    function extractPrice(html, doc) {
      if (doc) {
        const mainEl = doc.querySelector('[class*="product-price--value"]');
        if (mainEl) {
          const v = parseFloat((mainEl.textContent || "").replace(/[^\d.]/g, ""));
          if (v > 0) return { min: v, max: v };
        }
        const box = doc.querySelector('[class*="product-price--main"]');
        if (box) {
          const m2 = (box.textContent || "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
          if (m2) {
            const v = parseFloat(m2[1]);
            if (v > 0) return { min: v, max: v };
          }
        }
      }
      const allPrices = [];
      const priceRe = /<div[^>]*\bclass=price[\s>][\s\S]*?<div[^>]*\bclass=value[\s>]([\d.]+)<\/div>/gi;
      let m;
      while ((m = priceRe.exec(html)) !== null) {
        const v = parseFloat(m[1]);
        if (v > 0.01 && v < 1e5) allPrices.push(v);
      }
      if (allPrices.length > 0) {
        return { min: Math.min(...allPrices), max: Math.max(...allPrices) };
      }
      m = html.match(/"jdPrice"\s*:\s*"([\d.]+)"/);
      if (m) {
        return { min: parseFloat(m[1]), max: 0 };
      }
      if (doc) {
        for (const sel of [
          ".summary-price .price",
          ".p-price .price",
          ".summary-wrap .p-price",
          ".p-price",
          '[class*="price"]'
        ]) {
          const el = doc.querySelector(sel);
          if (el) {
            const text = el.textContent.trim();
            const nums = text.match(/[\d.]+/g);
            if (nums) {
              const floats = nums.map(parseFloat).filter((v) => v > 0.01 && v < 1e5);
              if (floats.length > 0) {
                return { min: Math.min(...floats), max: Math.max(...floats) };
              }
            }
          }
        }
      }
      const allYuan = html.match(/[\u00a5\uffe5]([\d.]+)/g);
      if (allYuan) {
        const floats = allYuan.map((s) => parseFloat(s.replace(/[\u00a5\uffe5]/, ""))).filter((v) => v > 0.1 && v < 1e5);
        if (floats.length > 0) {
          return { min: Math.min(...floats), max: Math.max(...floats) };
        }
      }
      return { min: 0, max: 0 };
    }
    function extractShop(html, doc) {
      let name = "";
      let type = "";
      let m = html.match(/class="?top-name[^>]*["\s>][^>]*title="?([^">]*)"?/);
      if (m) name = m[1].trim();
      if (!name && doc) {
        for (const sel of [
          ".J-hove-wrap .name a",
          ".shop .name a",
          ".shop-name a",
          ".J-shop-name",
          '[class*="shop-name"]'
        ]) {
          const el = doc.querySelector(sel);
          if (el) {
            name = el.textContent.trim();
            if (name && name.length > 1) break;
          }
        }
      }
      if (!name) {
        m = html.match(/waist-shop-title[\s\S]*?class="?shop-name[^>"]*"?[^>]*>([^<]+)/);
        if (m) name = m[1].trim();
      }
      if (html.includes("\u81EA\u8425")) type = "\u81EA\u8425";
      else if (name.includes("\u65D7\u8230\u5E97")) type = "\u65D7\u8230\u5E97";
      else if (name.includes("\u4E13\u5356\u5E97")) type = "\u4E13\u5356\u5E97";
      else if (name.includes("\u4E13\u8425\u5E97")) type = "\u4E13\u8425\u5E97";
      else type = "\u7B2C\u4E09\u65B9";
      return { name, type };
    }
    function extractImages(html) {
      const seen = /* @__PURE__ */ new Set();
      const images = [];
      const pcRe = /https?:\/\/img\d+\.360buyimg\.com\/pcpubliccms\/[^"\s'\\]+/gi;
      let m;
      const mainImgs = [];
      while ((m = pcRe.exec(html)) !== null) {
        let url = m[0].replace(/\/s\d+x\d+_/g, "/s1440x1440_");
        const jfsKey = (url.match(/jfs\/[^"\s]+/) || [url])[0];
        if (seen.has(jfsKey)) continue;
        seen.add(jfsKey);
        mainImgs.push(url);
      }
      if (mainImgs.length > 0) return mainImgs;
      const mainImgRe = /<img[^>]*class="[^"]*pc-__image_main__[^"]*"[^>]*src="(https?:\/\/[^"]+)"/gi;
      let mainMatch;
      while ((mainMatch = mainImgRe.exec(html)) !== null) {
        const url = mainMatch[1];
        if (!url.startsWith("data:") && !seen.has(url)) {
          seen.add(url);
          images.push(url);
        }
      }
      if (images.length > 0) return images;
      function isProductCdnUrl(url) {
        const m2 = url.match(/https?:\/\/img\d+\.360buyimg\.com(\/[^\s"'<>]+)/);
        if (!m2) return false;
        const path = m2[1];
        const fn = url.split("/").pop().toLowerCase();
        if (fn.includes("icon") || fn.includes("logo") || fn.includes("qrcode")) return false;
        for (const prefix of ["/n1/", "/n0/", "/n5/", "/s1/", "/s0/"]) {
          if (path.startsWith(prefix)) return true;
        }
        if (path.startsWith("/pcpubliccms/")) return true;
        return false;
      }
      const specN1Re = /<div[^>]*id="?spec-n1"?[^>]*>([\s\S]*?)<\/div>/i;
      const specMatch = html.match(specN1Re);
      if (specMatch) {
        const imgRe = /<img[^>]+(?:src|data-sf-original-src)="([^"]+)"[^>]*>/g;
        let m2;
        while ((m2 = imgRe.exec(specMatch[1])) !== null) {
          const src = m2[1];
          if (!seen.has(src)) {
            seen.add(src);
            images.push(src);
          }
        }
      }
      if (images.length === 0) {
        const cdnRe = /https?:\/\/img\d+\.360buyimg\.com[^\s"'<>]+/g;
        let m2;
        while ((m2 = cdnRe.exec(html)) !== null) {
          const url = m2[0];
          if (isProductCdnUrl(url) && !seen.has(url)) {
            seen.add(url);
            images.push(url);
          }
        }
      }
      return images.slice(0, 10);
    }
    function extractAttributes(html) {
      const attrs = {};
      const oldRe = /<li[^>]*>([^<]{2,50}[：:]\s*[^<]{1,100})<\/li>/gi;
      let m;
      while ((m = oldRe.exec(html)) !== null) {
        const text = m[1].trim();
        const sepIdx = text.search(/[：:]/);
        if (sepIdx > 0 && sepIdx < 20) {
          const key = text.slice(0, sepIdx).trim();
          const val = text.slice(sepIdx + 1).trim();
          if (key && val && !attrs[key]) attrs[key] = val;
        }
      }
      const newRe = /<div\s+class="?item[^>"]*[\s>][\s\S]*?<div\s+class="?label[^>"]*[\s>][\s\S]*?<span\s+class="?text[^>"]*[\s>]\s*([^<]+)\s*<\/span>[\s\S]*?<div\s+class="?value[^>"]*[\s>][\s\S]*?<div\s+class="?text[^>"]*[\s>]\s*title="?([^">]*)"?[^>]*>/g;
      while ((m = newRe.exec(html)) !== null) {
        const name = m[1].trim();
        const value = m[2].trim();
        if (name && value) attrs[name] = value;
      }
      return attrs;
    }
    function extractHighlightAttrs(html) {
      const attrs = {};
      const hlRe = /class="?highlight-attrs[^>"]*[\s>]([\s\S]*?)(?:class="?attrs[\s>]|$)/;
      const hlMatch = html.match(hlRe);
      if (!hlMatch) return attrs;
      const itemRe = /<div\s+class="?item[^>"]*[\s>][\s\S]*?<div\s+class="?title[^>"]*[\s>][^>]*title="?([^">]*)"?[^>]*>[\s\S]*?<div\s+class="?desc[^>"]*[\s>][\s\S]*?<div\s+class="?text[^>"]*[\s>][^>]*title="?([^">]*)"?[^>]*>/g;
      let m;
      while ((m = itemRe.exec(hlMatch[1])) !== null) {
        const value = m[1].trim();
        const name = m[2].trim();
        if (name && value) attrs[name] = value;
      }
      return attrs;
    }
    function extractSales(html) {
      let m = html.match(/<div class=text>累计评价<\/div><\/div><div class=value>([^<]+)<\/div>/);
      if (m) return m[1].trim();
      m = html.match(/累计评价[^\d]*([\d.万+]+)/);
      if (m) return m[1];
      m = html.match(/买家评价\((\d+万?\+?)\)/);
      if (m) return m[1];
      const selRe = /class="[^"]*(?:J-sale-data|sale-data|comment-count|sales-volume)[^"]*"[^>]*>([^<]+)/;
      m = html.match(selRe);
      if (m) {
        const text = m[1].trim();
        if (/[\d.万+]+/.test(text)) return text;
      }
      return "";
    }
    function extractRating(html) {
      let m = html.match(/超(\d+%)[^。]*赞/);
      if (m) return m[1];
      m = html.match(/class="[^"]*(?:good-rate|good-comment-percent|percent-con|comment-percent)[^"]*"[^>]*>([^<]+)/);
      if (m) {
        const rm = m[1].match(/(\d+%)/);
        if (rm) return rm[1];
      }
      return "";
    }
    function extractTags(html) {
      const tags = [];
      const keywords = [
        "\u81EA\u8425",
        "\u767E\u4EBF\u8865\u8D34",
        "\u653F\u5E9C\u8865\u8D34",
        "\u660E\u65E5\u8FBE",
        "\u4EAC\u4E1C\u79D2\u6740",
        "\u4EAC\u4E1C\u8D85\u5E02",
        "\u4EC5\u6362\u4E0D\u4FEE",
        "\u5305\u90AE",
        "\u54C1\u8D28\u8BA4\u8BC1",
        "\u653E\u5FC3\u8D2D",
        "\u4F01\u4E1A\u4EF7"
      ];
      for (const kw of keywords) {
        if (html.includes(kw) && !tags.includes(kw)) tags.push(kw);
      }
      return tags;
    }
    function detectPageType2(html) {
      if (html.includes("search.jd.com/Search") || html.includes("re.jd.com/search") || html.includes("gl-item") || html.includes("goods-item-wrap-new") || html.includes("search_result_item") || html.includes("data-sku") && html.includes("search.jd.com")) {
        return "search";
      }
      if (html.includes("continuous-product--")) return "detail";
      if (html.includes("sku-name") || html.includes("summary-price") || html.includes("parameter2 p-parameter-list") || html.includes("choose-attr-") || html.includes("pageConfig") || html.includes("itemInfo-wrap")) {
        return "detail";
      }
      const hasBigImage = html.includes("360buyimg.com");
      const hasPrice = html.includes("price");
      const hasH1 = /<h1[^>]*>/i.test(html);
      if (hasBigImage && hasPrice && hasH1) return "detail";
      return "unknown";
    }
    return {
      detect,
      detectPageType: detectPageType2,
      parseDetail: parseDetail2,
      parseSearch: parseSearch2,
      toDetailRows,
      toSearchRows
    };
  })();
  var jingdong_default = JDParser;

  // src/dispatch.mjs
  var REGISTRY = {
    zkh: { file: "zkh/index.js", global: "ZKHParser" },
    alibaba: { file: "alibaba/index.js", global: "AlibabaParser" },
    jingdong: { file: "jingdong/index.js", global: "JDParser" }
  };
  var PLATFORM_HOSTS = {
    zkh: ["zkh.com"],
    alibaba: ["1688.com", "alibaba.com"],
    jingdong: ["jd.com", "jd.hk"]
  };
  function isCredibleDetail(detail) {
    if (!detail || typeof detail !== "object") return false;
    const attrCount = Object.keys(detail.attributes || {}).length;
    const variantCount = Array.isArray(detail.sku_variants) ? detail.sku_variants.length : 0;
    if (attrCount > 0 || variantCount > 0) return true;
    const title = typeof detail.title === "string" ? detail.title.trim() : "";
    const hasPrice = typeof detail.price_min === "number" && detail.price_min > 0;
    const hasShop = typeof detail.shop_name === "string" && detail.shop_name.trim().length > 0;
    const hasImage = Array.isArray(detail.main_images) && detail.main_images.length > 0;
    const hasId = typeof detail.product_id === "string" && detail.product_id.length >= 4;
    return title.length >= 4 && hasPrice && hasShop && hasImage && hasId;
  }
  function createDispatch(getParser) {
    function detectPlatform2(html) {
      if (!html || html.length < 100) return null;
      for (const platform of Object.keys(REGISTRY)) {
        const parser = getParser(platform);
        if (parser && typeof parser.detect === "function" && parser.detect(html)) {
          return platform;
        }
      }
      return null;
    }
    function platformFromUrl2(url) {
      if (typeof url !== "string") return null;
      const lower = url.toLowerCase();
      for (const [platform, hosts] of Object.entries(PLATFORM_HOSTS)) {
        if (hosts.some((h) => lower.includes(h))) return platform;
      }
      return null;
    }
    function detectPageType2(html, platform) {
      const parser = getParser(platform);
      if (!parser) return null;
      if (typeof parser.detectPageType === "function") {
        const type = parser.detectPageType(html);
        if (!type || type === "unknown") return null;
        return type;
      }
      if (parser.isSearchPage && parser.isSearchPage(html)) return "search";
      if (parser.isDetailPage && parser.isDetailPage(html)) return "detail";
      return null;
    }
    function parseDetailSafe2(platform, html) {
      const parser = getParser(platform);
      if (!parser) return { detail: null, reason: `no parser for ${platform}` };
      let detail;
      try {
        detail = parser.parseDetail(html);
      } catch (error) {
        return { detail: null, reason: error.message || "parseDetail threw" };
      }
      if (!detail) return { detail: null, reason: "parseDetail returned nothing" };
      if (!isCredibleDetail(detail)) {
        return { detail: null, reason: "html does not look like a detail page" };
      }
      return { detail, reason: null };
    }
    return { detectPlatform: detectPlatform2, platformFromUrl: platformFromUrl2, detectPageType: detectPageType2, parseDetailSafe: parseDetailSafe2 };
  }
  var PARSERS = {
    zkh: zkh_default,
    alibaba: alibaba_default,
    jingdong: jingdong_default
  };
  function loadParser(platform, DOMParserCtor) {
    if (typeof DOMParserCtor === "function") {
      if (typeof globalThis.DOMParser === "undefined") {
        globalThis.DOMParser = DOMParserCtor;
      } else if (globalThis.DOMParser !== DOMParserCtor) {
        console.warn(
          "[shopdom] DOMParser is already injected; keeping the existing constructor"
        );
      }
    }
    return PARSERS[platform] || null;
  }
  function loadAll(DOMParserCtor) {
    const out = {};
    for (const platform of Object.keys(REGISTRY)) {
      const parser = loadParser(platform, DOMParserCtor);
      if (parser) out[platform] = parser;
    }
    return out;
  }
  function withDomParser(DOMParserCtor) {
    return createDispatch((platform) => loadParser(platform, DOMParserCtor));
  }
  function detectPlatform(html, DOMParserCtor) {
    return withDomParser(DOMParserCtor).detectPlatform(html);
  }
  function platformFromUrl(url) {
    return withDomParser(null).platformFromUrl(url);
  }
  function detectPageType(html, platform, DOMParserCtor) {
    return withDomParser(DOMParserCtor).detectPageType(html, platform);
  }
  function parseDetailSafe(platform, html, DOMParserCtor) {
    return withDomParser(DOMParserCtor).parseDetailSafe(platform, html);
  }

  // src/mapping.mjs
  var UNIFIED_DETAIL_FIELDS = [
    "platform",
    "product_id",
    "product_url",
    // 基础
    "title",
    "brand",
    "spec",
    "product_code",
    // 交易
    "price_min",
    "price_max",
    "min_order",
    "ship_from",
    // 销售
    "sales_count",
    "yearly_sales",
    "repurchase_rate",
    "listing_date",
    // 媒体
    "main_images",
    "detail_images",
    "videos",
    // SKU
    "sku_count",
    "attributes",
    "sku_matrix",
    "color_options",
    // 原始
    "raw_data"
  ];
  var UNIFIED_PRODUCT_FIELDS = [
    "platform",
    "product_id",
    "product_url",
    "title",
    "price_min",
    "price_max",
    "currency",
    "shop_name",
    "shop_type",
    "brand",
    "sales_text",
    "review_count",
    "rating",
    "is_ad",
    "is_self_operated",
    "tags",
    "image_url",
    "raw_data"
  ];
  var DETAIL_FIELD_MAP = {
    model: "spec",
    sku_code: "product_code",
    sku_variants: "sku_matrix"
  };
  function asNumber(value, fallback = 0) {
    const n = typeof value === "number" ? value : parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
  }
  function asString(value) {
    return typeof value === "string" ? value : value == null ? "" : String(value);
  }
  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }
  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }
  function toUnifiedDetail(detail, platform, sourceUrl) {
    const src = asObject(detail);
    const out = {};
    for (const field of UNIFIED_DETAIL_FIELDS) out[field] = null;
    out.platform = asString(platform);
    out.product_id = asString(src.product_id);
    out.product_url = asString(src.product_url || src.url || sourceUrl || "");
    out.title = asString(src.title);
    out.brand = asString(src.brand);
    out.spec = asString(src.spec) || asString(src.model);
    out.product_code = asString(src.product_code) || asString(src.sku_code);
    out.price_min = asNumber(src.price_min);
    out.price_max = asNumber(src.price_max);
    out.min_order = Math.max(1, Math.trunc(asNumber(src.min_order, 1)));
    out.ship_from = asString(src.ship_from);
    out.sales_count = Math.trunc(asNumber(src.sales_count));
    out.yearly_sales = asString(src.yearly_sales);
    out.repurchase_rate = asString(src.repurchase_rate);
    out.listing_date = asString(src.listing_date);
    out.main_images = asArray(src.main_images);
    out.detail_images = asArray(src.detail_images);
    out.videos = asArray(src.videos);
    out.sku_matrix = asArray(src.sku_variants);
    out.sku_count = Math.trunc(asNumber(src.sku_count, out.sku_matrix.length));
    out.attributes = asObject(src.attributes);
    out.color_options = asArray(src.color_options);
    const mapped = new Set(Object.keys(DETAIL_FIELD_MAP));
    const leftovers = {};
    for (const [k, v] of Object.entries(src)) {
      if (UNIFIED_DETAIL_FIELDS.includes(k)) continue;
      if (mapped.has(k)) continue;
      leftovers[k] = v;
    }
    out.raw_data = leftovers;
    return out;
  }
  function parseCount(value) {
    if (typeof value === "number") return Number.isFinite(value) ? Math.trunc(value) : 0;
    if (typeof value !== "string") return 0;
    const raw = value.replace(/[,，]/g, "");
    const compact = raw.replace(/\s/g, "");
    const nearKeyword = raw.match(
      /(?:成交|销量|已售|售出|评价|付款|人收货|人付款)[^\d]{0,6}([\d.]+)\s*万?/
    );
    if (nearKeyword) {
      const wanUnit = /万/.test(raw.slice(nearKeyword.index, nearKeyword.index + nearKeyword[0].length));
      const n = parseFloat(nearKeyword[1]);
      if (Number.isFinite(n)) return Math.trunc(wanUnit ? n * 1e4 : n);
    }
    const wan = compact.match(/([\d.]+)万/);
    if (wan) {
      const n = parseFloat(wan[1]);
      return Number.isFinite(n) ? Math.trunc(n * 1e4) : 0;
    }
    if (/满|减|折|元|￥|¥|起订/.test(raw)) return 0;
    const plain = compact.match(/^([\d.]+)/) || compact.match(/([\d.]+)/);
    return plain ? Math.trunc(parseFloat(plain[1])) || 0 : 0;
  }
  function toUnifiedProduct(item, platform) {
    const src = asObject(item);
    let priceMin = asNumber(src.price_min);
    let priceMax = asNumber(src.price_max);
    const single = asNumber(src.price);
    if (!priceMin && !priceMax) {
      priceMin = single;
      priceMax = single;
    } else {
      if (!priceMin) priceMin = single || priceMax;
      if (!priceMax) priceMax = priceMin;
    }
    const images = asArray(src.images).map(asString).filter(Boolean);
    const imageUrl = asString(src.image) || images[0] || "";
    const salesText = asString(src.sales || src.sales_text);
    const out = {
      platform: asString(platform),
      product_id: asString(src.product_id),
      product_url: asString(src.link || src.product_url),
      title: asString(src.title),
      price_min: priceMin,
      price_max: priceMax,
      currency: asString(src.currency) || "CNY",
      shop_name: asString(src.shop_name || src.shop),
      shop_type: asString(src.shop_type),
      brand: asString(src.brand),
      sales_text: salesText,
      review_count: parseCount(src.review_count || src.reviews),
      rating: asNumber(src.rating),
      is_ad: src.is_ad === true,
      is_self_operated: src.is_self_operated === true,
      tags: asArray(src.tags).map(asString),
      image_url: imageUrl,
      raw_data: {}
    };
    const known = /* @__PURE__ */ new Set([
      "product_id",
      "link",
      "product_url",
      "title",
      "price",
      "price_min",
      "price_max",
      "currency",
      "brand",
      "model",
      "unit",
      "image",
      "images",
      "shop",
      "shop_name",
      "shop_type",
      "sales",
      "sales_text",
      "review_count",
      "reviews",
      "rating",
      "is_ad",
      "is_self_operated",
      "tags"
    ]);
    const raw = { ...asObject(src.raw_data) };
    for (const [k, v] of Object.entries(src)) {
      if (!known.has(k)) raw[k] = v;
    }
    out.raw_data = raw;
    return out;
  }
  function toUnifiedProducts(items, platform) {
    return asArray(items).map((item) => toUnifiedProduct(item, platform));
  }

  // src/index.mjs
  var VERSION = "0.1.0";
  function parseSearch(platform, html) {
    const parser = loadParser(platform);
    if (!parser || typeof parser.parseSearch !== "function") return [];
    try {
      return parser.parseSearch(html);
    } catch (error) {
      return [];
    }
  }
  function parseDetail(platform, html) {
    const parser = loadParser(platform);
    if (!parser || typeof parser.parseDetail !== "function") return null;
    try {
      return parser.parseDetail(html);
    } catch (error) {
      return null;
    }
  }
  var Shopdom = {
    VERSION,
    ZKHParser: zkh_default,
    AlibabaParser: alibaba_default,
    JDParser: jingdong_default,
    detectPlatform,
    parseDetail,
    parseSearch,
    parseDetailSafe
  };
  var index_default = Shopdom;
  return __toCommonJS(index_exports);
})();
