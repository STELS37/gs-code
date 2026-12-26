// arcadia_2001_bin_pure_gs_gate.gs
// Pure-GS zero-libc Emerson Arcadia 2001 .bin Signetics 2650 cartridge ROM
// 16-byte header & vector table validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x41323031 ("A201")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   16..59: per-vector ok flag (1=pass, 0=fail) for idx 0..43
//   88: scan non-zero count
//   89: scan non-FF count
//   90: meta seen_nul flag
//   91: meta bad flag
//   92: last validation error code
//   100..115: 16-byte cartridge header buffer

// Error codes:
//   0 = OK
//   1 = ERR_TRUNC (< 16 bytes)
//   2 = ERR_ALL_ZERO
//   3 = ERR_ALL_FF
//   4 = ERR_MAGIC (magic_0 != 0x55)
//   5 = ERR_START_ADDR (not in 0x0000..0x1FFF)
//   6 = ERR_IRQ_VEC (not in 0x0000..0x1FFF)
//   7 = ERR_ROM_SIZE (not in {2048, 4096, 8192})
//   8 = ERR_SIZE_OOB (rom_size > buf_len)
//   9 = ERR_META_ASCII (invalid byte or non-zero after NUL)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn fill_step(s: ints, i: int, v: int) -> ints = w(s, 100 + i, v);

fn fill_hdr(s: ints, v: int) -> ints = iterate(fill_step, 16, s, v);

fn build_cart(s: ints) -> ints =
    let s1 = fill_hdr(s, 0) in
    let s2 = w(s1, 100, 85) in
    let s3 = w(s2, 101, 0) in
    let s4 = w(s3, 102, 0) in
    let s5 = w(s4, 103, 0) in
    let s6 = w(s5, 104, 3) in
    let s7 = w(s6, 105, 65) in
    let s8 = w(s7, 106, 82) in
    let s9 = w(s8, 107, 67) in
    let s10 = w(s9, 108, 65) in
    let s11 = w(s10, 109, 68) in
    let s12 = w(s11, 110, 73) in
    w(s12, 111, 65);

fn scan_hdr_step(s: ints, i: int, _p: int) -> ints =
    let b = r(s, 100 + i) in
    let nz = r(s, 88) + ((b != 0) ? 1 : 0) in
    let nff = r(s, 89) + ((b != 255) ? 1 : 0) in
    w(w(s, 88, nz), 89, nff);

fn scan_meta_step(s: ints, i: int, _p: int) -> ints =
    let b = r(s, 105 + i) in
    let seen = r(s, 90) in
    let bad = r(s, 91) in
    let is_z = (b == 0) ? 1 : 0 in
    let is_p = (b >= 32 && b <= 126) ? 1 : 0 in
    let next_seen = (seen == 1 || is_z == 1) ? 1 : 0 in
    let cur_bad = (seen == 1) ? ((is_z == 1) ? 0 : 1) : ((is_z == 1 || is_p == 1) ? 0 : 1) in
    let next_bad = (bad == 1 || cur_bad == 1) ? 1 : 0 in
    w(w(s, 90, next_seen), 91, next_bad);

fn validate_cart(s: ints, buf_len: int, rom_sz: int) -> ints =
    let s1 = iterate(scan_hdr_step, 16, w(w(s, 88, 0), 89, 0), 0) in
    let s2 = iterate(scan_meta_step, 11, w(w(s1, 90, 0), 91, 0), 0) in
    let nz = r(s2, 88) in
    let nff = r(s2, 89) in
    let mbad = r(s2, 91) in
    let mg = r(s2, 100) in
    let start_a = r(s2, 101) * 256 + r(s2, 102) in
    let irq_v = r(s2, 103) * 256 + r(s2, 104) in
    let sz_ok = (rom_sz == 2048 || rom_sz == 4096 || rom_sz == 8192) ? 1 : 0 in
    let code =
        (buf_len < 16) ? 1 :
        ((nz == 0) ? 2 :
        ((nff == 0) ? 3 :
        ((mg != 85) ? 4 :
        ((start_a < 0 || start_a > 8191) ? 5 :
        ((irq_v < 0 || irq_v > 8191) ? 6 :
        ((sz_ok == 0) ? 7 :
        ((rom_sz > buf_len) ? 8 :
        ((mbad == 1) ? 9 : 0)))))))) in
    w(s2, 92, code);

fn rec_case(s: ints, idx: int, expected: int) -> ints =
    let got = r(s, 92) in
    let ok = (got == expected) ? 1 : 0 in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 16 + idx, ok) in
    let s2 = w(s1, 1, p + ok) in
    w(s2, 2, f + (1 - ok));

fn fill_meta_step(s: ints, i: int, _p: int) -> ints = w(s, 105 + i, 65 + i);

