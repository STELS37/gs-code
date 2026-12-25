# csv-guard-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 4180 CSV/TSV parser, canonical serializer, and CWE-1236 formula injection (DDE) security gate.

## Artifacts & Verification

- Source: `csv_guard_pure_gs_gate.gs`
- Binary: `csv_guard_pure_gs_gate.elf`
  - Size: `28522` bytes
  - SHA-256: `7513488b56f1b86bd98fb1dd58c5f7e45df37f3cd90ce9f289e0b8a1b61adb66`
  - Build: `gs_driver_p3.elf --det-compile csv_guard_pure_gs_gate.gs csv_guard_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
  - `DET=true` (identical SHA-256 across 2 builds)
  - `INTERP=0 DYNAMIC=0 NEEDED=0`
- Execution (`env -i PATH=""` on 8192-word zero region):
  - `PASS/TOTAL`: `42/42` (`20` positive/RFC4180/TSV/sanitize/roundtrip + `22` fail-closed security/DoS guards)
  - 2-run output SHA-256 parity: `true` (`32768` bytes, `6ecf8a8c12f408a9b16aba3865f53c16a51176276266d7a1389755952daa52c6`)
  - Summary words `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1129534023)` (`magic = 0x43535647 = "CSVG"`)

## Coverage

- **RFC 4180 CSV/TSV Parser & Canonical Serializer**: LF/CRLF/no-trailing-LF rows, empty trailing fields, strict quoted fields, escaped `""`, multiline quoted fields (LF/CRLF), TSV tab delimiter, exact canonical re-serialization into `s[512..1023]`.
- **Formula Injection (CWE-1236 / DDE)**: rejects or neutralizes (prefix `'`) leading `=`, `+`, `-`, `@`, `\t`, `\r` payloads; allowlists safe signed numbers matching `^[+-][0-9]+(\.[0-9]+)?$` (`-42`, `+3.14`, `-0.001`).
- **Pre-flight & DoS Guards (fail-closed)**: embedded NUL (`1`), bare CR outside/inside quotes (`2`), invalid UTF-8 lone cont/overlong/truncated/surrogate/>U+10FFFF (`3`), unclosed quote (`4`), quote inside unquoted field (`5`), bad char after closing quote (`6`), inconsistent column width (`7`), `max_rows=16` (`8`), `max_cols=12` (`9`), `max_field_len=64` (`10`), `max_doc_len=256` (`11`), strict formula injection reject (`12`).
- **Strict Linear `s:ints`**: zero recursion, zero multi-use `let` bindings on `ints`, zero modifications to `std/`.

## Region ABI (`8192` `i32` words / `32768` B LE)

- `s[0..511]`: input CSV/TSV bytes (1 byte per `i32` word)
- `s[512..1023]`: serialized / neutralized RFC 4180 output bytes
- `s[1024..1055]`: parser/guard state and error code (`s[1024]`: `0` OK, `1..12` fail-closed codes)
- `s[1600..1727]`: unescaped current field staging buffer
- `s[7936..7943]`: summary `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1129534023)`
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..42`
