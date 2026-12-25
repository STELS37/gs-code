# ldap-filter-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing a strict RFC 4514 Distinguished Name (DN) parser/canonicalizer and RFC 4515 LDAP search filter parser & injection guard with bounded nesting depth and node count.

No libc, no imports, no recursion, no nested `iterate(...)`, and strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `ldap_filter_pure_gs_gate.gs` — Pure-GS source (`21,490 B`, zero imports, untouched `std/`)
- `ldap_filter_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`33,722 B`, `sha256: aa9734b3b0729f0a96a4db4d01ba82e25f863930c1c084301c1e942f2f11cb4c`)
- `SHA256SUMS` — Integrity manifest

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ldap-filter-pure-gs/ldap_filter_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ldap-filter-pure-gs/ldap_filter_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Compile properties: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Verification (`env -i PATH=""`, 2-run SHA-256 parity)

- Input: `struct.pack('<Q', 8192) + bytes(32768)`
- Output: `32,768 B` raw `s[0..8191]` `int32` region
- Exit code: `[0, 0]`, runtime `~9–11 ms`
- 2-run stdout SHA-256 parity: `ab5659b249b2ec8c95538bb646403b0ea736f579734a50c04ea8b1a96c352b40` (`True`)
- Summary header `s[7936..7943]`: `(1, 38, 38, 0, 1, 1, 1, 1279541584)` (`overall_ok=1`, `passed=38`, `total=38`, `first_fail=0`, `g1_ok=1`, `g2_ok=1`, `g3_ok=1`, `magic=0x4C444150` `LDAP`)

## Summary ABI

| Offset | Field | Expected |
|---|---|---|
| `s[7936]` | `overall_ok` | `1` |
| `s[7937]` | `passed` | `38` |
| `s[7938]` | `total` | `38` |
| `s[7939]` | `first_fail` | `0` |
| `s[7940]` | `g1_ok` (checks 1–16: RFC 4514 DN) | `1` |
| `s[7941]` | `g2_ok` (checks 17–30: RFC 4515 filter) | `1` |
| `s[7942]` | `g3_ok` (checks 31–38: bounds, injection, E2E) | `1` |
| `s[7943]` | `magic` (`"LDAP"`, `0x4C444150`) | `1279541584` |
| `s[7944..7981]` | Per-check pass flags (1..38) | all `1` |

## Test Coverage (38/38 PASS)

- **Group 1 (1–16) — RFC 4514 DN parser/canonicalizer**: valid multi-RDN, multi-valued `+`, OID attributeType, `\XX` hex escape, escaped special chars, lowercasing canonicalizer (`CN=` → `cn=`), empty DN, leading/trailing unescaped spaces, empty RDN, bad OID, missing `=`, unescaped `;`, invalid `\ZZ` escape, truncated `\2` escape, dangling `+`.
- **Group 2 (17–30) — RFC 4515 LDAP search filter parser**: equality, presence `=*`, substring `*`, `~=`, `>=`, `<=`, `(&...)`, `(|...)`, `(!...)`, nested boolean depth=3, valid `\XX` escapes, missing outer parens, unbalanced `(&(a=1)`, empty `()`/`(&)`, NOT arity != 1, unescaped `(`/NUL injection, bad `\2G`/truncated `\2` escapes.
- **Group 3 (31–38) — Bounds, injection payloads & E2E**: depth bomb rejection (`depth=5 > max_depth=4`), node count bomb rejection (`nodes=4 > max_nodes=3`), `(uid=a)(b=c)` injection rejection, wildcard disallowed when `allow_wildcard=0`, E2E valid bind DN + search filter, E2E adversarial bind DN `;`, E2E nested depth bomb, E2E escaped parens safe user input.
