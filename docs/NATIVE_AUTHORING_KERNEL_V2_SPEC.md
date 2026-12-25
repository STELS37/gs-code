# GS Native Authoring Kernel v2 & WP-Repair Specification

**Task:** `GSR-NATIVE-AUTHORING-KERNEL-V2-WP-REPAIR` (Phase 1 Spec & Zero-Libc Core Blueprint)
**Status:** Phase 1 Spec Complete (read-only audit of live JS/compiler sources)
**Source Baseline:**
- `/srv/projects/gs-code/src/native-diagnostics.mjs` (`63,739 B`, `1,483` lines)
- `/srv/projects/gs-code/src/native-pure-repair.mjs` (`22,217 B`, `559` lines)
- Existing docs: `docs/agent-authoring-kernel-v2.md`, `docs/wave18-wp-repair.md`
- Pure-GS zero-libc runtime: `/srv/projects/gs-code/selfhost-pure-gs/runtime/` (`gs_rt_arena.s`, `gs_rt_fs.s`, `gs_rt_json.s`, `gs_rt_proc.s`, `gs_rt_crypto.s`, `gs_rt_net.s`, `gs_rt_http.s`)

## 1. Objective

Define the deterministic, zero-libc contract for porting GS Code's authoring diagnostics, syntax auto-fix normalizer, and weakest-precondition (WP) precondition repair kernel from Node.js (`src/native-diagnostics.mjs`, `src/native-pure-repair.mjs`) into a standalone native binary (`gs-native`) linked against `gs_rt_*.s`, targeting `<10 ms` median latency per task with zero external runtime dependencies and 100% parity on the 22-task deferred authoring benchmark (`scripts/benchmark-agent-authoring-autofix.mjs`).

## 2. Exact Inventory of Current JS Kernel

### 2.1 Diagnostic Codes (`13` total)

Emitted by `classifyError` (12 compile/lex/type codes) and `diagnoseNativeSource` (1 verification code). Every diagnostic includes `severity: "error"`, `code`, `message`, and either `location`+`enclosingFunction`+`continuations` (compile stage) or `function`+`status`+optional `counterexample` (verify stage).

| # | Code | Stage | Trigger Condition | Structured Fields |
|---:|---|---|---|---|
| 1 | `syntax_error` | compile | Default fallback when no specific matcher fires | `location`, `enclosingFunction`, `continuations` |
| 2 | `unknown_field` | compile | `unknown or nonstatic record field <f>` | `hint`, `suggestions` (Levenshtein top-6 fields) |
| 3 | `typed_hole` | compile | `???` or `todo` in expression position | `expectedType` (`enclosing.resultType`), `hint` |
| 4 | `unknown_type` | compile | `expected native type` | `hint`, `suggestions` (`TYPE_ALIASES` match or `nativeTypes`) |
| 5 | `unknown_symbol` | compile | `unknown (function\|expression or variable\|variable\|identifier)` | `hint` (`IDIOM_HINTS` or top-3 matches), `suggestions` |
| 6 | `dialect_syntax` | compile | `return`, `if`, `const`/`var`, `function`/`def`, `===`/`!==`, `/` or `%`, `{` block, `=>` header | `hint`, `continuations` |
| 7 | `missing_semicolon` | compile | `expected ";"` at or after `trimEnd().length - 1` | `hint` |
| 8 | `lexical_error` | compile | `unexpected character` or `unterminated` (outside dialect patterns) | `hint` (line/column) |
| 9 | `type_mismatch` | compile | `type\|must be bool\|differs from\|incompatible operands` | `expectedType` (`bool`/`int`/`text`), `hint` |
| 10 | `arity_mismatch` | compile | `arity\|argument count\|expects \d+` | `hint` |
| 11 | `contract_partial_call` | compile | `postcondition invokes a partial function` | `hint` |
| 12 | `duplicate_declaration` | compile | `duplicate` | `hint` |
| 13 | `contract_violation` | verify | `fnReport.status` not in `{"proven", "unchecked"}` | `function`, `status`, optional `counterexample`, `hint` |

### 2.2 Deterministic Auto-Fix Rewrite Rules (`25` actions, `24` distinct `kind` strings)

