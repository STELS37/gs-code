# nec-pc88-n88-bas-pure-gs

Standalone deterministic Pure-GS zero-libc NEC PC-8801 tokenized N88-BASIC (`.BAS`) line-link table and terminator validator gate (`BL-051`).

## Scope & Guarantees
- **Optional leading protected flag:** handles direct linked-line lists or leading `0xFF` protected flag byte.
- **Line-link validation:** each line entry contains:
  - LE16 `next_ptr` (strictly increasing; `0x0000` terminates EOF).
  - LE16 `line_num` (strictly increasing in `0..65529`).
  - Non-empty tokenized body terminated by `0x00` (bounded unrolled scan).
- **Rejections:** truncated stream/headers, empty program (`0x0000` with 0 lines), non-monotonic `next_ptr`, `line_num > 65529`, non-monotonic `line_num`, empty line body, missing `0x00` end-of-line terminator, missing/truncated `0x0000` EOF link.
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `nec_pc88_n88_bas_pure_gs_gate.gs`
- Binary: `nec_pc88_n88_bas_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `44/44` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, link_ok, abi_ver=1, magic=0x4E383842)`)
