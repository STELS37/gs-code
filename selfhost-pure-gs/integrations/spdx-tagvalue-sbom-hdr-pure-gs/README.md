# spdx-tagvalue-sbom-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for SPDX 2.2/2.3 Tag-Value SBOM
document creation headers.

## Validated Rules

- Printable ASCII (`0x20..0x7E`) plus `LF`/`CRLF`/`\t` line endings; `#` comment lines allowed; bare `CR` and control/high bytes rejected.
- `SPDXVersion: SPDX-2.2` or `SPDX-2.3` (required, singleton).
- `DataLicense: CC0-1.0` (required, singleton).
- `SPDXID: SPDXRef-DOCUMENT` (required, singleton).
- `DocumentName: <non-empty>` (required, singleton).
- `DocumentNamespace: https://...` or `http://...` with non-empty host (required, singleton).
- `Creator: (Person|Organization|Tool): <non-empty>` (required, repeatable).
- `Created: YYYY-MM-DDTHH:MM:SSZ` RFC 3339 UTC bounds (required, singleton).

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `spdx_tagvalue_sbom_hdr_pure_gs_gate.elf` (`` bytes, `sha256=`)
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `44/44 PASS`, `magic=0x53504458` (`"SPDX"`)
- Runtime 2-run SHA-256 parity (`env -i PATH=""`): ``

## Region Output (`s[7936..7943]`)

| Slot | Field | Value |
|---|---|---|
| 7936 | `all_ok` | `1` |
| 7937 | `passed` | `44` |
| 7938 | `total` | `44` |
| 7939 | `failed` | `0` |
| 7940 | `first_fail` | `0` |
| 7941 | `ver` | `1` |
| 7942 | `det` | `1` |
| 7943 | `magic` | `0x53504458` |
