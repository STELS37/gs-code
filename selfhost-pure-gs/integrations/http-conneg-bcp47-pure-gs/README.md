# http-conneg-bcp47-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing a BCP 47 / RFC 5646 Language Tag parser, canonicalizer, and RFC 4647 Basic Filtering/Lookup matcher, plus an RFC 9110 HTTP Content Negotiation validator (`Accept`, `Accept-Language`, `Accept-Encoding` with exact integer `q=0.000..1.000` parsing, media-type specificity, `q=0` deny handling, anti-DoS caps, and CRLF smuggling rejection).

No `std/` files, `src/selfhost/`, or existing `.sh`/`.py`/`.mjs`/`.c` files are modified. Built with strict single-use linear `s:ints` and pure `iterate(...)` loops (no recursion, no linear binding reuse).

## Files

- `http_conneg_bcp47_pure_gs_gate.gs` — Pure-GS parser, matcher, negotiator, and 42-check deterministic gate.
- `http_conneg_bcp47_pure_gs_gate.elf` — Compiled deterministic zero-libc ELF64 binary.
- `SHA256SUMS` — SHA-256 checksums for `README.md`, `http_conneg_bcp47_pure_gs_gate.elf`, and `http_conneg_bcp47_pure_gs_gate.gs`.

## Build

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/http-conneg-bcp47-pure-gs/http_conneg_bcp47_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/http-conneg-bcp47-pure-gs/http_conneg_bcp47_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- **ELF64 size:** `51594` bytes
- **ELF64 SHA-256:** `56bd8060dabec3bd473d3d04a66f3c460bfd746beb322c32644eb83d99f1e046`
- **Determinism:** `DET=true` (identical SHA-256 across 2 independent compilations)
- **Zero-libc:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- **Runtime environment:** `env -i PATH=""`
- **Checks:** `42/42 PASS` (`FAILS: []`)
- **2-run output parity:** `OUT_SIZE=32768`, `OUT1=OUT2=63ccea3e133b15122fdc2111588e477ac104e52ece8f8ab9ae553836c122991a`
- **Summary word tuple:** `(1, 42, 42, 0, 1, 1, 1, 1129270855)` (`magic = 0x434E4547 = "CNEG"`)

## Coverage

- **BCP 47 / RFC 5646 (checks 1–20):**
  - Strict subtag parsing (`language-script-region-variant`, extension singletons, private-use `x-...`).
  - Canonical casing (`en-US`, `zh-Hans-CN`, `sr-Latn-RS`, lowercase primary/variants/extensions, titlecase script, uppercase region).
  - Rejects empty tags, leading/trailing `-`, double `--`, subtags `> 8` chars, duplicate singletons, dangling singletons, invalid chars, and control/CRLF bytes.
- **RFC 4647 Basic Filtering (checks 21–25):**
  - Case-insensitive exact match (`score=3`), prefix match (`en` matches `en-US`, `zh-Hans` matches `zh-Hans-CN`, `score=2`), wildcard `*` (`score=1`), and non-match (`en-US` vs `en`, `score=0`).
- **RFC 9110 Quality Values (checks 26–30):**
  - Exact integer parsing `0..1000` (`0.8` -> `800`, `1.000` -> `1000`, `0` -> `0`).
  - Rejects `1.5`, `> 3` decimals (`0.1234`), invalid formats.
- **RFC 9110 Content Negotiation & Security (checks 31–42):**
  - `Accept-Encoding` (`gzip`, `br`, `zstd`, `identity`, `*`, `q=0` deny, explicit override of wildcard deny, CRLF smuggling rejection).
  - `Accept` media-type specificity (`type/subtype`=3 > `type/*`=2 > `*/*`=1, rejects `*/subtype`).
  - Anti-DoS caps (`<= 16` items, `<= 4` params/item, `<= 256` bytes).
  - `Accept-Language` negotiating BCP 47 tags with RFC 4647 matching and `q=` sorting; rejects invalid tags.

## Region ABI (`8192` `i32` words / `32768` bytes LE)

- `s[0..511]`: primary input bytes (1 byte per word, masked `& 255`).
- `s[512..767]`: secondary input bytes (match target / offered tag).
- `s[768..895]`: canonicalized BCP 47 output buffer.
- `s[1024..1031]`: state (`err_code`, `canon_len`, `q_val`, `item_count`, `best_idx`, `best_q`, `best_spec`, `tok_end`).
- `s[1100..1135]`: singleton seen flags (`a..z`, `0..9`).
- `s[1200..1207]`, `s[1220..1227]`: per-encoding `q` values and seen flags.
- `s[7936..7943]`: summary `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1129270855)`.
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..42`.
