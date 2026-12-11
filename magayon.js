#!/usr/bin/env node
// Magayon: a programming language with Bikol keywords.
// Lexer + parser + tree-walking interpreter.
const fs = require("fs");

// ---------- KEYWORDS ----------
// The language's keywords. Feel free to change them if you know more natural Bikol words.
const KEYWORDS = new Set([
  "ilaag",     // variable
  "kun",       // if
  "kundi",     // else
  "samantang", // while
  "para", "hali", "hasta", // for ... from ... to
  "gibuhon",   // function
  "ibalik",    // return
  "tama", "sala", "mayo",  // true, false, null
  "asin", "o", "dai",      // and, or, not
]);

// Error messages (in Bikol)
const MSG = {
  linya: (n, m) => `Sala sa linya ${n}: ${m}`,
  stringBukas: () => "dai nakasarado an string",
  dai_aram: (x) => `dai ko aram kun ano an "${x}"`,
  hinahalat: (a, b) => `an hinahalat ko iyo an "${a}" pero an nahiling ko iyo an "${b}"`,
  katapusan: () => "katapusan kan file",
  kulang: (x) => `kulang an "${x}"`,
  daiAssign: () => "dai puedeng lagyan nin halaga ini",
  sobraLoop: () => "sobra kahaba an loop (baka mayo kataposan)",
  mayoVar: (n) => `mayo nin variable na "${n}" (gamita muna an "ilaag")`,
  mayoVarSimple: (n) => `mayo nin variable na "${n}"`,
  zero: () => "dai puedeng i-divide sa zero",
  daiFunction: () => "dai ini function",
  indexLabas: (i) => `an numero na ${i} nasa luwas kan listahan`,
  daiListahan: () => "dai ini listahan",
  paggamit: () => "Paggamit: node magayon.js programa.mgy",
};

class BikolError extends Error {
  constructor(msg, line) { super(line ? MSG.linya(line, msg) : msg); }
}

// ---------- LEXER ----------
// Splits the program's source text into tokens.
function lex(src) {
  const tokens = [];
  let i = 0, line = 1;
  const push = (type, value) => tokens.push({ type, value, line });
  while (i < src.length) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (/[0-9]/.test(c)) {
      let j = i;
      while (/[0-9.]/.test(src[j] || "")) j++;
      push("num", parseFloat(src.slice(i, j))); i = j; continue;
    }
    if (c === '"') {
      let j = i + 1, s = "";
      while (j < src.length && src[j] !== '"') {
        if (src[j] === "\\") { j++; s += { n: "\n", t: "\t" }[src[j]] ?? src[j]; }
        else { if (src[j] === "\n") line++; s += src[j]; }
        j++;
      }
      if (j >= src.length) throw new BikolError(MSG.stringBukas(), line);
      push("str", s); i = j + 1; continue;
    }
    if (/[\p{L}_]/u.test(c)) {
      let j = i;
      while (/[\p{L}\p{N}_]/u.test(src[j] || "")) j++;
      const w = src.slice(i, j);
      push(KEYWORDS.has(w) ? "kw" : "id", w); i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (["==", "!=", "<=", ">="].includes(two)) { push("op", two); i += 2; continue; }
    if ("+-*/%<>=(){}[],".includes(c)) { push("op", c); i++; continue; }
    throw new BikolError(MSG.dai_aram(c), line);
  }
  push("eof", null);
  return tokens;
}

