# helm-chart-yaml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Helm `Chart.yaml` v1/v2 metadata validator (`selfhost-pure-gs/integrations/helm-chart-yaml-hdr-pure-gs/`).

## Scope & Validation Rules

Validates printable ASCII Helm `Chart.yaml` files (`LF` or `CRLF` line endings, `#` comments, blank lines, spaces-only indentation):

- Rejects empty documents (`err=1`), tab indentation (`err=2`), control bytes / `DEL` / bare `CR` (`err=3`), and malformed top-level lines missing `:` (`err=10`).
- Allows only top-level keys `apiVersion`, `name`, `version`, `description`, `type`, `appVersion`, `kubeVersion`, `home`, `keywords`, `maintainers`, `dependencies` (unknown key -> `err=12`, duplicate key -> `err=11`).
- Requires `apiVersion: v1` or `v2` (optional matching quotes) (`err=4`).
- Requires `name:` (`err=5`) matching `[a-z0-9]([-a-z0-9]*[a-z0-9])?` (`err=6`).
- Requires strict SemVer `version:` `X.Y.Z` (no leading zeros except `0`, optional quotes) (`err=7` missing, `err=8` invalid).
- Optional `type:` must be `application` or `library` (`err=9`).

## Build & Verification

- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile helm_chart_yaml_hdr_pure_gs_gate.gs helm_chart_yaml_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Environment: `env -i PATH=""`
- Binary: static zero-libc ELF64 (`95,834` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: `10f2098e605c7fd51acdfc161c2eb2852082021acf5b704b3c8ed73f945a704c`
- Self-test: `44/44 PASS` (`20` positive Helm `Chart.yaml` v1/v2 cases + `24` negative rejection cases), `SUMMARY=(1, 44, 44, 0, 20, 1, 4738125)` (`0x484c4d`)
- Runtime input: `struct.pack("<Q", 16384) + bytes(16384 * 4)` on stdin under `env -i PATH=""`
- Runtime output: `65,536` bytes, 2-run SHA-256 parity `0f42226d6d1b308c4c1bdd4e7b59ac3a9dc05798fe369c313ce1c770ec0d6746`

## Files

- `helm_chart_yaml_hdr_pure_gs_gate.gs` — pure-GS S1/S4-compliant validator and 44-vector self-test suite
- `helm_chart_yaml_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary
- `README.md` — specification and verification summary
- `SHA256SUMS` — SHA-256 checksums for `.gs`, `.elf`, and `README.md`
