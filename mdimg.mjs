#!/usr/bin/env node
// zotor: list and rewrite image links in Markdown files.
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

// inline ![alt](url "title"), reference definitions, and <img src="">
const INLINE = /(!\[(?:\\.|[^\]\\])*\]\(\s*)(<[^>\n]*>|(?:\\.|\((?:[^()\s]*)\)|[^()\s\\])+)/g;
const HTML = /(<img\b[^>]*?\ssrc\s*=\s*["'])([^"']*)/gi;
const REFDEF = /^( {0,3}\[([^\]]+)\]:\s*)(<[^>]*>|\S+)/;

// Apply fn to the parts of the document that are not fenced or inline code.
function eachProse(source, fn) {
  let fence = null;
  return source.split("\n").map((line, index) => {
    const mark = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = null;
      return line;
    }
    if (mark) { fence = mark[1]; return line; }
    return line.split(/(`+[^`]*`+)/).map((part, i) => (i % 2 ? part : fn(part, index + 1))).join("");
  }).join("\n");
}

export function rewrite(source, change) {
  const imageRefs = new Set();
  eachProse(source, (part) => {
    for (const m of part.matchAll(/!\[([^\]]*)\](?:\[([^\]]*)\])?(?!\()/g)) imageRefs.add((m[2] || m[1]).toLowerCase());
    return part;
  });
  const found = [];
  const visit = (line, raw) => {
    const angled = raw.startsWith("<");
    const url = angled ? raw.slice(1, -1) : raw;
    const next = change(url);
    found.push({ line, url, next });
    if (next === url) return raw;
    return angled || /\s/.test(next) ? `<${next}>` : next;
  };
  const text = eachProse(source, (part, line) => {
    const def = part.match(REFDEF);
    if (def && imageRefs.has(def[2].toLowerCase())) return def[1] + visit(line, def[3]) + part.slice(def[0].length);
    return part
      .replace(INLINE, (_, head, raw) => head + visit(line, raw))
      .replace(HTML, (_, head, url) => head + visit(line, url));
  });
  return { text, found };
}

export function makeChange({ replace = [], base }) {
  const pairs = replace.map((spec) => {
    const cut = spec.indexOf("=");
    if (cut < 1) throw new Error(`--replace wants OLD=NEW, got ${spec}`);
    return [spec.slice(0, cut), spec.slice(cut + 1)];
  });
  return (url) => {
    for (const [from, to] of pairs) {
      if (url.startsWith(from)) { url = to + url.slice(from.length); break; }
    }
    if (base && !/^([a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(url)) url = base.replace(/\/?$/, "/") + url.replace(/^\.\//, "");
    return url;
  };
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { replace: { type: "string", multiple: true }, base: { type: "string" }, write: { type: "boolean" } },
  });
  if (!positionals.length) throw new Error("usage: mdimg.mjs [--replace OLD=NEW] [--base URL] [--write] file.md ...");
  const change = makeChange(values);
  const editing = Boolean(values.replace || values.base);
  let total = 0;
  for (const file of positionals) {
    const source = readFileSync(file, "utf8");
    const { text, found } = rewrite(source, change);
    for (const { line, url, next } of found) {
      if (!editing) console.log(`${file}:${line}: ${url}`);
      else if (url !== next) console.log(`${file}:${line}: ${url} -> ${next}`);
    }
    total += found.filter((f) => f.url !== f.next).length;
    if (values.write && text !== source) writeFileSync(file, text);
  }
  if (editing) console.log(values.write ? `rewrote ${total} link(s)` : `${total} link(s) would change; add --write to apply`);
}

try { main(); } catch (err) { console.error(`mdimg: ${err.message}`); process.exitCode = 1; }
