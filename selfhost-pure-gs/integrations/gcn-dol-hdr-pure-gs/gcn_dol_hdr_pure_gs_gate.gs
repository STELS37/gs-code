// gcn_dol_hdr_pure_gs_gate.gs
// Pure-GS zero-libc Nintendo GameCube / Wii (.dol) 256-byte executable header validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 signed i32 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x444F4C47 ("DOLG")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: input buf_len
//   502: byte-range scan err
//   503: reserved scan err
//   504: section scan err
//   505: nonempty text section count
//   2000..2255: 256-byte .dol header

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

// Error codes:
//   0 = ERR_OK
//   1 = ERR_LEN_SHORT
//   2 = ERR_LEN_OVER
//   3 = ERR_BYTE_RANGE
//   4 = ERR_RESERVED
//   5 = ERR_OVERFLOW
//   6 = ERR_SEC_OFFSET
//   7 = ERR_SEC_BOUNDS
//   8 = ERR_NO_TEXT
//   9 = ERR_ENTRY_ZERO
//  10 = ERR_ENTRY_ALIGN
//  11 = ERR_EMPTY_SEC_OFF

fn be32_safe(s: ints, off: int) -> int =
    let b0 = r(s, 2000 + off) in
    let b1 = r(s, 2000 + off + 1) in
    let b2 = r(s, 2000 + off + 2) in
    let b3 = r(s, 2000 + off + 3) in
    (b0 >= 128) ? -1 : (b0 * 16777216 + b1 * 65536 + b2 * 256 + b3);

fn check_byte_range_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 502) in
    let b = r(s, 2000 + i) in
    let bad = (b < 0 || b > 255) ? 1 : 0 in
    w(s, 502, (err != 0) ? err : ((bad != 0) ? 3 : 0));

fn check_reserved_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 503) in
    let b = r(s, 2228 + i) in // 0xE4..0xFF (28 bytes)
    w(s, 503, (err != 0) ? err : ((b != 0) ? 4 : 0));

fn check_section_step(s: ints, i: int, buf_len: int) -> ints =
    let err = r(s, 504) in
    let tcnt = r(s, 505) in
    let sec_off = be32_safe(s, i * 4) in         // 0x00..0x47
    let sec_sz = be32_safe(s, 144 + i * 4) in    // 0x90..0xD7
    let is_ovf = (sec_off < 0 || sec_sz < 0) ? 1 : 0 in
    let new_err =
        (err != 0) ? err :
        ((is_ovf == 1) ? 5 :
         ((sec_sz == 0) ? ((sec_off != 0) ? 11 : 0) :
          ((sec_off < 256) ? 6 :
           ((sec_off > buf_len || sec_sz > buf_len - sec_off) ? 7 : 0)))) in
    let new_tcnt = (i < 7 && is_ovf == 0 && sec_sz > 0) ? (tcnt + 1) : tcnt in
    let s1 = w(s, 504, new_err) in
    w(s1, 505, new_tcnt);

fn validate_dol(s: ints) -> ints =
    let buf_len = r(s, 501) in
    let s1 = w(s, 502, 0) in
    let s2 = iterate(check_byte_range_step, 256, s1, 0) in
    let range_err = r(s2, 502) in

    let s3 = w(s2, 503, 0) in
    let s4 = iterate(check_reserved_step, 28, s3, 0) in
    let resv_err = r(s4, 503) in

    let s5 = w(s4, 504, 0) in
    let s6 = w(s5, 505, 0) in
    let s7 = iterate(check_section_step, 18, s6, buf_len) in
    let sec_err = r(s7, 504) in
    let text_cnt = r(s7, 505) in

    let bss_sz = be32_safe(s7, 220) in // 0xDC
    let eb0 = r(s7, 2224) in           // 0xE0
    let eb1 = r(s7, 2225) in
    let eb2 = r(s7, 2226) in
    let eb3 = r(s7, 2227) in
    let entry_zero = (eb0 == 0 && eb1 == 0 && eb2 == 0 && eb3 == 0) ? 1 : 0 in
    let entry_mis = (eb3 % 4 != 0) ? 1 : 0 in

    let err =
        (buf_len < 256) ? 1 :
        ((buf_len > 134217728) ? 2 :
         ((range_err != 0) ? range_err :
          ((resv_err != 0) ? resv_err :
           ((sec_err != 0) ? sec_err :
            ((bss_sz < 0) ? 5 :
             ((text_cnt < 1) ? 8 :
              ((entry_zero == 1) ? 9 :
               ((entry_mis == 1) ? 10 : 0)))))))) in
    w(s7, 500, err);

fn zero_hdr_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2000 + i, 0);

fn wbe32(s: ints, off: int, b0: int, b1: int, b2: int, b3: int) -> ints =
    let s1 = w(s, 2000 + off, b0) in
    let s2 = w(s1, 2000 + off + 1, b1) in
    let s3 = w(s2, 2000 + off + 2, b2) in
    w(s3, 2000 + off + 3, b3);

