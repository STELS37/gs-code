// nes_nsf2_ext_pure_gs_gate.gs
// Pure-GS zero-libc NES NSF2 (.nsf) 128-byte extended header & metadata
// length framing validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x4E534632 ("NSF2")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (46)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   16..61: per-vector ok flag (1=pass, 0=fail) for idx 0..45
//   89: string scan base offset
//   90: string scan seen_nul flag
//   91: string scan bad flag
//   92: last validation error code
//   100..355: 256-byte NSF2 test buffer

// Error codes:
//   0 = OK
//   1 = ERR_TRUNCATED (< 128 bytes)
//   2 = ERR_MAGIC (not "NESM\x1A")
//   3 = ERR_VERSION (!= 2)
//   4 = ERR_TOTAL_SONGS (< 1)
//   5 = ERR_START_SONG (not in 1..total_songs)
//   6 = ERR_LOAD_ADDR (not in 0x8000..0xFFFF)
//   7 = ERR_INIT_ADDR (not in 0x8000..0xFFFF)
//   8 = ERR_PLAY_ADDR (non-zero and not in 0x8000..0xFFFF)
//   9 = ERR_TITLE_ASCII (invalid byte or non-zero after NUL)
//  10 = ERR_ARTIST_ASCII
//  11 = ERR_COPYRIGHT_ASCII
//  12 = ERR_NTSC_PAL (not in 0..3)
//  13 = ERR_NSF2_FLAGS (bit 7 set, > 127)
//  14 = ERR_DATA_LEN (128 + data_len > buf_len)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn rd_u16_le(s: ints, off: int) -> int =
    r(s, off) + r(s, off + 1) * 256;

fn rd_u24_le(s: ints, off: int) -> int =
    r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536;

fn clear_buf_step(s: ints, i: int, _p: int) -> ints =
    w(s, 100 + i, 0);

fn clear_hdr_buf(s: ints) -> ints =
    iterate(clear_buf_step, 256, s, 0);

fn build_valid_nsf2(s: ints) -> ints =
    let s1 = clear_hdr_buf(s) in
    let s2 = w(s1, 100, 78) in
    let s3 = w(s2, 101, 69) in
    let s4 = w(s3, 102, 83) in
    let s5 = w(s4, 103, 77) in
    let s6 = w(s5, 104, 26) in
    let s7 = w(s6, 105, 2) in
    let s8 = w(s7, 106, 4) in
    let s9 = w(s8, 107, 1) in
    let s10 = w(s9, 108, 0) in
    let s11 = w(s10, 109, 128) in
    let s12 = w(s11, 110, 0) in
    let s13 = w(s12, 111, 128) in
    let s14 = w(s13, 112, 3) in
    let s15 = w(s14, 113, 128) in
    let s16 = w(s15, 114, 84) in
    let s17 = w(s16, 115, 69) in
    let s18 = w(s17, 116, 83) in
    let s19 = w(s18, 117, 84) in
    let s20 = w(s19, 146, 71) in
    let s21 = w(s20, 147, 83) in
    let s22 = w(s21, 178, 50) in
    let s23 = w(s22, 179, 48) in
    let s24 = w(s23, 180, 50) in
    let s25 = w(s24, 181, 54) in
    let s26 = w(s25, 222, 0) in
    let s27 = w(s26, 223, 0) in
    let s28 = w(s27, 224, 0) in
    let s29 = w(s28, 225, 64) in
    let s30 = w(s29, 226, 0) in
    w(s30, 227, 0);

fn chk_str_step(s: ints, i: int, _p: int) -> ints =
    let base = r(s, 89) in
    let seen_nul = r(s, 90) in
    let bad = r(s, 91) in
    let b = r(s, base + i) in
    let is_zero = (b == 0) ? 1 : 0 in
    let is_print = (b >= 32 && b <= 126) ? 1 : 0 in
    let new_seen = (seen_nul == 1 || is_zero == 1) ? 1 : 0 in
    let cur_bad = (seen_nul == 1) ? ((is_zero == 1) ? 0 : 1) : ((is_zero == 1 || is_print == 1) ? 0 : 1) in
    let next_bad = (bad == 1 || cur_bad == 1) ? 1 : 0 in
    let s1 = w(s, 90, new_seen) in
    w(s1, 91, next_bad);

fn chk_ascii32(s: ints, off: int) -> ints =
    let s1 = w(s, 89, off) in
    let s2 = w(s1, 90, 0) in
    let s3 = w(s2, 91, 0) in
    iterate(chk_str_step, 32, s3, 0);

