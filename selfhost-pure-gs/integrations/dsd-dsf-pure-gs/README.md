# dsd-dsf-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for **Sony DSD Stream File (DSF 1.0)** audio containers.

## Security & Framing Coverage (`42/42 PASS`)

- **Group A — `DSD ` / `fmt ` / `data` Framing & Bounds (21 checks)**:
  - Valid mono/stereo/6ch (5.1) DSD64 files, optional metadata offset pointing cleanly to the end of `data`, and empty audio (`data_chunk_size == 12`, `total == 92`).
  - Rejects buffers `< 92` B, bad `"DSD "` / `"fmt "` / `"data"` magics, invalid `DSD` (`!= 28`) / `fmt` (`!= 52`) / `data` (`< 12`) chunk sizes, nonzero high32 in LE64 fields, `total_file_size != buf_len` (truncation / trailing garbage), high-bit overflow, and invalid `metadata_offset` (`< 92` or `>= total_file_size`).
- **Group B — `fmt ` Semantic & Security Guards (21 checks)**:
  - Accepts DSD64 (`2822400`), DSD128 (`5644800`), DSD256 (`11289600`), DSD512 (`22579200`), and `bits_per_sample` in `{1, 8}`.
  - Rejects `data` high32/overflow, trailing garbage (`meta==0`) or metadata gap (`meta>0`), `format_version != 1`, `format_id != 0`, `channel_type` outside `1..7`, `channel_num` outside `1..6`, non-allowlisted `sampling_frequency`, invalid `bits_per_sample`, `sample_count` high32 or `> 1048576` anti-bomb cap, `block_size_per_channel != 4096`, `reserved != 0`, and `data` payload unaligned to `channel_num * 4096`.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dsd-dsf-pure-gs/dsd_dsf_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dsd-dsf-pure-gs/dsd_dsf_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Strict linear single-use `s:ints`**: no recursion, no nested `iterate`, no signed bit-31 shifts, no reserved `record` keyword.
- **Zero-libc ELF64**: `16,330` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **SHA-256**: `24ef92a1f40270b3b62816d1d0636765b63b68771a892d6838f0110d37d46e6f`.
- **2-run parity (`env -i PATH=""`)**: `8e1939f47b6ee96a2a8516f313f4c9f2fd28909a74bef35a5abbd80a99d8779f`.
- **Region summary (`s[16000..16006]`)**: `OVERALL=1`, `PASS=42/42`, `FIRST_FAIL=0`, `A_PASS=21`, `B_OK=1`, `MAGIC=0x44534631`.
- Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
