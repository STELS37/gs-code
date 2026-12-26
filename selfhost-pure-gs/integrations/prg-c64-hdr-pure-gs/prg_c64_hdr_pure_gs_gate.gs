// prg_c64_hdr_pure_gs_gate.gs
// Pure-GS zero-libc Commodore 64 PC64 (.p00) 26-byte header & raw (.prg)
// load-address bounds validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x50303047 ("P00G")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (46)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..45
//   500: last err code
//   501: last parsed load_addr
//   502: last parsed payload_len
//   503: input buf_len
//   504: input mode (0=.p00, 1=raw .prg)
//   505: fname scan err
//   506: fname saw_nul
//   507: byte-range scan err
//   2000..2031: input header bytes (28 bytes for .p00, 2 bytes for .prg)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

// Error codes:
//   0 = OK
//   1 = ERR_MODE
//   2 = ERR_LEN_SHORT
//   3 = ERR_LEN_OVER
//   4 = ERR_MAGIC
//   5 = ERR_FNAME_CHAR
//   6 = ERR_FNAME_AFTER_NUL
//   7 = ERR_RESERVED
//   8 = ERR_RECORD_SIZE
//   9 = ERR_LOAD_ADDR_WRAP
//  10 = ERR_BYTE_RANGE
//  11 = ERR_FNAME_EMPTY

fn check_byte_range_step(s: ints, i: int, n: int) -> ints =
    let err = r(s, 507) in
    let b = r(s, 2000 + i) in
    let bad = (i < n && (b < 0 || b > 255)) ? 1 : 0 in
    let next_err = (err != 0) ? err : ((bad != 0) ? 10 : 0) in
    w(s, 507, next_err);

fn check_magic_p00(s: ints) -> int =
    let c0 = r(s, 2000) in
    let c1 = r(s, 2001) in
    let c2 = r(s, 2002) in
    let c3 = r(s, 2003) in
    let c4 = r(s, 2004) in
    let c5 = r(s, 2005) in
    let c6 = r(s, 2006) in
    let c7 = r(s, 2007) in
    (c0 == 67 && c1 == 54 && c2 == 52 && c3 == 70 &&
     c4 == 105 && c5 == 108 && c6 == 101 && c7 == 0) ? 0 : 4;

fn check_fname_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 505) in
    let saw_nul = r(s, 506) in
    let b = r(s, 2008 + i) in
    let is_zero = (b == 0) ? 1 : 0 in
    let is_print = (b >= 32 && b <= 126) ? 1 : 0 in
    let new_err =
        (err != 0) ? err :
        ((saw_nul != 0) ? ((is_zero == 0) ? 6 : 0) :
         ((is_zero != 0) ? 0 : ((is_print != 0) ? 0 : 5))) in
    let new_saw = (saw_nul != 0 || is_zero != 0) ? 1 : 0 in
    let s1 = w(s, 505, new_err) in
    w(s1, 506, new_saw);

fn validate_p00_inner(s: ints, buf_len: int) -> ints =
    let s1 = w(s, 507, 0) in
    let s2 = iterate(check_byte_range_step, 28, s1, 28) in
    let range_err = r(s2, 507) in
    let magic_err = check_magic_p00(s2) in
    let f0 = r(s2, 2008) in
    let s3 = w(s2, 505, 0) in
    let s4 = w(s3, 506, 0) in
    let s5 = iterate(check_fname_step, 16, s4, 0) in
    let fname_err = r(s5, 505) in
    let resv = r(s5, 2024) in
    let rec_sz = r(s5, 2025) in
    let lo = r(s5, 2026) in
    let hi = r(s5, 2027) in
    let load_addr = lo + hi * 256 in
    let payload_len = buf_len - 28 in
    let wrap_err = (load_addr + payload_len > 65536) ? 9 : 0 in
    let err =
        (buf_len < 0) ? 3 :
        ((buf_len < 29) ? 2 :
         ((buf_len > 65564) ? 3 :
          ((range_err != 0) ? range_err :
           ((magic_err != 0) ? magic_err :
            ((f0 == 0) ? 11 :
             ((fname_err != 0) ? fname_err :
              ((resv != 0) ? 7 :
               ((rec_sz != 0) ? 8 : wrap_err)))))))) in
    let s6 = w(s5, 500, err) in
    let s7 = w(s6, 501, load_addr) in
    w(s7, 502, payload_len);

