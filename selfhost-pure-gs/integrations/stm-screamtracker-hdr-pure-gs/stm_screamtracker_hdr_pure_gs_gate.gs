// Pure-GS zero-libc Scream Tracker 2 (.stm) header & 31-instrument verifier.
// Subsystem: selfhost-pure-gs/integrations/stm-screamtracker-hdr-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..2047]    : input byte buffer (1 byte per i32 word, & 255)
//   s[4000..4031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=559113074)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 1280, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 32, s, 4000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

fn get_le16(s:ints, off:int) -> int = rb(s, off) + rb(s, off + 1) * 256;
fn put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v / 256) & 255);

fn put8(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  w(w(w(w(w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3),
    off + 4, c4), off + 5, c5), off + 6, c6), off + 7, c7);

// ---------------------------------------------------------------------------
// Header, instrument table & order table validators
// ---------------------------------------------------------------------------
fn check_tracker_id(s:ints) -> int =
  (rb(s, 20) == 33 && rb(s, 21) == 83 && rb(s, 22) == 99 && rb(s, 23) == 114 &&
   rb(s, 24) == 101 && rb(s, 25) == 97 && rb(s, 26) == 109 && rb(s, 27) == 33) ? 1 : 0;

fn check_title_step(s:ints, i:int, unused:int) -> ints =
  let c = rb(s, i) in
  (r(s, 4002) != 0) ? s :
  ((c == 0 || (c >= 32 && c <= 126)) ? s : w(s, 4002, 2));

fn check_inst_step(s:ints, i:int, unused:int) -> ints =
  let base = 48 + i * 32 in
  let slen = get_le16(s, base + 15) in
  let lbeg = get_le16(s, base + 17) in
  let lloop = get_le16(s, base + 19) in
  let vol = rb(s, base + 21) in
  let c2 = get_le16(s, base + 23) in
  let ic = r(s, 4006) in
  (r(s, 4002) != 0) ? s :
  ((vol > 64) ? w(s, 4002, 10) :
  ((lloop > 0 && lbeg > lloop) ? w(s, 4002, 11) :
  ((c2 != 0 && c2 < 1000) ? w(s, 4002, 12) :
  w(s, 4006, (slen > 0) ? ic + 1 : ic))));

fn check_order_step(s:ints, i:int, unused:int) -> ints =
  let v = rb(s, 1040 + i) in
  let np = r(s, 4004) in
  (r(s, 4002) != 0) ? s :
  ((v == 99 || v == 255 || v < np) ? s : w(s, 4002, 13));

fn __l_check_orders(s:ints) -> ints =
  (r(s, 4002) != 0) ? s :
  iterate(check_order_step, 128, s, 0);

fn __l_check_insts(s:ints) -> ints =
  __l_check_orders(iterate(check_inst_step, 31, s, 0));

fn __l_check_hdr_fields(s:ints) -> ints =
  let eofm = rb(s, 28) in
  let mtype = rb(s, 29) in
  let vmaj = rb(s, 30) in
  let vmin = rb(s, 31) in
  let tempo = rb(s, 32) in
  let np = rb(s, 33) in
  let gvol = rb(s, 34) in
  (r(s, 4002) != 0) ? s :
  ((check_tracker_id(s) == 0) ? w(s, 4002, 3) :
  ((eofm != 26) ? w(s, 4002, 4) :
  ((mtype != 2) ? w(s, 4002, 5) :
  ((vmaj != 2 || vmin > 21) ? w(s, 4002, 6) :
  ((tempo < 1) ? w(s, 4002, 7) :
  ((np > 64) ? w(s, 4002, 8) :
  ((gvol > 64) ? w(s, 4002, 9) :
  __l_check_insts(w(w(w(w(s, 4003, tempo), 4004, np), 4005, gvol), 4007, vmin)))))))));

fn __l_check_title(s:ints) -> ints =
  __l_check_hdr_fields(iterate(check_title_step, 20, s, 0));

fn parse_stm(s:ints, buf_len:int) -> ints =
  let s1 = w(clear_state(s), 4000, buf_len) in
  (buf_len < 1168) ? w(s1, 4002, 1) :
  __l_check_title(s1);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn fill_order_step(s:ints, i:int, val:int) -> ints = w(s, 1040 + i, val);

fn set_inst(s:ints, idx:int, slen:int, lbeg:int, lloop:int, vol:int, c2:int) -> ints =
  let base = 48 + idx * 32 in
  let s1 = put_le16(put_le16(put_le16(s, base + 15, slen), base + 17, lbeg), base + 19, lloop) in
  put_le16(w(s1, base + 21, vol), base + 23, c2);

