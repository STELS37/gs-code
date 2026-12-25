# sql-guard-pure-gs

Standalone deterministic Pure-GS zero-libc ANSI SQL / PostgreSQL lexer, placeholder validator (`$1..$N`), and fail-closed query guard under strict linear `s:ints` discipline (no recursion, single-use `ints` bindings, pure `iterate(...)`).

## Capabilities

- **Tokenization**: unquoted identifiers, double-quoted identifiers (`""` escape), single-quoted strings (`''` escape), dollar-quoted strings (`$$...$$`, `$tag$...$tag$`), numeric literals (int, decimal, scientific exponent), operators/punctuation (`::`, `||`, `!=`, `<>`, `<=`, `>=`, etc.), `--` line comments, nested `/* ... */` block comments, and `$1..$N` placeholders.
- **Fail-closed Policy Guard**:
  - Rejects empty / comment-only queries, max query length overflows, NUL-byte (`\0`) smuggling, and paren/comment nesting depth overflows.
  - Rejects unclosed strings, double-quoted identifiers, nested block comments, and dollar-quoted strings.
  - Rejects multi-statement `;`, invalid/zero/out-of-range placeholders (`$0`, `> max_params`), and non-sequential placeholder gaps when `req_seq=1`.
  - Rejects `DROP`, `ALTER`, `TRUNCATE`, `GRANT`, `REVOKE`, `COPY`, `DO`, `EXECUTE`, `CREATE`, `UNION`, and tautologies (`OR 1=1`, `OR TRUE`, `OR 'a'='a'`), including keywords smuggled after comments.
  - Enforces strict read-only mode (`SELECT` / `WITH ... SELECT` only) vs parameterized DML mode (`SELECT`, `WITH`, `INSERT`, `UPDATE`, `DELETE`).

## Artifacts

- `sql_guard_pure_gs_gate.gs` — Pure-GS implementation and deterministic 40-check self-test & negative-tamper gate.
- `sql_guard_pure_gs_gate.elf` — Deterministic static zero-libc ELF64 binary (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for the subsystem files.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sql-guard-pure-gs/sql_guard_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sql-guard-pure-gs/sql_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run under `env -i PATH=""` with an `8192`-word (`32768`-byte LE) region input header (`<Q 8192` + zero-filled payload).

## Region ABI (`s[7936..7983]`)

- `s[7936]`: `overall_ok` (`1` = PASS)
- `s[7937]`: `passed` (`40`)
- `s[7938]`: `total` (`40`)
- `s[7939]`: `last_fail` (`0` when all pass)
- `s[7940]`: `lex_ok` (`1` = PASS)
- `s[7941]`: `guard_ok` (`1` = PASS)
- `s[7942]`: `abi_ver` (`1`)
- `s[7943]`: `magic` (`1397836871` / `0x53514C47`, `"SQLG"`)
- `s[7944..7983]`: per-check `PASS(1)/FAIL(0)` flags (`1..40`).
