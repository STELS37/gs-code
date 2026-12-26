// spectrum_trd_scl_pure_gs_gate.gs
// Pure-GS zero-libc ZX Spectrum TR-DOS .scl "SINCLAIR" 9-byte header and
// 14-byte file descriptor table validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x53434C47 ("SCLG")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   16..59: per-vector ok flag (1=pass, 0=fail) for idx 0..43
//   88: descriptor walk error code
//   89: sum_sectors accumulator
//   90: last validation error code
//   100..1900: SCL header + up to 128 x 14-byte descriptors (1801 bytes)

// Error codes:
//   0 = OK
//   1 = ERR_TRUNC_HDR (< 9 bytes)
//   2 = ERR_MAGIC (not "SINCLAIR")
//   3 = ERR_FILE_COUNT_ZERO (== 0)
//   4 = ERR_FILE_COUNT_MAX (> 128)
//   5 = ERR_DIR_TRUNC (9 + file_count * 14 > buf_len)
//   6 = ERR_NAME_ASCII (non-printable byte in 8-byte filename)
//   7 = ERR_FILE_TYPE (not in {'B', 'C', 'D', '#'})
//   8 = ERR_ZERO_SECTORS (sectors_count == 0)
//   9 = ERR_PAYLOAD_OOB (9 + file_count*14 + sum_sectors*256 > buf_len)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_print(b: int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn is_ftype(b: int) -> int = (b == 66 || b == 67 || b == 68 || b == 35) ? 1 : 0;

fn clear_step(s: ints, i: int, _p: int) -> ints =
    w(s, 100 + i, 0);

fn build_hdr(s: ints, cnt: int) -> ints =
    let s1 = iterate(clear_step, 1808, s, 0) in
    let s2 = w(s1, 100, 83) in
    let s3 = w(s2, 101, 73) in
    let s4 = w(s3, 102, 78) in
    let s5 = w(s4, 103, 67) in
    let s6 = w(s5, 104, 76) in
    let s7 = w(s6, 105, 65) in
    let s8 = w(s7, 106, 73) in
    let s9 = w(s8, 107, 82) in
    w(s9, 108, cnt);

fn put_desc(s: ints, idx: int, ftype: int, sec: int) -> ints =
    let o = 109 + idx * 14 in
    let s1 = w(s, o + 0, 66) in
    let s2 = w(s1, o + 1, 79) in
    let s3 = w(s2, o + 2, 79) in
    let s4 = w(s3, o + 3, 84) in
    let s5 = w(s4, o + 4, 32) in
    let s6 = w(s5, o + 5, 32) in
    let s7 = w(s6, o + 6, 32) in
    let s8 = w(s7, o + 7, 32) in
    let s9 = w(s8, o + 8, ftype) in
    let s10 = w(s9, o + 9, 0) in
    let s11 = w(s10, o + 10, 96) in
    let s12 = w(s11, o + 11, 0) in
    let s13 = w(s12, o + 12, 1) in
    w(s13, o + 13, sec);

fn fill_desc_step(s: ints, i: int, _p: int) -> ints =
    put_desc(s, i, 66, 1);

fn build_many(s: ints, cnt: int) -> ints =
    iterate(fill_desc_step, cnt, build_hdr(s, cnt), 0);

fn walk_desc_step(s: ints, i: int, cnt: int) -> ints =
    let err = r(s, 88) in
    let ssum = r(s, 89) in
    let active = (i < cnt && err == 0) ? 1 : 0 in
    let o = 109 + i * 14 in
    let n_ok = is_print(r(s, o + 0)) * is_print(r(s, o + 1)) * is_print(r(s, o + 2)) * is_print(r(s, o + 3)) *
               is_print(r(s, o + 4)) * is_print(r(s, o + 5)) * is_print(r(s, o + 6)) * is_print(r(s, o + 7)) in
    let ft_ok = is_ftype(r(s, o + 8)) in
    let sec = r(s, o + 13) in
    let step_err =
        (active == 0) ? 0 :
        ((n_ok == 0) ? 6 :
        ((ft_ok == 0) ? 7 :
        ((sec < 1 || sec > 255) ? 8 : 0))) in
    let next_err = (err != 0) ? err : step_err in
    let next_sum = (active == 1 && step_err == 0) ? (ssum + sec) : ssum in
    let s1 = w(s, 88, next_err) in
    w(s1, 89, next_sum);

