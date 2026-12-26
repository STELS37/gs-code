// dragon32_vdk_hdr_pure_gs_gate.gs
// Pure-GS zero-libc Dragon 32/64 & TRS-80 CoCo .vdk "dk" 12-byte disk header
// and geometry validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x56444B47 ("VDKG")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   16..59: per-vector ok flag (1=pass, 0=fail) for idx 0..43
//   92: last validation error code
//   100..111: 12-byte VDK header buffer

// Error codes:
//   0 = OK
//   1 = ERR_TRUNC (< 12 bytes)
//   2 = ERR_MAGIC (not "dk")
//   3 = ERR_HDR_SIZE (< 12)
//   4 = ERR_VDK_VER (!= 0x10)
//   5 = ERR_COMPAT_VER (> 0x10)
//   6 = ERR_TRACKS (not in 1..85)
//   7 = ERR_SIDES (not in {1, 2})
//   8 = ERR_FLAGS (not in 0..7)
//   9 = ERR_GEOM_OOB (header_size + tracks*sides*18*256 > buf_len)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn build_vdk(s: ints) -> ints =
    let s1 = w(s, 100, 100) in
    let s2 = w(s1, 101, 107) in
    let s3 = w(s2, 102, 12) in
    let s4 = w(s3, 103, 0) in
    let s5 = w(s4, 104, 16) in
    let s6 = w(s5, 105, 16) in
    let s7 = w(s6, 106, 0) in
    let s8 = w(s7, 107, 0) in
    let s9 = w(s8, 108, 40) in
    let s10 = w(s9, 109, 1) in
    let s11 = w(s10, 110, 0) in
    w(s11, 111, 0);

fn validate_vdk(s: ints, buf_len: int) -> ints =
    let mg_ok = (r(s, 100) == 100 && r(s, 101) == 107) ? 1 : 0 in
    let hdr_sz = r(s, 102) + r(s, 103) * 256 in
    let ver = r(s, 104) in
    let compat = r(s, 105) in
    let tracks = r(s, 108) in
    let sides = r(s, 109) in
    let flags = r(s, 110) in
    let comp = r(s, 111) % 8 in
    let expected_data = tracks * sides * 4608 in
    let hdr_ok = (hdr_sz <= buf_len) ? 1 : 0 in
    let geom_bad = (comp == 0 && (hdr_ok == 0 || (buf_len - hdr_sz) < expected_data)) ? 1 : 0 in
    let code =
        (buf_len < 12) ? 1 :
        ((mg_ok == 0) ? 2 :
        ((hdr_sz < 12) ? 3 :
        ((ver != 16) ? 4 :
        ((compat > 16) ? 5 :
        ((tracks < 1 || tracks > 85) ? 6 :
        ((sides != 1 && sides != 2) ? 7 :
        ((flags < 0 || flags > 7) ? 8 :
        ((geom_bad == 1) ? 9 : 0)))))))) in
    w(s, 92, code);

fn rec_case(s: ints, idx: int, expected: int) -> ints =
    let got = r(s, 92) in
    let ok = (got == expected) ? 1 : 0 in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 16 + idx, ok) in
    let s2 = w(s1, 1, p + ok) in
    w(s2, 2, f + (1 - ok));

fn run_tests_a(s: ints) -> ints =
    let c0 = rec_case(validate_vdk(build_vdk(s), 184332), 0, 0) in
    let c1 = rec_case(validate_vdk(w(build_vdk(c0), 109, 2), 368652), 1, 0) in
    let c2 = rec_case(validate_vdk(w(build_vdk(c1), 108, 80), 368652), 2, 0) in
    let c3 = rec_case(validate_vdk(w(w(build_vdk(c2), 108, 80), 109, 2), 737292), 3, 0) in
    let c4 = rec_case(validate_vdk(w(build_vdk(c3), 108, 35), 161292), 4, 0) in
    let c5 = rec_case(validate_vdk(w(build_vdk(c4), 108, 1), 4620), 5, 0) in
    let c6 = rec_case(validate_vdk(w(w(build_vdk(c5), 108, 85), 109, 2), 783372), 6, 0) in
    let c7 = rec_case(validate_vdk(w(w(build_vdk(c6), 102, 0), 103, 1), 184576), 7, 0) in
    let c8 = rec_case(validate_vdk(w(build_vdk(c7), 105, 0), 184332), 8, 0) in
    let c9 = rec_case(validate_vdk(w(build_vdk(c8), 105, 15), 184332), 9, 0) in
    let c10 = rec_case(validate_vdk(w(build_vdk(c9), 110, 1), 184332), 10, 0) in
    let c11 = rec_case(validate_vdk(w(build_vdk(c10), 110, 7), 184332), 11, 0) in
    let c12 = rec_case(validate_vdk(w(w(build_vdk(c11), 106, 255), 107, 255), 184332), 12, 0) in
    let c13 = rec_case(validate_vdk(w(build_vdk(c12), 111, 1), 64), 13, 0) in
    let c14 = rec_case(validate_vdk(w(build_vdk(c13), 111, 17), 100), 14, 0) in
    rec_case(validate_vdk(build_vdk(c14), 184844), 15, 0);

