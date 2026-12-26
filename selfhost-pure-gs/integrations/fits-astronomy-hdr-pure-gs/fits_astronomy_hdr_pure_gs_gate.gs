// fits_astronomy_hdr_pure_gs_gate.gs
// NASA FITS (Flexible Image Transport System .FITS/.FIT) 2880-byte block,
// 80-byte ASCII card header (SIMPLE, BITPIX, NAXIS, NAXISn, END) validator
// in pure GS zero-libc ELF64 (S1 functional syntax, single geo=8192 region).

// Slot map:
//   0: magic 0x46495453 ("FITS")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
// 101: state (0=scanning header cards, 1=post-END space padding, 2=data blocks, 9=error)
// 102: err_code
// 103: naxis (0..9)
// 104: found_end (0 or 1)
// 105: end_block_end (byte offset where final header 2880-byte block ends)
// 106: val_int (parsed unsigned integer magnitude in cols 10..29)
// 107: val_neg (1 if '-' seen in cols 10..29)
// 108: val_digits (count of digits seen in cols 10..29)
// 109: val_phase (0=leading spaces, 1=digits/sign, 2=trailing spaces)
// 110: val_bad (1 if syntax invalid in cols 10..29)
// 114: buf_len
// 115: non_space_3_79 (1 if any byte in cols 3..79 of current card != 0x20)
// 116: non_space_10_28 (1 if any byte in cols 10..28 of current card != 0x20)
// 300..343: per-vector pass flag (1=PASS, 0=FAIL)
// 400..443: per-vector actual err_code
// 500..6259: input byte buffer (up to 5760 bytes = two 2880-byte FITS blocks)

fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);

fn sb(s: ints, off: int, val: int) -> ints = ints_set(s, 500 + off, val);

fn set_err(s: ints, code: int) -> ints =
    let s1 = ints_set(s, 101, 9) in
    ints_set(s1, 102, code);

fn init_parser(s: ints, blen: int) -> ints =
    let s1 = ints_set(s, 101, 0) in
    let s2 = ints_set(s1, 102, 0) in
    let s3 = ints_set(s2, 103, 0) in
    let s4 = ints_set(s3, 104, 0) in
    let s5 = ints_set(s4, 105, 0) in
    let s6 = ints_set(s5, 106, 0) in
    let s7 = ints_set(s6, 107, 0) in
    let s8 = ints_set(s7, 108, 0) in
    let s9 = ints_set(s8, 109, 0) in
    let s10 = ints_set(s9, 110, 0) in
    let s11 = ints_set(s10, 114, blen) in
    let s12 = ints_set(s11, 115, 0) in
    ints_set(s12, 116, 0);

fn match_eq_sp(s: ints, base: int) -> int =
    gb(s, base + 8) == 61 && gb(s, base + 9) == 32 ? 1 : 0;

fn match_simple_kw(s: ints, base: int) -> int =
    gb(s, base + 0) == 83 && gb(s, base + 1) == 73 && gb(s, base + 2) == 77 && gb(s, base + 3) == 80 &&
    gb(s, base + 4) == 76 && gb(s, base + 5) == 69 && gb(s, base + 6) == 32 && gb(s, base + 7) == 32 &&
    match_eq_sp(s, base) == 1 ? 1 : 0;

fn match_bitpix_kw(s: ints, base: int) -> int =
    gb(s, base + 0) == 66 && gb(s, base + 1) == 73 && gb(s, base + 2) == 84 && gb(s, base + 3) == 80 &&
    gb(s, base + 4) == 73 && gb(s, base + 5) == 88 && gb(s, base + 6) == 32 && gb(s, base + 7) == 32 &&
    match_eq_sp(s, base) == 1 ? 1 : 0;

fn match_naxis_kw(s: ints, base: int) -> int =
    gb(s, base + 0) == 78 && gb(s, base + 1) == 65 && gb(s, base + 2) == 88 && gb(s, base + 3) == 73 &&
    gb(s, base + 4) == 83 && gb(s, base + 5) == 32 && gb(s, base + 6) == 32 && gb(s, base + 7) == 32 &&
    match_eq_sp(s, base) == 1 ? 1 : 0;

