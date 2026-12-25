# Batch 16: Native Affine, Vector & Path Apps Gate (Zero-Libc ELF64)

Standalone deterministic zero-libc x86-64 ELF64 invariant verifier (`native_geom_apps_gate.elf`) linked solely against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).

## Covered Contracts
1. `examples/native-affine-app.gs` — `reach >= 20`, `direction`, and 10-bit fixed-point affine arm transform (trap `153`).
2. `examples/native-vector-app.gs` — `level >= 0`, `fill_end = level * 3`, and `marker` bounds (trap `154`).
3. `examples/native-path-app.gs` — `bend >= 32` and evenodd contour shift (trap `155`).

## Build & Verify
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
