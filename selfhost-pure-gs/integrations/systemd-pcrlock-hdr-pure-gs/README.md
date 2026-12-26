# systemd-pcrlock-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `pcrlock.d(5)` TPM2 PCR policy JSON documents.

## Scope
- Strict top-level JSON object (`{ ... }`, max depth `8`, max length `256` bytes)
- Allowlisted top-level keys (duplicate keys rejected):
  - `records` (array)
  - `nvIndex` (integer)
  - `policy` (string)
  - `pcr` (integer `0..23`)
  - `digests` (array)
  - `sha256` (exact 64-character hex string)
  - `description` (string)
  - `component` (string)
- Strict JSON checks: balanced delimiters, no trailing commas, valid string escapes, strict literals (`true`/`false`/`null`), no control bytes, no trailing garbage, empty object `{}` accepted

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  systemd_pcrlock_hdr_pure_gs_gate.gs \
  systemd_pcrlock_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Geometry: `8192` `i32` words (`32768` bytes stdout under `env -i PATH=""`)
- Header `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x50435231)`
- Per-test flags: `s[7944..7987]` (`1` = PASS)
