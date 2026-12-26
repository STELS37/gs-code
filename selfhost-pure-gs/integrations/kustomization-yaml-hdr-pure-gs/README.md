# kustomization-yaml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Kubernetes Kustomize `kustomization.yaml` manifests.

## Validation Scope
- ASCII YAML subset with `LF`/`CRLF` line endings, `#` comments, and spaces-only indentation (rejects tabs and control bytes).
- Allowed top-level keys: `apiVersion`, `kind`, `namespace`, `namePrefix`, `nameSuffix`, `resources`, `bases`, `patches`, `images`, `commonLabels`, `commonAnnotations`, `configMapGenerator`, `secretGenerator`.
- Requires `kind: Kustomization` and either a non-empty `resources:` list (relative safe paths without `..` traversal or leading `/`) or a non-empty `bases:` list.
- Validates optional `apiVersion: kustomize.config.k8s.io/v1beta1` and DNS-1123 label `namespace`.
- Rejects tab indentation, duplicate or unknown top-level keys, `..` path traversal and absolute paths in `resources`, missing/wrong `kind`, empty `resources`, bare `CR`, and control bytes.

## Deterministic Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result`
- Binary: `kustomization_yaml_hdr_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Self-tests: `44/44 PASS` (`20` positive + `24` negative, magic `0x4b5553`)
- 2-run runtime parity (`env -i PATH=""`, `65,536` bytes stdout): ``

## Repro
```sh
env -i PATH="" ./kustomization_yaml_hdr_pure_gs_gate.elf < input_16384.bin | sha256sum
sha256sum -c SHA256SUMS
```
