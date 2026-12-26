// Autonomous deterministic Pure-GS zero-libc PE32/PE32+ COFF header & security verifier gate.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
// No signed i32 bit-31 shifts; W^X flags and overflow bounds checked on unsigned bytes.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..1023]    : input byte buffer (0..255 per cell)
//   s[7600..7615] : section raw_ptr table (up to 16 sections)
//   s[7616..7631] : section raw_end table (up to 16 sections)
//   s[7900..7911] : parser outputs
//     7900: err (0=OK)
//     7901: e_lfanew
//     7902: machine
//     7903: nsec
//     7904: opt_size
//     7905: opt_magic (0x010B or 0x020B)
//     7906: ndirs
//     7907: sec_off
//     7908: wx_count
//     7909: ovl_count
//     7910: raw_max_end
//     7911: strict_flag
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: dos_coff_ok (1..16), 7941: opt_dir_ok (17..30), 7942: sec_wx_ok (31..44)
//     7943: magic (0x50453332 = 1346712370 "PE32")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(__l_clr_step, n, s);

fn wr1(s:ints, off:int, b:int) -> ints = w(s, off, b & 255);
fn wr2(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v >> 8) & 255);
fn wr4(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, v & 255), off + 1, (v >> 8) & 255), off + 2, (v >> 16) & 255), off + 3, (v >> 24) & 255);
fn wr4b(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 & 255), off + 1, b1 & 255), off + 2, b2 & 255), off + 3, b3 & 255);

fn __l_u16_b(b0:int, b1:int) -> int = b0 + (b1 * 256);
fn __l_u16_a(b0:int, s:ints, off:int) -> int = __l_u16_b(b0, r(s, off + 1));
fn rd2(s:ints, off:int) -> int = __l_u16_a(r(s, off), s, off);

fn __l_u32_join(b0:int, b1:int, b2:int, b3:int) -> int =
  b3 != 0 ? (0 - 1) : (b0 + (b1 * 256) + (b2 * 65536));
fn __l_u32_3(b0:int, b1:int, b2:int, s:ints, off:int) -> int =
  __l_u32_join(b0, b1, b2, r(s, off + 3));
fn __l_u32_2(b0:int, b1:int, s:ints, off:int) -> int =
  __l_u32_3(b0, b1, r(s, off + 2), s, off);
fn __l_u32_1(b0:int, s:ints, off:int) -> int =
  __l_u32_2(b0, r(s, off + 1), s, off);
fn rd4_safe(s:ints, off:int) -> int = __l_u32_1(r(s, off), s, off);

fn __l_pe_sig_4(ok:int, b3:int) -> int = (ok != 0 && b3 == 0) ? 1 : 0;
fn __l_pe_sig_3(ok:int, b2:int, s:ints, off:int) -> int =
  __l_pe_sig_4((ok != 0 && b2 == 0) ? 1 : 0, r(s, off + 3));
fn __l_pe_sig_2(ok:int, b1:int, s:ints, off:int) -> int =
  __l_pe_sig_3((ok != 0 && b1 == 69) ? 1 : 0, r(s, off + 2), s, off);
fn __l_pe_sig_1(b0:int, s:ints, off:int) -> int =
  __l_pe_sig_2(b0 == 80 ? 1 : 0, r(s, off + 1), s, off);
fn is_pe_sig(s:ints, off:int) -> int = __l_pe_sig_1(r(s, off), s, off);

// W^X check on high byte b3 of Characteristics (bit 31 = 0x80 WRITE, bit 29 = 0x20 EXEC)
fn is_wx_byte(b3:int) -> int = ((b3 >= 128) && ((b3 & 32) != 0)) ? 1 : 0;

fn reset_out(s:ints, strict:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s,
    7900, 0), 7901, 0), 7902, 0), 7903, 0),
    7904, 0), 7905, 0), 7906, 0), 7907, 0),
    7908, 0), 7909, 0), 7910, 0), 7911, strict);

