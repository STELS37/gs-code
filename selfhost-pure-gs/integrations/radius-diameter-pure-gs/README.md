# RADIUS (BlastRADIUS CVE-2024-3596) & Diameter Base Pure-GS Security Gate

Standalone, deterministic, zero-libc Pure-GS subsystem implementing RADIUS (RFC 2865 / RFC 3579 / BlastRADIUS CVE-2024-3596) and Diameter Base (RFC 6733) parsing and fail-closed security verification, reusing `std/sha256.gs` read-only for real HMAC-SHA-256 `Message-Authenticator` verification.

All code follows strict single-use linear `s:ints` parameter threading (`fn __l_*`, zero recursion, zero nested `iterate`, zero multi-use `let` bindings on `ints`) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md` and does not modify `std/`.

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/radius-diameter-pure-gs/radius_diameter_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/radius-diameter-pure-gs/radius_diameter_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verified Artifacts

| File | Size | SHA-256 |
| --- | ---: | --- |
| `radius_diameter_pure_gs_gate.gs` | 22,611 B | `219f89ced7cf89d1717a51c48623f8916caa21778cf3c866a8047019b0911340` |
| `radius_diameter_pure_gs_gate.elf` | 42,170 B | `e0721903e6c7923f6b567b8402788bfda7c738094a1c4b614bfca6536a703b15` |

- Deterministic compile (`DET`): `true` (2x `--det-compile` identical SHA-256)
- Zero-libc ELF64 check: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution environment: `env -i PATH=""` (stdin frame: 8-byte LE word count `8192` + `8192 × 8` zero bytes)
- Result: `40/40 PASS` (`rc=0`, `first_fail=0`)
- 2-run stdout parity (`32,768 B`): `true` (`c096673457448b7c831194ea19200337854b7159d2a7ebd80a20e845de954a08`)

## Summary ABI (`s[7936..7983]`)

- `s[7936]`: `overall_ok` (`1`)
- `s[7937]`: `passed` (`40`)
- `s[7938]`: `total` (`40`)
- `s[7939]`: `first_fail` (`0`)
- `s[7940]`: `radius_ok` (`1`, checks 1–20)
- `s[7941]`: `diameter_ok` (`1`, checks 21–40)
- `s[7942]`: `hmac_ok` (`1`, real HMAC-SHA-256 checks 17–20)
- `s[7943]`: `magic` (`0x52414444` = `1380009028`, `"RADD"`)
- `s[7944..7983]`: per-check flags (`1` = PASS)

## Coverage (40 Checks)

- **Checks 1–20 (RADIUS RFC 2865 / 3579 & BlastRADIUS CVE-2024-3596)**: bounds `20..4096`, exact `Length` header match, valid code check, AVP `len >= 2` and overflow bounds, `Message-Authenticator` (`type=80`, `len=18`), duplicate `Message-Authenticator` reject, `Proxy-State` (`type=33`) without `Message-Authenticator` reject, strict mode requiring `Message-Authenticator` as first attribute, and constant-time truncated `HMAC-SHA-256` verification via read-only `std/sha256.gs` (valid vector + 1-bit MA tamper + packet byte tamper + wrong shared secret).
- **Checks 21–40 (Diameter Base RFC 6733)**: 20-byte header (`Version=1`, `Message Length >= 20`, exact match, multiple of 4, reserved command flag bits rejected), exact extraction of `Command Code`, `R/P/E/T` flags, `Application-ID`, `Hop-by-Hop` and `End-to-End` IDs, AVP `V`/`M`/`P` flags (reserved bits rejected), `Vendor-ID` (`V=1` 12-byte header), 4-byte zero-padding alignment (1/2/3-byte pad accepted, non-zero pad rejected), AVP length overflow reject, unknown mandatory (`M=1`) AVP reject, unknown non-mandatory (`M=0`) AVP accept, and multi-AVP mutation test.
