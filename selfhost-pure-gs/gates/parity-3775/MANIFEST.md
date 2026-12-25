# GS-Code Zero-Libc Parity Harness (`parity_3775_runner.elf`)

Standalone deterministic zero-libc x86-64 ELF64 harness validating single-file compilation through the 5-stage zero-seed native compiler chain (`S1..S5`), zero-libc ELF64 header invariants (`PT_INTERP=0`, `PT_DYNAMIC=0`, `SHT_DYNAMIC=0`), and direct execution (`fork` + `execve` with empty `envp` + `wait4`).

**Hot path**: 0 Node.js, 0 Python, 0 libc. Linked only against `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena}.s`.

## Usage
```sh
./selfhost-pure-gs/gates/parity-3775/run_parity_3775.sh --quick --json --jobs 8
./selfhost-pure-gs/gates/parity-3775/run_parity_3775.sh --full  --json --jobs 16
```

## Baseline Coverage (repo HEAD `4c6ea7a`, includes `87a94fd`)
Out of **3,887** discovered top-level `fn` definitions across `src/selfhost/*.gs` (`3,205`) and `selfhost-pure-gs/src/*.gs` (`682`):
- **Verified single-file zero-libc `rc=0` PASS (`manifest_3775.tsv`)**: **`3,073`** (`1,767` `bl018` `r>=1` + `1,306` `r=0`; `+8` above the `1,298` `r=0` count in `87a94fd`).
- **Remaining non-`rc=0` categories** (outside `manifest_3775.tsv`):
  - `139` `rfail:3` (valid compiled zero-libc ELFs hitting bounds guards on all-zero stdin)
  - `624` `s1_cfail:0` (bodyless `ensures` declarations / multi-module symbols, including `56` `r=0`)
  - `51` `skip_text` (`text` / `seq(text)` ABI)

## Rebuild & Checksums
```sh
./selfhost-pure-gs/gates/parity-3775/build.sh
(cd selfhost-pure-gs/gates/parity-3775 && sha256sum -c SHA256SUMS)
```