fn match_naxis_n_kw(s: ints, base: int, n: int) -> int =
    gb(s, base + 0) == 78 && gb(s, base + 1) == 65 && gb(s, base + 2) == 88 && gb(s, base + 3) == 73 &&
    gb(s, base + 4) == 83 && gb(s, base + 5) == (48 + n) && gb(s, base + 6) == 32 && gb(s, base + 7) == 32 &&
    match_eq_sp(s, base) == 1 ? 1 : 0;

fn is_end_pfx(s: ints, base: int) -> int =
    gb(s, base + 0) == 69 && gb(s, base + 1) == 78 && gb(s, base + 2) == 68 ? 1 : 0;

fn is_bitpix_valid(neg: int, val: int) -> int =
    neg == 0 ?
        (val == 8 || val == 16 || val == 32 || val == 64 ? 1 : 0) :
        (val == 32 || val == 64 ? 1 : 0);

fn parse_int_col(s: ints, b: int) -> ints =
    let val = ints_get(s, 106, 0) in
    let neg = ints_get(s, 107, 0) in
    let dig = ints_get(s, 108, 0) in
    let ph = ints_get(s, 109, 0) in
    let bad = ints_get(s, 110, 0) in
    bad == 1 ? s :
    ph == 0 ?
        (b == 32 ? s :
         b == 45 ?
             let s1 = ints_set(s, 107, 1) in
             ints_set(s1, 109, 1) :
         b >= 48 && b <= 57 ?
             let s1 = ints_set(s, 106, b - 48) in
             let s2 = ints_set(s1, 108, 1) in
             ints_set(s2, 109, 1) :
         ints_set(s, 110, 1)) :
    ph == 1 ?
        (b >= 48 && b <= 57 ?
             (val > 100000000 ? ints_set(s, 110, 1) :
              let s1 = ints_set(s, 106, val * 10 + (b - 48)) in
              ints_set(s1, 108, dig + 1)) :
         b == 32 ? ints_set(s, 109, 2) :
         ints_set(s, 110, 1)) :
    b == 32 ? s :
    ints_set(s, 110, 1);

fn finish_card(s: ints, i: int, card_idx: int) -> ints =
    let base = card_idx * 80 in
    let nax = ints_get(s, 103, 0) in
    let val = ints_get(s, 106, 0) in
    let neg = ints_get(s, 107, 0) in
    let dig = ints_get(s, 108, 0) in
    let bad = ints_get(s, 110, 0) in
    let ns3 = ints_get(s, 115, 0) in
    let ns10 = ints_get(s, 116, 0) in
    card_idx == 0 ?
        (match_simple_kw(s, base) == 1 && ns10 == 0 && gb(s, base + 29) == 84 ? s : set_err(s, 3)) :
    card_idx == 1 ?
        (match_bitpix_kw(s, base) == 1 && bad == 0 && dig > 0 && is_bitpix_valid(neg, val) == 1 ? s : set_err(s, 4)) :
    card_idx == 2 ?
        (match_naxis_kw(s, base) == 1 && bad == 0 && dig > 0 && neg == 0 && val <= 9 ?
            ints_set(s, 103, val) : set_err(s, 5)) :
    card_idx >= 3 && card_idx < 3 + nax ?
        (match_naxis_n_kw(s, base, card_idx - 2) == 1 && bad == 0 && dig > 0 && neg == 0 ? s : set_err(s, 6)) :
    is_end_pfx(s, base) == 1 ?
        (ns3 == 0 ?
            let blk_end = ((i / 2880) + 1) * 2880 in
            let s1 = ints_set(s, 104, 1) in
            let s2 = ints_set(s1, 105, blk_end) in
            ints_set(s2, 101, 1)
         : set_err(s, 7)) :
    s;

fn reset_card(s: ints) -> ints =
    let s1 = ints_set(s, 106, 0) in
    let s2 = ints_set(s1, 107, 0) in
    let s3 = ints_set(s2, 108, 0) in
    let s4 = ints_set(s3, 109, 0) in
    let s5 = ints_set(s4, 110, 0) in
    let s6 = ints_set(s5, 115, 0) in
    ints_set(s6, 116, 0);

