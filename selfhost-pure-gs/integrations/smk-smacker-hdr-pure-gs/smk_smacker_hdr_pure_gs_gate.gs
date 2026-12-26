// Pure-GS zero-libc RAD Game Tools Smacker video header parser & security verifier.
// Subsystem: selfhost-pure-gs/integrations/smk-smacker-hdr-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1397574450)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 512, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 32, s, 1000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

fn get_le16(s:ints, off:int) -> int = rb(s, off) + rb(s, off + 1) * 256;
fn get_le24(s:ints, off:int) -> int = rb(s, off) + rb(s, off + 1) * 256 + rb(s, off + 2) * 65536;

fn put_le32_hl(s:ints, off:int, hi:int, lo:int) -> ints =
  w(w(w(w(s, off, lo & 255), off + 1, (lo / 256) & 255), off + 2, hi & 255), off + 3, (hi / 256) & 255);
fn put_le32(s:ints, off:int, v:int) -> ints = put_le32_hl(s, off, 0, v);

fn put_le24(s:ints, off:int, v:int) -> ints =
  w(w(w(s, off, v & 255), off + 1, (v / 256) & 255), off + 2, (v / 65536) & 255);

fn put4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

// ---------------------------------------------------------------------------
// Header field validators
// ---------------------------------------------------------------------------
// Returns 2 for "SMK2", 4 for "SMK4", 0 otherwise.
fn match_magic(s:ints) -> int =
  (rb(s, 0) == 83 && rb(s, 1) == 77 && rb(s, 2) == 75 && rb(s, 3) == 50) ? 2 :
  ((rb(s, 0) == 83 && rb(s, 1) == 77 && rb(s, 2) == 75 && rb(s, 3) == 52) ? 4 : 0);

fn check_audio_size_step(s:ints, i:int, unused:int) -> ints =
  let off = 24 + i * 4 in
  let ahi = get_le16(s, off + 2) in
  (r(s, 1002) != 0) ? s :
  ((ahi >= 16) ? w(s, 1002, 8) : s);

fn check_audio_rate_step(s:ints, i:int, unused:int) -> ints =
  let off = 72 + i * 4 in
  let b3 = rb(s, off + 3) in
  let rate = get_le24(s, off) in
  let ac = r(s, 1011) in
  (r(s, 1002) != 0) ? s :
  ((b3 >= 128) ? w(s, 1002, 11) :
  ((rate == 0) ? s :
  ((rate < 4000 || rate > 192000) ? w(s, 1002, 11) :
  w(s, 1011, ac + 1))));

fn check_table_sz_ok(s:ints, off:int) -> int =
  (get_le16(s, off + 2) < 256) ? 1 : 0;

fn __l_check_tables(s:ints) -> ints =
  let blen = r(s, 1000) in
  let frames = r(s, 1006) in
  let tsz = r(s, 1009) in
  let dhi = get_le16(s, 102) in
  let dlo = get_le16(s, 100) in
  (r(s, 1002) != 0) ? s :
  ((check_table_sz_ok(s, 56) == 0 || check_table_sz_ok(s, 60) == 0 ||
    check_table_sz_ok(s, 64) == 0 || check_table_sz_ok(s, 68) == 0) ? w(s, 1002, 10) :
  ((dhi != 0 || dlo != 0) ? w(s, 1002, 12) :
  ((frames > 65536 || tsz < 1) ? w(s, 1002, 13) :
  let need = 104 + frames * 5 + tsz in
  (need > blen) ? w(s, 1002, 13) : s)));

fn __l_check_audio_rates(s:ints) -> ints =
  (r(s, 1002) != 0) ? s :
  __l_check_tables(iterate(check_audio_rate_step, 7, s, 0));

fn __l_check_trees(s:ints) -> ints =
  let thi = get_le16(s, 54) in
  let tlo = get_le16(s, 52) in
  (r(s, 1002) != 0) ? s :
  ((thi != 0 || tlo < 1) ? w(s, 1002, 9) :
  __l_check_audio_rates(w(s, 1009, tlo)));

fn __l_check_audio_sizes(s:ints) -> ints =
  (r(s, 1002) != 0) ? s :
  __l_check_trees(iterate(check_audio_size_step, 7, s, 0));

fn __l_check_rate_flags(s:ints) -> ints =
  let rhi = get_le16(s, 18) in
  let rlo = get_le16(s, 16) in
  let fhi = get_le16(s, 22) in
  let flo = get_le16(s, 20) in
  (rhi >= 16 || (rhi == 0 && rlo == 0)) ? w(s, 1002, 6) :
  ((fhi != 0 || (flo & 7) != flo) ? w(s, 1002, 7) :
  __l_check_audio_sizes(w(w(s, 1007, rlo), 1008, flo)));

