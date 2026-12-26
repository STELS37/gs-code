// elf32_phdr_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc ELF32 Header & Program Header guard.
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..1087]     : ELF32 byte buffer (1 byte per cell, 0..255)
//   s[2048..2063]  : registers:
//     2048=err, 2049=ei_data, 2050=e_type, 2051=e_machine,
//     2052=e_phoff, 2053=e_phnum, 2054=has_load, 2055=has_interp,
//     2056=has_dyn, 2057=has_gnustack, 2058=buf_len
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    ehdr_ok, phdr_ok, wx_ok, magic)
//                    magic = 1162626611 (0x454C4633 "ELF3")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 256), 2048, 16);

fn chk(s:ints, idx:int, reg:int, expected:int) -> ints =
  w(s, 7943 + idx, r(s, reg) == expected ? 1 : 0);

fn set_err(s:ints, code:int) -> ints = w(s, 2048, code);

// ---------------------------------------------------------------------------
// 1. Endian-aware safe readers (ei_data: 1=LE, 2=BE; zero bit-31 shifts)
// ---------------------------------------------------------------------------
fn u16e(s:ints, o:int, be:int) -> int =
  let b0 = r(s, o) & 255 in
  let b1 = r(s, o + 1) & 255 in
  be == 1 ? b0 * 256 + b1 : b0 + b1 * 256;

// Safe unsigned 32-bit reader (hi byte < 64 => 0..1073741823, else -1)
fn u32e_safe(s:ints, o:int, be:int) -> int =
  let b0 = r(s, o) & 255 in
  let b1 = r(s, o + 1) & 255 in
  let b2 = r(s, o + 2) & 255 in
  let b3 = r(s, o + 3) & 255 in
  be == 1 ?
    (b0 >= 64 ? -1 : b0 * 16777216 + b1 * 65536 + b2 * 256 + b3) :
    (b3 >= 64 ? -1 : b3 * 16777216 + b2 * 65536 + b1 * 256 + b0);

// Byte-exact matcher for 0x6474E550..0x6474E552 (no high-bit arithmetic)
fn match_gnu_ptype(s:ints, o:int, be:int) -> int =
  let b0 = r(s, o) & 255 in
  let b1 = r(s, o + 1) & 255 in
  let b2 = r(s, o + 2) & 255 in
  let b3 = r(s, o + 3) & 255 in
  be == 1 ?
    ((b0 == 100 && b1 == 116 && b2 == 229) ?
      (b3 == 81 ? 101 : b3 == 82 ? 102 : b3 == 80 ? 100 : -1) : -1) :
    ((b3 == 100 && b2 == 116 && b1 == 229) ?
      (b0 == 81 ? 101 : b0 == 82 ? 102 : b0 == 80 ? 100 : -1) : -1);

fn w16e(s:ints, o:int, v:int, be:int) -> ints =
  be == 1 ? w(w(s, o, (v >> 8) & 255), o + 1, v & 255)
          : w(w(s, o, v & 255), o + 1, (v >> 8) & 255);

fn w32e(s:ints, o:int, v:int, be:int) -> ints =
  let b0 = v & 255 in
  let b1 = (v >> 8) & 255 in
  let b2 = (v >> 16) & 255 in
  let b3 = (v >> 24) & 63 in
  be == 1 ? w(w(w(w(s, o, b3), o + 1, b2), o + 2, b1), o + 3, b0)
          : w(w(w(w(s, o, b0), o + 1, b1), o + 2, b2), o + 3, b3);

fn w32_gnu_stack(s:ints, o:int, be:int) -> ints =
  be == 1 ? w(w(w(w(s, o, 100), o + 1, 116), o + 2, 229), o + 3, 81)
          : w(w(w(w(s, o, 81), o + 1, 229), o + 2, 116), o + 3, 100);

