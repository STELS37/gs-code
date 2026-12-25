# Pure-GS Zero-Libc Supply-Chain Verification Subsystem

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/supplychain-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero edits to `std/`). Pure `iterate(...)` loops (zero recursion) and strictly single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `supplychain_pure_gs_gate.gs` — Pure-GS implementation and 32-check fail-closed self-gate
- `supplychain_pure_gs_gate.elf` — static zero-libc ELF64 (`79,658 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/supplychain-pure-gs/supplychain_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/supplychain-pure-gs/supplychain_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (32/32 PASS under `env -i PATH=""`)

- **Checks 1–12 (SemVer 2.0.0):** basic/zero/prerelease+build parsing, strict precedence ordering (prerelease < release, numeric vs alphanumeric, major/minor/patch), build metadata ignored in precedence, leading-zero rejection (`01.2.3`, `1.02.3`, `1.2.03`, `1.2.3-01`), empty identifier rejection (`1.2.3-`, `1.2.3+`, `1.2.3-a..1`, `1.2.3+a..b`), missing/extra parts/`v` prefix/empty string rejection, invalid character rejection (`_`, `$`), alphanumeric leading-zero allowed (`1.0.0-0a`, `1.0.0-0`).
- **Checks 13–22 (SPDX 2.3 License Expression Guard):** allowlisted IDs (`MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `MPL-2.0`, `LGPL-2.1-only`, `LGPL-3.0-only`, `GPL-2.0-only`, `GPL-3.0-only`, `AGPL-3.0-only`, `Unlicense`, `CC0-1.0`, `0BSD`, `Zlib`) and exceptions (`LLVM-exception`, `Classpath-exception-2.0`, `GCC-exception-3.1`); `AND`/`OR`/`WITH` grammar and nested parens; fail-closed rejection of unknown IDs/exceptions, unbalanced parens, empty parens/expression, trailing/leading/lowercase/missing operators, and invalid characters.
- **Checks 23–32 (SLSA v1 Provenance & SHA-256 Digest Verifier via `std/sha256.gs`):** FIPS 180-4 KATs (`""`, `"abc"`), valid SLSA v1 envelope + matching subject digest, strict lowercase hex, fail-closed rejection of 1-bit subject tamper, 1-char digest tamper, truncated hex (63 chars), invalid/uppercase hex, wrong/missing `predicateType`, untrusted builder ID, and missing `subject`.

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`32`)
- `s[7938]` = `total` (`32`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `semver_ok` (`1`)
- `s[7941]` = `spdx_ok` (`1`)
- `s[7942]` = `slsa_ok` (`1`)
- `s[7943]` = `magic` (`1396920369` = `0x53435031` `"SCP1"`)
- `s[7944..7975]` = per-check `PASS(1)/FAIL(0)` flags (`1..32`)

Binary SHA-256: `bde20e70c17b3070fd3a17f26d196fb3e10edfe3b510840328e597f972c198bb` (`79,658 B`).
2-run stdout SHA-256 parity (`env -i PATH=""`, `<Q 8192` + 32,768 zero bytes): `74ef54f27e8a9e0874930ef86f9528d6e01f0d6241428f14231fb9a2ea41cd50` (`32,768 B`).
