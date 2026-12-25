# yaml-toml-pure-gs

Standalone deterministic Pure-GS zero-libc strict **TOML v1.0** and safe **YAML 1.2** subset parser/validator gate (`selfhost-pure-gs/integrations/yaml-toml-pure-gs/`).

Uses strict single-use linear `s:ints` parameter passing and bounded `iterate(...)` loops (zero recursion, zero `let` reuse, zero libc, zero changes to `std/`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/yaml-toml-pure-gs/yaml_toml_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/yaml-toml-pure-gs/yaml_toml_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run under empty environment with an 8-byte LE word-count header (`8192`) followed by 32768 zero bytes:

```sh
env -i PATH="" selfhost-pure-gs/integrations/yaml-toml-pure-gs/yaml_toml_pure_gs_gate.elf < in.bin > out.bin
```

## Verification Results

- **Artifact**: `yaml_toml_pure_gs_gate.elf`
- **Size**: `59930` bytes
- **ELF64 SHA-256**: `18c535ba2a249daa6652bdb538e83e917fc564f81e8bbc3567c94d6be7865677`
- **Determinism (`DET`)**: `true` (identical SHA-256 across 2 builds)
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- **Runtime environment**: `env -i PATH=""`
- **2-run output parity**: `true` (`32768` bytes, SHA-256 `3ed2c5421bcf91bd00ad90d4dee34c186cb5a96f70bcb9c3c3310864a6605e28`)
- **Checks**: `34/34 PASS` (`overall_ok=1, passed=34, total=34, last_fail=0, toml_ok=1, yaml_ok=1, abi_ver=1, magic=1498697036` / `0x59544D4C "YTML"`)

## Coverage (34 Checks)

- **TOML v1.0 subset (checks 1–18)**:
  - `[table]` and `[[array_of_tables]]` headers
  - bare, quoted (`"..."` / `'...'`), and dotted keys
  - basic strings with escapes, literal strings, signed/underscore integers, booleans, inline arrays, `#` comments
  - fail-closed rejection of duplicate keys, table redefinition, scalar-vs-table conflicts, bad keys, bad/truncated escapes, unclosed arrays, NUL bytes, bare CR, oversized lines (>256 B), and oversized documents (>1024 B)
- **YAML 1.2 strict subset (checks 19–34)**:
  - indentation-based block mappings and sequences
  - flow sequences `[a, b]` and flow mappings `{k: v}`
  - quoted and plain scalars with explicit `true`/`false`/`null`/`~`
  - fail-closed rejection of YAML 1.1 ambiguous booleans (`yes`/`no`/`on`/`off`), invalid UTF-8 sequences, tabs in indentation, bad dedent, duplicate keys, unclosed flow containers, max nesting depth (>8), and alias/anchor bomb guards

## Region ABI (`s`: 8192 `i32` words, 32768 bytes LE)

- `s[0..1023]`: Input byte buffer (1 byte per `i32` word, masked `& 255`)
- `s[1024..1055]`: Parser state and output registers (`1024`=err_code 0..23, `1025`=doc_kind, `1026`=key_count, `1027`=table_count, `1028`=aot_count, `1029`=seq_count, `1030`=max_depth_seen, `1031`=scalar_type, `1032`=line_count, `1033`=alias_count, `1034`=anchor_count, `1035`=comment_count, `1036`=bool_val, `1037`=int_val, `1038`=err_line)
- `s[1536..1599]`: Loop scratch scalars
- `s[1600..1631]`: YAML indent stack
- `s[1664..1727]`: TOML table/AoT registry
- `s[1728..1855]`: Scoped key registry
- `s[7936..7943]`: Summary tuple `(overall_ok, passed, total, last_fail, toml_ok, yaml_ok, abi_ver=1, magic=0x59544D4C)`
- `s[7944..7977]`: Per-check `PASS(1)/FAIL(0)` flags for checks `1..34`

## Integrity

Verify with:

```sh
cd selfhost-pure-gs/integrations/yaml-toml-pure-gs && sha256sum -c SHA256SUMS
```
