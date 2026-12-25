# graphql-guard-pure-gs

Standalone deterministic Pure-GS zero-libc GraphQL lexer, iterative AST parser, and DoS security gate.

## Artifacts & Verification

- Source: `graphql_guard_pure_gs_gate.gs`
- Binary: `graphql_guard_pure_gs_gate.elf`
  - Size: `54186` bytes
  - SHA-256: `00cb2af74effb244b0f8a30b878b5eb20b49968cffc24c746c90d51a9323b281`
  - Build: `gs_driver_p3.elf --det-compile graphql_guard_pure_gs_gate.gs graphql_guard_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
  - `DET=true` (identical SHA-256 across 2 builds)
  - `INTERP=0 DYNAMIC=0 NEEDED=0`
- Execution (`env -i PATH=""` on 8192-word zero region):
  - `PASS/TOTAL`: `44/44` (`20` positive/AST/feature + `24` fail-closed DoS/security guards)
  - 2-run output SHA-256 parity: `true` (`32768` bytes, `ca3d3275c08fa3181cb54da709fea0619edd5c81156bcd9edac4e0611ab9788a`)
  - Summary words `s[7936..7943]`: `(1, 44, 44, 0, 1, 1, 1, 1196577351)` (`magic = 0x47514C47 = "GQLG"`)

## Coverage

- **Lexer & Parser**: whitespace/comma/`#` comments, names, ints/floats, escaped quoted strings, punctuators, `...` spread, operations (`query`/`mutation`/`subscription`/shorthand), selection sets, field aliases, arguments, variables with type/list/non-null/default values, named & inline fragments, directives, nested input objects & lists.
- **DoS & Security Guards (fail-closed)**: empty/comment-only (`1`), syntax/unclosed string/brace/bad spread/bad char (`2`), selection-set depth limit `max_depth=5` (`3`), alias amplification limit `max_aliases=6` (`4`), complexity budget `max_complexity=25` (`5`), batch operation limit `max_ops=3` (`6`), introspection `__schema`/`__type` blocked in prod mode (`7`), duplicate argument names (`8`), duplicate variable names (`9`), cyclic fragment spreads via Floyd-Warshall bitmask closure `A->A`/`A->B->A`/`A->B->C->A` (`10`), undefined fragment spread (`11`), duplicate fragment definition (`12`), directive limit `max_dirs=6` (`13`), token limit `max_tokens=256` (`14`).
- **Strict Linear `s:ints`**: zero recursion, zero multi-use `let` bindings on `ints`, zero modifications to `std/`.

## Region ABI (`8192` `i32` words / `32768` B LE)

- `s[0..511]`: input GraphQL document bytes (1 byte per `i32` word)
- `s[1024..1071]`: parser/guard state and error code (`s[1024]`: `0` OK, `1..14` fail-closed codes)
- `s[1600..1715]`: fragment definitions, edges, and reachability bitmasks
- `s[1800..1931]`: variable and argument duplicate-detection tables
- `s[2000..2031]`: selection-set frame counters
- `s[7936..7943]`: summary `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1196577351)`
- `s[7944..7987]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..44`
