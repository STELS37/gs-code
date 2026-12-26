// Pure-GS zero-libc DEC ULTRIX/MIPS ECOFF header validator gate
// Validates 20-byte ECOFF filehdr (f_magic: 0x0160/0x0162/0x0163/0x0166)
// and optional 56-byte a.out optional header (o_magic: 0x0107/0x0108/0x010B).
// Memory map (geo 4096, --region-result):
//   0..4     : [magic=0x45434F46 ("ECOF"), pass_count, err_count, ok_flag, total_tests=44]
//   100..175 : 76-byte scratch header buffer
//   200..243 : per-test result flags (1=PASS, 0=FAIL)

fn r(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn is_ecoff_magic(m:int) -> int =
  ((m == 352) || (m == 354) || (m == 355) || (m == 358)) ? 1 : 0;

fn is_big_endian_magic(m:int) -> int =
  ((m == 352) || (m == 355)) ? 1 : 0;

fn is_valid_omagic(m:int) -> int =
  ((m == 263) || (m == 264) || (m == 267)) ? 1 : 0;

fn rd_u16_le(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256;

fn rd_u16_be(s:ints, off:int) -> int =
  r(s, off) * 256 + r(s, off + 1);

fn rd_u16(s:ints, off:int, be:int) -> int =
  (be != 0) ? rd_u16_be(s, off) : rd_u16_le(s, off);

fn rd_u32_nn_le(s:ints, off:int) -> int =
  let b3 = r(s, off + 3) in
  (b3 >= 128) ? -1 : r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + b3 * 16777216;

fn rd_u32_nn_be(s:ints, off:int) -> int =
  let b0 = r(s, off) in
  (b0 >= 128) ? -1 : b0 * 16777216 + r(s, off + 1) * 65536 + r(s, off + 2) * 256 + r(s, off + 3);

fn rd_u32_nn(s:ints, off:int, be:int) -> int =
  (be != 0) ? rd_u32_nn_be(s, off) : rd_u32_nn_le(s, off);

fn validate_ecoff_opt(s:ints, base:int, be:int) -> int =
  let o_magic = rd_u16(s, base + 20, be) in
  let tsize = rd_u32_nn(s, base + 24, be) in
  let dsize = rd_u32_nn(s, base + 28, be) in
  let bsize = rd_u32_nn(s, base + 32, be) in
  ((is_valid_omagic(o_magic) != 0) && (tsize >= 0) && (dsize >= 0) && (bsize >= 0)) ? 1 : 0;

fn validate_ecoff_hdr(s:ints, base:int, buf_len:int) -> int =
  let m_be = rd_u16_be(s, base) in
  let m_le = rd_u16_le(s, base) in
  let be = (is_big_endian_magic(m_be) != 0) ? 1 : 0 in
  let f_magic = (be != 0) ? m_be : m_le in
  let f_nscns = rd_u16(s, base + 2, be) in
  let f_symptr = rd_u32_nn(s, base + 8, be) in
  let f_nsyms = rd_u32_nn(s, base + 12, be) in
  let f_opthdr = rd_u16(s, base + 16, be) in
  let min_sym = 20 + f_opthdr + f_nscns * 40 in
  let len_ok = (buf_len >= 20) ? 1 : 0 in
  let magic_ok = is_ecoff_magic(f_magic) in
  let nscns_ok = ((f_nscns >= 1) && (f_nscns <= 64)) ? 1 : 0 in
  let opthdr_ok = ((f_opthdr == 0) || ((f_opthdr == 56) && (buf_len >= 76))) ? 1 : 0 in
  let sym_zero_ok = ((f_symptr == 0) && (f_nsyms == 0)) ? 1 : 0 in
  let sym_nonzero_ok = ((f_symptr >= min_sym) && (f_symptr <= buf_len) && (f_nsyms >= 0)) ? 1 : 0 in
  let sym_ok = ((sym_zero_ok != 0) || (sym_nonzero_ok != 0)) ? 1 : 0 in
  let opt_ok = (f_opthdr == 0) ? 1 : validate_ecoff_opt(s, base, be) in
  ((len_ok != 0) && (magic_ok != 0) && (nscns_ok != 0) && (opthdr_ok != 0) && (sym_ok != 0) && (opt_ok != 0)) ? 1 : 0;

fn clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_hdr(s:ints, base:int) -> ints = iterate(clr_step, 76, s, base);

fn wr_u16_le(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, v & 255) in
  w(s1, off + 1, (v / 256) & 255);

fn wr_u16_be(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, (v / 256) & 255) in
  w(s1, off + 1, v & 255);

fn wr_u16(s:ints, off:int, v:int, be:int) -> ints =
  (be != 0) ? wr_u16_be(s, off, v) : wr_u16_le(s, off, v);

fn wr_u32_le(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, v & 255) in
  let s2 = w(s1, off + 1, (v / 256) & 255) in
  let s3 = w(s2, off + 2, (v / 65536) & 255) in
  w(s3, off + 3, (v / 16777216) & 255);

fn wr_u32_be(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, (v / 16777216) & 255) in
  let s2 = w(s1, off + 1, (v / 65536) & 255) in
  let s3 = w(s2, off + 2, (v / 256) & 255) in
  w(s3, off + 3, v & 255);

fn wr_u32(s:ints, off:int, v:int, be:int) -> ints =
  (be != 0) ? wr_u32_be(s, off, v) : wr_u32_le(s, off, v);

fn wr_filehdr(s:ints, base:int, be:int, magic:int, nscns:int, timdat:int, symptr:int, nsyms:int, opthdr:int, flags:int) -> ints =
  let s0 = clr_hdr(s, base) in
  let s1 = wr_u16(s0, base, magic, be) in
  let s2 = wr_u16(s1, base + 2, nscns, be) in
  let s3 = wr_u32(s2, base + 4, timdat, be) in
  let s4 = wr_u32(s3, base + 8, symptr, be) in
  let s5 = wr_u32(s4, base + 12, nsyms, be) in
  let s6 = wr_u16(s5, base + 16, opthdr, be) in
  wr_u16(s6, base + 18, flags, be);

fn wr_opthdr(s:ints, base:int, be:int, omagic:int, tsize:int, dsize:int, bsize:int) -> ints =
  let s1 = wr_u16(s, base + 20, omagic, be) in
  let s2 = wr_u32(s1, base + 24, tsize, be) in
  let s3 = wr_u32(s2, base + 28, dsize, be) in
  wr_u32(s3, base + 32, bsize, be);

fn check_vec(s:ints, base:int, idx:int, buf_len:int, want:int) -> ints =
  let got = validate_ecoff_hdr(s, base, buf_len) in
  let pass = (got == want) ? 1 : 0 in
  let ok = r(s, 1) in
  let err = r(s, 2) in
  let s1 = w(s, 200 + idx, pass) in
  let s2 = w(s1, 1, (pass != 0) ? ok + 1 : ok) in
  w(s2, 2, (pass != 0) ? err : err + 1);

fn run_b1(s:ints) -> ints =
  let b = 100 in
  let s1  = check_vec(wr_filehdr(s,  b, 1, 352, 1, 0, 0, 0, 0, 0), b, 0, 20, 1) in
  let s2  = check_vec(wr_filehdr(s1, b, 0, 354, 3, 0, 0, 0, 0, 0), b, 1, 20, 1) in
  let s3  = check_vec(wr_filehdr(s2, b, 1, 355, 2, 0, 0, 0, 0, 0), b, 2, 20, 1) in
  let s4  = check_vec(wr_filehdr(s3, b, 0, 358, 4, 0, 0, 0, 0, 0), b, 3, 20, 1) in
  let s5  = check_vec(wr_opthdr(wr_filehdr(s4, b, 1, 352, 1, 0, 0, 0, 56, 0), b, 1, 263, 4096, 1024, 512), b, 4, 76, 1) in
  let s6  = check_vec(wr_opthdr(wr_filehdr(s5, b, 0, 354, 2, 0, 0, 0, 56, 0), b, 0, 264, 4096, 1024, 512), b, 5, 76, 1) in
  let s7  = check_vec(wr_opthdr(wr_filehdr(s6, b, 1, 352, 3, 0, 0, 0, 56, 0), b, 1, 267, 8192, 2048, 1024), b, 6, 76, 1) in
  let s8  = check_vec(wr_opthdr(wr_filehdr(s7, b, 0, 354, 3, 0, 0, 0, 56, 0), b, 0, 267, 4096, 1024, 512), b, 7, 76, 1) in
  let s9  = check_vec(wr_filehdr(s8, b, 1, 352, 1, 0, 60, 1, 0, 0), b, 8, 60, 1) in
  let s10 = check_vec(wr_opthdr(wr_filehdr(s9, b, 0, 354, 2, 0, 156, 5, 56, 0), b, 0, 263, 100, 50, 25), b, 9, 200, 1) in
  check_vec(wr_filehdr(s10, b, 1, 352, 1, 0, 128, 0, 0, 0), b, 10, 128, 1);

fn run_b2(s:ints) -> ints =
  let b = 100 in
  let s12 = check_vec(wr_filehdr(s,   b, 0, 354, 64, 0, 0, 0, 0, 0), b, 11, 20, 1) in
  let s13 = check_vec(wr_opthdr(wr_filehdr(s12, b, 1, 352, 64, 0, 2636, 10, 56, 0), b, 1, 263, 0, 0, 0), b, 12, 2636, 1) in
  let s14 = check_vec(wr_opthdr(wr_filehdr(s13, b, 0, 358, 1, 0, 0, 0, 56, 0), b, 0, 264, 16, 16, 0), b, 13, 76, 1) in
  let s15 = check_vec(wr_opthdr(wr_filehdr(s14, b, 1, 355, 1, 0, 0, 0, 56, 0), b, 1, 263, 0, 0, 0), b, 14, 76, 1) in
  let s16 = check_vec(wr_filehdr(s15, b, 1, 352, 2, 1700000000, 0, 0, 0, 2), b, 15, 20, 1) in
  let s17 = check_vec(wr_filehdr(s16, b, 0, 354, 2, 0, 0, 0, 0, 65535), b, 16, 20, 1) in
  let s18 = check_vec(wr_opthdr(wr_filehdr(s17, b, 1, 352, 1, 0, 0, 0, 56, 0), b, 1, 264, 65536, 32768, 16384), b, 17, 100, 1) in
  let s19 = check_vec(wr_filehdr(s18, b, 1, 352, 1, 0, 0, 0, 0, 0), b, 18, 0, 0) in
  let s20 = check_vec(wr_filehdr(s19, b, 1, 352, 1, 0, 0, 0, 0, 0), b, 19, 19, 0) in
  let s21 = check_vec(wr_filehdr(s20, b, 1, 0, 1, 0, 0, 0, 0, 0), b, 20, 20, 0) in
  check_vec(wr_filehdr(s21, b, 0, 332, 1, 0, 0, 0, 0, 0), b, 21, 20, 0);

fn run_b3(s:ints) -> ints =
  let b = 100 in
  let s23 = check_vec(wr_filehdr(s,   b, 1, 353, 1, 0, 0, 0, 0, 0), b, 22, 20, 0) in
  let s24 = check_vec(wr_filehdr(s23, b, 1, 65535, 1, 0, 0, 0, 0, 0), b, 23, 20, 0) in
  let s25 = check_vec(wr_opthdr(wr_filehdr(s24, b, 1, 352, 1, 0, 0, 0, 56, 0), b, 0, 263, 0, 0, 0), b, 24, 76, 0) in
  let s26 = check_vec(wr_opthdr(wr_filehdr(s25, b, 0, 354, 1, 0, 0, 0, 56, 0), b, 1, 267, 0, 0, 0), b, 25, 76, 0) in
  let s27 = check_vec(wr_filehdr(s26, b, 1, 352, 0, 0, 0, 0, 0, 0), b, 26, 20, 0) in
  let s28 = check_vec(wr_filehdr(s27, b, 0, 354, 65, 0, 0, 0, 0, 0), b, 27, 20, 0) in
  let s29 = check_vec(wr_filehdr(s28, b, 1, 352, 65535, 0, 0, 0, 0, 0), b, 28, 20, 0) in
  let s30 = check_vec(wr_filehdr(s29, b, 1, 352, 1, 0, 0, 0, 28, 0), b, 29, 76, 0) in
  let s31 = check_vec(wr_filehdr(s30, b, 0, 354, 1, 0, 0, 0, 55, 0), b, 30, 76, 0) in
  let s32 = check_vec(wr_filehdr(s31, b, 1, 352, 1, 0, 0, 0, 57, 0), b, 31, 76, 0) in
  check_vec(wr_opthdr(wr_filehdr(s32, b, 1, 352, 1, 0, 0, 0, 56, 0), b, 1, 263, 0, 0, 0), b, 32, 75, 0);

fn run_b4(s:ints) -> ints =
  let b = 100 in
  let s34 = check_vec(wr_filehdr(s,   b, 0, 354, 1, 0, 0, 0, 56, 0), b, 33, 20, 0) in
  let s35 = check_vec(wr_filehdr(s34, b, 1, 352, 1, 0, 0, 1, 0, 0), b, 34, 64, 0) in
  let s36 = check_vec(wr_filehdr(s35, b, 1, 352, 1, 0, 59, 1, 0, 0), b, 35, 100, 0) in
  let s37 = check_vec(wr_opthdr(wr_filehdr(s36, b, 0, 354, 2, 0, 155, 1, 56, 0), b, 0, 263, 0, 0, 0), b, 36, 200, 0) in
  let s38 = check_vec(wr_filehdr(s37, b, 1, 352, 1, 0, 101, 1, 0, 0), b, 37, 100, 0) in
  let s39 = check_vec(w(wr_filehdr(s38, b, 1, 352, 1, 0, 0, 0, 0, 0), b + 8, 128), b, 38, 100, 0) in
  let s40 = check_vec(w(wr_filehdr(s39, b, 0, 354, 1, 0, 60, 0, 0, 0), b + 15, 128), b, 39, 100, 0) in
  let s41 = check_vec(wr_opthdr(wr_filehdr(s40, b, 1, 352, 1, 0, 0, 0, 56, 0), b, 1, 265, 0, 0, 0), b, 40, 76, 0) in
  let s42 = check_vec(wr_opthdr(wr_filehdr(s41, b, 0, 354, 1, 0, 0, 0, 56, 0), b, 0, 0, 0, 0, 0), b, 41, 76, 0) in
  let s43 = check_vec(w(wr_opthdr(wr_filehdr(s42, b, 1, 352, 1, 0, 0, 0, 56, 0), b, 1, 263, 0, 0, 0), b + 24, 128), b, 42, 76, 0) in
  check_vec(w(wr_opthdr(wr_filehdr(s43, b, 0, 354, 1, 0, 0, 0, 56, 0), b, 0, 264, 0, 0, 0), b + 31, 128), b, 43, 76, 0);

fn main(s:ints) -> ints =
  let s0 = w(w(w(w(w(s, 0, 1162040134), 1, 0), 2, 0), 3, 0), 4, 44) in
  let s1 = run_b1(s0) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = run_b4(s3) in
  let ok = r(s4, 1) in
  let err = r(s4, 2) in
  w(s4, 3, ((ok == 44) && (err == 0)) ? 1 : 0);
