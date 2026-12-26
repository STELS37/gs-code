// Pure-GS zero-libc DjVu EA IFF85 container header parser & security verifier.
// Subsystem: selfhost-pure-gs/integrations/djvu-iff-hdr-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1145722453)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn is_printable(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 512, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 32, s, 1000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

fn get_be16(s:ints, off:int) -> int = rb(s, off) * 256 + rb(s, off + 1);
fn get_le16(s:ints, off:int) -> int = rb(s, off) + rb(s, off + 1) * 256;

fn put_be16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v / 256) & 255), off + 1, v & 255);
fn put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v / 256) & 255);

fn put_be32_hl(s:ints, off:int, hi:int, lo:int) -> ints =
  w(w(w(w(s, off, (hi / 256) & 255), off + 1, hi & 255), off + 2, (lo / 256) & 255), off + 3, lo & 255);
fn put_be32(s:ints, off:int, v:int) -> ints = put_be32_hl(s, off, 0, v);

fn put4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

// ---------------------------------------------------------------------------
// Header & chunk validators
// ---------------------------------------------------------------------------
fn check_prefix(s:ints) -> int =
  (rb(s, 0) == 65 && rb(s, 1) == 84 && rb(s, 2) == 38 && rb(s, 3) == 84 &&
   rb(s, 4) == 70 && rb(s, 5) == 79 && rb(s, 6) == 82 && rb(s, 7) == 77) ? 1 : 0;

// Form type allowlist: 1=DJVU, 2=DJVM, 3=PM44, 4=BM44
fn match_form_type(s:ints) -> int =
  (rb(s, 12) == 68 && rb(s, 13) == 74 && rb(s, 14) == 86 && rb(s, 15) == 85) ? 1 :
  ((rb(s, 12) == 68 && rb(s, 13) == 74 && rb(s, 14) == 86 && rb(s, 15) == 77) ? 2 :
  ((rb(s, 12) == 80 && rb(s, 13) == 77 && rb(s, 14) == 52 && rb(s, 15) == 52) ? 3 :
  ((rb(s, 12) == 66 && rb(s, 13) == 77 && rb(s, 14) == 52 && rb(s, 15) == 52) ? 4 : 0)));

fn is_info_id(s:ints, off:int) -> int =
  (rb(s, off) == 73 && rb(s, off + 1) == 78 && rb(s, off + 2) == 70 && rb(s, off + 3) == 79) ? 1 : 0;

fn id_printable(s:ints, off:int) -> int =
  (is_printable(rb(s, off)) == 1 && is_printable(rb(s, off + 1)) == 1 &&
   is_printable(rb(s, off + 2)) == 1 && is_printable(rb(s, off + 3)) == 1) ? 1 : 0;

fn __l_parse_info(s:ints, data_off:int, csz:int) -> ints =
  let seen = r(s, 1006) in
  (seen != 0) ? w(s, 1002, 9) :
  ((csz != 10) ? w(s, 1002, 10) :
  let iw = get_be16(s, data_off) in
  let ih = get_be16(s, data_off + 2) in
  let miv = rb(s, data_off + 4) in
  let mjv = rb(s, data_off + 5) in
  let dpi = get_le16(s, data_off + 6) in
  let gam = rb(s, data_off + 8) in
  let flg = rb(s, data_off + 9) in
  (iw < 1 || iw > 16384) ? w(s, 1002, 11) :
  ((ih < 1 || ih > 16384) ? w(s, 1002, 12) :
  ((miv > 26) ? w(s, 1002, 13) :
  ((dpi < 25 || dpi > 6000) ? w(s, 1002, 14) :
  ((gam < 3 || gam > 50) ? w(s, 1002, 15) :
  w(w(w(w(w(w(w(w(s, 1006, 1), 1007, iw), 1008, ih), 1009, miv), 1010, mjv), 1011, dpi), 1012, gam), 1013, flg))))));

fn __l_chunk_advance(s:ints, pos:int, csz:int) -> ints =
  let blen = r(s, 1000) in
  let odd = csz & 1 in
  let cc = r(s, 1005) in
  let tb = r(s, 1015) in
  let pc = r(s, 1016) in
  let next_pos = pos + 8 + csz + odd in
  (r(s, 1002) != 0) ? s :
  ((odd == 1 && next_pos > blen) ? w(s, 1002, 6) :
  ((odd == 1 && rb(s, pos + 8 + csz) != 0) ? w(s, 1002, 7) :
  w(w(w(w(w(s, 1001, next_pos), 1005, cc + 1), 1015, tb + csz), 1016, pc + odd),
    1014, (next_pos == blen) ? 1 : 0)));

