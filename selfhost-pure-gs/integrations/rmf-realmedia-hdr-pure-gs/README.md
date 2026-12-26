# rmf-realmedia-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc verifier for RealMedia (`.rm`/`.rmvb`) `.RMF` 18-byte file headers and chunk stream framing (`GS-CODE-PURE-GS-RMF-REALMEDIA-HDR-GUARD-CLOSURE`).

## Coverage
- Header framing: `buf_len >= 18`, exact 4-byte ASCII magic `".RMF"`, safe unsigned-31-bit BE32 `size == 18`, BE16 `object_version` in `{0, 1}`, BE32 `file_version` (no bit-31 overflow), BE32 `num_headers` in `[1, 16]`.
- Chunk walk: iteratively walks up to `num_headers` (cap `<= 16`), verifies 4 uppercase ASCII chunk ID bytes, allowlist `{PROP, MDPR, CONT, DATA, INDX}`, BE32 `chunk_size >= 10` (no bit-31 overflow), `pos + chunk_size <= buf_len`, and requires at least one `PROP` chunk.
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, single-use `__l_N` helpers.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rmf-realmedia-hdr-pure-gs/rmf_realmedia_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rmf-realmedia-hdr-pure-gs/rmf_realmedia_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-test ABI
- Input: `struct.pack("<8I", 8192, 0, 0, 0, 0, 0, 0, 0) + b"\x00" * 32768`
- Output: `32,768` bytes (`<8192i`), slots `7936..7987`: `overall=1`, `passed=44`, `total=44`, `first_fail=0`, `g1=1`, `g2=1`, `g3=1`, `magic=0x2E524D46` (`".RMF"`).
- Verified `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, and identical 2-run SHA-256 under `env -i PATH=""`.