fn fix_stm_ok(s:ints) -> ints =
  let s1 = put8(init_region(s), 20, 33, 83, 99, 114, 101, 97, 109, 33) in // "!Scream!"
  let s2 = w(w(w(w(w(w(w(s1, 28, 26), 29, 2), 30, 2), 31, 21), 32, 96), 33, 4), 34, 64) in
  let s3 = w(w(w(s2, 0, 84), 1, 101), 2, 115) in // "Tes"
  let s4 = set_inst(s3, 0, 1000, 100, 500, 64, 8363) in
  let s5 = set_inst(s4, 1, 200, 0, 0, 32, 16726) in
  let s6 = iterate(fill_order_step, 128, s5, 99) in
  w(w(w(w(s6, 1040, 0), 1041, 1), 1042, 2), 1043, 3);

fn fix_stm_min(s:ints) -> ints =
  let s1 = put8(init_region(s), 20, 33, 83, 99, 114, 101, 97, 109, 33) in
  let s2 = w(w(w(w(w(w(w(s1, 28, 26), 29, 2), 30, 2), 31, 0), 32, 1), 33, 0), 34, 0) in
  iterate(fill_order_step, 128, s2, 255);

// ---------------------------------------------------------------------------
// Checks 1..42 -> s[7944..7985]
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;

fn __l_c1_7(s:ints) -> ints =
  rec(rec(rec(rec(rec(rec(rec(s,
    1, eq(r(s, 4002), 0)),
    2, eq(r(s, 4003), 96)),
    3, eq(r(s, 4004), 4)),
    4, eq(r(s, 4005), 64)),
    5, eq(r(s, 4006), 2)),
    6, eq(r(s, 4007), 21)),
    7, eq(r(s, 4000), 1168));
fn run_c1_7(s:ints) -> ints = __l_c1_7(parse_stm(fix_stm_ok(s), 1168));

fn __l_c8(s:ints) -> ints = rec(s, 8, (r(s, 4002) == 0 && r(s, 4006) == 0) ? 1 : 0);
fn run_c8(s:ints) -> ints = __l_c8(parse_stm(fix_stm_min(s), 1168));

fn __l_c9(s:ints) -> ints = rec(s, 9, eq(r(s, 4002), 0));
fn run_c9(s:ints) -> ints = __l_c9(parse_stm(fix_stm_ok(s), 2048)); // extra sample data

fn __l_c10(s:ints) -> ints = rec(s, 10, eq(r(s, 4002), 0));
fn run_c10(s:ints) -> ints = __l_c10(parse_stm(w(fix_stm_ok(s), 33, 64), 1168)); // numpat=64

fn __l_c11(s:ints) -> ints = rec(s, 11, eq(r(s, 4002), 0));
fn run_c11(s:ints) -> ints = __l_c11(parse_stm(set_inst(fix_stm_ok(s), 30, 50, 50, 50, 64, 1000), 1168)); // inst[30] boundary

fn __l_c12(s:ints) -> ints = rec(s, 12, eq(r(s, 4002), 0));
fn run_c12(s:ints) -> ints = __l_c12(parse_stm(w(fix_stm_ok(s), 1167, 255), 1168)); // sentinel 255 at end

// Negative guards 13..42
fn __l_c13(s:ints) -> ints = rec(s, 13, eq(r(s, 4002), 1));
fn run_c13(s:ints) -> ints = __l_c13(parse_stm(fix_stm_ok(s), 0));

fn __l_c14(s:ints) -> ints = rec(s, 14, eq(r(s, 4002), 1));
fn run_c14(s:ints) -> ints = __l_c14(parse_stm(fix_stm_ok(s), 1167));

fn __l_c15(s:ints) -> ints = rec(s, 15, eq(r(s, 4002), 1));
fn run_c15(s:ints) -> ints = __l_c15(parse_stm(fix_stm_ok(s), 48));

fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 4002), 2));
fn run_c16(s:ints) -> ints = __l_c16(parse_stm(w(fix_stm_ok(s), 0, 1), 1168)); // ctrl title start

fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 4002), 2));
fn run_c17(s:ints) -> ints = __l_c17(parse_stm(w(fix_stm_ok(s), 19, 127), 1168)); // DEL title end

fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 4002), 2));
fn run_c18(s:ints) -> ints = __l_c18(parse_stm(w(fix_stm_ok(s), 10, 200), 1168)); // high byte title

fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 4002), 3));
fn run_c19(s:ints) -> ints = __l_c19(parse_stm(w(fix_stm_ok(s), 20, 88), 1168)); // bad id byte 0

fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 4002), 3));
fn run_c20(s:ints) -> ints = __l_c20(parse_stm(w(fix_stm_ok(s), 27, 63), 1168)); // bad id byte 7

fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 4002), 3));
fn run_c21(s:ints) -> ints = __l_c21(parse_stm(w(fix_stm_ok(s), 24, 65), 1168)); // bad id mid

fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 4002), 4));
fn run_c22(s:ints) -> ints = __l_c22(parse_stm(w(fix_stm_ok(s), 28, 0), 1168)); // bad EOF marker

fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 4002), 4));
fn run_c23(s:ints) -> ints = __l_c23(parse_stm(w(fix_stm_ok(s), 28, 27), 1168)); // bad EOF marker 0x1B

fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 4002), 5));
fn run_c24(s:ints) -> ints = __l_c24(parse_stm(w(fix_stm_ok(s), 29, 1), 1168)); // type=1 (song, not module)

fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 4002), 5));
fn run_c25(s:ints) -> ints = __l_c25(parse_stm(w(fix_stm_ok(s), 29, 0), 1168)); // type=0

fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 4002), 6));
fn run_c26(s:ints) -> ints = __l_c26(parse_stm(w(fix_stm_ok(s), 30, 1), 1168)); // ver_major=1

fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 4002), 6));
fn run_c27(s:ints) -> ints = __l_c27(parse_stm(w(fix_stm_ok(s), 30, 3), 1168)); // ver_major=3

fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 4002), 6));
fn run_c28(s:ints) -> ints = __l_c28(parse_stm(w(fix_stm_ok(s), 31, 22), 1168)); // ver_minor=22

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 4002), 7));
fn run_c29(s:ints) -> ints = __l_c29(parse_stm(w(fix_stm_ok(s), 32, 0), 1168)); // inittempo=0

fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 4002), 8));
fn run_c30(s:ints) -> ints = __l_c30(parse_stm(w(fix_stm_ok(s), 33, 65), 1168)); // numpat=65

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 4002), 8));
fn run_c31(s:ints) -> ints = __l_c31(parse_stm(w(fix_stm_ok(s), 33, 255), 1168)); // numpat=255

fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 4002), 9));
fn run_c32(s:ints) -> ints = __l_c32(parse_stm(w(fix_stm_ok(s), 34, 65), 1168)); // global_vol=65

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 4002), 9));
fn run_c33(s:ints) -> ints = __l_c33(parse_stm(w(fix_stm_ok(s), 34, 255), 1168)); // global_vol=255

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 4002), 10));
fn run_c34(s:ints) -> ints = __l_c34(parse_stm(set_inst(fix_stm_ok(s), 0, 100, 0, 0, 65, 8363), 1168)); // inst[0] vol=65

fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 4002), 10));
fn run_c35(s:ints) -> ints = __l_c35(parse_stm(set_inst(fix_stm_ok(s), 30, 100, 0, 0, 255, 8363), 1168)); // inst[30] vol=255

fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 4002), 11));
fn run_c36(s:ints) -> ints = __l_c36(parse_stm(set_inst(fix_stm_ok(s), 0, 100, 501, 500, 64, 8363), 1168)); // lbeg > lloop

fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 4002), 11));
fn run_c37(s:ints) -> ints = __l_c37(parse_stm(set_inst(fix_stm_ok(s), 15, 100, 10, 1, 32, 8363), 1168)); // inst[15] lbeg > lloop

fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 4002), 12));
fn run_c38(s:ints) -> ints = __l_c38(parse_stm(set_inst(fix_stm_ok(s), 0, 100, 0, 0, 64, 500), 1168)); // c2spd=500

fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 4002), 12));
fn run_c39(s:ints) -> ints = __l_c39(parse_stm(set_inst(fix_stm_ok(s), 30, 100, 0, 0, 64, 1), 1168)); // c2spd=1

fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 4002), 13));
fn run_c40(s:ints) -> ints = __l_c40(parse_stm(w(fix_stm_ok(s), 1040, 4), 1168)); // order[0]=numpat

fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 4002), 13));
fn run_c41(s:ints) -> ints = __l_c41(parse_stm(w(fix_stm_ok(s), 1167, 100), 1168)); // order[127]=100

fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 4002), 13));
fn run_c42(s:ints) -> ints = __l_c42(parse_stm(w(fix_stm_min(s), 1040, 0), 1168)); // numpat=0, order=0

// Summary writer
fn sum_checks_step(s:ints, i:int, unused:int) -> ints =
  let ok = r(s, 7944 + i) in
  let cur = r(s, 4028) in
  (ok == 1) ? w(s, 4028, cur + 1) : w(s, 4029, i + 1);

fn __l_emit_summary(s:ints) -> ints =
  let passed = r(s, 4028) in
  let last_fail = r(s, 4029) in
  let overall = (passed == 42) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s,
    7936, overall),
    7937, passed),
    7938, 42),
    7939, last_fail),
    7940, overall),
    7941, overall),
    7942, 1),
    7943, 559113074); // "!Scr"

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 4028, 0), 4029, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c18(run_c17(run_c16(run_c15(run_c14(run_c13(run_c12(run_c11(run_c10(run_c9(run_c8(run_c1_7(s))))))))))));
fn run_p2(s:ints) -> ints =
  run_c30(run_c29(run_c28(run_c27(run_c26(run_c25(run_c24(run_c23(run_c22(run_c21(run_c20(run_c19(s))))))))))));
fn run_p3(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(run_c33(run_c32(run_c31(s))))))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
