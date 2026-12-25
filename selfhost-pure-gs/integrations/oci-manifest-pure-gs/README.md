# Pure-GS Zero-Libc OCI Image Spec v1.1 Manifest / Index / Config Digest Verifier

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/oci-manifest-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero edits to `std/`). Strict single-use linear `s:ints` passing and pure `iterate(...)` loops (zero recursion) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `oci_manifest_pure_gs_gate.gs` — Pure-GS OCI Image Spec v1.1 / Docker v2 schema, `mediaType`, `config` descriptor, `layers[]`, image index `manifests[]` + `platform` (`os`/`architecture`), real `std/sha256.gs` content-addressable `sha256:<64 lower hex>` verifier, `rootfs.diff_ids[]` chain verifier, path traversal (`..`, absolute paths, NUL, empty) guard, and 34-check self-gate
- `oci_manifest_pure_gs_gate.elf` — static zero-libc ELF64 (`67,226 B`, SHA-256 `4ee231f962e6a44afdd3a29691b2610568b8e7003f5101864546a8ffdd84f63f`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/oci-manifest-pure-gs/oci_manifest_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/oci-manifest-pure-gs/oci_manifest_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (34/34 PASS under `env -i PATH=""`)

- **Checks 1–12 (Schema, MediaType, Config Descriptor, Layers, Platform):** `schemaVersion: 2` accept & `1`/`3`/`0` reject, OCI/Docker manifest & image index `mediaType` classification, unknown/empty `mediaType` reject, valid `config` descriptor & negative `size` reject, OCI/Docker layer `mediaType` accept & empty layers reject, image index `platform` (`linux/amd64`, `linux/arm64`) accept & invalid `os`/`architecture` reject.
- **Checks 13–22 (Digest Format & Real `std/sha256.gs` CAS):** valid `sha256:<64 lower hex>` decode, reject uppercase hex (`A–F`), non-hex char, wrong prefix (`Sha256:`, `sha216:`), short/long length (70/72 B), FIPS 180-4 empty & `"abc"` SHA-256 live verification, CAS blob match PASS, size mismatch reject, tampered byte reject.
- **Checks 23–34 (DiffID Chain, Path Guards & E2E):** 2-layer uncompressed SHA-256 ↔ `rootfs.diff_ids[]` match, swapped/tampered/count-mismatch DiffID rejects, safe relative paths PASS (`usr/bin/a`, `a..b/c`), reject `..` traversal (`../a`, `a/../b`, `a/..`), absolute path (`/etc`), embedded NUL (`a\0b`), empty path, full E2E OCI Manifest v1.1 PASS, full E2E tampered compressed layer reject, full E2E Image Index v1.1 PASS.

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`34`)
- `s[7938]` = `total` (`34`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `descriptor_ok` (`1`, checks 1–12)
- `s[7941]` = `digest_ok` (`1`, checks 13–22)
- `s[7942]` = `chain_path_ok` (`1`, checks 23–34)
- `s[7943]` = `magic` (`1329809741` = `0x4F43494D` `OCIM`)
- `s[7944..7977]` = per-check `PASS(1)/FAIL(0)` flags (`1..34`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `4b3b2990f7739b579971568efb9ce0b3964e2c84803708757e655fc9e2b61932` (`32,768 B`).