fn step_card_byte(s: ints, i: int, b: int) -> ints =
    let col = i % 80 in
    let card_idx = i / 80 in
    b < 32 || b > 126 ? set_err(s, 2) :
    let s0 = col == 0 ? reset_card(s) : s in
    let ns3 = ints_get(s0, 115, 0) in
    let ns10 = ints_get(s0, 116, 0) in
    let s1 = col >= 3 && b != 32 && ns3 == 0 ? ints_set(s0, 115, 1) : s0 in
    let s2 = col >= 10 && col <= 28 && b != 32 && ns10 == 0 ? ints_set(s1, 116, 1) : s1 in
    let s3 = col >= 10 && col <= 29 ? parse_int_col(s2, b) : s2 in
    col == 79 ? finish_card(s3, i, card_idx) : s3;

fn step_pad_byte(s: ints, i: int, b: int) -> ints =
    let end_blk = ints_get(s, 105, 0) in
    i >= end_blk ? ints_set(s, 101, 2) :
    b == 32 ? s :
    set_err(s, 8);

fn fits_step(s: ints, i: int, p: int) -> ints =
    let st = ints_get(s, 101, 0) in
    st == 9 || st == 2 ? s :
    let b = gb(s, i) in
    st == 0 ? step_card_byte(s, i, b) :
    st == 1 ? step_pad_byte(s, i, b) :
    s;

fn validate_fits(s: ints, blen: int) -> ints =
    blen < 2880 || (blen % 2880) != 0 ?
        let s1 = init_parser(s, blen) in
        set_err(s1, 1) :
    let s1 = init_parser(s, blen) in
    let s2 = iterate(fits_step, blen, s1, 0) in
    let err = ints_get(s2, 102, 0) in
    let fend = ints_get(s2, 104, 0) in
    err != 0 ? s2 :
    fend == 1 ? s2 :
    set_err(s2, 9);

// --- Vector builders ---

fn fill_space_step(s: ints, i: int, p: int) -> ints = sb(s, i, 32);

fn fill_spaces(s: ints, blen: int) -> ints = iterate(fill_space_step, blen, s, 0);

fn put_eq_sp(s: ints, base: int) -> ints =
    let s1 = sb(s, base + 8, 61) in
    sb(s1, base + 9, 32);

fn put_simple(s: ints, card_idx: int) -> ints =
    let b = card_idx * 80 in
    let s1 = sb(s, b + 0, 83) in let s2 = sb(s1, b + 1, 73) in
    let s3 = sb(s2, b + 2, 77) in let s4 = sb(s3, b + 3, 80) in
    let s5 = sb(s4, b + 4, 76) in let s6 = sb(s5, b + 5, 69) in
    let s7 = put_eq_sp(s6, b) in
    sb(s7, b + 29, 84);

fn put_bitpix_kw(s: ints, base: int) -> ints =
    let s1 = sb(s, base + 0, 66) in let s2 = sb(s1, base + 1, 73) in
    let s3 = sb(s2, base + 2, 84) in let s4 = sb(s3, base + 3, 80) in
    let s5 = sb(s4, base + 4, 73) in let s6 = sb(s5, base + 5, 88) in
    put_eq_sp(s6, base);

fn put_bitpix_1(s: ints, card_idx: int, d0: int) -> ints =
    let b = card_idx * 80 in
    sb(put_bitpix_kw(s, b), b + 29, 48 + d0);

fn put_bitpix_2(s: ints, card_idx: int, c0: int, c1: int) -> ints =
    let b = card_idx * 80 in
    sb(sb(put_bitpix_kw(s, b), b + 28, c0), b + 29, c1);

fn put_bitpix_3(s: ints, card_idx: int, c0: int, c1: int, c2: int) -> ints =
    let b = card_idx * 80 in
    sb(sb(sb(put_bitpix_kw(s, b), b + 27, c0), b + 28, c1), b + 29, c2);