// ---------------------------------------------------------------------------
// 2. Allowlists
// ---------------------------------------------------------------------------
fn is_valid_etype(t:int) -> int = (t == 1 || t == 2 || t == 3) ? 1 : 0;
fn is_valid_emach(m:int) -> int = (m == 3 || m == 8 || m == 40 || m == 243) ? 1 : 0;

// Returns canonical tag: 0=NULL, 1=LOAD, 2=DYNAMIC, 3=INTERP, 4=NOTE,
// 6=PHDR, 7=TLS, 100=GNU_EH_FRAME, 101=GNU_STACK, 102=GNU_RELRO, -1=disallowed
fn classify_ptype(s:ints, o:int, be:int) -> int =
  let pt = u32e_safe(s, o, be) in
  pt == 0 ? 0 :
  pt == 1 ? 1 :
  pt == 2 ? 2 :
  pt == 3 ? 3 :
  pt == 4 ? 4 :
  pt == 6 ? 6 :
  pt == 7 ? 7 :
  match_gnu_ptype(s, o, be);

// ---------------------------------------------------------------------------
// 3. Program Header Table Validator (single flat iterate over max 32 entries)
// ---------------------------------------------------------------------------
fn check_phdr_entry(s:ints, o:int, be:int, buf_len:int) -> ints =
  let pt = classify_ptype(s, o, be) in
  pt < 0 ? set_err(s, 13) :
  let p_off = u32e_safe(s, o + 4, be) in
  let p_fsz = u32e_safe(s, o + 16, be) in
  let p_msz = u32e_safe(s, o + 20, be) in
  let p_flg = u32e_safe(s, o + 24, be) in
  (p_off < 0 || p_fsz < 0 || p_msz < 0 || p_flg < 0) ? set_err(s, 15) :
  pt == 1 ?
    (p_fsz > p_msz ? set_err(s, 14) :
     p_off > buf_len || p_fsz > buf_len - p_off ? set_err(s, 15) :
     (p_flg & 3) == 3 ? set_err(s, 16) :
     w(s, 2054, r(s, 2054) + 1)) :
  pt == 101 ?
    ((p_flg & 1) != 0 ? set_err(s, 17) :
     w(s, 2057, r(s, 2057) + 1)) :
  pt == 3 ?
    (p_fsz < 2 || p_off > buf_len || p_fsz > buf_len - p_off ? set_err(s, 18) :
     w(s, 2055, r(s, 2055) + 1)) :
  pt == 2 ?
    (p_fsz < 8 || p_off > buf_len || p_fsz > buf_len - p_off ? set_err(s, 19) :
     w(s, 2056, r(s, 2056) + 1)) :
  pt == 0 ? s :
  (p_off > buf_len || p_fsz > buf_len - p_off ? set_err(s, 15) : s);

fn phdr_step(s:ints, i:int, phnum:int) -> ints =
  r(s, 2048) != 0 ? s :
  i >= phnum ? s :
  let be = r(s, 2049) == 2 ? 1 : 0 in
  let o = r(s, 2052) + i * 32 in
  check_phdr_entry(s, o, be, r(s, 2058));

fn run_phdrs(s:ints, ei_data:int, etype:int, emach:int, phoff:int, phnum:int) -> ints =
  let s1 = w(w(w(w(w(s, 2049, ei_data), 2050, etype), 2051, emach), 2052, phoff), 2053, phnum) in
  phnum == 0 ? s1 : iterate(phdr_step, 32, s1, phnum);

fn validate_elf32_body(sr:ints, buf_len:int, ei_data:int, be:int, etype:int, emach:int) -> ints =
  u32e_safe(sr, 20, be) != 1 ? set_err(sr, 8) :
  let phoff = u32e_safe(sr, 28, be) in
  let ehsize = u16e(sr, 40, be) in
  let phentsize = u16e(sr, 42, be) in
  let phnum = u16e(sr, 44, be) in
  ehsize != 52 ? set_err(sr, 9) :
  phnum > 32 ? set_err(sr, 10) :
  (phnum > 0 && phentsize != 32) ? set_err(sr, 11) :
  (phnum > 0 && (phoff < 0 || phoff > buf_len || phnum * 32 > buf_len - phoff)) ? set_err(sr, 12) :
  run_phdrs(sr, ei_data, etype, emach, phoff, phnum);

