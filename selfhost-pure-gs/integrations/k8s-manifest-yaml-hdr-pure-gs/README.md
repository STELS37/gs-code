# k8s-manifest-yaml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Kubernetes resource YAML manifest subset validator (`selfhost-pure-gs/integrations/k8s-manifest-yaml-hdr-pure-gs/`).

## Scope & Validation Rules

Validates printable ASCII Kubernetes YAML manifests (`LF` or `CRLF` line endings, `#` comments, blank lines, spaces-only indentation):

- Rejects empty documents (`err=1`), tab indentation (`err=2`), control bytes / `DEL` / bare `CR` (`err=3`), and malformed top-level lines missing `:` (`err=10`).
- Allows only top-level keys `apiVersion`, `kind`, `metadata`, `spec`, `data`, `stringData`, `type`, `status` (unknown key -> `err=12`, duplicate key -> `err=11`).
- Requires non-empty `apiVersion:` (`err=4`).
- Requires `kind:` (`err=5`) in `{Pod, Deployment, StatefulSet, DaemonSet, Service, Ingress, ConfigMap, Secret, Job, CronJob, Namespace, ServiceAccount}` (`err=6`).
- Requires `metadata:` (`err=7`) containing non-empty RFC 1123 subdomain `name:` (`[a-z0-9]([-a-z0-9.]*[a-z0-9])?`) (`err=8`), with optional RFC 1123 subdomain `namespace:` (`err=9`).

## Build & Verification

- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile k8s_manifest_yaml_hdr_pure_gs_gate.gs k8s_manifest_yaml_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Environment: `env -i PATH=""`
- Binary: static zero-libc ELF64 (`68,698` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: `e5b938db6cc3284718e9bc4f3e0076ed9727a1910a565a9352ab947e5320ed9f`
- Self-test: `44/44 PASS` (`20` positive Kubernetes manifest cases covering all 12 kinds + `24` negative rejection cases), `SUMMARY=(1, 44, 44, 0, 20, 1, 4929619)` (`0x4b3853`)
- Runtime input: `struct.pack("<Q", 16384) + bytes(16384 * 4)` on stdin under `env -i PATH=""`
- Runtime output: `65,536` bytes, 2-run SHA-256 parity `36e809f852c3d1a79859dff7162c48e27710cf0a7c62123c15f698e6e3805744`

## Files

- `k8s_manifest_yaml_hdr_pure_gs_gate.gs` — pure-GS S1/S4-compliant validator and 44-vector self-test suite
- `k8s_manifest_yaml_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary
- `README.md` — specification and verification summary
- `SHA256SUMS` — SHA-256 checksums for `.gs`, `.elf`, and `README.md`
