import assert from "node:assert/strict";
import test from "node:test";

import { encodeSvg, prepareSvg } from "./svg.ts";

const NS = 'xmlns="http://www.w3.org/2000/svg"';

function prepared(input: string) {
  const result = prepareSvg(input);
  assert.ok(result.ok);
  return result;
}

test("leaves a finished SVG alone, apart from comments and the XML declaration", () => {
  const svg = `<svg ${NS} viewBox="0 0 2 2"><path d="M0 0h2v2z"/></svg>`;
  const result = prepared(`<?xml version="1.0"?>\n<!-- from <svgrepo> -->\n${svg}\n`);
  assert.equal(result.svg, svg);
  assert.deepEqual(result.notes, []);
});

test("adds the namespaces an inline SVG lacks", () => {
  const result = prepared('<svg viewBox="0 0 1 1"><use xlink:href="#a"/></svg>');
  assert.match(result.svg, /^<svg xmlns="[^"]+\/svg" xmlns:xlink="[^"]+xlink" viewBox=/);
  assert.deepEqual(result.notes, [{ kind: "namespace" }]);
});

test("turns a sprite and its use snippet into one icon", () => {
  const result = prepared(
    `<svg ${NS} style="display:none"><defs><linearGradient id="g"/></defs>` +
      `<symbol id="a" viewBox="0 0 1 1"><path d="A"/></symbol>` +
      `<symbol ${NS} id="b" class="icon" style="width: 1em;height: 1em;fill: currentColor;" viewBox="0 0 9 9"><path d="B"/></symbol>` +
      `</svg>\n<svg aria-hidden="true"><use href="#b" /></svg>`,
  );
  assert.equal(
    result.svg,
    `<svg ${NS} style="fill: currentColor" viewBox="0 0 9 9"><defs><linearGradient id="g"/></defs><path d="B"/></svg>`,
  );
  assert.deepEqual(result.notes, [{ kind: "sprite", id: "b", count: 2 }]);
});

test("takes the first symbol when nothing points to one, also without a wrapper", () => {
  const result = prepared('<symbol id="x" viewBox="0 0 1 1"><circle r="1"/></symbol>');
  assert.equal(result.svg, `<svg ${NS} viewBox="0 0 1 1"><circle r="1"/></svg>`);
});

test("keeps an SVG that uses its own symbol", () => {
  const svg = `<svg ${NS}><symbol id="a"><path d="A"/></symbol><use href="#a"/></svg>`;
  assert.equal(prepared(svg).svg, svg);
});

test("takes the first of several SVGs", () => {
  const one = `<svg ${NS}><path d="1"/></svg>`;
  const result = prepared(`${one}<svg ${NS}><path d="2"/></svg>`);
  assert.equal(result.svg, one);
  assert.deepEqual(result.notes, [{ kind: "first", count: 2 }]);
});

test("rejects text without an SVG", () => {
  for (const input of ["hello", '<path d="M0 0"/>', "<!-- <svg></svg> -->"]) {
    assert.deepEqual(prepareSvg(input), { ok: false, error: "notSvg" });
  }
});

test("encodes text outside ASCII as UTF-8", () => {
  const svg = `<svg ${NS}><title>İkon ✓</title></svg>`;
  const { base64, dataUri, cssUrl } = encodeSvg(svg);
  assert.equal(Buffer.from(base64, "base64").toString("utf8"), svg);
  assert.equal(dataUri, `data:image/svg+xml;base64,${base64}`);
  assert.equal(cssUrl, `url("${dataUri}")`);
});

test("writes the markup itself when URL encoding", () => {
  const svg = `<svg ${NS}>\n\t<path fill="#f00" d="M0 0"/>\n</svg>`;
  const { dataUri, base64 } = encodeSvg(svg, "url");
  assert.equal(
    dataUri,
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E %3Cpath fill='%23f00' d='M0 0'/%3E %3C/svg%3E",
  );
  assert.equal(Buffer.from(base64, "base64").toString("utf8"), svg);
});

test("URL encoding keeps quotes, percent signs and text outside ASCII intact", () => {
  const svg = `<svg ${NS}><text font-family="'A B'" width="50%">İ "x" \\ 😀</text></svg>`;
  const { dataUri } = encodeSvg(svg, "url");
  const body = dataUri.slice("data:image/svg+xml,".length);
  assert.doesNotMatch(body, /[#<>"\\\n]|[^ -~]/);
  // An attribute holding a single quote keeps its double quotes
  assert.equal(decodeURIComponent(body), svg.replace(/(xmlns|width)="([^"]*)"/g, "$1='$2'"));
});
