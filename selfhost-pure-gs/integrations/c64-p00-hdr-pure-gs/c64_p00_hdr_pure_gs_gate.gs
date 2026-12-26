// c64_p00_hdr_pure_gs_gate.gs
// Pure-GS zero-libc Commodore 64 PC64 (.p00/.s00/.u00/.r00)
// 26-byte container header validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x50303048 ("P00H")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: last parsed record_size (byte 0x19)
//   502: last parsed fname_len (1..16)
//   503: input mode (0=header-only >=26, 1=full PRG >=28)
//   504: input buf_len
//   505: fname scan err
//   506: fname scan saw_nul
//   507: fname scan len
//   508: byte-range scan err
//   2000..2255: input bytes

// Error codes:
//   0 = OK
//   1 = ERR_LEN_SHORT (< 26)
//   2 = ERR_LEN_OVER (> 256)
//   3 = ERR_BYTE_RANGE (byte < 0 or > 255)
//   4 = ERR_SIGNATURE (not "C64File\x00")
//   5 = ERR_FNAME_EMPTY
//   6 = ERR_FNAME_CHAR (not 0x20..0x7E)
//   7 = ERR_FNAME_AFTER_NUL (non-zero after 0x00 padding)
//   8 = ERR_TERM_NONZERO (byte 0x18 != 0x00)
//   9 = ERR_RECORD_SIZE (byte 0x19 == 255)
//  10 = ERR_MODE (not 0 or 1)
//  11 = ERR_PRG_PAYLOAD_SHORT (mode==1 && buf_len < 28)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn check_byte_step(s: ints, i: int, _p: int) -> ints =
    let n = r(s, 504) in
    let err = r(s, 508) in
    let b = r(s, 2000 + i) in
    let bad = (i < n && (b < 0 || b > 255)) ? 1 : 0 in
    let next_err = (err != 0) ? err : ((bad != 0) ? 3 : 0) in
    w(s, 508, next_err);

fn check_sig(s: ints) -> int =
    let c0 = r(s, 2000) in
    let c1 = r(s, 2001) in
    let c2 = r(s, 2002) in
    let c3 = r(s, 2003) in
    let c4 = r(s, 2004) in
    let c5 = r(s, 2005) in
    let c6 = r(s, 2006) in
    let c7 = r(s, 2007) in
    // "C64File\x00" = 67,54,52,70,105,108,101,0
    (c0 == 67 && c1 == 54 && c2 == 52 && c3 == 70 &&
     c4 == 105 && c5 == 108 && c6 == 101 && c7 == 0) ? 0 : 4;

fn fname_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 505) in
    let saw_nul = r(s, 506) in
    let flen = r(s, 507) in
    let b = r(s, 2008 + i) in
    let is_nul = (b == 0) ? 1 : 0 in
    let is_print = (b >= 32 && b <= 126) ? 1 : 0 in
    let new_err =
        (err != 0) ? err :
        (i == 0 && is_nul != 0) ? 5 :
        (saw_nul != 0 && is_nul == 0) ? 7 :
        (saw_nul == 0 && is_nul == 0 && is_print == 0) ? 6 : 0 in
    let next_saw = (saw_nul != 0 || is_nul != 0) ? 1 : 0 in
    let next_len = (new_err == 0 && saw_nul == 0 && is_nul == 0) ? (flen + 1) : flen in
    let s1 = w(s, 505, new_err) in
    let s2 = w(s1, 506, next_saw) in
    w(s2, 507, next_len);

fn validate_p00_body(s: ints, n: int, mode: int) -> ints =
    let s1 = w(s, 505, 0) in
    let s2 = w(s1, 506, 0) in
    let s3 = w(s2, 507, 0) in
    let s4 = iterate(fname_step, 16, s3, 0) in
    let ferr = r(s4, 505) in
    let flen = r(s4, 507) in
    let term_b = r(s4, 2024) in
    let rec_sz = r(s4, 2025) in
    let serr = check_sig(s4) in
    let final_err =
        (serr != 0) ? serr :
        (ferr != 0) ? ferr :
        (term_b != 0) ? 8 :
        (rec_sz == 255) ? 9 :
        (mode == 1 && n < 28) ? 11 : 0 in
    let s5 = w(s4, 501, rec_sz) in
    let s6 = w(s5, 502, flen) in
    w(s6, 500, final_err);

fn validate_p00(s: ints, n: int, mode: int) -> ints =
    let s1 = w(s, 503, mode) in
    let s2 = w(s1, 504, n) in
    let s3 = w(s2, 508, 0) in
    let s4 = iterate(check_byte_step, 256, s3, 0) in
    let berr = r(s4, 508) in
    let herr =
        (mode != 0 && mode != 1) ? 10 :
        (n < 26) ? 1 :
        (n > 256) ? 2 :
        (berr != 0) ? berr : 0 in
    (herr != 0) ? w(s4, 500, herr) : validate_p00_body(s4, n, mode);