// Seed minimal valid GameCube .dol header:
//   text0: off=0x00000100, addr=0x80003100, size=0x00001000
//   entry: 0x80003100, buf_len=0x1100 (4352)
fn seed_valid_dol(s: ints, buf_len: int) -> ints =
    let s0 = iterate(zero_hdr_step, 256, s, 0) in
    let s1 = w(s0, 501, buf_len) in
    let s2 = wbe32(s1, 0, 0, 0, 1, 0) in         // text0.off = 0x100
    let s3 = wbe32(s2, 72, 128, 0, 49, 0) in     // text0.addr = 0x80003100
    let s4 = wbe32(s3, 144, 0, 0, 16, 0) in      // text0.size = 0x1000
    wbe32(s4, 224, 128, 0, 49, 0);               // entry = 0x80003100

fn seed_all_text_step(s: ints, i: int, _p: int) -> ints =
    let s1 = wbe32(s, i * 4, 0, 0, 1, 0) in
    wbe32(s1, 144 + i * 4, 0, 0, 1, 0);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_dol(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn run_valid_tests(s: ints) -> ints =
    let s0 = record_case(seed_valid_dol(s, 4352), 0, 0) in
    let s1a = wbe32(seed_valid_dol(s0, 8448), 28, 0, 0, 17, 0) in // data0.off = 0x1100
    let s1b = wbe32(s1a, 172, 0, 0, 16, 0) in                     // data0.size = 0x1000
    let s1c = wbe32(s1b, 216, 128, 16, 0, 0) in                   // bss_addr = 0x80100000
    let s1 = record_case(wbe32(s1c, 220, 0, 0, 64, 0), 1, 0) in   // bss_size = 0x4000
    let s2 = record_case(wbe32(seed_valid_dol(s1, 320), 144, 0, 0, 0, 64), 2, 0) in
    let s3a = wbe32(seed_valid_dol(s2, 4352), 24, 0, 0, 1, 0) in  // text6.off = 0x100
    let s3b = wbe32(s3a, 168, 0, 0, 0, 32) in                     // text6.size = 32
    let s3c = wbe32(s3b, 68, 0, 0, 2, 0) in                       // data10.off = 0x200
    let s3 = record_case(wbe32(s3c, 212, 0, 0, 0, 64), 3, 0) in   // data10.size = 64
    let s4 = record_case(wbe32(seed_valid_dol(s3, 2097152), 224, 128, 0, 64, 0), 4, 0) in
    record_case(seed_valid_dol(s4, 4352), 5, 0);

fn run_len_range_resv(s: ints) -> ints =
    let s6 = record_case(seed_valid_dol(s, 255), 6, 1) in
    let s7 = record_case(seed_valid_dol(s6, 0), 7, 1) in
    let s8 = record_case(seed_valid_dol(s7, 134217729), 8, 2) in
    let s9 = record_case(w(seed_valid_dol(s8, 4352), 2000, 256), 9, 3) in
    let s10 = record_case(w(seed_valid_dol(s9, 4352), 2255, -1), 10, 3) in
    let s11 = record_case(w(seed_valid_dol(s10, 4352), 2228, 1), 11, 4) in
    let s12 = record_case(w(seed_valid_dol(s11, 4352), 2240, 255), 12, 4) in
    let s13 = record_case(w(seed_valid_dol(s12, 4352), 2255, 1), 13, 4) in
    record_case(w(seed_valid_dol(s13, 4352), 2232, 128), 14, 4);

fn run_overflow_and_sec_off(s: ints) -> ints =
    let s15 = record_case(wbe32(seed_valid_dol(s, 4352), 0, 128, 0, 1, 0), 15, 5) in
    let s16 = record_case(wbe32(seed_valid_dol(s15, 4352), 144, 128, 0, 16, 0), 16, 5) in
    let s17a = wbe32(seed_valid_dol(s16, 4352), 28, 255, 0, 1, 0) in
    let s17 = record_case(wbe32(s17a, 172, 0, 0, 1, 0), 17, 5) in
    let s18a = wbe32(seed_valid_dol(s17, 4352), 68, 0, 0, 1, 0) in
    let s18 = record_case(wbe32(s18a, 212, 129, 0, 0, 0), 18, 5) in
    let s19 = record_case(wbe32(seed_valid_dol(s18, 4352), 220, 128, 0, 0, 0), 19, 5) in
    let s20 = record_case(wbe32(seed_valid_dol(s19, 4352), 0, 0, 0, 0, 0), 20, 6) in
    let s21 = record_case(wbe32(seed_valid_dol(s20, 4352), 0, 0, 0, 0, 255), 21, 6) in
    let s22a = wbe32(seed_valid_dol(s21, 4352), 28, 0, 0, 0, 128) in
    let s22 = record_case(wbe32(s22a, 172, 0, 0, 2, 0), 22, 6) in
    let s23a = wbe32(seed_valid_dol(s22, 4352), 24, 0, 0, 0, 200) in
    record_case(wbe32(s23a, 168, 0, 0, 0, 16), 23, 6);

fn run_bounds_and_entry(s: ints) -> ints =
    let s24 = record_case(seed_valid_dol(s, 4351), 24, 7) in
    let s25 = record_case(wbe32(seed_valid_dol(s24, 4352), 0, 0, 0, 32, 0), 25, 7) in
    let s26a = wbe32(seed_valid_dol(s25, 4352), 28, 0, 0, 16, 0) in
    let s26 = record_case(wbe32(s26a, 172, 0, 0, 16, 0), 26, 7) in
    let s27a = wbe32(seed_valid_dol(s26, 4352), 68, 0, 0, 1, 0) in
    let s27 = record_case(wbe32(s27a, 212, 0, 1, 0, 0), 27, 7) in
    let s28 = record_case(wbe32(seed_valid_dol(s27, 4352), 144, 127, 255, 255, 240), 28, 7) in
    // 29: no text sections (only data0)
    let s29a = iterate(zero_hdr_step, 256, s28, 0) in
    let s29b = w(s29a, 501, 4352) in
    let s29c = wbe32(s29b, 28, 0, 0, 1, 0) in
    let s29d = wbe32(s29c, 172, 0, 0, 1, 0) in
    let s29 = record_case(wbe32(s29d, 224, 128, 0, 49, 0), 29, 8) in
    // 30: all 18 sections empty
    let s30a = iterate(zero_hdr_step, 256, s29, 0) in
    let s30b = w(s30a, 501, 4352) in
    let s30 = record_case(wbe32(s30b, 224, 128, 0, 49, 0), 30, 8) in
    // 31..34: entry zero & misaligned
    let s31 = record_case(wbe32(seed_valid_dol(s30, 4352), 224, 0, 0, 0, 0), 31, 9) in
    let s32 = record_case(wbe32(seed_valid_dol(s31, 4352), 224, 128, 0, 49, 1), 32, 10) in
    let s33 = record_case(wbe32(seed_valid_dol(s32, 4352), 224, 128, 0, 49, 2), 33, 10) in
    record_case(wbe32(seed_valid_dol(s33, 4352), 224, 128, 0, 49, 3), 34, 10);

fn run_edge_cases(s: ints) -> ints =
    // 35..37: non-zero offset on empty section
    let s35 = record_case(wbe32(seed_valid_dol(s, 4352), 4, 0, 0, 1, 0), 35, 11) in
    let s36 = record_case(wbe32(seed_valid_dol(s35, 4352), 28, 0, 0, 2, 0), 36, 11) in
    let s37 = record_case(wbe32(seed_valid_dol(s36, 4352), 68, 0, 0, 0, 1), 37, 11) in
    // 38: text1 only (text0 empty) -> OK
    let s38a = iterate(zero_hdr_step, 256, s37, 0) in
    let s38b = w(s38a, 501, 4352) in
    let s38c = wbe32(s38b, 4, 0, 0, 1, 0) in
    let s38d = wbe32(s38c, 148, 0, 0, 1, 0) in
    let s38 = record_case(wbe32(s38d, 224, 128, 0, 49, 0), 38, 0) in
    // 39: all 7 text sections populated -> OK
    let s39a = iterate(zero_hdr_step, 256, s38, 0) in
    let s39b = w(s39a, 501, 4352) in
    let s39c = iterate(seed_all_text_step, 7, s39b, 0) in
    let s39 = record_case(wbe32(s39c, 224, 128, 0, 49, 0), 39, 0) in
    // 40..43: entry ok, off-by-one bounds, exact bounds, max 128MiB
    let s40 = record_case(wbe32(seed_valid_dol(s39, 4352), 224, 129, 32, 0, 4), 40, 0) in
    let s41 = record_case(seed_valid_dol(s40, 4351), 41, 7) in
    let s42 = record_case(seed_valid_dol(s41, 4352), 42, 0) in
    record_case(seed_valid_dol(s42, 134217728), 43, 0);

fn tally_step(s: ints, i: int, _p: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let pass = r(s, 1) in
    let fail = r(s, 2) in
    let s1 = w(s, 1, pass + ((ok == 1) ? 1 : 0)) in
    w(s1, 2, fail + ((ok == 1) ? 0 : 1));

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(s, 0, 1146047559) in // 0x444F4C47 ("DOLG")
    let s1 = w(s0, 1, 0) in
    let s2 = w(s1, 2, 0) in
    let s3 = w(s2, 3, total) in
    let s4 = iterate(tally_step, total, s3, 0) in
    let pass = r(s4, 1) in
    let fail = r(s4, 2) in
    w(s4, 4, (pass == total && fail == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = run_valid_tests(s) in
    let s2 = run_len_range_resv(s1) in
    let s3 = run_overflow_and_sec_off(s2) in
    let s4 = run_bounds_and_entry(s3) in
    let s5 = run_edge_cases(s4) in
    finalize_summary(s5, 44);