fn validate_nsf2(s: ints, buf_len: int) -> ints =
    let s1 = chk_ascii32(s, 114) in
    let title_bad = r(s1, 91) in
    let s2 = chk_ascii32(s1, 146) in
    let artist_bad = r(s2, 91) in
    let s3 = chk_ascii32(s2, 178) in
    let copy_bad = r(s3, 91) in
    let m0 = r(s3, 100) in
    let m1 = r(s3, 101) in
    let m2 = r(s3, 102) in
    let m3 = r(s3, 103) in
    let m4 = r(s3, 104) in
    let magic_ok = (m0 == 78 && m1 == 69 && m2 == 83 && m3 == 77 && m4 == 26) ? 1 : 0 in
    let ver = r(s3, 105) in
    let total_songs = r(s3, 106) in
    let start_song = r(s3, 107) in
    let load_addr = rd_u16_le(s3, 108) in
    let init_addr = rd_u16_le(s3, 110) in
    let play_addr = rd_u16_le(s3, 112) in
    let ntsc_pal = r(s3, 222) in
    let nsf2_flags = r(s3, 224) in
    let data_len = rd_u24_le(s3, 225) in
    let code =
        (buf_len < 128) ? 1 :
        ((magic_ok == 0) ? 2 :
        ((ver != 2) ? 3 :
        ((total_songs < 1) ? 4 :
        ((start_song < 1 || start_song > total_songs) ? 5 :
        ((load_addr < 32768 || load_addr > 65535) ? 6 :
        ((init_addr < 32768 || init_addr > 65535) ? 7 :
        ((play_addr != 0 && (play_addr < 32768 || play_addr > 65535)) ? 8 :
        ((title_bad == 1) ? 9 :
        ((artist_bad == 1) ? 10 :
        ((copy_bad == 1) ? 11 :
        ((ntsc_pal < 0 || ntsc_pal > 3) ? 12 :
        ((nsf2_flags < 0 || nsf2_flags > 127) ? 13 :
        ((data_len < 0 || 128 + data_len > buf_len) ? 14 : 0))))))))))))) in
    w(s3, 92, code);

fn rec_case(s: ints, idx: int, expected: int) -> ints =
    let got = r(s, 92) in
    let ok = (got == expected) ? 1 : 0 in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 16 + idx, ok) in
    let s2 = w(s1, 1, p + ok) in
    w(s2, 2, f + (1 - ok));

fn fill_title_step(s: ints, i: int, _p: int) -> ints =
    w(s, 114 + i, 65);

fn run_tests_a(s: ints) -> ints =
    let c0 = rec_case(validate_nsf2(build_valid_nsf2(s), 192), 0, 0) in
    let c1 = rec_case(validate_nsf2(w(w(build_valid_nsf2(c0), 112, 0), 113, 0), 192), 1, 0) in
    let c2 = rec_case(validate_nsf2(w(build_valid_nsf2(c1), 107, 4), 192), 2, 0) in
    let c3 = rec_case(validate_nsf2(w(w(build_valid_nsf2(c2), 106, 1), 107, 1), 192), 3, 0) in
    let c4 = rec_case(validate_nsf2(w(w(build_valid_nsf2(c3), 106, 255), 107, 255), 192), 4, 0) in
    let m5 = w(w(w(w(w(w(build_valid_nsf2(c4), 108, 255), 109, 255), 110, 255), 111, 255), 112, 255), 113, 255) in
    let c5 = rec_case(validate_nsf2(m5, 192), 5, 0) in
    let c6 = rec_case(validate_nsf2(w(build_valid_nsf2(c5), 222, 1), 192), 6, 0) in
    let c7 = rec_case(validate_nsf2(w(build_valid_nsf2(c6), 222, 2), 192), 7, 0) in
    let c8 = rec_case(validate_nsf2(w(build_valid_nsf2(c7), 222, 3), 192), 8, 0) in
    let c9 = rec_case(validate_nsf2(w(build_valid_nsf2(c8), 224, 1), 192), 9, 0) in
    let c10 = rec_case(validate_nsf2(w(build_valid_nsf2(c9), 224, 127), 192), 10, 0) in
    let c11 = rec_case(validate_nsf2(w(build_valid_nsf2(c10), 225, 0), 128), 11, 0) in
    let c12 = rec_case(validate_nsf2(build_valid_nsf2(c11), 256), 12, 0) in
    let m13 = w(w(w(w(w(w(w(w(w(w(build_valid_nsf2(c12), 114, 0), 115, 0), 116, 0), 117, 0), 146, 0), 147, 0), 178, 0), 179, 0), 180, 0), 181, 0) in
    let c13 = rec_case(validate_nsf2(m13, 192), 13, 0) in
    let c14 = rec_case(validate_nsf2(w(w(build_valid_nsf2(c13), 114, 32), 115, 126), 192), 14, 0) in
    let m15 = iterate(fill_title_step, 32, build_valid_nsf2(c14), 0) in
    rec_case(validate_nsf2(m15, 192), 15, 0);

