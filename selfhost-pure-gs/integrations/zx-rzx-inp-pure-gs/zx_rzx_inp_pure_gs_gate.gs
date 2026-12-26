// zx_rzx_inp_pure_gs_gate.gs
// Pure-GS zero-libc ZX Spectrum .rzx input recording "RZX!" 10-byte header
// and tagged block stream validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x525A5821 ("RZX!")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   16..59: per-vector ok flag (1=pass, 0=fail) for idx 0..43
//   88: block walk current offset
//   89: block walk done flag
//   90: block walk error code
//   91: block count parsed
//   92: last validation error code
//   100..355: 256-byte RZX test buffer

// Error codes:
//   0 = OK
//   1 = ERR_TRUNC_HDR (< 10 bytes)
//   2 = ERR_MAGIC (not "RZX!")
//   3 = ERR_MAJOR_VER (!= 0)
//   4 = ERR_MINOR_VER (not in {12, 13})
//   5 = ERR_FLAGS (reserved bits non-zero)
//   6 = ERR_BLK_TRUNC (remaining < 5 bytes)
//   7 = ERR_BLK_ID (not in {0x10, 0x11, 0x12, 0x30, 0x80})
//   8 = ERR_BLK_LEN_OVERFLOW (bit 31 set, b3 >= 0x80)
//   9 = ERR_BLK_LEN_OOB (pos + block_len > buf_len)
//  10 = ERR_BLK_LEN_SMALL (block_len < 5)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn clear_buf_step(s: ints, i: int, _p: int) -> ints =
    w(s, 100 + i, 0);

fn clear_buf(s: ints) -> ints =
    iterate(clear_buf_step, 256, s, 0);

fn build_hdr(s: ints) -> ints =
    let s1 = clear_buf(s) in
    let s2 = w(s1, 100, 82) in
    let s3 = w(s2, 101, 90) in
    let s4 = w(s3, 102, 88) in
    let s5 = w(s4, 103, 33) in
    let s6 = w(s5, 104, 0) in
    w(s6, 105, 12);

fn put_blk(s: ints, off: int, bid: int, blen: int) -> ints =
    let b0 = blen % 256 in
    let b1 = (blen / 256) % 256 in
    let s1 = w(s, 100 + off, bid) in
    let s2 = w(s1, 100 + off + 1, b0) in
    let s3 = w(s2, 100 + off + 2, b1) in
    let s4 = w(s3, 100 + off + 3, 0) in
    w(s4, 100 + off + 4, 0);

fn is_valid_bid(bid: int) -> int =
    (bid == 16 || bid == 17 || bid == 18 || bid == 48 || bid == 128) ? 1 : 0;

fn walk_blk_step(s: ints, _i: int, buf_len: int) -> ints =
    let pos = r(s, 88) in
    let done = r(s, 89) in
    let err = r(s, 90) in
    let cnt = r(s, 91) in
    let bid = r(s, 100 + pos) in
    let b0 = r(s, 100 + pos + 1) in
    let b1 = r(s, 100 + pos + 2) in
    let b2 = r(s, 100 + pos + 3) in
    let b3 = r(s, 100 + pos + 4) in
    let is_eof = (pos == buf_len) ? 1 : 0 in
    let is_trunc = (pos + 5 > buf_len) ? 1 : 0 in
    let bid_ok = is_valid_bid(bid) in
    let is_ovf = (b3 >= 128) ? 1 : 0 in
    let is_hi = (b3 != 0 || b2 != 0) ? 1 : 0 in
    let blen = b0 + b1 * 256 in
    let is_small = (is_hi == 0 && blen < 5) ? 1 : 0 in
    let is_oob = (is_hi != 0 || pos + blen > buf_len) ? 1 : 0 in
    let step_err =
        (is_eof == 1) ? 0 :
        ((is_trunc == 1) ? 6 :
        ((bid_ok == 0) ? 7 :
        ((is_ovf == 1) ? 8 :
        ((is_small == 1) ? 10 :
        ((is_oob == 1) ? 9 : 0))))) in
    let next_done = (done == 1 || is_eof == 1 || step_err != 0) ? 1 : 0 in
    let next_err = (done == 1) ? err : step_err in
    let next_pos = (done == 1 || is_eof == 1 || step_err != 0) ? pos : (pos + blen) in
    let next_cnt = (done == 1 || is_eof == 1 || step_err != 0) ? cnt : (cnt + 1) in
    let s1 = w(s, 88, next_pos) in
    let s2 = w(s1, 89, next_done) in
    let s3 = w(s2, 90, next_err) in
    w(s3, 91, next_cnt);