// ---------- PARSER ----------
// Builds a syntax tree (AST) from the tokens to capture the structure of the code.
function parse(tokens) {
  let p = 0;
  const peek = () => tokens[p];
  const next = () => tokens[p++];
  const is = (type, value) => peek().type === type && (value === undefined || peek().value === value);
  const accept = (type, value) => (is(type, value) ? next() : null);
  const expect = (type, value) => {
    if (is(type, value)) return next();
    const t = peek();
    throw new BikolError(MSG.hinahalat(value ?? type, t.value ?? MSG.katapusan()), t.line);
  };

  function block() {
    expect("op", "{");
    const body = [];
    while (!is("op", "}")) {
      if (is("eof")) throw new BikolError(MSG.kulang("}"), peek().line);
      body.push(statement());
    }
    expect("op", "}");
    return body;
  }

  function statement() {
    const t = peek();
    if (accept("kw", "ilaag")) {
      const name = expect("id").value;
      expect("op", "=");
      return { k: "let", name, value: expr(), line: t.line };
    }
    if (accept("kw", "kun")) return ifStmt(t.line);
    if (accept("kw", "samantang")) return { k: "while", cond: expr(), body: block(), line: t.line };
    if (accept("kw", "para")) {
      const name = expect("id").value;
      expect("kw", "hali");
      const from = expr();
      expect("kw", "hasta");
      return { k: "for", name, from, to: expr(), body: block(), line: t.line };
    }
    if (accept("kw", "gibuhon")) {
      const name = expect("id").value;
      expect("op", "(");
      const params = [];
      if (!is("op", ")")) do { params.push(expect("id").value); } while (accept("op", ","));
      expect("op", ")");
      return { k: "fn", name, params, body: block(), line: t.line };
    }
    if (accept("kw", "ibalik")) {
      const startsExpr = !is("op", "}") && !is("eof");
      return { k: "return", value: startsExpr ? expr() : null, line: t.line };
    }
    return { k: "expr", e: expr(), line: t.line };
  }

  function ifStmt(line) {
    const cond = expr();
    const then = block();
    let otherwise = null;
    if (accept("kw", "kundi")) {
      otherwise = accept("kw", "kun") ? [ifStmt(peek().line)] : block();
    }
    return { k: "if", cond, then, otherwise, line };
  }

  function expr() { return assignment(); }
  function assignment() {
    const left = or();
    if (is("op", "=")) {
      const eq = next();
      if (left.k === "index")
        return { k: "setindex", obj: left.obj, index: left.index, value: assignment(), line: eq.line };
      if (left.k !== "var") throw new BikolError(MSG.daiAssign(), eq.line);
      return { k: "assign", name: left.name, value: assignment(), line: eq.line };
    }
    return left;
  }
  function binary(sub, ops, kind = "bin") {
    return () => {
      let left = sub();
      while ((is("op") || is("kw")) && ops.includes(peek().value)) {
        const op = next();
        left = { k: kind, op: op.value, left, right: sub(), line: op.line };
      }
      return left;
    };
  }
  const factor = binary(() => unary(), ["*", "/", "%"]);
  const term = binary(factor, ["+", "-"]);
  const comparison = binary(term, ["<", ">", "<=", ">="]);
  const equality = binary(comparison, ["==", "!="]);
  const and = binary(equality, ["asin"], "logic");
  const or = binary(and, ["o"], "logic");

  function unary() {
    if (is("kw", "dai") || is("op", "-")) {
      const op = next();
      return { k: "unary", op: op.value, operand: unary(), line: op.line };
    }
    return call();
  }
  function call() {
    let e = primary();
    while (is("op", "(") || is("op", "[")) {
      const open = next();
      if (open.value === "[") {
        const index = expr();
        expect("op", "]");
        e = { k: "index", obj: e, index, line: open.line };
        continue;
      }
      const args = [];
      if (!is("op", ")")) do { args.push(expr()); } while (accept("op", ","));
      expect("op", ")");
      e = { k: "call", callee: e, args, line: open.line };
    }
    return e;
  }
  function primary() {
    const t = next();
    if (t.type === "num" || t.type === "str") return { k: "lit", value: t.value };
    if (t.type === "id") return { k: "var", name: t.value, line: t.line };
    if (t.type === "kw") {
      if (t.value === "tama") return { k: "lit", value: true };
      if (t.value === "sala") return { k: "lit", value: false };
      if (t.value === "mayo") return { k: "lit", value: null };
    }
    if (t.type === "op" && t.value === "[") {
      const items = [];
      if (!is("op", "]")) do { items.push(expr()); } while (accept("op", ","));
      expect("op", "]");
      return { k: "list", items, line: t.line };
    }
    if (t.type === "op" && t.value === "(") { const e = expr(); expect("op", ")"); return e; }
    throw new BikolError(MSG.dai_aram(t.value ?? MSG.katapusan()), t.line);
  }

  const program = [];
  while (!is("eof")) program.push(statement());
  return program;
}

// ---------- INTERPRETER ----------
// Walks the syntax tree and executes what the code says.
class Env {
  constructor(parent = null) { this.vars = new Map(); this.parent = parent; }
  find(name) {
    for (let e = this; e; e = e.parent) if (e.vars.has(name)) return e;
    return null;
  }
}
class ReturnSignal { constructor(value) { this.value = value; } }

const show = (v) =>
  Array.isArray(v) ? "[" + v.map(show).join(", ") + "]"
    : v === null ? "mayo" : v === true ? "tama" : v === false ? "sala" : String(v);

// Reads one line from the keyboard (stdin). Returns null when there is no more input.
function basaLinya() {
  const buf = Buffer.alloc(1), bytes = [];
  while (true) {
    let n;
    try { n = fs.readSync(0, buf, 0, 1); }
    catch (e) { if (e.code === "EAGAIN") continue; if (e.code === "EOF") break; throw e; }
    if (n === 0) break;
    if (buf[0] === 10) return Buffer.from(bytes).toString("utf-8").replace(/\r$/, "");
    bytes.push(buf[0]);
  }
  return bytes.length ? Buffer.from(bytes).toString("utf-8") : null;
}