fn run_tests_a(s: ints) -> ints =
    let c0 = rec_case(validate_cart(build_cart(s), 4096, 4096), 0, 0) in
    let c1 = rec_case(validate_cart(build_cart(c0), 2048, 2048), 1, 0) in
    let c2 = rec_case(validate_cart(build_cart(c1), 8192, 8192), 2, 0) in
    let c3 = rec_case(validate_cart(w(w(build_cart(c2), 101, 31), 102, 255), 4096, 4096), 3, 0) in
    let c4 = rec_case(validate_cart(w(w(build_cart(c3), 103, 0), 104, 0), 4096, 4096), 4, 0) in
    let c5 = rec_case(validate_cart(w(w(build_cart(c4), 103, 31), 104, 255), 4096, 4096), 5, 0) in
    let c6 = rec_case(validate_cart(w(w(w(build_cart(c5), 101, 1), 103, 2), 104, 0), 4096, 4096), 6, 0) in
    let c7 = rec_case(validate_cart(w(w(w(build_cart(c6), 101, 16), 103, 31), 104, 254), 4096, 4096), 7, 0) in
    let m8 = w(w(w(w(w(w(w(build_cart(c7), 105, 0), 106, 0), 107, 0), 108, 0), 109, 0), 110, 0), 111, 0) in
    let c8 = rec_case(validate_cart(m8, 4096, 4096), 8, 0) in
    let c9 = rec_case(validate_cart(iterate(fill_meta_step, 11, build_cart(c8), 0), 4096, 4096), 9, 0) in
    let c10 = rec_case(validate_cart(w(w(build_cart(c9), 105, 32), 106, 126), 4096, 4096), 10, 0) in
    let c11 = rec_case(validate_cart(build_cart(c10), 4096, 2048), 11, 0) in
    let c12 = rec_case(validate_cart(build_cart(c11), 8192, 4096), 12, 0) in
    let c13 = rec_case(validate_cart(w(w(w(w(w(w(w(build_cart(c12), 105, 88), 106, 0), 107, 0), 108, 0), 109, 0), 110, 0), 111, 0), 4096, 4096), 13, 0) in
    let c14 = rec_case(validate_cart(w(w(build_cart(c13), 105, 48), 106, 57), 4096, 4096), 14, 0) in
    rec_case(validate_cart(w(w(build_cart(c14), 105, 33), 106, 64), 4096, 4096), 15, 0);

fn run_tests_b(s: ints) -> ints =
    let c16 = rec_case(validate_cart(build_cart(s), 0, 4096), 16, 1) in
    let c17 = rec_case(validate_cart(build_cart(c16), 8, 4096), 17, 1) in
    let c18 = rec_case(validate_cart(build_cart(c17), 15, 4096), 18, 1) in
    let c19 = rec_case(validate_cart(fill_hdr(c18, 0), 4096, 4096), 19, 2) in
    let c20 = rec_case(validate_cart(fill_hdr(c19, 255), 4096, 4096), 20, 3) in
    let c21 = rec_case(validate_cart(w(build_cart(c20), 100, 0), 4096, 4096), 21, 4) in
    let c22 = rec_case(validate_cart(w(build_cart(c21), 100, 84), 4096, 4096), 22, 4) in
    let c23 = rec_case(validate_cart(w(build_cart(c22), 100, 86), 4096, 4096), 23, 4) in
    let c24 = rec_case(validate_cart(w(build_cart(c23), 100, 170), 4096, 4096), 24, 4) in
    let c25 = rec_case(validate_cart(w(build_cart(c24), 100, 255), 4096, 4096), 25, 4) in
    let c26 = rec_case(validate_cart(w(build_cart(c25), 101, 32), 4096, 4096), 26, 5) in
    let c27 = rec_case(validate_cart(w(build_cart(c26), 101, 64), 4096, 4096), 27, 5) in
    let c28 = rec_case(validate_cart(w(build_cart(c27), 101, 127), 4096, 4096), 28, 5) in
    let c29 = rec_case(validate_cart(w(w(build_cart(c28), 101, 255), 102, 255), 4096, 4096), 29, 5) in
    rec_case(validate_cart(w(build_cart(c29), 103, 32), 4096, 4096), 30, 6);

fn run_tests_c(s: ints) -> ints =
    let c31 = rec_case(validate_cart(w(build_cart(s), 103, 48), 4096, 4096), 31, 6) in
    let c32 = rec_case(validate_cart(w(w(build_cart(c31), 103, 255), 104, 255), 4096, 4096), 32, 6) in
    let c33 = rec_case(validate_cart(build_cart(c32), 4096, 0), 33, 7) in
    let c34 = rec_case(validate_cart(build_cart(c33), 4096, 1024), 34, 7) in
    let c35 = rec_case(validate_cart(build_cart(c34), 4096, 3072), 35, 7) in
    let c36 = rec_case(validate_cart(build_cart(c35), 8192, 6144), 36, 7) in
    let c37 = rec_case(validate_cart(build_cart(c36), 16384, 16384), 37, 7) in
    let c38 = rec_case(validate_cart(build_cart(c37), 4095, 4096), 38, 8) in
    let c39 = rec_case(validate_cart(build_cart(c38), 4096, 8192), 39, 8) in
    let c40 = rec_case(validate_cart(w(build_cart(c39), 105, 10), 4096, 4096), 40, 9) in
    let c41 = rec_case(validate_cart(w(build_cart(c40), 105, 127), 4096, 4096), 41, 9) in
    let c42 = rec_case(validate_cart(w(build_cart(c41), 105, 128), 4096, 4096), 42, 9) in
    rec_case(validate_cart(w(build_cart(c42), 114, 65), 4096, 4096), 43, 9);

fn main(s: ints) -> ints =
    let s0 = w(w(w(s, 0, 1093808177), 1, 0), 2, 0) in
    let sa = run_tests_a(s0) in
    let sb = run_tests_b(sa) in
    let sc = run_tests_c(sb) in
    let p = r(sc, 1) in
    let f = r(sc, 2) in
    let total = p + f in
    let all_ok = (f == 0 && total == 44) ? 1 : 0 in
    let s1 = w(sc, 3, total) in
    w(s1, 4, all_ok);