fn __l_chunk_body(s:ints, pos:int, csz:int) -> ints =
  let s1 = (is_info_id(s, pos) == 1) ? __l_parse_info(s, pos + 8, csz) : s in
  __l_chunk_advance(s1, pos, csz);

fn walk_one_chunk(s:ints) -> ints =
  let pos = r(s, 1001) in
  let blen = r(s, 1000) in
  (pos + 8 > blen) ? w(s, 1002, 5) :
  ((id_printable(s, pos) == 0) ? w(s, 1002, 4) :
  let chi = get_be16(s, pos + 4) in
  let clo = get_be16(s, pos + 6) in
  (chi != 0 || pos + 8 + clo > blen) ? w(s, 1002, 5) :
  __l_chunk_body(s, pos, clo));

fn walk_chunk_step(s:ints, i:int, unused:int) -> ints =
  (r(s, 1002) != 0 || r(s, 1014) != 0) ? s :
  ((i >= 32) ? w(s, 1002, 8) : walk_one_chunk(s));

fn __l_djvu_walk(s:ints) -> ints =
  (r(s, 1002) != 0 || r(s, 1001) == r(s, 1000)) ? s :
  iterate(walk_chunk_step, 33, s, 0);

fn parse_djvu(s:ints, buf_len:int) -> ints =
  let s1 = w(clear_state(s), 1000, buf_len) in
  (buf_len < 16 || check_prefix(s1) == 0) ? w(s1, 1002, 1) :
  let fhi = get_be16(s1, 8) in
  let flo = get_be16(s1, 10) in
  (fhi != 0 || flo < 4 || flo != buf_len - 12) ? w(s1, 1002, 2) :
  let ft = match_form_type(s1) in
  (ft == 0) ? w(s1, 1002, 3) :
  __l_djvu_walk(w(w(w(s1, 1003, flo), 1004, ft), 1001, 16));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn put_hdr(s:ints, form_size:int, f0:int, f1:int, f2:int, f3:int) -> ints =
  let s1 = put4(init_region(s), 0, 65, 84, 38, 84) in // "AT&T"
  let s2 = put4(s1, 4, 70, 79, 82, 77) in            // "FORM"
  let s3 = put_be32(s2, 8, form_size) in
  put4(s3, 12, f0, f1, f2, f3);

fn put_info_chunk(s:ints, off:int, iw:int, ih:int, miv:int, mjv:int, dpi:int, gam:int, flg:int) -> ints =
  let s1 = put_be32(put4(s, off, 73, 78, 70, 79), off + 4, 10) in // "INFO", size=10
  let s2 = put_be16(put_be16(s1, off + 8, iw), off + 10, ih) in
  let s3 = w(w(s2, off + 12, miv), off + 13, mjv) in
  let s4 = put_le16(s3, off + 14, dpi) in
  w(w(s4, off + 16, gam), off + 17, flg);

// Valid DJVU: 16B header + 18B INFO + 12B Sjbz (4B data) = 46B (form_size=34)
fn fix_djvu_ok(s:ints) -> ints =
  let s1 = put_hdr(s, 34, 68, 74, 86, 85) in
  let s2 = put_info_chunk(s1, 16, 800, 600, 24, 0, 300, 22, 1) in
  put_be32(put4(s2, 34, 83, 106, 98, 122), 38, 4); // "Sjbz", size=4, data=0

// Valid INFO-only DJVU: 16B header + 18B INFO = 34B (form_size=22)
fn fix_info_only(s:ints, iw:int, ih:int, miv:int, dpi:int, gam:int) -> ints =
  put_info_chunk(put_hdr(s, 22, 68, 74, 86, 85), 16, iw, ih, miv, 0, dpi, gam, 0);

// Valid odd chunk: 16B header + 8B "TXTz" + 3B data + 1B pad = 28B (form_size=16)
fn fix_odd_pad(s:ints, pad_b:int) -> ints =
  let s1 = put_be32(put4(put_hdr(s, 16, 68, 74, 86, 85), 16, 84, 88, 84, 122), 20, 3) in
  w(s1, 27, pad_b);

// Build N empty 8-byte chunks ("DUMY", size=0)
fn dumy_step(s:ints, i:int, n:int) -> ints =
  (i >= n) ? s : put_be32(put4(s, 16 + i * 8, 68, 85, 77, 89), 20 + i * 8, 0);