fn validate_prg_inner(s: ints, buf_len: int) -> ints =
    let s1 = w(s, 507, 0) in
    let s2 = iterate(check_byte_range_step, 2, s1, 2) in
    let range_err = r(s2, 507) in
    let lo = r(s2, 2000) in
    let hi = r(s2, 2001) in
    let load_addr = lo + hi * 256 in
    let payload_len = buf_len - 2 in
    let wrap_err = (load_addr + payload_len > 65536) ? 9 : 0 in
    let err =
        (buf_len < 0) ? 3 :
        ((buf_len < 3) ? 2 :
         ((buf_len > 65538) ? 3 :
          ((range_err != 0) ? range_err : wrap_err))) in
    let s3 = w(s2, 500, err) in
    let s4 = w(s3, 501, load_addr) in
    w(s4, 502, payload_len);

fn validate_c64(s: ints) -> ints =
    let mode = r(s, 504) in
    let buf_len = r(s, 503) in
    let s1 = (mode == 0) ? validate_p00_inner(s, buf_len) :
             ((mode == 1) ? validate_prg_inner(s, buf_len) :
              w(s, 500, 1)) in
    s1;

fn zero_hdr_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2000 + i, 0);

// Seed a valid PC64 .p00 header: "C64File\0" + "HELLO" + NULs + resv=0 + rec=0 + load_addr=0x0801
fn seed_valid_p00(s: ints, buf_len: int) -> ints =
    let s0 = iterate(zero_hdr_step, 32, s, 0) in
    let s1 = w(s0, 504, 0) in
    let s2 = w(s1, 503, buf_len) in
    let s3 = w(s2, 2000, 67) in   // 'C'
    let s4 = w(s3, 2001, 54) in   // '6'
    let s5 = w(s4, 2002, 52) in   // '4'
    let s6 = w(s5, 2003, 70) in   // 'F'
    let s7 = w(s6, 2004, 105) in  // 'i'
    let s8 = w(s7, 2005, 108) in  // 'l'
    let s9 = w(s8, 2006, 101) in  // 'e'
    let s10 = w(s9, 2007, 0) in   // '\0'
    let s11 = w(s10, 2008, 72) in // 'H'
    let s12 = w(s11, 2009, 69) in // 'E'
    let s13 = w(s12, 2010, 76) in // 'L'
    let s14 = w(s13, 2011, 76) in // 'L'
    let s15 = w(s14, 2012, 79) in // 'O'
    let s16 = w(s15, 2024, 0) in  // reserved
    let s17 = w(s16, 2025, 0) in  // record_size
    let s18 = w(s17, 2026, 1) in  // load_addr lo (0x01)
    w(s18, 2027, 8);              // load_addr hi (0x08 -> 0x0801)

fn seed_full_fname_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2008 + i, 65 + i); // 'A'..'P'

