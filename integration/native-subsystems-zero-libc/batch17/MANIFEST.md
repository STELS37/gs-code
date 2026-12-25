# Batch 17: Native Curve, Material & Logistics Relations Gate (Zero-Libc ELF64)

Standalone deterministic zero-libc x86-64 ELF64 invariant verifier (`native_curve_mat_logistics_gate.elf`) linked solely against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).

## Covered Contracts
1. `examples/native-curve-app.gs` — `reach >= 40`, `ribbon` pose, and `badge` affine determinant `1114112` (trap `156`).
2. `examples/native-material-app.gs` — `reach >= 0`, `alpha` `0..255`, and `endpoint >= 16` (trap `157`).
3. `examples/native-logistics-relations.gs` — `completed_costs` join profit conservation (trap `158`).

## Build & Verify
```sh
bash ./build.sh
sh ./verify_parity.sh
sha256sum -c SHA256SUMS
```