`autoFixNativeSource(source, {schema, maxPasses = 40})` runs a fixed-point loop. Each iteration attempts canonical `compileNative(current, {schema})`; on failure it masks strings and `//` line comments with equal-length spaces (`maskStringsAndComments`) and applies the first matching rule in priority order, recording `{kind, offset, before, after, description}` in `fixes`.

| Order | `kind` | Rewrite Rule | Guard / Validation |
|---:|---|---|---|
| 0a | `strip-think-preamble` | Keep text after last `</think>` | Only if text after tag contains `\b(?:fn\|def)\s+\w+\s*\(` |
| 0a | `strip-think-trailing` | Keep text before last `</think>` | Only if text before tag contains `\b(?:fn\|def)\s+\w+\s*\(` |
| 0b | `strip-markdown-fence` | Extract fenced block or strip stray triple backticks | Two branches sharing `kind = "strip-markdown-fence"` |
| 0c | `strip-trailing-junk` | Truncate after final `;` | Preserves leading `}` and `//` comments |
| 0d | `collapse-empty-semicolons` | `;\s*;` -> `;` | Masked outside strings/comments |
| 0e | `text-slice-lowering` | `ident[a..b]` -> `text_slice(ident, a, b)` | Rejects quotes/dots in bounds |
| 0 | `hole-synthesis` | Strip `= ???` / `= todo` after `ensures` | Accepted iff `compileNative` succeeds or error offset > `holeStart` |
| 1a | `visibility-prefix` | Strip `export\|pub\|public\|private` before `fn\|function\|def` | Declaration boundary `(^\|[;\n]\s*)` |
| 1 | `keyword-alias` | `function\|def` -> `fn` | Declaration boundary |
| 2 | `operator-alias` | `===` -> `==`, `!==` -> `!=` | Masked outside strings/comments |
| 2b | `boolean-keyword` | Python `and`/`or`/`not` -> `&&`/`||`/`!` | Whitespace/delimiter context |
| 3 | `type-alias` | Normalize `: <alias>` or `-> <alias>` using `TYPE_ALIASES` | 19 entries (see Section 2.3) |
| 3b | `param-type-inference` | Add `: <inferred>` to untyped params via `inferParamTypeFromBody` | Accepted iff `compileNative` succeeds or error offset passes param list |
| 4 | `header-arrow` | `fn ... => expr` -> `fn ... = expr` | Before first `;` |
| 5 | `remove-return` | `= return <expr>` -> `= <expr>` | Pure expression body |
| 5b | `pure-block-to-let` | `parsePureGuardBlock`: pure `{ if (c) return e; const/let x = v; return tail; }` -> nested `let`/ternary | Rejects `for`/`while`/`switch`/`try`/`throw`/`var`, duplicate bindings, reassignments |
| 6a | `brace-if-to-ternary` | `tryRewriteBraceIfChain`: JS/Rust `if [()] { ... } else if ... else { ... }` -> nested ternary | Rejects loops, `switch`/`try`/`throw`/`var`, nested `{` |
| 6 | `if-to-ternary` | `if (cond) thenExpr else elseExpr` -> `cond ? thenExpr : elseExpr` | Rejects `{` in branches |
| 6b | `semicolon-let-to-in` | `let\|const x = e1; e2` -> `let x = e1 in e2` | Lookahead excludes next decl keyword |
| 6c | `python-ternary` | `= a if cond else b` -> `= ((cond) ? (a) : (b))` | Single expression, no nested `if` in `a` |
| 7a | `method-to-primitive` | `.slice/.substring/.substr` -> `text_slice`, `.charCodeAt/.charAt` -> `text_at`, `.concat` -> `text_concat\|ints_concat\|seq_concat` | Type-directed via `extractPartialContext` |
| 7b | `property-length-to-primitive` | `x.length` -> `text_len\|ints_len\|seq_len` | Type-directed via `inferExprTypeHint` |
| 7c | `math-idiom-lowering` | `Math.abs\|abs`, `Math.min\|min`, `Math.max\|max`, `clamp` -> canonical ternary with `let __gs_N = (...) in` for non-atomic args | Skips innermost-first nesting and names shadowed by user `fn` |
| 7 | `type-directed-primitive` | `len(x)`/`length(x)` -> `text_len\|ints_len\|seq_len` | Requires known `x` type in `env` |
| 8 | `missing-semicolon` | Append `;` at EOF | Accepted only if `compileNative(trimmed + ";")` succeeds |