fn __l_check_dims_frames(s:ints) -> ints =
  let whi = get_le16(s, 6) in
  let wlo = get_le16(s, 4) in
  let hhi = get_le16(s, 10) in
  let hlo = get_le16(s, 8) in
  let fhi = get_le16(s, 14) in
  let flo = get_le16(s, 12) in
  let frames = (fhi == 1 && flo == 0) ? 65536 : flo in
  (whi != 0 || wlo < 1 || wlo > 4096) ? w(s, 1002, 3) :
  ((hhi != 0 || hlo < 1 || hlo > 4096) ? w(s, 1002, 4) :
  (((fhi == 0 && flo >= 1) || (fhi == 1 && flo == 0)) ?
    __l_check_rate_flags(w(w(w(s, 1004, wlo), 1005, hlo), 1006, frames)) :
    w(s, 1002, 5)));

fn parse_smk(s:ints, buf_len:int) -> ints =
  let s1 = w(clear_state(s), 1000, buf_len) in
  (buf_len < 104) ? w(s1, 1002, 1) :
  let ver = match_magic(s1) in
  (ver == 0) ? w(s1, 1002, 2) :
  __l_check_dims_frames(w(s1, 1003, ver));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
// Valid 104B header + 2*5=10B frame tables + 16B trees = 130B
fn fix_smk_ok(s:ints, ver_byte:int) -> ints =
  let s1 = put4(init_region(s), 0, 83, 77, 75, ver_byte) in // "SMK2"/"SMK4"
  let s2 = put_le32(put_le32(put_le32(s1, 4, 320), 8, 240), 12, 2) in
  let s3 = put_le32(put_le32(s2, 16, 66), 20, 1) in // frame_rate=66, flags=ring
  let s4 = put_le32(s3, 24, 256) in                 // audio_size[0]=256
  let s5 = put_le32(s4, 52, 16) in                  // trees_size=16
  let s6 = put_le32(put_le32(put_le32(put_le32(s5, 56, 64), 60, 128), 64, 512), 68, 32) in
  put_le24(s6, 72, 22050);                          // audio_rate[0]=22050

fn fix_smk_min(s:ints) -> ints =
  let s1 = put4(init_region(s), 0, 83, 77, 75, 50) in
  let s2 = put_le32(put_le32(put_le32(s1, 4, 1), 8, 1), 12, 1) in
  let s3 = put_le32(put_le32(s2, 16, 1), 20, 0) in
  put_le32(s3, 52, 1);

fn fix_smk_max_dims(s:ints) -> ints =
  let s1 = put4(init_region(s), 0, 83, 77, 75, 52) in
  let s2 = put_le32(put_le32(put_le32(s1, 4, 4096), 8, 4096), 12, 1) in
  let s3 = put_le32(put_le32(s2, 16, 100), 20, 7) in
  put_le32(s3, 52, 1);

fn fix_smk_audio_flags(s:ints) -> ints =
  let s1 = fix_smk_ok(s, 50) in
  let s2 = put_le24(s1, 76, 44100) in
  w(s2, 79, 64); // bit 30 set (flag), bit 31 clear

// ---------------------------------------------------------------------------
// Checks 1..42 -> s[7944..7985]
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;

fn __l_c1_8(s:ints) -> ints =
  rec(rec(rec(rec(rec(rec(rec(rec(s,
    1, eq(r(s, 1002), 0)),
    2, eq(r(s, 1003), 2)),
    3, eq(r(s, 1004), 320)),
    4, eq(r(s, 1005), 240)),
    5, eq(r(s, 1006), 2)),
    6, eq(r(s, 1007), 66)),
    7, eq(r(s, 1008), 1)),
    8, eq(r(s, 1009), 16));
fn run_c1_8(s:ints) -> ints = __l_c1_8(parse_smk(fix_smk_ok(s, 50), 130));

fn __l_c9(s:ints) -> ints = rec(s, 9, eq(r(s, 1011), 1));
fn run_c9(s:ints) -> ints = __l_c9(parse_smk(fix_smk_ok(s, 50), 130));

fn __l_c10_11(s:ints) -> ints =
  rec(rec(s, 10, eq(r(s, 1002), 0)), 11, eq(r(s, 1003), 4));
fn run_c10_11(s:ints) -> ints = __l_c10_11(parse_smk(fix_smk_ok(s, 52), 130)); // SMK4

fn __l_c12(s:ints) -> ints = rec(s, 12, eq(r(s, 1002), 0));
fn run_c12(s:ints) -> ints = __l_c12(parse_smk(fix_smk_min(s), 110)); // 104+5+1=110

fn __l_c13(s:ints) -> ints = rec(s, 13, eq(r(s, 1002), 0));
fn run_c13(s:ints) -> ints = __l_c13(parse_smk(fix_smk_max_dims(s), 110)); // 4096x4096, flags=7

fn __l_c14(s:ints) -> ints = rec(s, 14, (r(s, 1002) == 0 && r(s, 1011) == 2) ? 1 : 0);
fn run_c14(s:ints) -> ints = __l_c14(parse_smk(fix_smk_audio_flags(s), 130));

// Negative guards 15..42
fn __l_c15(s:ints) -> ints = rec(s, 15, eq(r(s, 1002), 1));
fn run_c15(s:ints) -> ints = __l_c15(parse_smk(fix_smk_ok(s, 50), 103)); // truncated < 104

fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 1002), 1));
fn run_c16(s:ints) -> ints = __l_c16(parse_smk(fix_smk_ok(s, 50), 0)); // empty

fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 1002), 2));
fn run_c17(s:ints) -> ints = __l_c17(parse_smk(w(fix_smk_ok(s, 50), 3, 51), 130)); // "SMK3"

fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 1002), 2));
fn run_c18(s:ints) -> ints = __l_c18(parse_smk(w(fix_smk_ok(s, 50), 0, 88), 130)); // "XMK2"

fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 1002), 3));
fn run_c19(s:ints) -> ints = __l_c19(parse_smk(put_le32(fix_smk_ok(s, 50), 4, 0), 130)); // width=0

fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 1002), 3));
fn run_c20(s:ints) -> ints = __l_c20(parse_smk(put_le32(fix_smk_ok(s, 50), 4, 4097), 130)); // width>4096

fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 1002), 3));
fn run_c21(s:ints) -> ints = __l_c21(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 4, 32768, 320), 130)); // width bit-31

fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 1002), 4));
fn run_c22(s:ints) -> ints = __l_c22(parse_smk(put_le32(fix_smk_ok(s, 50), 8, 0), 130)); // height=0

fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 1002), 4));
fn run_c23(s:ints) -> ints = __l_c23(parse_smk(put_le32(fix_smk_ok(s, 50), 8, 4097), 130)); // height>4096

fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 1002), 5));
fn run_c24(s:ints) -> ints = __l_c24(parse_smk(put_le32(fix_smk_ok(s, 50), 12, 0), 130)); // frames=0

fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 1002), 5));
fn run_c25(s:ints) -> ints = __l_c25(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 12, 1, 1), 130)); // frames=65537

fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 1002), 5));
fn run_c26(s:ints) -> ints = __l_c26(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 12, 32768, 2), 130)); // frames bit-31

fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 1002), 6));
fn run_c27(s:ints) -> ints = __l_c27(parse_smk(put_le32(fix_smk_ok(s, 50), 16, 0), 130)); // frame_rate=0

fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1002), 6));
fn run_c28(s:ints) -> ints = __l_c28(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 16, 32768, 66), 130)); // frame_rate bit-31

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1002), 7));
fn run_c29(s:ints) -> ints = __l_c29(parse_smk(put_le32(fix_smk_ok(s, 50), 20, 8), 130)); // flags reserved bit 3

fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1002), 7));
fn run_c30(s:ints) -> ints = __l_c30(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 20, 1, 0), 130)); // flags high bit

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1002), 8));
fn run_c31(s:ints) -> ints = __l_c31(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 24, 16, 0), 130)); // audio_size[0] overflow

fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1002), 8));
fn run_c32(s:ints) -> ints = __l_c32(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 48, 32768, 0), 130)); // audio_size[6] bit-31

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1002), 9));
fn run_c33(s:ints) -> ints = __l_c33(parse_smk(put_le32(fix_smk_ok(s, 50), 52, 0), 130)); // trees_size=0

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1002), 9));
fn run_c34(s:ints) -> ints = __l_c34(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 52, 32768, 16), 130)); // trees_size bit-31

fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1002), 10));
fn run_c35(s:ints) -> ints = __l_c35(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 56, 256, 0), 130)); // mmap_size bomb

fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1002), 10));
fn run_c36(s:ints) -> ints = __l_c36(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 68, 32768, 0), 130)); // type_size bit-31

fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1002), 11));
fn run_c37(s:ints) -> ints = __l_c37(parse_smk(w(fix_smk_ok(s, 50), 75, 128), 130)); // audio_rate[0] bit-31

fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1002), 11));
fn run_c38(s:ints) -> ints = __l_c38(parse_smk(put_le24(fix_smk_ok(s, 50), 72, 1000), 130)); // audio_rate < 4000

fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1002), 11));
fn run_c39(s:ints) -> ints = __l_c39(parse_smk(put_le24(fix_smk_ok(s, 50), 72, 200000), 130)); // audio_rate > 192000

fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1002), 12));
fn run_c40(s:ints) -> ints = __l_c40(parse_smk(put_le32(fix_smk_ok(s, 50), 100, 1), 130)); // non-zero dummy

fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1002), 13));
fn run_c41(s:ints) -> ints = __l_c41(parse_smk(fix_smk_ok(s, 50), 129)); // 104+10+16=130 > 129

fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1002), 13));
fn run_c42(s:ints) -> ints = __l_c42(parse_smk(put_le32_hl(fix_smk_ok(s, 50), 12, 1, 0), 130)); // frames=65536 > buf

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
    7943, 1397574450); // "SMK2"

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 1028, 0), 1029, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c19(run_c18(run_c17(run_c16(run_c15(run_c14(run_c13(run_c12(run_c10_11(run_c9(run_c1_8(s)))))))))));
fn run_p2(s:ints) -> ints =
  run_c30(run_c29(run_c28(run_c27(run_c26(run_c25(run_c24(run_c23(run_c22(run_c21(run_c20(s)))))))))));
fn run_p3(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(run_c33(run_c32(run_c31(s))))))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