fn put_naxis(s: ints, card_idx: int, d: int) -> ints =
    let b = card_idx * 80 in
    let s1 = sb(s, b + 0, 78) in let s2 = sb(s1, b + 1, 65) in
    let s3 = sb(s2, b + 2, 88) in let s4 = sb(s3, b + 3, 73) in
    let s5 = sb(s4, b + 4, 83) in
    let s6 = put_eq_sp(s5, b) in
    sb(s6, b + 29, 48 + d);

fn put_naxis_n(s: ints, card_idx: int, idx: int, v_d: int) -> ints =
    let b = card_idx * 80 in
    let s1 = sb(s, b + 0, 78) in let s2 = sb(s1, b + 1, 65) in
    let s3 = sb(s2, b + 2, 88) in let s4 = sb(s3, b + 3, 73) in
    let s5 = sb(s4, b + 4, 83) in let s6 = sb(s5, b + 5, 48 + idx) in
    let s7 = put_eq_sp(s6, b) in
    sb(s7, b + 29, 48 + v_d);

fn put_naxis_n_step(s: ints, i: int, p: int) -> ints =
    put_naxis_n(s, 3 + i, 1 + i, 4);

fn put_end(s: ints, card_idx: int) -> ints =
    let b = card_idx * 80 in
    let s1 = sb(s, b + 0, 69) in
    let s2 = sb(s1, b + 1, 78) in
    sb(s2, b + 2, 68);

fn put_basic_fits(s: ints, blen: int, nax: int) -> ints =
    let s1 = fill_spaces(s, blen) in
    let s2 = put_simple(s1, 0) in
    let s3 = put_bitpix_1(s2, 1, 8) in
    let s4 = put_naxis(s3, 2, nax) in
    let s5 = nax > 0 ? iterate(put_naxis_n_step, nax, s4, 0) : s4 in
    put_end(s5, 3 + nax);

fn rec_vec(s: ints, idx: int, blen: int, exp_err: int) -> ints =
    let p = ints_get(s, 1, 0) in
    let f = ints_get(s, 2, 0) in
    let t = ints_get(s, 3, 0) in
    let s_run = validate_fits(s, blen) in
    let err = ints_get(s_run, 102, 0) in
    let ok = err == exp_err ? 1 : 0 in
    let np = ok == 1 ? p + 1 : p in
    let nf = ok == 1 ? f : f + 1 in
    let s1 = ints_set(s_run, 1, np) in
    let s2 = ints_set(s1, 2, nf) in
    let s3 = ints_set(s2, 3, t + 1) in
    let s4 = ints_set(s3, 300 + idx, ok) in
    ints_set(s4, 400 + idx, err);

fn run_tests_a(s: ints) -> ints =
    // 0: Valid BITPIX=8, NAXIS=0
    let s0 = rec_vec(put_basic_fits(s, 2880, 0), 0, 2880, 0) in
    // 1: Valid BITPIX=16, NAXIS=0
    let s1 = rec_vec(put_bitpix_2(put_basic_fits(s0, 2880, 0), 1, 49, 54), 1, 2880, 0) in
    // 2: Valid BITPIX=32, NAXIS=0
    let s2 = rec_vec(put_bitpix_2(put_basic_fits(s1, 2880, 0), 1, 51, 50), 2, 2880, 0) in
    // 3: Valid BITPIX=64, NAXIS=0
    let s3 = rec_vec(put_bitpix_2(put_basic_fits(s2, 2880, 0), 1, 54, 52), 3, 2880, 0) in
    // 4: Valid BITPIX=-32, NAXIS=0
    let s4 = rec_vec(put_bitpix_3(put_basic_fits(s3, 2880, 0), 1, 45, 51, 50), 4, 2880, 0) in
    // 5: Valid BITPIX=-64, NAXIS=0
    let s5 = rec_vec(put_bitpix_3(put_basic_fits(s4, 2880, 0), 1, 45, 54, 52), 5, 2880, 0) in
    // 6..14: Valid NAXIS=1..9
    let s6 = rec_vec(put_basic_fits(s5, 2880, 1), 6, 2880, 0) in
    let s7 = rec_vec(put_basic_fits(s6, 2880, 2), 7, 2880, 0) in
    let s8 = rec_vec(put_basic_fits(s7, 2880, 3), 8, 2880, 0) in
    let s9 = rec_vec(put_basic_fits(s8, 2880, 4), 9, 2880, 0) in
    let s10 = rec_vec(put_basic_fits(s9, 2880, 5), 10, 2880, 0) in
    let s11 = rec_vec(put_basic_fits(s10, 2880, 6), 11, 2880, 0) in
    let s12 = rec_vec(put_basic_fits(s11, 2880, 7), 12, 2880, 0) in
    let s13 = rec_vec(put_basic_fits(s12, 2880, 8), 13, 2880, 0) in
    let s14 = rec_vec(put_basic_fits(s13, 2880, 9), 14, 2880, 0) in
    s14;

