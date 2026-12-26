# fnt-v2-win-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for Windows Bitmap Font (`.fnt`) v2.0/v3.0 headers.

## Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 signed shifts, no `record` keyword).
- Header framing: `buf_len >= 118` (v2.0 `0x0200`) or `>= 148` (v3.0 `0x0300`), exact LE32 `dfSize == buf_len` (rejecting bit-31 overflow), printable ASCII NUL-padded 60-byte `dfCopyright`, `(dfType & 0xFFFE) == 0`.
- Metrics & bounds: `1 <= dfPoints <= 256`, `1 <= dfPixHeight <= 512`, `dfMaxWidth <= 512`, `dfAvgWidth <= dfMaxWidth`, `dfFirstChar <= dfLastChar`, `dfDefaultChar <= dfLastChar - dfFirstChar`, `hdr_len <= dfBitsOffset < buf_len`, `hdr_len <= dfFace < buf_len`.

## Verification
- Build: `gs_driver_p3.elf --det-compile fnt_v2_win_pure_gs_gate.gs fnt_v2_win_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64: `` bytes, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`
- Tests: `42/42 PASS` (12 positive + 30 negative), magic `0x464e5432` (`"FNT2"`)
- 2-run SHA-256 parity under `env -i PATH=""`: ``
