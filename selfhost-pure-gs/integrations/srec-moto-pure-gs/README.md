# srec-moto-pure-gs

Standalone deterministic Pure-GS zero-libc Motorola S-record (`.srec`/`.mot`) parser and security verifier gate (`GS-CODE-PURE-GS-SREC-MOTO-GUARD-CLOSURE`).

## Guarantees
- Strict linear `s:ints` (`ints_get`/`ints_set`), zero recursion, zero nested `iterate`, no `record` keyword, no bit-31 signed shifts, no eager `ints_set` inside nested ternaries.
- Line & checksum framing: non-empty lines start with `'S'`, type allowlist `{'0','1','2','3','5','6','7','8','9'}` (rejects reserved `'4'`), strict uppercase ASCII hex byte pairs, `byte_count >= addr_bytes + 1` and exact `2 + 2 + byte_count * 2 == line_len`, exact one's-complement checksum `(sum(count..data) & 0xFF) ^ 0xFF == cksum`.
- Security & sequence guards: line count cap `<= 32`, rejects control bytes and bare CR without LF, rejects mixing `S1`/`S2`/`S3` address widths, enforces matching terminator width (`S9` for `S1`, `S8` for `S2`, `S7` for `S3`), validates `S5`/`S6` count when present, rejects trailing lines after terminator and missing terminator at EOF.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/srec-moto-pure-gs/srec_moto_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/srec-moto-pure-gs/srec_moto_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI & Results
- Input/Output: `8192` `i32` LE words (`32768` B)
- `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1397900611)` (`magic = "SREC"`)
- `s[7944..7985]`: `42/42 PASS`
- ELF64: `25706` B, SHA-256 `09899d028e87f01578743cf2d51201f4125275467cd394aaf9baf732765094e6`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run `env -i PATH=""` output SHA-256 parity: `979f6ebac50915208e0680e172b498090a5c8e323c447ab84cfce1bb5ad5b0c6`
