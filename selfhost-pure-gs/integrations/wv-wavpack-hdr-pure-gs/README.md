# WavPack (`.wv`) Block Header Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for WavPack (`.wv`) 32-byte block headers and word-aligned metadata sub-blocks under `selfhost-pure-gs/integrations/wv-wavpack-hdr-pure-gs/`.

## Build
```sh
gs_driver_p3.elf --det-compile wv_wavpack_hdr_pure_gs_gate.gs wv_wavpack_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Checks (44/44)
- Framing: `buf_len >= 32`, exact ASCII magic `"wvpk"`, LE32 `block_size >= 24` with `block_size <= buf_len - 8` (bit 31 clear), LE16 `version` in `[0x0402, 0x0410]`.
- Samples & flags: `1 <= block_samples <= 131072` (bit 31 clear), overflow-safe `block_index + block_samples <= total_samples` (skipped when `total_samples == 0xFFFFFFFF`), sample-rate index `((flags >> 23) & 0xF) <= 14` extracted bytewise without bit-31 shifts.
- Sub-blocks: iterative word-aligned sub-block walker supporting 1-byte and 3-byte (`id & 0x80`) sizes, cap `<= 16`, rejects truncation and misalignment.

## Runtime ABI
- Input: `<Q4096i` (`4096` i32 LE words, `op=1` single case with `w[1]=buf_len` and bytes at `w[16..]`, `op=99` 44-test selftest).
- Output: `16384` bytes (`w[0]=1465274475 ("wvpk")`, `w[1]=OK`, `w[2]=ERR`, `w[3]=sub_cnt/TOTAL`, `w[4]=PASS`).
- Executed under `env -i PATH=""`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity.