fn fix_n_chunks(s:ints, n:int) -> ints =
  iterate(dumy_step, 33, put_hdr(s, 4 + n * 8, 68, 74, 86, 85), n);

// Duplicate INFO: 16B header + 18B INFO + 18B INFO = 52B (form_size=40)
fn fix_dup_info(s:ints) -> ints =
  let s1 = put_info_chunk(put_hdr(s, 40, 68, 74, 86, 85), 16, 100, 100, 24, 0, 300, 22, 0) in
  put_info_chunk(s1, 34, 100, 100, 24, 0, 300, 22, 0);

// ---------------------------------------------------------------------------
// Checks 1..42 -> s[7944..7985]
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;

fn __l_c1_8(s:ints) -> ints =
  rec(rec(rec(rec(rec(rec(rec(rec(s,
    1, eq(r(s, 1002), 0)),
    2, eq(r(s, 1004), 1)),
    3, eq(r(s, 1003), 34)),
    4, eq(r(s, 1005), 2)),
    5, eq(r(s, 1007), 800)),
    6, eq(r(s, 1008), 600)),
    7, eq(r(s, 1011), 300)),
    8, eq(r(s, 1012), 22));
fn run_c1_8(s:ints) -> ints = __l_c1_8(parse_djvu(fix_djvu_ok(s), 46));

fn __l_c9(s:ints) -> ints = rec(s, 9, (r(s, 1002) == 0 && r(s, 1004) == 2) ? 1 : 0);
fn run_c9(s:ints) -> ints = __l_c9(parse_djvu(put_hdr(s, 4, 68, 74, 86, 77), 16)); // DJVM

fn __l_c10(s:ints) -> ints = rec(s, 10, (r(s, 1002) == 0 && r(s, 1004) == 3) ? 1 : 0);
fn run_c10(s:ints) -> ints = __l_c10(parse_djvu(put_hdr(s, 4, 80, 77, 52, 52), 16)); // PM44

fn __l_c11(s:ints) -> ints = rec(s, 11, (r(s, 1002) == 0 && r(s, 1004) == 4) ? 1 : 0);
fn run_c11(s:ints) -> ints = __l_c11(parse_djvu(put_hdr(s, 4, 66, 77, 52, 52), 16)); // BM44

fn __l_c12_13(s:ints) -> ints =
  rec(rec(s, 12, eq(r(s, 1002), 0)), 13, eq(r(s, 1016), 1));
fn run_c12_13(s:ints) -> ints = __l_c12_13(parse_djvu(fix_odd_pad(s, 0), 28));

fn __l_c14_15(s:ints) -> ints =
  rec(rec(s, 14, eq(r(s, 1002), 0)), 15, eq(r(s, 1005), 32));
fn run_c14_15(s:ints) -> ints = __l_c14_15(parse_djvu(fix_n_chunks(s, 32), 16 + 32 * 8));

fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 1002), 0));
fn run_c16(s:ints) -> ints = __l_c16(parse_djvu(fix_info_only(s, 1, 1, 0, 25, 3), 34));

fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 1002), 0));
fn run_c17(s:ints) -> ints = __l_c17(parse_djvu(fix_info_only(s, 16384, 16384, 26, 6000, 50), 34));

// Negative guards 18..42
fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 1002), 1));
fn run_c18(s:ints) -> ints = __l_c18(parse_djvu(fix_djvu_ok(s), 12)); // truncated < 16

fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 1002), 1));
fn run_c19(s:ints) -> ints = __l_c19(parse_djvu(w(fix_djvu_ok(s), 0, 88), 46)); // bad prefix byte 0

fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 1002), 1));
fn run_c20(s:ints) -> ints = __l_c20(parse_djvu(w(fix_djvu_ok(s), 7, 88), 46)); // bad FORM byte

fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 1002), 2));
fn run_c21(s:ints) -> ints = __l_c21(parse_djvu(put_hdr(s, 3, 68, 74, 86, 85), 16)); // form_size < 4

fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 1002), 2));
fn run_c22(s:ints) -> ints = __l_c22(parse_djvu(fix_djvu_ok(s), 48)); // trailing garbage

fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 1002), 2));
fn run_c23(s:ints) -> ints = __l_c23(parse_djvu(put_be32_hl(fix_djvu_ok(s), 8, 32768, 34), 46)); // bit-31

fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 1002), 3));
fn run_c24(s:ints) -> ints = __l_c24(parse_djvu(put_hdr(s, 4, 87, 65, 86, 69), 16)); // "WAVE"

fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 1002), 3));
fn run_c25(s:ints) -> ints = __l_c25(parse_djvu(put_hdr(s, 4, 88, 88, 88, 88), 16)); // "XXXX"

fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 1002), 4));
fn run_c26(s:ints) -> ints = __l_c26(parse_djvu(w(fix_djvu_ok(s), 16, 1), 46)); // ctrl chunk id

fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 1002), 4));
fn run_c27(s:ints) -> ints = __l_c27(parse_djvu(w(fix_djvu_ok(s), 19, 127), 46)); // DEL chunk id

fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1002), 5));
fn run_c28(s:ints) -> ints = __l_c28(parse_djvu(put_hdr(s, 8, 68, 74, 86, 85), 20)); // partial chunk hdr

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1002), 5));
fn run_c29(s:ints) -> ints = __l_c29(parse_djvu(put_be32(fix_djvu_ok(s), 38, 12), 46)); // csz past buf_len

fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1002), 5));
fn run_c30(s:ints) -> ints = __l_c30(parse_djvu(put_be32_hl(fix_djvu_ok(s), 38, 32768, 4), 46)); // csz bit-31

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1002), 6));
fn run_c31(s:ints) -> ints = __l_c31(parse_djvu(put_be32(put4(put_hdr(s, 15, 68, 74, 86, 85), 16, 84, 88, 84, 122), 20, 3), 27)); // odd unpadded

fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1002), 7));
fn run_c32(s:ints) -> ints = __l_c32(parse_djvu(fix_odd_pad(s, 1), 28)); // non-zero pad

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1002), 8));
fn run_c33(s:ints) -> ints = __l_c33(parse_djvu(fix_n_chunks(s, 33), 16 + 33 * 8)); // > 32 chunks

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1002), 9));
fn run_c34(s:ints) -> ints = __l_c34(parse_djvu(fix_dup_info(s), 52)); // duplicate INFO

fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1002), 10));
fn run_c35(s:ints) -> ints = __l_c35(parse_djvu(put_be32(fix_info_only(s, 100, 100, 24, 300, 22), 20, 8), 34)); // INFO size!=10

fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1002), 11));
fn run_c36(s:ints) -> ints = __l_c36(parse_djvu(fix_info_only(s, 0, 100, 24, 300, 22), 34)); // width=0

fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1002), 11));
fn run_c37(s:ints) -> ints = __l_c37(parse_djvu(fix_info_only(s, 16385, 100, 24, 300, 22), 34)); // width bomb

fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1002), 12));
fn run_c38(s:ints) -> ints = __l_c38(parse_djvu(fix_info_only(s, 100, 16385, 24, 300, 22), 34)); // height bomb

fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1002), 13));
fn run_c39(s:ints) -> ints = __l_c39(parse_djvu(fix_info_only(s, 100, 100, 27, 300, 22), 34)); // minor_ver=27

fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1002), 14));
fn run_c40(s:ints) -> ints = __l_c40(parse_djvu(fix_info_only(s, 100, 100, 24, 24, 22), 34)); // dpi=24

fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1002), 14));
fn run_c41(s:ints) -> ints = __l_c41(parse_djvu(fix_info_only(s, 100, 100, 24, 6001, 22), 34)); // dpi=6001

fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1002), 15));
fn run_c42(s:ints) -> ints = __l_c42(parse_djvu(fix_info_only(s, 100, 100, 24, 300, 51), 34)); // gamma=51

// Summary writer
fn sum_checks_step(s:ints, i:int, unused:int) -> ints =
  let ok = r(s, 7944 + i) in
  let cur = r(s, 1028) in
  (ok == 1) ? w(s, 1028, cur + 1) : w(s, 1029, i + 1);

fn __l_emit_summary(s:ints) -> ints =
  let passed = r(s, 1028) in
  let last_fail = r(s, 1029) in
  let overall = (passed == 42) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s,
    7936, overall),
    7937, passed),
    7938, 42),
    7939, last_fail),
    7940, overall),
    7941, overall),
    7942, 1),
    7943, 1145722453); // "DJVU"

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 1028, 0), 1029, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c19(run_c18(run_c17(run_c16(run_c14_15(run_c12_13(run_c11(run_c10(run_c9(run_c1_8(s))))))))));
fn run_p2(s:ints) -> ints =
  run_c30(run_c29(run_c28(run_c27(run_c26(run_c25(run_c24(run_c23(run_c22(run_c21(run_c20(s)))))))))));
fn run_p3(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(run_c33(run_c32(run_c31(s))))))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