// === DataDirectory validation ===
fn __l_dir_val(s:ints, rva:int, sz:int, img_size:int) -> ints =
  (rva < 0 || sz < 0)
    ? w(s, 7900, 11)
    : (sz == 0
        ? s
        : ((rva > img_size || sz > (img_size - rva)) ? w(s, 7900, 11) : s));

fn __l_dir_rd(s:ints, off:int, img_size:int) -> ints =
  let rva = rd4_safe(s, off) in
  let sz = rd4_safe(s, off + 4) in
  __l_dir_val(s, rva, sz, img_size);

fn __l_dir_step(s:ints, i:int, base:int, img_size:int) -> ints =
  r(s, 7900) != 0 ? s : __l_dir_rd(s, base + i * 8, img_size);

fn check_dirs(s:ints, base:int, ndirs:int, img_size:int) -> ints =
  ndirs == 0 ? s : iterate(__l_dir_step, ndirs, s, base, img_size);

// === Section table validation & flat pairwise overlap check ===
fn __l_ovl_hit(s:ints, old_ovl:int, old_err:int) -> ints =
  w(w(s, 7909, old_ovl + 1), 7900, old_err == 0 ? 14 : old_err);

fn __l_ovl_cmp2(s:ints, s_i:int, e_i:int, s_j:int, e_j:int) -> ints =
  (s_i == e_i || s_j == e_j)
    ? s
    : (((s_i < e_j) && (s_j < e_i)) ? __l_ovl_hit(s, r(s, 7909), r(s, 7900)) : s);

fn __l_ovl_cmp(s:ints, i:int, j:int) -> ints =
  __l_ovl_cmp2(s, r(s, 7600 + i), r(s, 7616 + i), r(s, 7600 + j), r(s, 7616 + j));

fn __l_ovl_pair(s:ints, idx:int, nsec:int) -> ints =
  let i = idx >> 4 in
  let j = idx & 15 in
  (i >= nsec || j >= nsec || j <= i) ? s : __l_ovl_cmp(s, i, j);

fn __l_sec_apply2(s:ints, i:int, raw_sz:int, raw_ptr:int, wx:int, strict:int, err0:int) -> ints =
  let raw_end = raw_ptr + raw_sz in
  let s1 = w(w(s, 7600 + i, raw_ptr), 7616 + i, raw_end) in
  let s2 = (raw_sz > 0 && raw_end > r(s1, 7910)) ? w(s1, 7910, raw_end) : s1 in
  let s3 = wx != 0 ? w(s2, 7908, r(s2, 7908) + 1) : s2 in
  (wx != 0 && strict != 0 && err0 == 0) ? w(s3, 7900, 15) : s3;

fn __l_sec_apply(s:ints, i:int, raw_sz:int, raw_ptr:int, ch_b3:int, buf_len:int, strict:int) -> ints =
  let err0 = r(s, 7900) in
  let wx = is_wx_byte(ch_b3) in
  (raw_sz < 0 || raw_ptr < 0)
    ? (err0 == 0 ? w(s, 7900, 13) : s)
    : ((raw_sz > 0 && (raw_ptr > buf_len || raw_sz > (buf_len - raw_ptr)))
        ? (err0 == 0 ? w(s, 7900, 13) : s)
        : __l_sec_apply2(s, i, raw_sz, raw_ptr, wx, strict, err0));

fn __l_sec_one(s:ints, i:int, sec_off:int, buf_len:int, strict:int) -> ints =
  let off = sec_off + i * 40 in
  __l_sec_apply(s, i, rd4_safe(s, off + 16), rd4_safe(s, off + 20), r(s, off + 39), buf_len, strict);

fn __l_parse_sec_ovl(s:ints, nsec:int) -> ints =
  r(s, 7900) != 0 ? s : iterate(__l_ovl_pair, 256, s, nsec);

fn parse_sections(s:ints, sec_off:int, nsec:int, buf_len:int, strict:int) -> ints =
  __l_parse_sec_ovl(iterate(__l_sec_one, nsec, s, sec_off, buf_len, strict), nsec);