fn validate_elf32(s:ints, buf_len:int) -> ints =
  let sr = w(zero_range(s, 2048, 16), 2058, buf_len) in
  buf_len < 52 ? set_err(sr, 1) :
  (r(sr, 0) != 127 || r(sr, 1) != 69 || r(sr, 2) != 76 || r(sr, 3) != 70) ? set_err(sr, 2) :
  r(sr, 4) != 1 ? set_err(sr, 3) :
  let ei_data = r(sr, 5) in
  (ei_data != 1 && ei_data != 2) ? set_err(sr, 4) :
  r(sr, 6) != 1 ? set_err(sr, 5) :
  let be = ei_data == 2 ? 1 : 0 in
  let etype = u16e(sr, 16, be) in
  is_valid_etype(etype) == 0 ? set_err(sr, 6) :
  let emach = u16e(sr, 18, be) in
  is_valid_emach(emach) == 0 ? set_err(sr, 7) :
  validate_elf32_body(sr, buf_len, ei_data, be, etype, emach);

// ---------------------------------------------------------------------------
// 4. Compact Builders
// ---------------------------------------------------------------------------
fn mk_ehdr(s:ints, be:int, etype:int, emach:int, phoff:int, phnum:int) -> ints =
  let s1 = w(w(w(w(w(w(w(reset_io(s), 0, 127), 1, 69), 2, 76), 3, 70), 4, 1), 5, be == 1 ? 2 : 1), 6, 1) in
  let s2 = w32e(w16e(w16e(s1, 16, etype, be), 18, emach, be), 20, 1, be) in
  w16e(w16e(w16e(w32e(s2, 28, phoff, be), 40, 52, be), 42, 32, be), 44, phnum, be);

fn put_phdr(s:ints, o:int, be:int, pt:int, p_off:int, p_fsz:int, p_msz:int, p_flg:int) -> ints =
  let s1 = pt == 101 ? w32_gnu_stack(s, o, be) : w32e(s, o, pt, be) in
  w32e(w32e(w32e(w32e(s1, o + 4, p_off, be), o + 16, p_fsz, be), o + 20, p_msz, be), o + 24, p_flg, be);

// ---------------------------------------------------------------------------
// 5. Test Suites (42 checks -> s[7944..7985])
// ---------------------------------------------------------------------------
// Group A: ELF32 Header magic, class, data, version, e_type (1..10)
fn run_c1_c10(s:ints) -> ints =
  let c1 = chk(validate_elf32(mk_ehdr(s, 0, 2, 3, 0, 0), 52), 1, 2048, 0) in
  let c2 = chk(validate_elf32(mk_ehdr(c1, 1, 2, 8, 0, 0), 52), 2, 2048, 0) in
  let c3 = chk(c2, 3, 2049, 2) in
  let c4 = chk(validate_elf32(reset_io(c3), 51), 4, 2048, 1) in
  let c5 = chk(validate_elf32(w(mk_ehdr(c4, 0, 2, 3, 0, 0), 0, 126), 52), 5, 2048, 2) in
  let c6 = chk(validate_elf32(w(mk_ehdr(c5, 0, 2, 3, 0, 0), 4, 2), 52), 6, 2048, 3) in
  let c7 = chk(validate_elf32(w(mk_ehdr(c6, 0, 2, 3, 0, 0), 5, 3), 52), 7, 2048, 4) in
  let c8 = chk(validate_elf32(w(mk_ehdr(c7, 0, 2, 3, 0, 0), 6, 2), 52), 8, 2048, 5) in
  let c9 = chk(validate_elf32(mk_ehdr(c8, 0, 1, 3, 0, 0), 52), 9, 2048, 0) in
  chk(validate_elf32(mk_ehdr(c9, 0, 3, 3, 0, 0), 52), 10, 2048, 0);