function makeGlobals(out) {
  const g = new Env();
  g.vars.set("sabihon", (...a) => { out(a.map(show).join(" ")); return null; }); // print
  g.vars.set("halaba", (s) => (Array.isArray(s) ? s.length : String(s).length)); // length
  g.vars.set("hapot", (tanong = "") => { process.stdout.write(show(tanong) + " "); return basaLinya(); }); // input
  g.vars.set("numero", (s) => { const n = Number(s); return s === null || s === "" || Number.isNaN(n) ? null : n; });
  g.vars.set("dugang", (list, x) => { list.push(x); return list; }); // append to list
  g.vars.set("bilog", (n) => Math.round(n));      // round
  g.vars.set("ugat", (n) => Math.sqrt(n));        // square root
  g.vars.set("random", (n) => Math.floor(Math.random() * n));
  return g;
}

function run(program, out = console.log) {
  const globals = makeGlobals(out);

  function exec(stmts, env) { for (const s of stmts) execOne(s, env); }

  function execOne(s, env) {
    switch (s.k) {
      case "let": env.vars.set(s.name, evaluate(s.value, env)); break;
      case "expr": evaluate(s.e, env); break;
      case "if":
        if (evaluate(s.cond, env)) exec(s.then, new Env(env));
        else if (s.otherwise) exec(s.otherwise, new Env(env));
        break;
      case "while": {
        let guard = 0;
        while (evaluate(s.cond, env)) {
          if (++guard > 1e7) throw new BikolError(MSG.sobraLoop(), s.line);
          exec(s.body, new Env(env));
        }
        break;
      }
      case "for": {
        const from = evaluate(s.from, env), to = evaluate(s.to, env);
        for (let i = from; i <= to; i++) {
          const local = new Env(env);
          local.vars.set(s.name, i);
          exec(s.body, local);
        }
        break;
      }
      case "fn": {
        const fn = (...args) => {
          const local = new Env(env);
          s.params.forEach((p, i) => local.vars.set(p, args[i] ?? null));
          try { exec(s.body, local); } catch (e) { if (e instanceof ReturnSignal) return e.value; throw e; }
          return null;
        };
        env.vars.set(s.name, fn);
        break;
      }
      case "return": throw new ReturnSignal(s.value ? evaluate(s.value, env) : null);
    }
  }

  function evaluate(e, env) {
    switch (e.k) {
      case "lit": return e.value;
      case "var": {
        const scope = env.find(e.name);
        if (!scope) throw new BikolError(MSG.mayoVarSimple(e.name), e.line);
        return scope.vars.get(e.name);
      }
      case "assign": {
        const scope = env.find(e.name);
        if (!scope) throw new BikolError(MSG.mayoVar(e.name), e.line);
        const v = evaluate(e.value, env);
        scope.vars.set(e.name, v);
        return v;
      }
      case "list": return e.items.map((x) => evaluate(x, env));
      case "index": {
        const list = evaluate(e.obj, env), i = evaluate(e.index, env);
        if (!Array.isArray(list)) throw new BikolError(MSG.daiListahan(), e.line);
        if (!Number.isInteger(i) || i < 0 || i >= list.length) throw new BikolError(MSG.indexLabas(i), e.line);
        return list[i];
      }
      case "setindex": {
        const list = evaluate(e.obj, env), i = evaluate(e.index, env);
        if (!Array.isArray(list)) throw new BikolError(MSG.daiListahan(), e.line);
        if (!Number.isInteger(i) || i < 0 || i >= list.length) throw new BikolError(MSG.indexLabas(i), e.line);
        return (list[i] = evaluate(e.value, env));
      }
      case "unary": {
        const v = evaluate(e.operand, env);
        return e.op === "-" ? -v : !v;
      }
      case "logic": {
        const l = evaluate(e.left, env);
        if (e.op === "asin") return l ? evaluate(e.right, env) : l;
        return l ? l : evaluate(e.right, env);
      }
      case "bin": {
        const l = evaluate(e.left, env), r = evaluate(e.right, env);
        switch (e.op) {
          case "+": return (typeof l === "string" || typeof r === "string") ? show(l) + show(r) : l + r;
          case "-": return l - r;
          case "*": return l * r;
          case "/": if (r === 0) throw new BikolError(MSG.zero(), e.line); return l / r;
          case "%": return l % r;
          case "<": return l < r;
          case ">": return l > r;
          case "<=": return l <= r;
          case ">=": return l >= r;
          case "==": return l === r;
          case "!=": return l !== r;
        }
        break;
      }
      case "call": {
        const f = evaluate(e.callee, env);
        if (typeof f !== "function") throw new BikolError(MSG.daiFunction(), e.line);
        return f(...e.args.map((a) => evaluate(a, env)));
      }
    }
  }

  exec(program, globals);
}

// ---------- ENTRY POINT ----------
if (require.main === module) {
  const file = process.argv[2];
  if (!file) { console.log(MSG.paggamit()); process.exit(1); }
  try {
    run(parse(lex(fs.readFileSync(file, "utf-8"))));
  } catch (err) {
    if (err instanceof BikolError) { console.error(err.message); process.exit(1); }
    throw err;
  }
}

module.exports = { lex, parse, run };
