# Smacker Video Header Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for RAD Game Tools Smacker video headers (`selfhost-pure-gs/integrations/smk-smacker-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts.
- **Header framing (`104` B)**: `buf_len >= 104`, exact ASCII magic `"SMK2"` or `"SMK4"`, LE32 `width` and `height` in `[1, 4096]`, `frames` in `[1, 65536]`, `frame_rate > 0` without bit-31, `flags` reserved bits (`3..31`) zeroed.
- **Table & Audio guards**: `audio_size[0..6]` anti-bomb cap, `trees_size >= 1` (`< 65536`), `mmap_size`/`mclr_size`/`full_size`/`type_size` anti-bomb bounds, `audio_rate[0..6]` bit-31 guard and `[4000, 192000]` range (or `0` when disabled), `dummy == 0`, and `104 + frames * 5 + trees_size <= buf_len`.
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/smk-smacker-hdr-pure-gs/smk_smacker_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/smk-smacker-hdr-pure-gs/smk_smacker_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1397574450)` (`"SMK2"`).
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` for checks `1..42`.

## Verified Artifacts
- `smk_smacker_hdr_pure_gs_gate.elf`: `19354` B, SHA-256 `a1e6fd1cafddaa1d3e452cabe7c7fe85e5433fe906aa47a96cd1f65d34d8e57a`
- Checks: `42/42 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `0361de1c684685cbf0b5156b45940210cb1f84340749435a70d043f9b1b81dd7`
