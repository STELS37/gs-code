# Autodesk FBX Binary Header & Top-Level Node Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Autodesk FBX Binary headers and top-level node framing under `selfhost-pure-gs/integrations/fbx-bin-hdr-pure-gs/`.

## Build
```sh
gs_driver_p3.elf --det-compile fbx_bin_hdr_pure_gs_gate.gs fbx_bin_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Checks (44/44)
- Header framing: `buf_len >= 27`, exact 23-byte magic `"Kaydara FBX Binary  \x00\x1a\x00"`, LE32 `version` in `[7100, 7700]` (bit 31 clear).
- Node framing: 13-byte header (`version < 7500`) or 25-byte header (`version >= 7500` with hi32==0 checks), bit-31 rejection on all offsets/lengths.
- Security guards: `name_len` in `1..64` with printable ASCII (`32..126`), monotonic `end_offset <= buf_len`, `property_list_len` within node body, node count cap `<= 16`, clean termination at all-zero null sentinel.

## Runtime ABI
- Input: `<Q4096i` (`4096` i32 LE words, `op=1` single case with `w[1]=buf_len` and bytes at `w[16..]`, `op=99` 44-test selftest).
- Output: `16384` bytes (`w[0]=1178753057 ("FBX!")`, `w[1]=OK`, `w[2]=ERR`, `w[3]=node_cnt/TOTAL`, `w[4]=PASS`).
- Executed under `env -i PATH=""`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity.
