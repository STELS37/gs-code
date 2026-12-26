# Pure-GS Zero-Libc MultiTracker Module (`.mtm`) Verifier

Autonomous deterministic Pure-GS zero-libc security verifier gate for MultiTracker Module (`.mtm`) 66-byte headers and 37-byte sample descriptors under `selfhost-pure-gs/integrations/mtm-multitracker-hdr-pure-gs/`.

## Scope
- **Header framing**: `len >= 66`, exact 3-byte ASCII magic `"MTM"`, `version == 0x10`, `last_order <= 127`, `num_samples <= 64`, `attribute == 0`, `beats_per_track` in `[1, 64]`, `num_channels` in `[1, 32]`.
- **Sample & order table guards**: verifies `66 + num_samples * 37 + 128 <= buf_len`, iterates all sample descriptors checking LE32 bit-31 overflow guards (`length`, `loop_start`, `loop_end`), `finetune <= 15`, `default_vol <= 64`, and `loop_end <= length` / `loop_start <= loop_end` when `loop_end > 0`.
- **Implementation**: strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings), zero libc / zero dynamic linking (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), built with `gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`.

## Verification Summary
- Binary: `mtm_multitracker_hdr_pure_gs_gate.elf` (` B`, SHA-256 ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: `44/44 PASS` (summary at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x4D544D31)`)
- 2-run SHA-256 stdout parity under `env -i PATH=""`: ``
