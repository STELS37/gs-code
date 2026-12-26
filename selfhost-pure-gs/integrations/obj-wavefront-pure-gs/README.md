# Wavefront `.obj` ASCII 3D Geometry Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Wavefront `.obj` ASCII 3D geometry under `selfhost-pure-gs/integrations/obj-wavefront-pure-gs/`.

## Build
```sh
gs_driver_p3.elf --det-compile obj_wavefront_pure_gs_gate.gs obj_wavefront_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Checks (44/44)
- Single-pass byte state machine (no recursion, no nested `iterate`).
- Framing: `1 <= buf_len <= 2048`, printable ASCII + `\t`/`\n`/`\r` only (rejects NUL/control/non-ASCII bytes), line count cap `<= 64`.
- Directive allowlist: `v`, `vt`, `vn`, `f`, `o`, `g`, `s`, `usemtl`, `mtllib`, `#`.
- Geometry & security guards: `v_count >= 1`, `v`/`vn` require 3 valid decimal numbers, `vt` requires `>= 2` valid decimal numbers, `f` requires `>= 3` vertex tokens with `1 <= idx <= v_count` (rejects `0`, negative, non-numeric, out-of-bounds), `mtllib` rejects empty args, `..`, `/`, `\`, and `:`.

## Runtime ABI
- Input: `<Q4096i` (`4096` i32 LE words, `op=1` single case with `w[1]=buf_len` and ASCII bytes at `w[16..]`, `op=99` 44-test selftest).
- Output: `16384` bytes (`w[0]=1330006817 ("OBJ!")`, `w[1]=OK`, `w[2]=ERR`, `w[3]=v_count/TOTAL`, `w[4]=PASS`).
- Executed under `env -i PATH=""`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity.