fn seed_valid_prg(s: ints, buf_len: int, lo: int, hi: int) -> ints =
    let s0 = iterate(zero_hdr_step, 32, s, 0) in
    let s1 = w(s0, 504, 1) in
    let s2 = w(s1, 503, buf_len) in
    let s3 = w(s2, 2000, lo) in
    w(s3, 2001, hi);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_c64(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn run_p00_valid(s: ints) -> ints =
    // 0: standard BASIC 0x0801, 256B payload
    let s0 = record_case(seed_valid_p00(s, 284), 0, 0) in
    // 1: ML 0xC000, 4096B payload
    let s1a = seed_valid_p00(s0, 4124) in
    let s1b = w(w(s1a, 2026, 0), 2027, 192) in
    let s1 = record_case(s1b, 1, 0) in
    // 2: min payload 1B at 0x0801
    let s2 = record_case(seed_valid_p00(s1, 29), 2, 0) in
    // 3: exact top-of-RAM 0xFF00 + 256 == 65536
    let s3a = seed_valid_p00(s2, 284) in
    let s3b = w(w(s3a, 2026, 0), 2027, 255) in
    let s3 = record_case(s3b, 3, 0) in
    // 4: full 16-char filename (no NUL inside 8..23), load_addr=0x0000, 1B payload
    let s4a = seed_valid_p00(s3, 29) in
    let s4b = iterate(seed_full_fname_step, 16, s4a, 0) in
    let s4c = w(w(s4b, 2026, 0), 2027, 0) in
    let s4 = record_case(s4c, 4, 0) in
    // 5: max 64KB payload at 0x0000 (buf_len=65564)
    let s5a = seed_valid_p00(s4, 65564) in
    let s5b = w(w(s5a, 2026, 0), 2027, 0) in
    record_case(s5b, 5, 0);

fn run_mode_and_len(s: ints) -> ints =
    // 6: mode=2 -> ERR_MODE(1)
    let s6 = record_case(w(seed_valid_p00(s, 284), 504, 2), 6, 1) in
    // 7: mode=-1 -> ERR_MODE(1)
    let s7 = record_case(w(seed_valid_p00(s6, 284), 504, -1), 7, 1) in
    // 8: buf_len=28 -> ERR_LEN_SHORT(2)
    let s8 = record_case(seed_valid_p00(s7, 28), 8, 2) in
    // 9: buf_len=26 -> ERR_LEN_SHORT(2)
    let s9 = record_case(seed_valid_p00(s8, 26), 9, 2) in
    // 10: buf_len=0 -> ERR_LEN_SHORT(2)
    let s10 = record_case(seed_valid_p00(s9, 0), 10, 2) in
    // 11: buf_len=65565 -> ERR_LEN_OVER(3)
    record_case(seed_valid_p00(s10, 65565), 11, 3);

fn run_magic_tests(s: ints) -> ints =
    let s12 = record_case(w(seed_valid_p00(s, 284), 2000, 68), 12, 4) in
    let s13 = record_case(w(seed_valid_p00(s12, 284), 2001, 55), 13, 4) in
    let s14 = record_case(w(seed_valid_p00(s13, 284), 2002, 53), 14, 4) in
    let s15 = record_case(w(seed_valid_p00(s14, 284), 2003, 102), 15, 4) in
    let s16 = record_case(w(seed_valid_p00(s15, 284), 2004, 73), 16, 4) in
    let s17 = record_case(w(seed_valid_p00(s16, 284), 2005, 76), 17, 4) in
    let s18 = record_case(w(seed_valid_p00(s17, 284), 2006, 69), 18, 4) in
    record_case(w(seed_valid_p00(s18, 284), 2007, 32), 19, 4);

fn run_fname_tests(s: ints) -> ints =
    // 20: empty filename (buf[8]==0) -> ERR_FNAME_EMPTY(11)
    let s20 = record_case(w(seed_valid_p00(s, 284), 2008, 0), 20, 11) in
    // 21: control byte 0x07 at buf[8] -> ERR_FNAME_CHAR(5)
    let s21 = record_case(w(seed_valid_p00(s20, 284), 2008, 7), 21, 5) in
    // 22: control byte 0x1F at buf[12] -> ERR_FNAME_CHAR(5)
    let s22 = record_case(w(seed_valid_p00(s21, 284), 2012, 31), 22, 5) in
    // 23: DEL 0x7F at buf[10] -> ERR_FNAME_CHAR(5)
    let s23 = record_case(w(seed_valid_p00(s22, 284), 2010, 127), 23, 5) in
    // 24: non-ASCII 0x80 at buf[23] -> ERR_FNAME_CHAR(5)
    let s24a = iterate(seed_full_fname_step, 16, seed_valid_p00(s23, 284), 0) in
    let s24 = record_case(w(s24a, 2023, 128), 24, 5) in
    // 25: trailing non-zero after NUL (buf[13]=0, buf[14]='X') -> ERR_FNAME_AFTER_NUL(6)
    let s25 = record_case(w(seed_valid_p00(s24, 284), 2014, 88), 25, 6) in
    // 26: trailing non-zero at end (buf[13]=0, buf[23]=1) -> ERR_FNAME_AFTER_NUL(6)
    record_case(w(seed_valid_p00(s25, 284), 2023, 1), 26, 6);

fn run_resv_rec_and_addr(s: ints) -> ints =
    // 27: reserved=1 -> ERR_RESERVED(7)
    let s27 = record_case(w(seed_valid_p00(s, 284), 2024, 1), 27, 7) in
    // 28: reserved=255 -> ERR_RESERVED(7)
    let s28 = record_case(w(seed_valid_p00(s27, 284), 2024, 255), 28, 7) in
    // 29: record_size=1 -> ERR_RECORD_SIZE(8)
    let s29 = record_case(w(seed_valid_p00(s28, 284), 2025, 1), 29, 8) in
    // 30: record_size=128 -> ERR_RECORD_SIZE(8)
    let s30 = record_case(w(seed_valid_p00(s29, 284), 2025, 128), 30, 8) in
    // 31: wrap 0xFFFF + 2 -> ERR_LOAD_ADDR_WRAP(9)
    let s31a = w(w(seed_valid_p00(s30, 30), 2026, 255), 2027, 255) in
    let s31 = record_case(s31a, 31, 9) in
    // 32: wrap 0xFF00 + 257 -> ERR_LOAD_ADDR_WRAP(9)
    let s32a = w(w(seed_valid_p00(s31, 285), 2026, 0), 2027, 255) in
    let s32 = record_case(s32a, 32, 9) in
    // 33: wrap 0x0801 + 65536 -> ERR_LOAD_ADDR_WRAP(9)
    let s33 = record_case(seed_valid_p00(s32, 65564), 33, 9) in
    // 34: byte range buf[26]=256 -> ERR_BYTE_RANGE(10)
    let s34 = record_case(w(seed_valid_p00(s33, 284), 2026, 256), 34, 10) in
    // 35: byte range buf[27]=-1 -> ERR_BYTE_RANGE(10)
    record_case(w(seed_valid_p00(s34, 284), 2027, -1), 35, 10);

fn run_raw_prg_tests(s: ints) -> ints =
    // 36: valid .prg BASIC 0x0801, 2048B payload
    let s36 = record_case(seed_valid_prg(s, 2050, 1, 8), 36, 0) in
    // 37: valid .prg min 0x0000, 1B payload
    let s37 = record_case(seed_valid_prg(s36, 3, 0, 0), 37, 0) in
    // 38: valid .prg exact top-of-RAM 0xFFFF, 1B payload
    let s38 = record_case(seed_valid_prg(s37, 3, 255, 255), 38, 0) in
    // 39: valid .prg full 64KB 0x0000, 65536B payload
    let s39 = record_case(seed_valid_prg(s38, 65538, 0, 0), 39, 0) in
    // 40: .prg short buf_len=2 -> ERR_LEN_SHORT(2)
    let s40 = record_case(seed_valid_prg(s39, 2, 1, 8), 40, 2) in
    // 41: .prg short buf_len=0 -> ERR_LEN_SHORT(2)
    let s41 = record_case(seed_valid_prg(s40, 0, 1, 8), 41, 2) in
    // 42: .prg oversized buf_len=65539 -> ERR_LEN_OVER(3)
    let s42 = record_case(seed_valid_prg(s41, 65539, 0, 0), 42, 3) in
    // 43: .prg wrap 0xFFFF + 2 -> ERR_LOAD_ADDR_WRAP(9)
    let s43 = record_case(seed_valid_prg(s42, 4, 255, 255), 43, 9) in
    // 44: .prg wrap 0x0001 + 65536 -> ERR_LOAD_ADDR_WRAP(9)
    let s44 = record_case(seed_valid_prg(s43, 65538, 1, 0), 44, 9) in
    // 45: .prg out-of-range buf[0]=256 -> ERR_BYTE_RANGE(10)
    record_case(seed_valid_prg(s44, 2050, 256, 8), 45, 10);

fn tally_step(s: ints, i: int, _p: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let pass = r(s, 1) in
    let fail = r(s, 2) in
    let s1 = w(s, 1, pass + ((ok == 1) ? 1 : 0)) in
    w(s1, 2, fail + ((ok == 1) ? 0 : 1));

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(s, 0, 1345335367) in // 0x50303047 ("P00G")
    let s1 = w(s0, 1, 0) in
    let s2 = w(s1, 2, 0) in
    let s3 = w(s2, 3, total) in
    let s4 = iterate(tally_step, total, s3, 0) in
    let pass = r(s4, 1) in
    let fail = r(s4, 2) in
    w(s4, 4, (pass == total && fail == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = run_p00_valid(s) in
    let s2 = run_mode_and_len(s1) in
    let s3 = run_magic_tests(s2) in
    let s4 = run_fname_tests(s3) in
    let s5 = run_resv_rec_and_addr(s4) in
    let s6 = run_raw_prg_tests(s5) in
    finalize_summary(s6, 46);
