/* jig.ragtux.com syntax highlighting. No dependencies.

   Colours every <pre><code class="language-X">, where X is one of jig,
   console, bash, nu or ebnf. Write code in the HTML as plain (escaped)
   text; without JavaScript it shows uncoloured. Colours are in style.css
   under "Syntax highlighting". */
(() => {
  "use strict";

  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // A token list is an array of [class, text]; an empty class is plain text.
  const html = (toks) =>
    toks.map(([c, t]) => (c ? `<span class="hl-${c}">${esc(t)}</span>` : esc(t))).join("");

  // Lexes one line with sticky regexes. A rule is [regex, kind]: kind is a
  // class name, or a function (match, ctx, line, index) returning a class
  // name, a token list, or undefined to let later rules try. Text that no
  // rule matches is plain.
  function lex(line, rules, ctx = {}) {
    const out = [];
    let i = 0;
    let plain = "";
    const flush = () => {
      if (plain) out.push(["", plain]);
      plain = "";
    };
    next: while (i < line.length) {
      for (const [re, kind] of rules) {
        re.lastIndex = i;
        const m = re.exec(line);
        if (!m || !m[0].length) continue;
        const r = typeof kind === "function" ? kind(m, ctx, line, i) : kind;
        if (r === undefined) continue;
        flush();
        if (Array.isArray(r)) out.push(...r);
        else out.push([r, m[0]]);
        i += m[0].length;
        continue next;
      }
      plain += line[i++];
    }
    flush();
    return out;
  }

  const byLine = (src, fn) => src.split("\n").map((l) => html(fn(l))).join("\n");
  const after = (line, i, re) => re.test(line[i - 1] || " ");

  // A quoted string with {{...}} (and optionally shell $variables) picked out.
  const INTERP = /\{\{\{.*?\}\}\}|\{\{.*?\}\}/y;
  const VAR = /\$\{\w+\}|\$\w+/y;
  const quoted = (text, vars) =>
    lex(text, vars ? [[INTERP, "interp"], [VAR, "var"]] : [[INTERP, "interp"]])
      .map(([c, t]) => [c || "string", t]);

  /* jigfiles ------------------------------------------------------------ */

  const JIG_KEYWORDS = new Set(["set", "mod", "import", "alias", "export", "if", "else", "true", "false"]);
  const JIG_TYPES = new Set(["string", "int", "float", "bool", "path", "secret", "choices"]);

  // Recipe bodies are scripts: comments, strings, variables and {{...}}.
  const BODY_RULES = [
    [INTERP, "interp"],
    [/#.*/y, (m, c, line, i) => (after(line, i, /\s/) ? "comment" : undefined)],
    [/"(?:[^"\\]|\\.)*"/y, (m) => quoted(m[0], true)],
    [/'[^']*'/y, "string"],
    [VAR, "var"],
  ];

  function jigIdent(m, c, line, i) {
    const w = m[0];
    const rest = line.slice(i + w.length);
    if (c.attrLine && c.depth === 1 && /^\s*[(\],]/.test(rest)) return "attr";
    if (/^\s*:=/.test(rest)) return "var";
    if (JIG_KEYWORDS.has(w)) return "keyword";
    if (c.inParams && c.typePos && JIG_TYPES.has(w)) return "type";
    if (i === 0) {
      c.recipe = true;
      c.inParams = rest.startsWith("(");
      return "name";
    }
    if (c.deps && (c.depth === 0 || /\(\s*$/.test(line.slice(0, i)))) return "name";
    if (rest.startsWith("(")) return "fn";
    return "";
  }

  function jigPunct(m, c, line, i) {
    const ch = m[0];
    if (ch === "(" || ch === "[") c.depth++;
    else if (ch === ")" || ch === "]") c.depth = Math.max(0, c.depth - 1);
    else if (ch === ":") {
      if (c.depth === 0 && c.recipe) c.deps = true;
      else if (c.inParams && c.depth === 1) c.typePos = true;
    } else c.typePos = false; // , or =
    const edge = (ch === "[" && i === 0) || (ch === "]" && c.depth === 0 && line.slice(i + 1).trim() === "");
    return c.attrLine && edge ? "attr" : "";
  }

  const HEADER_RULES = [
    [/#.*/y, "comment"],
    [/"(?:[^"\\]|\\.)*"/y, (m) => quoted(m[0], false)],
    [/'[^']*'/y, "string"],
    [/`[^`]*`/y, (m) => quoted(m[0], false)],
    [/:=|::/y, ""],
    [/--[A-Za-z][\w-]*|-[A-Za-z](?![\w-])/y, "flag"],
    [/-?\d+(?:\.\d+)?/y, "number"],
    [/[A-Za-z_][\w-]*/y, jigIdent],
    [/[()[\]:,=]/y, jigPunct],
  ];

  // Lines outside a body are headers (items, attributes, recipe lines and
  // their parameter lists). After a recipe line, indented lines are body.
  function jig(src) {
    const c = { depth: 0, body: false };
    return byLine(src, (line) => {
      if (c.body) {
        if (line === "" || /^\s/.test(line)) return lex(line, BODY_RULES);
        c.body = false;
      }
      if (c.depth === 0) {
        c.recipe = c.deps = c.inParams = false;
        c.attrLine = line.startsWith("[");
      }
      c.typePos = false;
      const toks = lex(line, HEADER_RULES, c);
      if (c.deps && c.depth === 0) c.body = true;
      return toks;
    });
  }

  /* Console sessions ----------------------------------------------------- */

  // The command after a "$ " prompt.
  const CMD_RULES = [
    [/#.*/y, (m, c, line, i) => (after(line, i, /\s/) ? "comment" : undefined)],
    [/"(?:[^"\\]|\\.)*"/y, "string"],
    [/'[^']*'/y, "string"],
    [/--?[A-Za-z][\w-]*/y, (m, c, line, i) => (after(line, i, /[\s(]/) ? "flag" : undefined)],
    [/[^\s|<>()'"]+/y, (m, c, line, i) => (/(^\s*|[|(]\s*)$/.test(line.slice(0, i)) ? "name" : undefined)],
  ];

  // Program output: placeholders and flags in help text.
  const OUT_RULES = [
    [/<[A-Z][A-Z_]*>/y, "type"],
    [/--?[A-Za-z][\w-]*/y, (m, c, line, i) => (after(line, i, /[\s`,(]/) ? "flag" : undefined)],
  ];

  function consoleLine(line) {
    let m;
    if ((m = /^(\s*)\$ /.exec(line))) return [["", m[1]], ["prompt", "$ "], ...lex(line.slice(m[0].length), CMD_RULES)];
    if ((m = /^error:/.exec(line))) return [["error", m[0]], ...lex(line.slice(m[0].length), OUT_RULES)];
    if ((m = /^(\s+)(tip:)/.exec(line))) return [["", m[1]], ["tip", m[2]], ...lex(line.slice(m[0].length), OUT_RULES)];
    if (line.startsWith("▸")) return [["tip", line]];
    if ((m = /^[A-Z][\w ]*:(?=\s|$)/.exec(line))) return [["heading", m[0]], ...lex(line.slice(m[0].length), OUT_RULES)];
    return lex(line, OUT_RULES);
  }

  /* Other languages shown on the comparison page ------------------------ */

  const BASH_RULES = [
    [/#.*/y, (m) => lex(m[0], [[/@\w+/y, "keyword"]]).map(([c, t]) => [c || "comment", t])],
    [/"(?:[^"\\]|\\.)*"/y, (m) => quoted(m[0], true)],
    [/'[^']*'/y, "string"],
    [VAR, "var"],
    [/[A-Za-z_][\w-]*(?=\(\))/y, "name"],
    [/--?[A-Za-z][\w-]*/y, (m, c, line, i) => (after(line, i, /\s/) ? "flag" : undefined)],
  ];

  const NU_KEYWORDS = new Set(["def", "let", "mut", "if", "else", "for", "in", "return"]);
  const NU_TYPES = new Set(["string", "int", "float", "bool", "path", "list", "record", "any"]);
  const NU_RULES = [
    [/#.*/y, "comment"],
    [/"(?:[^"\\]|\\.)*"/y, "string"],
    [/--?[A-Za-z][\w-]*/y, (m, c, line, i) => (after(line, i, /[\s([]/) ? "flag" : undefined)],
    [/-?\d+(?:\.\d+)?/y, "number"],
    [/[A-Za-z_][\w-]*/y, (m, c, line, i) =>
      NU_KEYWORDS.has(m[0]) ? "keyword" : NU_TYPES.has(m[0]) && /:\s*$/.test(line.slice(0, i)) ? "type" : ""],
  ];

  // Grammar rules: NAME := ... with "literals" and TOKENS.
  const EBNF_RULES = [
    [/^[a-z][\w-]*(?=\s*:=)/y, "name"],
    [/:=/y, "keyword"],
    [/"[^"]*"/y, "string"],
    [/[A-Z][A-Z_]+/y, "type"],
    [/[a-z][\w-]*/y, ""],
    [/[?*+|]/y, "keyword"],
  ];

  const LANGS = {
    jig,
    console: (s) => byLine(s, consoleLine),
    bash: (s) => byLine(s, (l) => lex(l, BASH_RULES)),
    nu: (s) => byLine(s, (l) => lex(l, NU_RULES)),
    ebnf: (s) => byLine(s, (l) => lex(l, EBNF_RULES)),
  };

  for (const code of document.querySelectorAll('pre > code[class*="language-"]')) {
    const lang = /\blanguage-(\w+)/.exec(code.className);
    const fn = lang && LANGS[lang[1]];
    if (fn) code.innerHTML = fn(code.textContent);
  }
})();