// === OptionalHeader, COFF & DOS parser ===
fn __l_opt_sec(s:ints, opt_off:int, opt_size:int, nsec:int, buf_len:int, strict:int) -> ints =
  let sec_off = opt_off + opt_size in
  let s1 = w(s, 7907, sec_off) in
  let sec_bytes = nsec * 40 in
  (sec_off > buf_len || sec_bytes > (buf_len - sec_off))
    ? w(s1, 7900, 12)
    : parse_sections(s1, sec_off, nsec, buf_len, strict);

fn __l_opt_dirs_go(s:ints, opt_off:int, opt_size:int, nsec:int, buf_len:int, strict:int) -> ints =
  r(s, 7900) != 0 ? s : __l_opt_sec(s, opt_off, opt_size, nsec, buf_len, strict);

fn __l_opt_dirs(s:ints, opt_off:int, opt_size:int, nsec:int, buf_len:int, strict:int, min_hdr:int, img_size:int, ndirs:int) -> ints =
  let s1 = w(s, 7906, ndirs) in
  (img_size < 0 || img_size == 0)
    ? w(s1, 7900, 11)
    : ((ndirs < 0 || ndirs > 16)
        ? w(s1, 7900, 9)
        : (((min_hdr + ndirs * 8) > opt_size)
            ? w(s1, 7900, 10)
            : __l_opt_dirs_go(check_dirs(s1, opt_off + min_hdr, ndirs, img_size), opt_off, opt_size, nsec, buf_len, strict)));

fn __l_opt_hdr(s:ints, opt_off:int, opt_size:int, nsec:int, buf_len:int, strict:int, is32:int) -> ints =
  let min_hdr = is32 != 0 ? 96 : 112 in
  opt_size < min_hdr
    ? w(s, 7900, 7)
    : __l_opt_dirs(s, opt_off, opt_size, nsec, buf_len, strict, min_hdr,
        rd4_safe(s, opt_off + 56),
        rd4_safe(s, is32 != 0 ? (opt_off + 92) : (opt_off + 108)));

fn __l_parse_opt2(s:ints, opt_off:int, opt_size:int, nsec:int, buf_len:int, strict:int, om:int) -> ints =
  let s1 = w(s, 7905, om) in
  (om != 267 && om != 523)
    ? w(s1, 7900, 8)
    : __l_opt_hdr(s1, opt_off, opt_size, nsec, buf_len, strict, om == 267 ? 1 : 0);

fn __l_parse_opt(s:ints, opt_off:int, opt_size:int, nsec:int, buf_len:int, strict:int) -> ints =
  __l_parse_opt2(s, opt_off, opt_size, nsec, buf_len, strict, rd2(s, opt_off));

fn __l_coff_fields(s:ints, pe_off:int, buf_len:int, strict:int, mach:int, nsec:int, opt_sz:int) -> ints =
  let s1 = w(w(w(s, 7902, mach), 7903, nsec), 7904, opt_sz) in
  (mach != 332 && mach != 34404 && mach != 43620)
    ? w(s1, 7900, 5)
    : ((nsec < 1 || nsec > 16)
        ? w(s1, 7900, 6)
        : ((opt_sz < 96 || (pe_off + 24) > buf_len || opt_sz > (buf_len - (pe_off + 24)))
            ? w(s1, 7900, 7)
            : __l_parse_opt(s1, pe_off + 24, opt_sz, nsec, buf_len, strict)));

fn __l_parse_coff(s:ints, pe_off:int, buf_len:int, strict:int) -> ints =
  is_pe_sig(s, pe_off) == 0
    ? w(s, 7900, 4)
    : __l_coff_fields(s, pe_off, buf_len, strict, rd2(s, pe_off + 4), rd2(s, pe_off + 6), rd2(s, pe_off + 20));