// Group B: e_type/e_machine allowlists, e_version, ehsize, phnum/phentsize (11..20)
fn run_c11_c20(s:ints) -> ints =
  let c11 = chk(validate_elf32(mk_ehdr(s, 0, 4, 3, 0, 0), 52), 11, 2048, 6) in
  let c12 = chk(validate_elf32(mk_ehdr(c11, 0, 2, 40, 0, 0), 52), 12, 2048, 0) in
  let c13 = chk(validate_elf32(mk_ehdr(c12, 0, 2, 243, 0, 0), 52), 13, 2048, 0) in
  let c14 = chk(validate_elf32(mk_ehdr(c13, 0, 2, 62, 0, 0), 52), 14, 2048, 7) in
  let c15 = chk(validate_elf32(w32e(mk_ehdr(c14, 0, 2, 3, 0, 0), 20, 2, 0), 52), 15, 2048, 8) in
  let c16 = chk(validate_elf32(w16e(mk_ehdr(c15, 0, 2, 3, 0, 0), 40, 64, 0), 52), 16, 2048, 9) in
  let c17 = chk(validate_elf32(mk_ehdr(c16, 0, 2, 3, 52, 33), 1200), 17, 2048, 10) in
  let c18 = chk(validate_elf32(w16e(mk_ehdr(c17, 0, 2, 3, 52, 1), 42, 56, 0), 84), 18, 2048, 11) in
  let c19 = chk(validate_elf32(mk_ehdr(c18, 0, 2, 3, 52, 1), 83), 19, 2048, 12) in
  chk(validate_elf32(mk_ehdr(c19, 0, 2, 3, 52, 1), 84), 20, 2048, 0);

// Group C: PT_LOAD W^X, filesz/memsz, offset bounds, p_type allowlist (21..30)
fn run_c21_c30(s:ints) -> ints =
  // 21: Valid PT_LOAD RX (flags=5)
  let c21 = chk(validate_elf32(put_phdr(mk_ehdr(s, 0, 2, 3, 52, 1), 52, 0, 1, 0, 64, 64, 5), 84), 21, 2048, 0) in
  let c22 = chk(c21, 22, 2054, 1) in
  // 23: Valid PT_LOAD RW (flags=6)
  let c23 = chk(validate_elf32(put_phdr(mk_ehdr(c22, 0, 2, 3, 52, 1), 52, 0, 1, 0, 64, 128, 6), 84), 23, 2048, 0) in
  // 24: W^X violation PT_LOAD RWX (flags=7)
  let c24 = chk(validate_elf32(put_phdr(mk_ehdr(c23, 0, 2, 3, 52, 1), 52, 0, 1, 0, 64, 64, 7), 84), 24, 2048, 16) in
  // 25: W^X violation PT_LOAD WX (flags=3)
  let c25 = chk(validate_elf32(put_phdr(mk_ehdr(c24, 0, 2, 3, 52, 1), 52, 0, 1, 0, 64, 64, 3), 84), 25, 2048, 16) in
  // 26: PT_LOAD filesz > memsz
  let c26 = chk(validate_elf32(put_phdr(mk_ehdr(c25, 0, 2, 3, 52, 1), 52, 0, 1, 0, 80, 64, 4), 84), 26, 2048, 14) in
  // 27: PT_LOAD offset + filesz > buf_len
  let c27 = chk(validate_elf32(put_phdr(mk_ehdr(c26, 0, 2, 3, 52, 1), 52, 0, 1, 50, 40, 40, 5), 84), 27, 2048, 15) in
  // 28: Disallowed p_type (99)
  let c28 = chk(validate_elf32(put_phdr(mk_ehdr(c27, 0, 2, 3, 52, 1), 52, 0, 99, 0, 0, 0, 0), 84), 28, 2048, 13) in
  // 29: Valid BE PT_LOAD R (flags=4)
  let c29 = chk(validate_elf32(put_phdr(mk_ehdr(c28, 1, 2, 8, 52, 1), 52, 1, 1, 0, 84, 84, 4), 84), 29, 2048, 0) in
  // 30: BE W^X violation rejected
  chk(validate_elf32(put_phdr(mk_ehdr(c29, 1, 2, 8, 52, 1), 52, 1, 1, 0, 84, 84, 7), 84), 30, 2048, 16);