fn validate_scl(s: ints, buf_len: int) -> ints =
    let m0 = r(s, 100) in
    let m1 = r(s, 101) in
    let m2 = r(s, 102) in
    let m3 = r(s, 103) in
    let m4 = r(s, 104) in
    let m5 = r(s, 105) in
    let m6 = r(s, 106) in
    let m7 = r(s, 107) in
    let magic_ok = (m0 == 83 && m1 == 73 && m2 == 78 && m3 == 67 && m4 == 76 && m5 == 65 && m6 == 73 && m7 == 82) ? 1 : 0 in
    let cnt = r(s, 108) in
    let hdr_err =
        (buf_len < 9) ? 1 :
        ((magic_ok == 0) ? 2 :
        ((cnt == 0) ? 3 :
        ((cnt > 128) ? 4 :
        ((9 + cnt * 14 > buf_len) ? 5 : 0)))) in
    let s1 = w(s, 88, hdr_err) in
    let s2 = w(s1, 89, 0) in
    let s3 = iterate(walk_desc_step, 128, s2, (hdr_err == 0) ? cnt : 0) in
    let werr = r(s3, 88) in
    let ssum = r(s3, 89) in
    let final_err =
        (werr != 0) ? werr :
        ((9 + cnt * 14 + ssum * 256 > buf_len) ? 9 : 0) in
    w(s3, 90, final_err);

fn rec_case(s: ints, idx: int, expected: int) -> ints =
    let got = r(s, 90) in
    let ok = (got == expected) ? 1 : 0 in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 16 + idx, ok) in
    let s2 = w(s1, 1, p + ok) in
    w(s2, 2, f + (1 - ok));

fn run_tests_a(s: ints) -> ints =
    let c0 = rec_case(validate_scl(put_desc(build_hdr(s, 1), 0, 66, 1), 279), 0, 0) in
    let c1 = rec_case(validate_scl(put_desc(build_hdr(c0, 1), 0, 67, 27), 6935), 1, 0) in
    let c2 = rec_case(validate_scl(put_desc(build_hdr(c1, 1), 0, 68, 2), 535), 2, 0) in
    let c3 = rec_case(validate_scl(put_desc(build_hdr(c2, 1), 0, 35, 3), 791), 3, 0) in
    let c4 = rec_case(validate_scl(put_desc(build_hdr(c3, 1), 0, 66, 1), 283), 4, 0) in
    let c5 = rec_case(validate_scl(w(w(put_desc(build_hdr(c4, 1), 0, 66, 1), 109, 32), 116, 126), 279), 5, 0) in
    let m6 = w(w(w(w(put_desc(build_hdr(c5, 1), 0, 66, 255), 118, 255), 119, 255), 120, 255), 121, 255) in
    let c6 = rec_case(validate_scl(m6, 65303), 6, 0) in
    let m7 = w(w(w(w(put_desc(build_hdr(c6, 1), 0, 66, 1), 118, 0), 119, 0), 120, 0), 121, 0) in
    let c7 = rec_case(validate_scl(m7, 279), 7, 0) in
    let c8 = rec_case(validate_scl(put_desc(put_desc(build_hdr(c7, 2), 0, 66, 1), 1, 67, 2), 805), 8, 0) in
    let m9 = put_desc(put_desc(put_desc(put_desc(build_hdr(c8, 4), 0, 66, 1), 1, 67, 1), 2, 68, 1), 3, 35, 1) in
    let c9 = rec_case(validate_scl(m9, 1089), 9, 0) in
    let c10 = rec_case(validate_scl(build_many(c9, 16), 4329), 10, 0) in
    let c11 = rec_case(validate_scl(build_many(c10, 128), 34569), 11, 0) in
    let c12 = rec_case(validate_scl(w(w(put_desc(build_hdr(c11, 1), 0, 66, 1), 120, 1), 121, 0), 279), 12, 0) in
    let m13 = put_desc(put_desc(put_desc(build_hdr(c12, 3), 0, 66, 1), 1, 67, 3), 2, 68, 2) in
    rec_case(validate_scl(m13, 1591), 13, 0);

