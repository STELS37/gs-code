# Pure-GS RFC 3986 URL Parser & SSRF Security Guard Subsystem

Standalone deterministic zero-libc Pure-GS RFC 3986 URL parser, dot-segment normalizer, percent-encoding validator, and fail-closed SSRF policy guard under `selfhost-pure-gs/integrations/url-security-pure-gs/` (no changes to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`; zero `.sh`, `.py`, `.mjs`, or `.c` files).

## Artifacts

- `url_security_pure_gs_gate.gs` — strict linear `s:ints` implementation (zero recursion, single-use linear `s:ints` bindings per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`) + 40-check deterministic self-test & negative-tamper gate.
- `url_security_pure_gs_gate.elf` — compiled standalone ELF64 binary (`100810` bytes, `sha256: d51c8872fec7f1aa97712941de4aa62262fb0b2b73cd8b0b0b14bfd1e2d1582e`).
- `SHA256SUMS` — SHA-256 manifest for all files in this directory.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/url-security-pure-gs/url_security_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/url-security-pure-gs/url_security_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Determinism: `DET=true` (2 independent compiles produce identical `100810`-byte ELF64)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution under `env -i PATH=""` with `<Q 8192` + `32768` zero bytes on stdin:
  - Exit code: `0`
  - 2-run output SHA-256 parity: `9fa26d034e57b91db4a223603f24db4849bf3370e9fc723104d441d9e061ee95` (`PARITY=True`)
  - Summary words `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1431456851)` (`magic = 0x55524C53 "URLS"`, `abi_ver = 1`)
  - Result: **`PASS=40/40`** (`rfc_ok=1`, `ssrf_ok=1`)

## Coverage (40 checks)

- **RFC 3986 Parsing, Normalization & Percent-Encoding (20 checks, `rfc_ok=1`)**:
  - `scheme` parsing (case-insensitive `http`/`https`, reject digit-start)
  - `authority` / `host` (`reg-name`, strict dotted IPv4, bracketed IPv6 with `::` compression & IPv4-mapped tail)
  - `port` parsing (`1..65535`, reject `0`, `65536`, non-digits)
  - `path` dot-segment normalization (`/a/b/c/./../../g` -> `/a/g`, `/../../x` -> `/x`, empty -> `/`)
  - `query` and `fragment` separation
  - strict percent-encoding validation (`%XX` hex digits; reject `%ZZ` and truncated `%2`)
  - empty URL, missing authority, invalid IPv4 octet (`999.1.2.3`) rejection
- **SSRF Fail-Closed Policy Guard (20 checks, `ssrf_ok=1`)**:
  - IPv4 CIDR blocks: `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12` (allowing `172.32.0.1`), `192.168.0.0/16`, `169.254.0.0/16` (cloud metadata), `0.0.0.0/8`
  - IPv6 blocks: `::1`, `fc00::/7`, `fe80::/10`, `::` unspecified, and IPv4-mapped IPv6 `::ffff:127.0.0.1`
  - Obfuscated integer IP blocks: decimal (`2130706433`), hex (`0x7f000001`), octal (`0177.0.0.1`)
  - `userinfo` `@` spoofing (`http://example.com@127.0.0.1`)
  - CRLF (`\r\n`), NUL (`\0`), control chars, backslash (`\`) confusion
  - Non-http(s) schemes (`file://`, `gopher://`, `javascript:`)
  - `localhost` and `*.localhost` reg-name blocking

## Region ABI (`8192` i32 words = `32768` bytes LE)

- `s[0..1023]`: Input byte buffer (1 byte per i32 word, masked `& 255`)
- `s[1024..1071]`: Parsed fields, `err_code` (`0=OK`, `1..12`), `ssrf_blocked` (`0=ALLOW`, `1=BLOCK`), `ssrf_reason` (`0..13`)
- `s[1536..1727]`: Scratch scalars, IPv6 hextets (`1600..1607`), dot-segment stack (`1664..1727`)
- `s[2048..3071]`: Normalized path output buffer
- `s[7936..7943]`: Summary tuple `(overall_ok, passed, total, last_fail, rfc_ok, ssrf_ok, abi_ver, magic)`
- `s[7944..7983]`: Per-check `PASS(1)/FAIL(0)` flags for checks `1..40`
