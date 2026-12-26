# 669-composer-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Composer 669 / UNIS 669 (`.669`)** 497-byte module headers.

## Enforced Checks
- Framing: `buf_len >= 497`, exact 2-byte ASCII magic `"if"` (`69 66`) or `"JN"` (`4A 4E`)
- Counts: `1 <= num_samples <= 64`, `1 <= num_patterns <= 128`, `loop_order < 128`
- Order table (128 B): bytes `< num_patterns` or `0xFE`/`0xFF`
- Tempo list (128 B): bytes in `[1, 15]`
- Break row list (128 B): bytes `<= 63`
- Sample descriptor table: `497 + num_samples * 25 <= buf_len`, bit-31 guards on `length`/`loop_beg`/`loop_end`, and `loop_end <= length` when `loop_end <= 0xFFFFF`

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (12 positive, 32 negative), summary magic `0x36363931` (`"6691"`)