fn run_tests_b(s: ints) -> ints =
    let c14 = rec_case(validate_scl(build_hdr(s, 1), 0), 14, 1) in
    let c15 = rec_case(validate_scl(build_hdr(c14, 1), 4), 15, 1) in
    let c16 = rec_case(validate_scl(build_hdr(c15, 1), 8), 16, 1) in
    let c17 = rec_case(validate_scl(w(build_hdr(c16, 1), 100, 84), 279), 17, 2) in
    let c18 = rec_case(validate_scl(w(build_hdr(c17, 1), 101, 74), 279), 18, 2) in
    let c19 = rec_case(validate_scl(w(build_hdr(c18, 1), 102, 79), 279), 19, 2) in
    let c20 = rec_case(validate_scl(w(build_hdr(c19, 1), 103, 68), 279), 20, 2) in
    let c21 = rec_case(validate_scl(w(build_hdr(c20, 1), 104, 77), 279), 21, 2) in
    let c22 = rec_case(validate_scl(w(build_hdr(c21, 1), 105, 66), 279), 22, 2) in
    let c23 = rec_case(validate_scl(w(build_hdr(c22, 1), 106, 74), 279), 23, 2) in
    let c24 = rec_case(validate_scl(w(build_hdr(c23, 1), 107, 83), 279), 24, 2) in
    let c25 = rec_case(validate_scl(build_hdr(c24, 0), 9), 25, 3) in
    let c26 = rec_case(validate_scl(build_hdr(c25, 129), 40000), 26, 4) in
    let c27 = rec_case(validate_scl(build_hdr(c26, 255), 80000), 27, 4) in
    rec_case(validate_scl(put_desc(build_hdr(c27, 1), 0, 66, 1), 22), 28, 5);

fn run_tests_c(s: ints) -> ints =
    let c29 = rec_case(validate_scl(put_desc(put_desc(build_hdr(s, 2), 0, 66, 1), 1, 67, 1), 36), 29, 5) in
    let c30 = rec_case(validate_scl(w(put_desc(build_hdr(c29, 1), 0, 66, 1), 109, 0), 279), 30, 6) in
    let c31 = rec_case(validate_scl(w(put_desc(build_hdr(c30, 1), 0, 66, 1), 112, 10), 279), 31, 6) in
    let c32 = rec_case(validate_scl(w(put_desc(build_hdr(c31, 1), 0, 66, 1), 116, 127), 279), 32, 6) in
    let c33 = rec_case(validate_scl(w(put_desc(build_hdr(c32, 1), 0, 66, 1), 109, 128), 279), 33, 6) in
    let c34 = rec_case(validate_scl(w(put_desc(put_desc(build_hdr(c33, 2), 0, 66, 1), 1, 67, 1), 123, 1), 549), 34, 6) in
    let c35 = rec_case(validate_scl(put_desc(build_hdr(c34, 1), 0, 65, 1), 279), 35, 7) in
    let c36 = rec_case(validate_scl(put_desc(build_hdr(c35, 1), 0, 98, 1), 279), 36, 7) in
    let c37 = rec_case(validate_scl(put_desc(build_hdr(c36, 1), 0, 0, 1), 279), 37, 7) in
    let c38 = rec_case(validate_scl(put_desc(put_desc(build_hdr(c37, 2), 0, 66, 1), 1, 88, 1), 549), 38, 7) in
    let c39 = rec_case(validate_scl(put_desc(build_hdr(c38, 1), 0, 66, 0), 279), 39, 8) in
    let c40 = rec_case(validate_scl(put_desc(put_desc(build_hdr(c39, 2), 0, 66, 1), 1, 67, 0), 549), 40, 8) in
    let c41 = rec_case(validate_scl(put_desc(build_hdr(c40, 1), 0, 66, 1), 278), 41, 9) in
    let c42 = rec_case(validate_scl(put_desc(build_hdr(c41, 1), 0, 66, 2), 279), 42, 9) in
    rec_case(validate_scl(put_desc(put_desc(build_hdr(c42, 2), 0, 66, 1), 1, 67, 2), 804), 43, 9);

fn main(s: ints) -> ints =
    let s0 = w(w(w(s, 0, 1396920391), 1, 0), 2, 0) in
    let sa = run_tests_a(s0) in
    let sb = run_tests_b(sa) in
    let sc = run_tests_c(sb) in
    let p = r(sc, 1) in
    let f = r(sc, 2) in
    let total = p + f in
    let all_ok = (f == 0 && total == 44) ? 1 : 0 in
    let s1 = w(sc, 3, total) in
    w(s1, 4, all_ok);