fn run_tests_b(s: ints) -> ints =
    // 15: Valid NAXIS=1 with NAXIS1=0
    let r15 = put_naxis_n(put_basic_fits(s, 2880, 1), 3, 1, 0) in
    let s15 = rec_vec(r15, 15, 2880, 0) in
    // 16: Valid 2-block header (5760 B, END in block 2 at card 36)
    let r16a = put_end(put_naxis(put_bitpix_1(put_simple(fill_spaces(s15, 5760), 0), 1, 8), 2, 0), 36) in
    let s16 = rec_vec(r16a, 16, 5760, 0) in
    // 17: Valid header + 1 data block (5760 B, END at card 3, non-space byte in data block at 2880)
    let r17 = sb(put_basic_fits(s16, 5760, 0), 2880, 1) in
    let s17 = rec_vec(r17, 17, 5760, 0) in
    // 18: Valid optional COMMENT card at card 3 before END at card 4
    let r18a = put_naxis(put_bitpix_1(put_simple(fill_spaces(s17, 2880), 0), 1, 8), 2, 0) in
    let r18b = put_end(sb(sb(sb(sb(sb(sb(sb(r18a, 240, 67), 241, 79), 242, 77), 243, 77), 244, 69), 245, 78), 246, 84), 4) in
    let s18 = rec_vec(r18b, 18, 2880, 0) in
    // 19: Valid SIMPLE with comment "/ ok" at col 31
    let r19 = sb(sb(sb(sb(put_basic_fits(s18, 2880, 0), 31, 47), 32, 32), 33, 111), 34, 107) in
    let s19 = rec_vec(r19, 19, 2880, 0) in
    // 20: Reject empty buffer (0) -> err=1
    let s20 = rec_vec(s19, 20, 0, 1) in
    // 21: Reject truncated buffer (2879) -> err=1
    let s21 = rec_vec(s20, 21, 2879, 1) in
    // 22: Reject non-multiple (2881) -> err=1
    let s22 = rec_vec(s21, 22, 2881, 1) in
    // 23: Reject non-multiple (3000) -> err=1
    let s23 = rec_vec(s22, 23, 3000, 1) in
    // 24: Reject bad SIMPLE keyword ("SIMPLX") -> err=3
    let r24 = sb(put_basic_fits(s23, 2880, 0), 5, 88) in
    let s24 = rec_vec(r24, 24, 2880, 3) in
    // 25: Reject bad SIMPLE value ('F') -> err=3
    let r25 = sb(put_basic_fits(s24, 2880, 0), 29, 70) in
    let s25 = rec_vec(r25, 25, 2880, 3) in
    // 26: Reject SIMPLE missing '=' -> err=3
    let r26 = sb(put_basic_fits(s25, 2880, 0), 8, 32) in
    let s26 = rec_vec(r26, 26, 2880, 3) in
    // 27: Reject SIMPLE 'T' at wrong col (28 instead of 29) -> err=3
    let r27 = sb(sb(put_basic_fits(s26, 2880, 0), 28, 84), 29, 32) in
    let s27 = rec_vec(r27, 27, 2880, 3) in
    // 28: Reject bad BITPIX keyword -> err=4
    let r28 = sb(put_basic_fits(s27, 2880, 0), 85, 90) in
    let s28 = rec_vec(r28, 28, 2880, 4) in
    // 29: Reject invalid BITPIX=24 -> err=4
    let r29 = put_bitpix_2(put_basic_fits(s28, 2880, 0), 1, 50, 52) in
    let s29 = rec_vec(r29, 29, 2880, 4) in
    s29;