// Builders
fn clear_step(s: ints, i: int, _p: int) -> ints = w(s, 2000 + i, 0);
fn clear_buf(s: ints) -> ints = iterate(clear_step, 256, s, 0);

fn put_sig(s: ints) -> ints =
    let s1 = w(s, 2000, 67) in  // 'C'
    let s2 = w(s1, 2001, 54) in // '6'
    let s3 = w(s2, 2002, 52) in // '4'
    let s4 = w(s3, 2003, 70) in // 'F'
    let s5 = w(s4, 2004, 105) in // 'i'
    let s6 = w(s5, 2005, 108) in // 'l'
    let s7 = w(s6, 2006, 101) in // 'e'
    w(s7, 2007, 0);              // '\0'

fn put_name_hello(s: ints) -> ints =
    let s1 = w(s, 2008, 72) in   // 'H'
    let s2 = w(s1, 2009, 69) in  // 'E'
    let s3 = w(s2, 2010, 76) in  // 'L'
    let s4 = w(s3, 2011, 76) in  // 'L'
    w(s4, 2012, 79);             // 'O'

fn fill_name16_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2008 + i, 65 + (i % 26)); // 'A'..'P'

fn build_valid_p00(s: ints) -> ints =
    let s1 = clear_buf(s) in
    let s2 = put_sig(s1) in
    let s3 = put_name_hello(s2) in
    // 0x18 == 0, 0x19 == 0 (PRG/SEQ/USR), 0x1A..0x1B = load addr 0x0801
    let s4 = w(s3, 2026, 1) in
    w(s4, 2027, 8);

fn build_valid_rel(s: ints, rec_sz: int) -> ints =
    w(build_valid_p00(s), 2025, rec_sz);

fn build_valid_16char(s: ints) -> ints =
    let s1 = clear_buf(s) in
    let s2 = put_sig(s1) in
    iterate(fill_name16_step, 16, s2, 0);

fn record_slot(s: ints, idx: int, expected: int, slot: int) -> ints =
    let got = r(s, slot) in
    let ok = (got == expected) ? 1 : 0 in
    let base = 10 + idx * 3 in
    let s1 = w(s, base, ok) in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let p = r(s3, 1) in
    let f = r(s3, 2) in
    let s4 = w(s3, 1, p + ok) in
    w(s4, 2, f + (1 - ok));

fn rc(s: ints, idx: int, expected: int) -> ints = record_slot(s, idx, expected, 500);

// --- 44 Self-Test Vectors (idx 0..43) ---

fn tests_a(s: ints) -> ints =
    // 0: valid header-only (26 bytes, mode 0)
    let s0 = rc(validate_p00(build_valid_p00(s), 26, 0), 0, 0) in
    // 1: parsed fname_len == 5 ("HELLO")
    let s1 = record_slot(s0, 1, 5, 502) in
    // 2: parsed record_size == 0
    let s2 = record_slot(s1, 2, 0, 501) in
    // 3: valid full PRG (28 bytes, mode 1)
    let s3 = rc(validate_p00(build_valid_p00(s2), 28, 1), 3, 0) in
    // 4: valid full PRG with extra payload (64 bytes, mode 1)
    let s4 = rc(validate_p00(build_valid_p00(s3), 64, 1), 4, 0) in
    // 5: valid REL with record_size == 1
    let s5 = rc(validate_p00(build_valid_rel(s4, 1), 26, 0), 5, 0) in
    // 6: valid REL with record_size == 127
    let s6 = rc(validate_p00(build_valid_rel(s5, 127), 26, 0), 6, 0) in
    // 7: valid REL with record_size == 254 (max valid)
    let s7 = rc(validate_p00(build_valid_rel(s6, 254), 26, 0), 7, 0) in
    // 8: parsed record_size == 254
    let s8 = record_slot(s7, 8, 254, 501) in
    // 9: valid 16-char full filename (no padding)
    rc(validate_p00(build_valid_16char(s8), 26, 0), 9, 0);

fn tests_b(s: ints) -> ints =
    // 10: parsed fname_len == 16
    let s0 = record_slot(s, 10, 16, 502) in
    // 11: valid filename with space (0x20)
    let s1 = rc(validate_p00(w(build_valid_p00(s0), 2010, 32), 26, 0), 11, 0) in
    // 12: valid filename with '~' (0x7E max printable)
    let s2 = rc(validate_p00(w(build_valid_p00(s1), 2010, 126), 26, 0), 12, 0) in
    // 13: valid 1-char filename
    let b1 = w(clear_buf(s2), 2008, 65) in
    let s3 = rc(validate_p00(put_sig(b1), 26, 0), 13, 0) in
    // 14: parsed fname_len == 1
    let s4 = record_slot(s3, 14, 1, 502) in
    // 15: invalid mode == 2
    let s5 = rc(validate_p00(build_valid_p00(s4), 26, 2), 15, 10) in
    // 16: invalid mode == -1
    let s6 = rc(validate_p00(build_valid_p00(s5), 26, -1), 16, 10) in
    // 17: truncated 0 bytes
    let s7 = rc(validate_p00(clear_buf(s6), 0, 0), 17, 1) in
    // 18: truncated 8 bytes
    let s8 = rc(validate_p00(build_valid_p00(s7), 8, 0), 18, 1) in
    // 19: truncated 25 bytes (1 byte short of header)
    rc(validate_p00(build_valid_p00(s8), 25, 0), 19, 1);