fn validate_rzx(s: ints, buf_len: int) -> ints =
    let m0 = r(s, 100) in
    let m1 = r(s, 101) in
    let m2 = r(s, 102) in
    let m3 = r(s, 103) in
    let magic_ok = (m0 == 82 && m1 == 90 && m2 == 88 && m3 == 33) ? 1 : 0 in
    let maj = r(s, 104) in
    let minv = r(s, 105) in
    let f0 = r(s, 106) in
    let f1 = r(s, 107) in
    let f2 = r(s, 108) in
    let f3 = r(s, 109) in
    let flags_ok = (f0 == 0 && f1 == 0 && f2 == 0 && f3 == 0) ? 1 : 0 in
    let hdr_err =
        (buf_len < 10) ? 1 :
        ((magic_ok == 0) ? 2 :
        ((maj != 0) ? 3 :
        ((minv != 12 && minv != 13) ? 4 :
        ((flags_ok == 0) ? 5 : 0)))) in
    let s1 = w(s, 88, 10) in
    let s2 = w(s1, 89, (hdr_err != 0) ? 1 : 0) in
    let s3 = w(s2, 90, hdr_err) in
    let s4 = w(s3, 91, 0) in
    let s5 = iterate(walk_blk_step, 32, s4, buf_len) in
    let final_err = r(s5, 90) in
    w(s5, 92, final_err);

fn rec_case(s: ints, idx: int, expected: int) -> ints =
    let got = r(s, 92) in
    let ok = (got == expected) ? 1 : 0 in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 16 + idx, ok) in
    let s2 = w(s1, 1, p + ok) in
    w(s2, 2, f + (1 - ok));

fn run_tests_a(s: ints) -> ints =
    let c0 = rec_case(validate_rzx(build_hdr(s), 10), 0, 0) in
    let c1 = rec_case(validate_rzx(w(build_hdr(c0), 105, 13), 10), 1, 0) in
    let c2 = rec_case(validate_rzx(put_blk(build_hdr(c1), 10, 16, 5), 15), 2, 0) in
    let c3 = rec_case(validate_rzx(put_blk(build_hdr(c2), 10, 16, 12), 22), 3, 0) in
    let c4 = rec_case(validate_rzx(put_blk(build_hdr(c3), 10, 17, 9), 19), 4, 0) in
    let c5 = rec_case(validate_rzx(put_blk(build_hdr(c4), 10, 18, 10), 20), 5, 0) in
    let c6 = rec_case(validate_rzx(put_blk(build_hdr(c5), 10, 48, 16), 26), 6, 0) in
    let c7 = rec_case(validate_rzx(put_blk(build_hdr(c6), 10, 128, 18), 28), 7, 0) in
    let c8 = rec_case(validate_rzx(put_blk(put_blk(build_hdr(c7), 10, 16, 8), 18, 48, 7), 25), 8, 0) in
    let c9 = rec_case(validate_rzx(put_blk(put_blk(build_hdr(c8), 10, 48, 10), 20, 128, 12), 32), 9, 0) in
    let b10 = put_blk(put_blk(put_blk(build_hdr(c9), 10, 16, 6), 16, 48, 6), 22, 128, 6) in
    let c10 = rec_case(validate_rzx(b10, 28), 10, 0) in
    let b11 = put_blk(put_blk(put_blk(put_blk(build_hdr(c10), 10, 16, 5), 15, 17, 5), 20, 48, 5), 25, 128, 5) in
    let c11 = rec_case(validate_rzx(b11, 30), 11, 0) in
    let b12 = put_blk(put_blk(put_blk(put_blk(put_blk(build_hdr(c11), 10, 16, 5), 15, 17, 5), 20, 18, 5), 25, 48, 5), 30, 128, 5) in
    let c12 = rec_case(validate_rzx(b12, 35), 12, 0) in
    let c13 = rec_case(validate_rzx(put_blk(put_blk(build_hdr(c12), 10, 128, 8), 18, 128, 8), 26), 13, 0) in
    let c14 = rec_case(validate_rzx(put_blk(build_hdr(c13), 10, 16, 100), 110), 14, 0) in
    rec_case(validate_rzx(put_blk(put_blk(w(build_hdr(c14), 105, 13), 10, 16, 6), 16, 128, 8), 24), 15, 0);