### 2.3 Type-Inference & Alias Rules

- **`TYPE_ALIASES` (19 mappings):**
  - `-> text`: `string`, `str`, `String`
  - `-> int`: `number`, `integer`, `Integer`, `i64`, `i32`, `u64`, `u32`, `bigint`, `BigInt`
  - `-> bool`: `boolean`, `Boolean`
  - `-> ints`: `int[]`, `ints_list`, `array`, `list` (note: rule 3 filters alphanumeric aliases only; `int[]` is used in `classifyError` suggestions)
- **`inferParamTypeFromBody(paramName, bodyMasked)`** (first match wins):
  1. `text_(len|at|slice|concat)(... param ...)` -> `text`
  2. `param.(slice|substring|substr|charAt|charCodeAt)(` -> `text`
  3. `ints_(len|get|set|concat)(... param ...)` -> `ints`
  4. `!param` or `param (&&|\|\|)` or `(&&|\|\|) param` or `param ?` -> `bool`
  5. Default fallback -> `int`
- **`inferExprTypeHint(exprText, env)`:**
  - Simple identifier: lookup in `env` (populated by `extractPartialContext`).
  - Primitive call: lookup in `PRIMITIVE_SIGNATURES` (`28` entries) if result does not contain generic `T` or `U`.
- **Supporting analysis exports:** `offsetToLocation`, `parseRecordFields`, `validContinuationsAt`, `splitTopLevelDeclarations`, `summarizeNativeSource` (`gs-code/native-outline-v1`).

### 2.4 WP Precondition (`requires`) Synthesis Rules (`src/native-pure-repair.mjs`)

`repairNativePurePreconditions(source, {program, failedFunctions = [], solver = "auto", schema})` synthesizes minimal missing `requires` clauses in 5 deterministic stages:

1. **Bottom-up topological sort (`topologicalSortTargets`):** visits callees before callers so multi-hop chains (`A -> B -> C`) propagate synthesized preconditions upward in a single pass.
2. **Three ordered synthesis modes:**
   - `"callee"` -> method `"interprocedural-callee-precondition-wp"`
   - `"ensures"` -> method `"pure-postcondition-wp-guard-synthesis"`
   - `"both"` -> method `"interprocedural-and-postcondition-wp"`
3. **Guard extraction & branch splitting (`synthesizeGuardsForFn`):**
   - Builds `existingAtoms` from `effectiveRequires[fn.name]` (split on `and` after `simplifyPureExpr`).
   - **Sound branch-discharge:** if candidate guard is `A || B` and `!A` is already in `existingAtoms`, simplify to `B`.
   - **Param-purity filter:** `exprUsesOnlyParams(expr, paramSet)` rejects `let` nodes and free non-parameter variables.
   - **Callee mode:** `collectCallSites` tracks `pathConds` through `if` (`cond` / `!cond`), `and` (`lhs`), and `or` (`!lhs`); substitutes callee args into callee `requires` conjuncts; calls `inlinePureCalls(..., depth = 6)`; splits conditionals via `splitConditionalWP(..., depth = 4)`; wraps with `!pathCond || wp`.
   - **Ensures mode:** inlines pure calls in `fn.body`; substitutes `result -> inlinedBody` into `fn.ensures` conjuncts; splits via `splitConditionalWP`.
4. **Algebraic & Boolean simplification (`simplifyPureExpr`):**
   - `neg`: constant fold, double negation `--a -> a`.
   - `add`/`sub`: constant fold, `0` identity, `a + (-c) -> a - c`, `a - (-c) -> a + c`, constant reassociation `(a ± c1) ± c2`.
   - `mul`: constant fold, `0` absorbing, `1` identity.
   - `not`: constant fold, double negation `!!a -> a`, comparison flip (`lt<->gte`, `le<->gt`, `eq<->ne`).
   - `and`/`or`: `true`/`false` identity and absorbing elements.
   - `if`: constant condition folding, identical branch collapse `c ? t : t -> t`.
   - `CMP_OPS`: constant fold, identical-operand reduction (`A==A/A>=A/A<=A -> true`, `A<A/A>A/A!=A -> false`), linear shifts: `(A-B) op 0 -> A op B`, `((A-B)-c) op 0 -> A op (B+c)`, `(A-c1) op c2 -> A op (c2+c1)`, `(A+c1) op c2 -> A op (c2-c1)`.
