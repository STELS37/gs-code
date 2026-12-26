# chm-itsf-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Microsoft Compiled HTML Help (`.chm`) `ITSF` and `ITSP` headers.

## Coverage

- `ITSF`: `buf_len >= 96`, exact `"ITSF"` magic (`0x49 0x54 0x53 0x46`), `version` in `{2, 3}`, `total_hdr_len` `84` (v2) or `96` (v3).
- Section table: `section0` and `section1` offset/length bounds (`high32 == 0`, bit 31 clear, non-zero length, `>= total_hdr_len`, `<= buf_len`, non-overlapping).
- `ITSP` at `section1_offset`: `section1_len >= 84`, exact `"ITSP"` magic (`0x49 0x54 0x53 0x50`), `itsp_version == 1`, `itsp_hdr_len == 84`, `dir_chunk_size` power-of-2 in `{1024, 2048, 4096, 8192}`, `num_dir_chunks >= 1`, `root_chunk_idx < num_dir_chunks`.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/chm-itsf-hdr-pure-gs/chm_itsf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/chm-itsf-hdr-pure-gs/chm_itsf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x49545346)`.