fn run_tests_c(s: ints) -> ints =
    // 30: Reject invalid BITPIX=-16 -> err=4
    let r30 = put_bitpix_3(put_basic_fits(s, 2880, 0), 1, 45, 49, 54) in
    let s30 = rec_vec(r30, 30, 2880, 4) in
    // 31: Reject invalid BITPIX=0 -> err=4
    let r31 = put_bitpix_1(put_basic_fits(s30, 2880, 0), 1, 0) in
    let s31 = rec_vec(r31, 31, 2880, 4) in
    // 32: Reject empty BITPIX -> err=4
    let r32 = sb(put_basic_fits(s31, 2880, 0), 109, 32) in
    let s32 = rec_vec(r32, 32, 2880, 4) in
    // 33: Reject bad NAXIS keyword -> err=5
    let r33 = sb(put_basic_fits(s32, 2880, 0), 164, 90) in
    let s33 = rec_vec(r33, 33, 2880, 5) in
    // 34: Reject NAXIS=-1 -> err=5
    let r34 = sb(put_basic_fits(s33, 2880, 0), 188, 45) in
    let s34 = rec_vec(sb(r34, 189, 49), 34, 2880, 5) in
    // 35: Reject NAXIS=10 -> err=5
    let r35 = sb(sb(put_basic_fits(s34, 2880, 0), 188, 49), 189, 48) in
    let s35 = rec_vec(r35, 35, 2880, 5) in
    // 36: Reject missing NAXIS1 when NAXIS=1 -> err=6
    let r36 = put_end(put_naxis(put_bitpix_1(put_simple(fill_spaces(s35, 2880), 0), 1, 8), 2, 1), 3) in
    let s36 = rec_vec(r36, 36, 2880, 6) in
    // 37: Reject wrong order NAXIS2 at card 3 when NAXIS=2 -> err=6
    let r37 = put_naxis_n(put_basic_fits(s36, 2880, 2), 3, 2, 4) in
    let s37 = rec_vec(r37, 37, 2880, 6) in
    // 38: Reject negative NAXIS1=-5 -> err=6
    let r38 = sb(sb(put_basic_fits(s37, 2880, 1), 268, 45), 269, 53) in
    let s38 = rec_vec(r38, 38, 2880, 6) in
    // 39: Reject non-numeric NAXIS1="abc" -> err=6
    let r39 = sb(sb(sb(put_basic_fits(s38, 2880, 1), 267, 97), 268, 98), 269, 99) in
    let s39 = rec_vec(r39, 39, 2880, 6) in
    // 40: Reject missing END card -> err=9
    let r40 = put_naxis(put_bitpix_1(put_simple(fill_spaces(s39, 2880), 0), 1, 8), 2, 0) in
    let s40 = rec_vec(r40, 40, 2880, 9) in
    // 41: Reject malformed END card (non-space byte at col 10 of card 3 = 250) -> err=7
    let r41 = sb(put_basic_fits(s40, 2880, 0), 250, 88) in
    let s41 = rec_vec(r41, 41, 2880, 7) in
    // 42: Reject non-space padding after END (byte 320 in card 4) -> err=8
    let r42 = sb(put_basic_fits(s41, 2880, 0), 320, 88) in
    let s42 = rec_vec(r42, 42, 2880, 8) in
    // 43: Reject non-ASCII / control byte (0x01) in card 0 before END -> err=2
    let r43 = sb(put_basic_fits(s42, 2880, 0), 40, 1) in
    let s43 = rec_vec(r43, 43, 2880, 2) in
    s43;

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1179210835) in // 0x46495453 ("FITS")
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_tests_a(s4) in
    let s6 = run_tests_b(s5) in
    let s7 = run_tests_c(s6) in
    let pass = ints_get(s7, 1, 0) in
    let fail = ints_get(s7, 2, 0) in
    let tot = ints_get(s7, 3, 0) in
    let ok = fail == 0 && pass == tot && tot >= 42 ? 1 : 0 in
    ints_set(s7, 4, ok);