fn tests_c(s: ints) -> ints =
    // 20: full PRG mode with 26 bytes -> ERR_PRG_PAYLOAD_SHORT (11)
    let s0 = rc(validate_p00(build_valid_p00(s), 26, 1), 20, 11) in
    // 21: full PRG mode with 27 bytes -> ERR_PRG_PAYLOAD_SHORT (11)
    let s1 = rc(validate_p00(build_valid_p00(s0), 27, 1), 21, 11) in
    // 22: buffer length > 256
    let s2 = rc(validate_p00(build_valid_p00(s1), 257, 0), 22, 2) in
    // 23: negative byte in buffer
    let s3 = rc(validate_p00(w(build_valid_p00(s2), 2002, -1), 26, 0), 23, 3) in
    // 24: byte > 255 in buffer
    let s4 = rc(validate_p00(w(build_valid_p00(s3), 2015, 256), 26, 0), 24, 3) in
    // 25: bad signature byte 0 ('D')
    let s5 = rc(validate_p00(w(build_valid_p00(s4), 2000, 68), 26, 0), 25, 4) in
    // 26: bad signature byte 1 ('7')
    let s6 = rc(validate_p00(w(build_valid_p00(s5), 2001, 55), 26, 0), 26, 4) in
    // 27: bad signature byte 3 ('f')
    let s7 = rc(validate_p00(w(build_valid_p00(s6), 2003, 102), 26, 0), 27, 4) in
    // 28: bad signature byte 6 ('a')
    let s8 = rc(validate_p00(w(build_valid_p00(s7), 2006, 97), 26, 0), 28, 4) in
    // 29: bad signature byte 7 (non-NUL 0x20)
    rc(validate_p00(w(build_valid_p00(s8), 2007, 32), 26, 0), 29, 4);

fn tests_d(s: ints) -> ints =
    // 30: empty filename (byte 0x08 == 0x00)
    let s0 = rc(validate_p00(put_sig(clear_buf(s)), 26, 0), 30, 5) in
    // 31: control char 0x01 at fname[0]
    let s1 = rc(validate_p00(w(build_valid_p00(s0), 2008, 1), 26, 0), 31, 6) in
    // 32: control char 0x0A (LF) in filename
    let s2 = rc(validate_p00(w(build_valid_p00(s1), 2010, 10), 26, 0), 32, 6) in
    // 33: control char 0x1F in filename
    let s3 = rc(validate_p00(w(build_valid_p00(s2), 2010, 31), 26, 0), 33, 6) in
    // 34: DEL char 0x7F in filename
    let s4 = rc(validate_p00(w(build_valid_p00(s3), 2010, 127), 26, 0), 34, 6) in
    // 35: high byte 0x80 in filename
    let s5 = rc(validate_p00(w(build_valid_p00(s4), 2010, 128), 26, 0), 35, 6) in
    // 36: high byte 0xFF in filename
    let s6 = rc(validate_p00(w(build_valid_p00(s5), 2012, 255), 26, 0), 36, 6) in
    // 37: non-zero byte right after NUL padding (0x0E)
    let s7 = rc(validate_p00(w(build_valid_p00(s6), 2014, 65), 26, 0), 37, 7) in
    // 38: non-zero byte at end of filename after NUL padding (0x17)
    let s8 = rc(validate_p00(w(build_valid_p00(s7), 2023, 66), 26, 0), 38, 7) in
    // 39: byte 0x18 terminator non-zero (0x01)
    rc(validate_p00(w(build_valid_p00(s8), 2024, 1), 26, 0), 39, 8);

fn tests_e(s: ints) -> ints =
    // 40: byte 0x18 terminator non-zero (0x20)
    let s0 = rc(validate_p00(w(build_valid_p00(s), 2024, 32), 26, 0), 40, 8) in
    // 41: invalid record_size == 255
    let s1 = rc(validate_p00(build_valid_rel(s0, 255), 26, 0), 41, 9) in
    // 42: invalid record_size == 255 in full mode
    let s2 = rc(validate_p00(build_valid_rel(s1, 255), 28, 1), 42, 9) in
    // 43: valid REL full payload (32 bytes, rec_sz=64)
    rc(validate_p00(build_valid_rel(s2, 64), 32, 1), 43, 0);

fn finalize(s: ints) -> ints =
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 0, 1345335368) in // 0x50303048 "P00H"
    let s2 = w(s1, 3, 44) in
    w(s2, 4, (p == 44 && f == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = tests_a(s) in
    let s2 = tests_b(s1) in
    let s3 = tests_c(s2) in
    let s4 = tests_d(s3) in
    let s5 = tests_e(s4) in
    finalize(s5);