fn __l_parse_mz2(s:ints, buf_len:int, strict:int, lfa:int) -> ints =
  let s1 = w(s, 7901, lfa) in
  (lfa < 64 || (lfa & 3) != 0 || lfa > buf_len || 24 > (buf_len - lfa))
    ? w(s1, 7900, 3)
    : __l_parse_coff(s1, lfa, buf_len, strict);

fn __l_parse_mz(s:ints, buf_len:int, strict:int) -> ints =
  rd2(s, 0) != 23117 ? w(s, 7900, 2) : __l_parse_mz2(s, buf_len, strict, rd4_safe(s, 60));

fn parse_pe(s:ints, buf_len:int, strict:int) -> ints =
  let s0 = reset_out(s, strict) in
  buf_len < 64 ? w(s0, 7900, 1) : __l_parse_mz(s0, buf_len, strict);

// === Fixture builders ===
fn wr_pe32_base(s:ints) -> ints =
  let s0 = clr_buf(s, 1024) in
  let s1 = wr2(s0, 0, 23117) in
  let s2 = wr4(s1, 60, 64) in
  let s3 = wr4b(s2, 64, 80, 69, 0, 0) in
  let s4 = wr2(s3, 68, 332) in
  let s5 = wr2(s4, 70, 2) in
  let s6 = wr2(s5, 84, 224) in
  let s7 = wr2(s6, 88, 267) in
  let s8 = wr4(s7, 144, 16384) in
  let s9 = wr4(s8, 180, 16) in
  let s10 = wr4(s9, 184, 4096) in
  let s11 = wr4(s10, 188, 256) in
  let s12 = wr4(s11, 192, 8192) in
  let s13 = wr4(s12, 196, 128) in
  let s14 = wr4(s13, 328, 128) in
  let s15 = wr4(s14, 332, 512) in
  let s16 = wr4b(s15, 348, 32, 0, 0, 96) in
  let s17 = wr4(s16, 368, 128) in
  let s18 = wr4(s17, 372, 640) in
  wr4b(s18, 388, 64, 0, 0, 192);

fn wr_pe64_base(s:ints) -> ints =
  let s0 = clr_buf(s, 1024) in
  let s1 = wr2(s0, 0, 23117) in
  let s2 = wr4(s1, 60, 64) in
  let s3 = wr4b(s2, 64, 80, 69, 0, 0) in
  let s4 = wr2(s3, 68, 34404) in
  let s5 = wr2(s4, 70, 2) in
  let s6 = wr2(s5, 84, 240) in
  let s7 = wr2(s6, 88, 523) in
  let s8 = wr4(s7, 144, 32768) in
  let s9 = wr4(s8, 196, 16) in
  let s10 = wr4(s9, 200, 4096) in
  let s11 = wr4(s10, 204, 256) in
  let s12 = wr4(s11, 344, 128) in
  let s13 = wr4(s12, 348, 512) in
  let s14 = wr4b(s13, 364, 32, 0, 0, 96) in
  let s15 = wr4(s14, 384, 128) in
  let s16 = wr4(s15, 388, 640) in
  wr4b(s16, 404, 64, 0, 0, 192);

fn __l_wr_sec16(s:ints, i:int) -> ints =
  let off = 184 + i * 40 in
  wr4b(wr4(wr4(s, off + 16, 8), off + 20, 832 + i * 8), off + 36, 64, 0, 0, 64);

fn wr_pe32_16sec(s:ints) -> ints =
  let s0 = clr_buf(s, 1024) in
  let s1 = wr2(s0, 0, 23117) in
  let s2 = wr4(s1, 60, 64) in
  let s3 = wr4b(s2, 64, 80, 69, 0, 0) in
  let s4 = wr2(s3, 68, 332) in
  let s5 = wr2(s4, 70, 16) in
  let s6 = wr2(s5, 84, 96) in
  let s7 = wr2(s6, 88, 267) in
  let s8 = wr4(s7, 144, 16384) in
  let s9 = wr4(s8, 180, 0) in
  iterate(__l_wr_sec16, 16, s9);