fn run_tests_b(s: ints) -> ints =
    let c16 = rec_case(validate_nsf2(build_valid_nsf2(s), 0), 16, 1) in
    let c17 = rec_case(validate_nsf2(build_valid_nsf2(c16), 127), 17, 1) in
    let c18 = rec_case(validate_nsf2(build_valid_nsf2(c17), 5), 18, 1) in
    let c19 = rec_case(validate_nsf2(w(build_valid_nsf2(c18), 100, 79), 192), 19, 2) in
    let c20 = rec_case(validate_nsf2(w(build_valid_nsf2(c19), 101, 65), 192), 20, 2) in
    let c21 = rec_case(validate_nsf2(w(build_valid_nsf2(c20), 102, 88), 192), 21, 2) in
    let c22 = rec_case(validate_nsf2(w(build_valid_nsf2(c21), 103, 78), 192), 22, 2) in
    let c23 = rec_case(validate_nsf2(w(build_valid_nsf2(c22), 104, 27), 192), 23, 2) in
    let c24 = rec_case(validate_nsf2(w(build_valid_nsf2(c23), 105, 0), 192), 24, 3) in
    let c25 = rec_case(validate_nsf2(w(build_valid_nsf2(c24), 105, 1), 192), 25, 3) in
    let c26 = rec_case(validate_nsf2(w(build_valid_nsf2(c25), 105, 3), 192), 26, 3) in
    let c27 = rec_case(validate_nsf2(w(build_valid_nsf2(c26), 106, 0), 192), 27, 4) in
    let c28 = rec_case(validate_nsf2(w(build_valid_nsf2(c27), 107, 0), 192), 28, 5) in
    let c29 = rec_case(validate_nsf2(w(build_valid_nsf2(c28), 107, 5), 192), 29, 5) in
    rec_case(validate_nsf2(w(w(build_valid_nsf2(c29), 108, 255), 109, 127), 192), 30, 6);

fn run_tests_c(s: ints) -> ints =
    let c31 = rec_case(validate_nsf2(w(w(build_valid_nsf2(s), 108, 0), 109, 0), 192), 31, 6) in
    let c32 = rec_case(validate_nsf2(w(w(build_valid_nsf2(c31), 110, 255), 111, 127), 192), 32, 7) in
    let c33 = rec_case(validate_nsf2(w(w(build_valid_nsf2(c32), 110, 0), 111, 0), 192), 33, 7) in
    let c34 = rec_case(validate_nsf2(w(w(build_valid_nsf2(c33), 112, 255), 113, 127), 192), 34, 8) in
    let c35 = rec_case(validate_nsf2(w(w(build_valid_nsf2(c34), 112, 1), 113, 0), 192), 35, 8) in
    let c36 = rec_case(validate_nsf2(w(build_valid_nsf2(c35), 114, 10), 192), 36, 9) in
    let c37 = rec_case(validate_nsf2(w(build_valid_nsf2(c36), 114, 127), 192), 37, 9) in
    let c38 = rec_case(validate_nsf2(w(build_valid_nsf2(c37), 114, 128), 192), 38, 9) in
    let c39 = rec_case(validate_nsf2(w(build_valid_nsf2(c38), 120, 65), 192), 39, 9) in
    let c40 = rec_case(validate_nsf2(w(build_valid_nsf2(c39), 146, 1), 192), 40, 10) in
    let c41 = rec_case(validate_nsf2(w(build_valid_nsf2(c40), 185, 88), 192), 41, 11) in
    let c42 = rec_case(validate_nsf2(w(build_valid_nsf2(c41), 222, 4), 192), 42, 12) in
    let c43 = rec_case(validate_nsf2(w(build_valid_nsf2(c42), 224, 128), 192), 43, 13) in
    let c44 = rec_case(validate_nsf2(w(build_valid_nsf2(c43), 225, 65), 192), 44, 14) in
    rec_case(validate_nsf2(w(w(w(build_valid_nsf2(c44), 225, 255), 226, 255), 227, 255), 256), 45, 14);

fn main(s: ints) -> ints =
    let s0 = w(w(w(s, 0, 1314080306), 1, 0), 2, 0) in
    let sa = run_tests_a(s0) in
    let sb = run_tests_b(sa) in
    let sc = run_tests_c(sb) in
    let p = r(sc, 1) in
    let f = r(sc, 2) in
    let total = p + f in
    let all_ok = (f == 0 && total == 46) ? 1 : 0 in
    let s1 = w(sc, 3, total) in
    w(s1, 4, all_ok);