// Group D: PT_GNU_STACK, PT_INTERP, PT_DYNAMIC, multi-PHDR (31..42)
fn run_c31_c42(s:ints) -> ints =
  // 31: Valid PT_GNU_STACK RW (flags=6, non-exec)
  let c31 = chk(validate_elf32(put_phdr(mk_ehdr(s, 0, 2, 3, 52, 1), 52, 0, 101, 0, 0, 0, 6), 84), 31, 2048, 0) in
  let c32 = chk(c31, 32, 2057, 1) in
  // 33: Exec PT_GNU_STACK RWE (flags=7) rejected
  let c33 = chk(validate_elf32(put_phdr(mk_ehdr(c32, 0, 2, 3, 52, 1), 52, 0, 101, 0, 0, 0, 7), 84), 33, 2048, 17) in
  // 34: BE Exec PT_GNU_STACK X (flags=1) rejected
  let c34 = chk(validate_elf32(put_phdr(mk_ehdr(c33, 1, 2, 8, 52, 1), 52, 1, 101, 0, 0, 0, 1), 84), 34, 2048, 17) in
  // 35: Valid PT_INTERP (offset=84, filesz=16, buf_len=100)
  let c35 = chk(validate_elf32(put_phdr(mk_ehdr(c34, 0, 3, 40, 52, 1), 52, 0, 3, 84, 16, 16, 4), 100), 35, 2048, 0) in
  let c36 = chk(c35, 36, 2055, 1) in
  // 37: Truncated PT_INTERP (filesz=1)
  let c37 = chk(validate_elf32(put_phdr(mk_ehdr(c36, 0, 3, 40, 52, 1), 52, 0, 3, 84, 1, 1, 4), 100), 37, 2048, 18) in
  // 38: Out-of-bounds PT_INTERP
  let c38 = chk(validate_elf32(put_phdr(mk_ehdr(c37, 0, 3, 40, 52, 1), 52, 0, 3, 90, 20, 20, 4), 100), 38, 2048, 18) in
  // 39: Valid PT_DYNAMIC (offset=84, filesz=16)
  let c39 = chk(validate_elf32(put_phdr(mk_ehdr(c38, 0, 3, 243, 52, 1), 52, 0, 2, 84, 16, 16, 6), 100), 39, 2048, 0) in
  let c40 = chk(c39, 40, 2056, 1) in
  // 41: Truncated PT_DYNAMIC (filesz=4)
  let c41 = chk(validate_elf32(put_phdr(mk_ehdr(c40, 0, 3, 243, 52, 1), 52, 0, 2, 84, 4, 4, 6), 100), 41, 2048, 19) in
  // 42: Valid 3-PHDR table (LOAD RX + DYNAMIC + GNU_STACK RW)
  let m0 = mk_ehdr(c41, 0, 3, 3, 52, 3) in
  let m1 = put_phdr(m0, 52, 0, 1, 0, 148, 200, 5) in
  let m2 = put_phdr(m1, 84, 0, 2, 148, 16, 16, 6) in
  let m3 = put_phdr(m2, 116, 0, 101, 0, 0, 0, 6) in
  chk(validate_elf32(m3, 164), 42, 2048, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1162626611);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c31_c42(run_c21_c30(run_c11_c20(run_c1_c10(zero_range(s, 7936, 50))))), 0));