5. **Injection, verification & greedy backward pruning:**
   - `injectRequiresIntoFn` supports functions with omitted return type `-> T` and preserves single-line vs multi-line indentation, inserting standalone `requires <guard>` clauses immediately before the first `ensures` or `=`.
   - Re-compiles with `compileNative` and re-verifies with `createNativeVerifier({solver})`.
   - Runs greedy backward pruning from last guard to index `0`, removing any guard whose omission keeps all functions in `{"proven", "unchecked"}`.

## 3. Zero-Libc CLI Contract: `gs-native --autofix --repair --json`

### 3.1 Invocation & Flags

```
gs-native [--autofix] [--verify] [--repair] [--json] [--max-passes N] [--cursor OFF] [--solver native] <file.gs | ->
```

- Input: UTF-8 GS source from `<file.gs>` (`O_RDONLY | O_NOFOLLOW`, bounded buffer) or `stdin` when `-` is passed.
- `--autofix`: run deterministic normalizer (default `maxPasses = 40`).
- `--verify`: run proof verifier after compilation.
- `--repair`: implies `--verify`; runs pure WP precondition synthesis if any `contract_violation` occurs.
- `--json`: emit a single deterministic JSON object on `stdout` (no ANSI codes, no timestamps except optional `elapsedMs` if requested; omit `elapsedMs` under `--deterministic` or emit `0`).

### 3.2 Output JSON Schema (`gs-code/native-diagnostics-v2`)

```json
{
  "schema": "gs-code/native-diagnostics-v2",
  "ok": true,
  "stage": "compile|verify",
  "semanticHash": "<64-hex sha256>",
  "functions": [
    {
      "name": "fn_name",
      "parameters": [{"name": "x", "type": "int"}],
      "resultType": "int",
      "contracts": {"requires": 1, "ensures": 1}
    }
  ],
  "autoFix": {
    "applied": [{"kind": "type-alias", "offset": 12, "before": "string", "after": "text", "description": "..."}],
    "source": "<normalized source>"
  },
  "verification": {"status": "proven|counterexample|unknown|unchecked", "solver": "native"},
  "repair": {
    "status": "repaired|unrepaired",
    "strategy": "pure-wp-precondition-synthesis",
    "method": "interprocedural-callee-precondition-wp|pure-postcondition-wp-guard-synthesis|interprocedural-and-postcondition-wp",
    "editedFunctions": ["caller"],
    "injectedGuards": [{"function": "caller", "guard": "x >= 0", "origin": "callee:helper"}],
    "prunedGuards": [],
    "semanticHash": "<64-hex sha256>",
    "source": "<repaired source>"
  },
  "diagnostics": [
    {
      "severity": "error",
      "code": "contract_violation",
      "function": "caller",
      "status": "counterexample",
      "message": "Function `caller` failed contract verification (counterexample)",
      "counterexample_1line": "caller(x=-1) => -1 violates x >= 0",
      "hint": "..."
    }
  ]
}
```

### 3.3 1-Line Minimal Counterexample Format

For token-efficient agent consumption, every `contract_violation` with a witness MUST include `counterexample_1line`:

```
<fn>(<param>=<val>, ...) => <actual> violates <clause>
```

Example: `withdraw(bal=5, amt=10) => -5 violates result >= 0`.
Rules: sorted parameter order matching the declaration signature, ASCII integers/booleans/quoted strings, no newlines, hard cap `<= 160` bytes (truncate middle clause text with `...` only if needed).

### 3.4 Exit Codes

| Exit Code | Meaning |
|---:|---|
| `0` | `ok: true` (compiled and, if `--verify`, proven/unchecked; or successfully repaired with `--repair`) |
| `1` | Compile/lex/type error remaining after optional `--autofix` |
| `2` | Contract verification failure (`contract_violation`) remaining after optional `--repair` |
| `3` | CLI usage error (bad flag, negative `--max-passes`, missing input) |
| `4` | I/O or security error (`O_NOFOLLOW` symlink rejection, unreadable file, input cap exceeded) |
| `5` | Arena/resource exhaustion (deterministic fail-closed, never partial output) |