fn run_tests_b(s: ints) -> ints =
    let c16 = rec_case(validate_rzx(build_hdr(s), 0), 16, 1) in
    let c17 = rec_case(validate_rzx(build_hdr(c16), 4), 17, 1) in
    let c18 = rec_case(validate_rzx(build_hdr(c17), 9), 18, 1) in
    let c19 = rec_case(validate_rzx(w(build_hdr(c18), 100, 83), 10), 19, 2) in
    let c20 = rec_case(validate_rzx(w(build_hdr(c19), 101, 89), 10), 20, 2) in
    let c21 = rec_case(validate_rzx(w(build_hdr(c20), 102, 87), 10), 21, 2) in
    let c22 = rec_case(validate_rzx(w(build_hdr(c21), 103, 63), 10), 22, 2) in
    let c23 = rec_case(validate_rzx(w(build_hdr(c22), 104, 1), 10), 23, 3) in
    let c24 = rec_case(validate_rzx(w(build_hdr(c23), 104, 2), 10), 24, 3) in
    let c25 = rec_case(validate_rzx(w(build_hdr(c24), 105, 0), 10), 25, 4) in
    let c26 = rec_case(validate_rzx(w(build_hdr(c25), 105, 11), 10), 26, 4) in
    let c27 = rec_case(validate_rzx(w(build_hdr(c26), 105, 14), 10), 27, 4) in
    let c28 = rec_case(validate_rzx(w(build_hdr(c27), 105, 255), 10), 28, 4) in
    let c29 = rec_case(validate_rzx(w(build_hdr(c28), 106, 1), 10), 29, 5) in
    rec_case(validate_rzx(w(build_hdr(c29), 107, 2), 10), 30, 5);

fn run_tests_c(s: ints) -> ints =
    let c31 = rec_case(validate_rzx(w(build_hdr(s), 108, 4), 10), 31, 5) in
    let c32 = rec_case(validate_rzx(w(build_hdr(c31), 109, 128), 10), 32, 5) in
    let c33 = rec_case(validate_rzx(w(build_hdr(c32), 110, 16), 11), 33, 6) in
    let c34 = rec_case(validate_rzx(w(build_hdr(c33), 110, 16), 14), 34, 6) in
    let c35 = rec_case(validate_rzx(put_blk(build_hdr(c34), 10, 0, 5), 15), 35, 7) in
    let c36 = rec_case(validate_rzx(put_blk(build_hdr(c35), 10, 19, 5), 15), 36, 7) in
    let c37 = rec_case(validate_rzx(put_blk(build_hdr(c36), 10, 32, 5), 15), 37, 7) in
    let c38 = rec_case(validate_rzx(put_blk(build_hdr(c37), 10, 129, 5), 15), 38, 7) in
    let c39 = rec_case(validate_rzx(put_blk(put_blk(build_hdr(c38), 10, 16, 6), 16, 255, 5), 21), 39, 7) in
    let c40 = rec_case(validate_rzx(w(put_blk(build_hdr(c39), 10, 16, 5), 114, 128), 20), 40, 8) in
    let c41 = rec_case(validate_rzx(w(put_blk(build_hdr(c40), 10, 16, 5), 113, 1), 20), 41, 9) in
    let c42 = rec_case(validate_rzx(put_blk(build_hdr(c41), 10, 16, 6), 15), 42, 9) in
    rec_case(validate_rzx(put_blk(build_hdr(c42), 10, 16, 4), 15), 43, 10);

fn main(s: ints) -> ints =
    let s0 = w(w(w(s, 0, 1381652513), 1, 0), 2, 0) in
    let sa = run_tests_a(s0) in
    let sb = run_tests_b(sa) in
    let sc = run_tests_c(sb) in
    let p = r(sc, 1) in
    let f = r(sc, 2) in
    let total = p + f in
    let all_ok = (f == 0 && total == 44) ? 1 : 0 in
    let s1 = w(sc, 3, total) in
    w(s1, 4, all_ok);