fn run_tests_b(s: ints) -> ints =
    let c16 = rec_case(validate_vdk(build_vdk(s), 0), 16, 1) in
    let c17 = rec_case(validate_vdk(build_vdk(c16), 6), 17, 1) in
    let c18 = rec_case(validate_vdk(build_vdk(c17), 11), 18, 1) in
    let c19 = rec_case(validate_vdk(w(build_vdk(c18), 100, 68), 184332), 19, 2) in
    let c20 = rec_case(validate_vdk(w(build_vdk(c19), 100, 101), 184332), 20, 2) in
    let c21 = rec_case(validate_vdk(w(build_vdk(c20), 101, 75), 184332), 21, 2) in
    let c22 = rec_case(validate_vdk(w(build_vdk(c21), 101, 108), 184332), 22, 2) in
    let c23 = rec_case(validate_vdk(w(build_vdk(c22), 102, 0), 184332), 23, 3) in
    let c24 = rec_case(validate_vdk(w(build_vdk(c23), 102, 11), 184332), 24, 3) in
    let c25 = rec_case(validate_vdk(w(build_vdk(c24), 102, 10), 184332), 25, 3) in
    let c26 = rec_case(validate_vdk(w(build_vdk(c25), 104, 0), 184332), 26, 4) in
    let c27 = rec_case(validate_vdk(w(build_vdk(c26), 104, 15), 184332), 27, 4) in
    let c28 = rec_case(validate_vdk(w(build_vdk(c27), 104, 17), 184332), 28, 4) in
    let c29 = rec_case(validate_vdk(w(build_vdk(c28), 105, 17), 184332), 29, 5) in
    rec_case(validate_vdk(w(build_vdk(c29), 105, 255), 184332), 30, 5);

fn run_tests_c(s: ints) -> ints =
    let c31 = rec_case(validate_vdk(w(build_vdk(s), 108, 0), 184332), 31, 6) in
    let c32 = rec_case(validate_vdk(w(build_vdk(c31), 108, 86), 800000), 32, 6) in
    let c33 = rec_case(validate_vdk(w(build_vdk(c32), 108, 255), 2000000), 33, 6) in
    let c34 = rec_case(validate_vdk(w(build_vdk(c33), 109, 0), 184332), 34, 7) in
    let c35 = rec_case(validate_vdk(w(build_vdk(c34), 109, 3), 600000), 35, 7) in
    let c36 = rec_case(validate_vdk(w(build_vdk(c35), 109, 255), 5000000), 36, 7) in
    let c37 = rec_case(validate_vdk(w(build_vdk(c36), 110, 8), 184332), 37, 8) in
    let c38 = rec_case(validate_vdk(w(build_vdk(c37), 110, 16), 184332), 38, 8) in
    let c39 = rec_case(validate_vdk(w(build_vdk(c38), 110, 128), 184332), 39, 8) in
    let c40 = rec_case(validate_vdk(w(build_vdk(c39), 110, 255), 184332), 40, 8) in
    let c41 = rec_case(validate_vdk(w(w(build_vdk(c40), 102, 0), 103, 1), 255), 41, 9) in
    let c42 = rec_case(validate_vdk(build_vdk(c41), 184331), 42, 9) in
    rec_case(validate_vdk(w(build_vdk(c42), 109, 2), 184332), 43, 9);

fn main(s: ints) -> ints =
    let s0 = w(w(w(s, 0, 1447316295), 1, 0), 2, 0) in
    let sa = run_tests_a(s0) in
    let sb = run_tests_b(sa) in
    let sc = run_tests_c(sb) in
    let p = r(sc, 1) in
    let f = r(sc, 2) in
    let total = p + f in
    let all_ok = (f == 0 && total == 44) ? 1 : 0 in
    let s1 = w(sc, 3, total) in
    w(s1, 4, all_ok);