## 4. Phased C / Pure-GS Porting Roadmap

No Node.js runtime dependency; static zero-libc ELF64 (`INTERP=0 DYN=0 NEEDED=0`) linking `selfhost-pure-gs/runtime/gs_rt_*.s`.

| Phase | Scope | Runtime Links (`gs_rt_*.s`) | Exit Gate |
|---|---|---|---|
| **P1 (This Spec)** | Complete rule inventory, JSON contract, exit codes, roadmap | — | Spec merged; `validate_agent_backlog.py` OK |
| **P2 (Core Lex/Mask/AutoFix)** | Port `maskStringsAndComments`, `offsetToLocation`, `TYPE_ALIASES`, and all 25 auto-fix rules (fixed-size arena, no heap malloc) | `gs_rt_arena.s`, `gs_rt_fs.s`, `gs_rt_json.s` | Byte-exact match on rules A01–A10, B01–B04, E01–E03 (`17/17` syntax/safety cases) |
| **P3 (AST + WP Repair Kernel)** | Port `simplifyPureExpr`, `splitConditionalWP`, `topologicalSortTargets`, `synthesizeGuardsForFn`, `injectRequiresIntoFn`, backward pruning | `gs_rt_arena.s`, `gs_rt_crypto.s` (SHA-256 semantic hash), `gs_rt_json.s` | `5/5` C01–C05 + `3/3` D01–D03; **`22/22` positive + `3/3` negative = 100% parity** vs JS baseline |
| **P4 (CLI + Integration Gate)** | Wire `gs-native --autofix --verify --repair --json`, deterministic `SHA256SUMS`, fail-closed negative tests (symlinks, truncated input, loops rejected) | `gs_rt_arena.s`, `gs_rt_fs.s`, `gs_rt_json.s`, `gs_rt_crypto.s`, `gs_rt_proc.s` | Median latency **`<10 ms`** (baseline JS: `6.97 ms`), `INTERP=0 DYN=0 NEEDED=0`, `DET=true` |
| **P5 (Symbol Transactions)** | Connect `gs-query` and `gs-patch` to `gs-native` | same | Atomic symbol-level edit + verify + repair in single process |

### Performance Budget (`<10 ms` target)

- Startup + ELF load + arena init: `<0.5 ms`
- Mask + auto-fix (<=40 passes, typically 1–4): `<1.5 ms`
- Compile + type-check + SHA-256 semantic hash: `<2.0 ms`
- WP synthesis + backward pruning (when triggered): `<4.0 ms`
- JSON serialization + `write(1)`: `<0.5 ms`
- Total p50 budget: **`<= 8.5 ms`** (margin under `10 ms`).

## 5. Integration Points with `gs-query` / `gs-patch`

Per `docs/ROADMAP.md` (lines 355–356, 375):
- **`gs-query <symbol>`:** reuses `splitTopLevelDeclarations` and `summarizeNativeSource` (`gs-code/native-outline-v1`) to return only the target function body plus direct dependency signatures and `requires`/`ensures` contracts (targeting 80–95% input-token reduction).
- **`gs-patch <symbol>`:** accepts a replacement function body/declaration, runs `gs-native --autofix --verify --repair --json` scoped to the patched symbol plus its immediate callers (topological closure), verifies semantic hash stability of untouched symbols, and commits atomically via temp file + `fsync` + `rename` (zero multi-agent file conflicts).
- Shared JSON schema fields (`semanticHash`, `editedFunctions`, `injectedGuards`, `counterexample_1line`) ensure `gs-patch` consumes `gs-native` output directly without string scraping.

## 6. Deferred Non-Goals

- Cross-function polymorphic parameter type inference (inferring a caller's parameter type solely from an unannotated callee).
- Speculative rewriting of imperative loops (`for`/`while`) or mutable reassignments to `iterate`/`fold`.
- Inductive invariant synthesis for recursive contracts beyond `inlinePureCalls` depth `6`.
- Non-linear multiplicative shifts (e.g. `x * 2 >= 4 -> x >= 2`).