// === Result recorders ===
fn __l_rec2(s:ints, idx:int, flag:int, old_pass:int, old_tot:int, old_ff:int) -> ints =
  w(w(w(w(s, 7943 + idx, flag), 7937, old_pass + flag), 7938, old_tot + 1), 7939, (flag == 0 && old_ff == 0) ? idx : old_ff);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(s, idx, ok != 0 ? 1 : 0, r(s, 7937), r(s, 7938), r(s, 7939));

fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, r(s, 7900) == exp_err ? 1 : 0);

fn chk_pe_ok(s:ints, idx:int, exp_m:int, exp_om:int, exp_ns:int, exp_nd:int) -> ints =
  let ok = (r(s, 7900) == 0 &&
            r(s, 7902) == exp_m &&
            r(s, 7905) == exp_om &&
            r(s, 7903) == exp_ns &&
            r(s, 7906) == exp_nd) ? 1 : 0 in
  rec(s, idx, ok);

fn chk_wx_perm(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 7900) == 0 && r(s, 7908) == 1) ? 1 : 0);

fn chk_raw_end(s:ints, idx:int, exp_end:int) -> ints =
  rec(s, idx, (r(s, 7900) == 0 && r(s, 7910) == exp_end) ? 1 : 0);

fn chk_sec_off(s:ints, idx:int, exp_off:int) -> ints =
  rec(s, idx, (r(s, 7900) == 0 && r(s, 7907) == exp_off) ? 1 : 0);

// === Group 1: DOS & COFF header checks (1..16) ===
fn run_g1(s:ints) -> ints =
  let s1 = chk_pe_ok(parse_pe(wr_pe32_base(s), 768, 1), 1, 332, 267, 2, 16) in
  let s2 = chk_pe_ok(parse_pe(wr_pe64_base(s1), 768, 1), 2, 34404, 523, 2, 16) in
  let s3 = chk_pe_ok(parse_pe(wr2(wr_pe64_base(s2), 68, 43620), 768, 1), 3, 43620, 523, 2, 16) in
  let s4 = chk_err(parse_pe(wr_pe32_base(s3), 63, 1), 4, 1) in
  let s5 = chk_err(parse_pe(wr_pe32_base(s4), 0, 1), 5, 1) in
  let s6 = chk_err(parse_pe(wr2(wr_pe32_base(s5), 0, 19802), 768, 1), 6, 2) in
  let s7 = chk_err(parse_pe(wr4(wr_pe32_base(s6), 60, 60), 768, 1), 7, 3) in
  let s8 = chk_err(parse_pe(wr4(wr_pe32_base(s7), 60, 66), 768, 1), 8, 3) in
  let s9 = chk_err(parse_pe(wr4(wr_pe32_base(s8), 60, 768), 768, 1), 9, 3) in
  let s10 = chk_err(parse_pe(wr4b(wr_pe32_base(s9), 60, 64, 0, 0, 128), 768, 1), 10, 3) in
  let s11 = chk_err(parse_pe(wr4(wr_pe32_base(s10), 60, 748), 768, 1), 11, 3) in
  let s12 = chk_err(parse_pe(wr1(wr_pe32_base(s11), 67, 88), 768, 1), 12, 4) in
  let s13 = chk_err(parse_pe(wr1(wr_pe32_base(s12), 65, 88), 768, 1), 13, 4) in
  let s14 = chk_err(parse_pe(wr2(wr_pe32_base(s13), 68, 448), 768, 1), 14, 5) in
  let s15 = chk_err(parse_pe(wr2(wr_pe32_base(s14), 70, 0), 768, 1), 15, 6) in
  chk_err(parse_pe(wr2(wr_pe32_base(s15), 70, 17), 768, 1), 16, 6);

