# bvh-mocap-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc Biovision BVH motion-capture header and frame-count validator gate (`BL-051`).

## Scope & Guarantees
- **Single-pass flat ASCII header/token walk** with brace depth counter (zero recursion, zero nested `iterate`, strict linear `s:ints`, zero libc).
- **Required structure:**
  - Leading `"HIERARCHY"` header (after optional leading whitespace/blank lines; case-sensitive).
  - `"ROOT "` node inside hierarchy section.
  - Balanced `{` / `}` braces (rejects brace underflow and unclosed blocks, including unclosed blocks before `"MOTION"`).
  - `"OFFSET "` and `"CHANNELS "` tokens inside hierarchy section (also tracks `"JOINT "` and `"End Site"` counts).
  - `"MOTION"` section marker, `"Frames:"` (`>= 1` decimal integer, rejects zero/non-numeric/negative/empty), and `"Frame Time:"` (validates numeric token start).
- **Character safety:** allows printable ASCII (`0x20..0x7E`), `\t` (`0x09`), `\n` (`0x0A`), and `\r` (`0x0D`); rejects NUL, BEL, ESC, DEL, and non-ASCII bytes (`>= 0x80`).
- **Minimum length:** rejects empty or truncated inputs (`< 32` B).

## Gate & ABI
- Source: `bvh_mocap_hdr_pure_gs_gate.gs`
- Binary: `bvh_mocap_hdr_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `44/44` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, motion_ok, abi_ver=1, magic=0x42564831)`)
