# ape-mac-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for Monkey's Audio (APE `.ape`) Descriptor & Header v3.98+.

## Verification Scope
- Descriptor framing (`>= 76` bytes total): exact ASCII magic `"MAC "` (`4D 41 43 20`), LE16 `version` in `[3980, 4999]`, `padding == 0`, LE32 `descriptor_bytes >= 52`, `header_bytes >= 24`, non-negative `seek_table_bytes`/`header_data_bytes` with exact anti-overflow bounds (`descriptor_bytes + header_bytes + seek_table_bytes + header_data_bytes <= buf_len`).
- Header & audio guards: `compression_level` in `{1000, 2000, 3000, 4000, 5000}`, `blocks_per_frame > 0`, `total_frames >= 1`, non-negative `final_frame_blocks`, `bits_per_sample` in `{8, 16, 24}`, `channels` in `{1, 2}`, `sample_rate` in `[8000, 192000]`.

## Build & Gate
- Source: `ape_mac_hdr_pure_gs_gate.gs`
- Binary: `ape_mac_hdr_pure_gs_gate.elf` (ELF64 static, zero-libc, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile ape_mac_hdr_pure_gs_gate.gs ape_mac_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output header: `s[0]=0x4D414320` (`"MAC "` / `1296122656`), `s[1]=42`, `s[2]=42`, `s[3]=1` (`42/42 PASS`).