// === Group 2: OptionalHeader & DataDirectory checks (17..30) ===
fn run_g2(s:ints) -> ints =
  let s1 = chk_err(parse_pe(wr2(wr_pe32_base(s), 88, 263), 768, 1), 17, 8) in
  let s2 = chk_err(parse_pe(wr2(wr_pe32_base(s1), 84, 92), 768, 1), 18, 7) in
  let s3 = chk_err(parse_pe(wr2(wr_pe64_base(s2), 84, 108), 768, 1), 19, 7) in
  let s4 = chk_err(parse_pe(wr2(wr_pe32_base(s3), 84, 700), 768, 1), 20, 7) in
  let s5 = chk_err(parse_pe(wr4(wr_pe32_base(s4), 180, 17), 768, 1), 21, 9) in
  let s6 = chk_err(parse_pe(wr4b(wr_pe32_base(s5), 180, 1, 0, 0, 128), 768, 1), 22, 9) in
  let s7 = chk_err(parse_pe(wr4(wr_pe64_base(s6), 196, 20), 768, 1), 23, 9) in
  let s8 = chk_err(parse_pe(wr4(wr2(wr_pe32_base(s7), 84, 104), 180, 2), 768, 1), 24, 10) in
  let s9 = chk_err(parse_pe(wr4(wr_pe32_base(s8), 144, 0), 768, 1), 25, 11) in
  let s10 = chk_err(parse_pe(wr4(wr_pe32_base(s9), 184, 20000), 768, 1), 26, 11) in
  let s11 = chk_err(parse_pe(wr4(wr_pe32_base(s10), 188, 16000), 768, 1), 27, 11) in
  let s12 = chk_err(parse_pe(wr4b(wr_pe32_base(s11), 188, 16, 0, 0, 128), 768, 1), 28, 11) in
  let s13 = chk_pe_ok(parse_pe(wr4(wr2(wr_pe32_base(s12), 84, 96), 180, 0), 768, 1), 29, 332, 267, 2, 0) in
  chk_pe_ok(parse_pe(wr4(wr2(wr_pe64_base(s13), 84, 112), 196, 0), 768, 1), 30, 34404, 523, 2, 0);

// === Group 3: Section table, overlap & W^X checks (31..44) ===
fn run_g3(s:ints) -> ints =
  let s1 = chk_err(parse_pe(wr_pe32_base(s), 351, 1), 31, 12) in
  let s2 = chk_err(parse_pe(wr4(wr_pe32_base(s1), 332, 700), 768, 1), 32, 13) in
  let s3 = chk_err(parse_pe(wr4b(wr_pe32_base(s2), 328, 128, 0, 0, 128), 768, 1), 33, 13) in
  let s4 = chk_err(parse_pe(wr4b(wr_pe32_base(s3), 372, 0, 2, 0, 128), 768, 1), 34, 13) in
  let s5 = chk_pe_ok(parse_pe(wr4(wr_pe32_base(s4), 328, 0), 768, 1), 35, 332, 267, 2, 16) in
  let s6 = chk_err(parse_pe(wr4(wr_pe32_base(s5), 372, 600), 768, 1), 36, 14) in
  let s7 = chk_pe_ok(parse_pe(wr_pe32_base(s6), 768, 1), 37, 332, 267, 2, 16) in
  let s8 = chk_err(parse_pe(wr4b(wr_pe32_base(s7), 348, 32, 0, 0, 224), 768, 1), 38, 15) in
  let s9 = chk_wx_perm(parse_pe(wr4b(wr_pe32_base(s8), 348, 32, 0, 0, 224), 768, 0), 39) in
  let s10 = chk_err(parse_pe(wr4b(wr_pe64_base(s9), 404, 32, 0, 0, 160), 768, 1), 40, 15) in
  let s11 = chk_pe_ok(parse_pe(wr_pe32_16sec(s10), 1024, 1), 41, 332, 267, 16, 0) in
  let s12 = chk_raw_end(parse_pe(wr_pe32_base(s11), 768, 1), 42, 768) in
  let s13 = chk_sec_off(parse_pe(wr_pe32_base(s12), 768, 1), 43, 312) in
  chk_sec_off(parse_pe(wr_pe64_base(s13), 768, 1), 44, 328);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1346712370);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_g3(run_g2(run_g1(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
