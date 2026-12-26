# graphql-sdl-schema-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for ASCII GraphQL Schema Definition Language (`.graphql` / `.gql`) documents.

Distinct from `graphql-guard-pure-gs` (which validates executable query/mutation/subscription operations and DoS limits).

## Checks
- Top-level definitions: `type <Name>`, `input <Name>`, `interface <Name>`, `enum <Name>`, `scalar <Name>`, `schema { ... }`.
- Ignores `#` line comments, ASCII whitespace, and commas (`,`).
- Validates identifiers (`[_A-Za-z][_0-9A-Za-z]*`), requires at least one definition.
- Balanced `{}`, `()`, `[]` delimiter stack with nesting depth `<= 16`.
- Valid double-quoted strings `"..."` with `\"` / `\\` escapes; rejects unterminated strings/escapes.
- Requires non-empty body blocks on `type`, `input`, `interface`, `enum`, and `schema`.
- Rejects unknown top-level keywords, invalid identifiers, empty documents, mismatched/unbalanced delimiters, depth overflow, control bytes, and non-ASCII bytes.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/graphql-sdl-schema-hdr-pure-gs/graphql_sdl_schema_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/graphql-sdl-schema-hdr-pure-gs/graphql_sdl_schema_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Runtime ABI: `stdin` = `u64(8192)` + `8192 * i32` zero words; `stdout` = `8192 * i32`.
- Output slots: `[0..43]` per-test pass flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).
- Static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`.
- Self-test coverage: `44/44 PASS` (12 positive, 32 negative) under `env -i PATH=""`.
