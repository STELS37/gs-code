# Pure-GS Zero-Libc DTS Coherent Acoustics (DCA) Core Syncframe Verifier

Autonomous deterministic Pure-GS zero-libc security verifier gate for ETSI TS 102 114 DTS Coherent Acoustics (DCA) core syncframe headers under `selfhost-pure-gs/integrations/dts-dca-hdr-pure-gs/`.

## Scope
- **Core syncframe header**: `len >= 16`, byte-wise 4-byte syncword `7F FE 80 01` (avoids signed bit-31 shifts), `FTYPE`, `SHORT`, `CPF`, `NBLKS` in `[5, 127]`, `FSIZE >= 95` (`frame_bytes = FSIZE + 1 <= 16384`), `AMODE <= 15`, `SFREQ` rejecting reserved `0/14/15`, `RATE <= 29`.
- **Stream & anti-desync guards**: iterative frame chain walk (cap `<= 16`), verifies `pos + frame_bytes <= buf_len` and exact end `pos == buf_len`, rejects truncation, trailing garbage, mid-stream desync, bad syncword, invalid `NBLKS`/`FSIZE`/`AMODE`/`SFREQ`/`RATE`.
- **Implementation**: strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings), zero libc / zero dynamic linking (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), built with `gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`.

## Verification Summary
- Binary: `dts_dca_hdr_pure_gs_gate.elf` (` B`, SHA-256 ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: `44/44 PASS` (summary at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x44545343)`)
- 2-run SHA-256 stdout parity under `env -i PATH=""`: ``
