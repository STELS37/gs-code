// arrow_ipc_file_hdr_pure_gs_gate.gs
// Apache Arrow IPC File / Feather v2 ("ARROW1\0\0" leading & "ARROW1" trailing magic,
// LE32 footer_len bounds, and 0xFFFFFFFF continuation message stream framing to EOS)
// validator in pure GS zero-libc ELF64 (S1 functional syntax, single geo=8192 region).

// Slot map:
//   0: magic 0x41524632 ("ARF2")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
// 100: err_code (0=OK)
// 101: msg_pos
// 102: msg_count
// 103: state (0=walking, 1=hit EOS at eos_off, 9=error)
// 104: eos_off
// 105: footer_len
// 300..343: per-vector pass flag (1=PASS, 0=FAIL)
// 400..443: per-vector actual err_code
// 500..755: input byte buffer (up to 256 bytes)

fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);

fn sb(s: ints, off: int, val: int) -> ints = ints_set(s, 500 + off, val);

fn set_err(s: ints, code: int) -> ints =
    let s1 = ints_set(s, 103, 9) in
    ints_set(s1, 100, code);

fn init_parser(s: ints) -> ints =
    let s1 = ints_set(s, 100, 0) in
    let s2 = ints_set(s1, 101, 8) in
    let s3 = ints_set(s2, 102, 0) in
    let s4 = ints_set(s3, 103, 0) in
    let s5 = ints_set(s4, 104, 0) in
    ints_set(s5, 105, 0);

fn is_arrow1_at(s: ints, off: int) -> int =
    gb(s, off + 0) == 65 && gb(s, off + 1) == 82 && gb(s, off + 2) == 82 &&
    gb(s, off + 3) == 79 && gb(s, off + 4) == 87 && gb(s, off + 5) == 49 ? 1 : 0;

fn is_cont_at(s: ints, off: int) -> int =
    gb(s, off + 0) == 255 && gb(s, off + 1) == 255 &&
    gb(s, off + 2) == 255 && gb(s, off + 3) == 255 ? 1 : 0;

fn read_u32_le_safe(s: ints, off: int) -> int =
    let b0 = gb(s, off + 0) in
    let b1 = gb(s, off + 1) in
    let b2 = gb(s, off + 2) in
    b0 + b1 * 256 + b2 * 65536;

fn walk_step(s: ints, i: int, p: int) -> ints =
    let st = ints_get(s, 103, 0) in
    st != 0 ? s :
    let pos = ints_get(s, 101, 0) in
    let eos = ints_get(s, 104, 0) in
    let mc = ints_get(s, 102, 0) in
    pos == eos ? set_err(s, 9) :
    pos + 8 > eos ? set_err(s, 6) :
    is_cont_at(s, pos) == 0 ? set_err(s, 7) :
    let m3 = gb(s, pos + 7) in
    m3 >= 128 ? set_err(s, 8) :
    m3 > 0 ? set_err(s, 6) :
    let mlen = read_u32_le_safe(s, pos + 4) in
    mlen == 0 ?
        (pos + 8 == eos ? ints_set(s, 103, 1) : set_err(s, 9)) :
    (mlen % 8) != 0 ? set_err(s, 10) :
    pos + 8 + mlen > eos ? set_err(s, 6) :
    let s1 = ints_set(s, 101, pos + 8 + mlen) in
    ints_set(s1, 102, mc + 1);

fn validate_arrow_file(s: ints, blen: int) -> ints =
    let s0 = init_parser(s) in
    blen < 26 ? set_err(s0, 1) :
    is_arrow1_at(s0, 0) == 0 ? set_err(s0, 2) :
    gb(s0, 6) != 0 || gb(s0, 7) != 0 ? set_err(s0, 3) :
    is_arrow1_at(s0, blen - 6) == 0 ? set_err(s0, 4) :
    let f3 = gb(s0, blen - 7) in
    f3 >= 128 ? set_err(s0, 5) :
    f3 > 0 ? set_err(s0, 5) :
    let flen = read_u32_le_safe(s0, blen - 10) in
    flen <= 0 || flen > (blen - 18) ? set_err(s0, 5) :
    let eos = blen - 10 - flen in
    let s1 = ints_set(s0, 105, flen) in
    let s2 = ints_set(s1, 104, eos) in
    let s3 = iterate(walk_step, 32, s2, 0) in
    let err = ints_get(s3, 100, 0) in
    let st = ints_get(s3, 103, 0) in
    err != 0 ? s3 :
    st == 1 ? s3 :
    set_err(s3, 9);

// --- Vector builders ---

fn zero_buf_step(s: ints, i: int, p: int) -> ints = sb(s, i, 0);

fn zero_buf(s: ints, n: int) -> ints = iterate(zero_buf_step, n, s, 0);

fn put_arrow1(s: ints, off: int) -> ints =
    let s1 = sb(s, off + 0, 65) in let s2 = sb(s1, off + 1, 82) in
    let s3 = sb(s2, off + 2, 82) in let s4 = sb(s3, off + 3, 79) in
    let s5 = sb(s4, off + 4, 87) in sb(s5, off + 5, 49);

fn put_u32_le(s: ints, off: int, v: int) -> ints =
    let s1 = sb(s, off + 0, v % 256) in
    let s2 = sb(s1, off + 1, (v / 256) % 256) in
    let s3 = sb(s2, off + 2, (v / 65536) % 256) in
    sb(s3, off + 3, (v / 16777216) % 256);

fn put_cont(s: ints, off: int) -> ints =
    let s1 = sb(s, off + 0, 255) in let s2 = sb(s1, off + 1, 255) in
    let s3 = sb(s2, off + 2, 255) in sb(s3, off + 3, 255);

fn put_msg(s: ints, off: int, mlen: int) -> ints =
    put_u32_le(put_cont(s, off), off + 4, mlen);

fn put_eos(s: ints, off: int) -> ints = put_msg(s, off, 0);

fn put_hdr(s: ints, blen: int, flen: int) -> ints =
    let s1 = zero_buf(s, blen) in
    let s2 = put_arrow1(s1, 0) in
    let s3 = put_u32_le(s2, blen - 10, flen) in
    put_arrow1(s3, blen - 6);

fn put_empty_file(s: ints, flen: int) -> ints =
    let blen = 26 + flen in
    put_eos(put_hdr(s, blen, flen), 8);

fn put_1msg_file(s: ints, mlen: int, flen: int) -> ints =
    let blen = 26 + 8 + mlen + flen in
    put_eos(put_msg(put_hdr(s, blen, flen), 8, mlen), 16 + mlen);

fn put_2msg_file(s: ints, m1: int, m2: int, flen: int) -> ints =
    let blen = 26 + 8 + m1 + 8 + m2 + flen in
    let s1 = put_hdr(s, blen, flen) in
    let s2 = put_msg(s1, 8, m1) in
    let s3 = put_msg(s2, 16 + m1, m2) in
    put_eos(s3, 24 + m1 + m2);

fn put_3msg_file(s: ints, m1: int, m2: int, m3: int, flen: int) -> ints =
    let blen = 26 + 8 + m1 + 8 + m2 + 8 + m3 + flen in
    let s1 = put_hdr(s, blen, flen) in
    let s2 = put_msg(s1, 8, m1) in
    let s3 = put_msg(s2, 16 + m1, m2) in
    let s4 = put_msg(s3, 24 + m1 + m2, m3) in
    put_eos(s4, 32 + m1 + m2 + m3);

fn rec_vec(s: ints, idx: int, blen: int, exp_err: int) -> ints =
    let p = ints_get(s, 1, 0) in
    let f = ints_get(s, 2, 0) in
    let t = ints_get(s, 3, 0) in
    let s_run = validate_arrow_file(s, blen) in
    let err = ints_get(s_run, 100, 0) in
    let ok = err == exp_err ? 1 : 0 in
    let np = ok == 1 ? p + 1 : p in
    let nf = ok == 1 ? f : f + 1 in
    let s1 = ints_set(s_run, 1, np) in
    let s2 = ints_set(s1, 2, nf) in
    let s3 = ints_set(s2, 3, t + 1) in
    let s4 = ints_set(s3, 300 + idx, ok) in
    ints_set(s4, 400 + idx, err);

fn run_tests_a(s: ints) -> ints =
    // 0: Valid empty, flen=1 (blen=27)
    let s0 = rec_vec(put_empty_file(s, 1), 0, 27, 0) in
    // 1: Valid empty, flen=4 (blen=30)
    let s1 = rec_vec(put_empty_file(s0, 4), 1, 30, 0) in
    // 2: Valid empty, flen=8 (blen=34)
    let s2 = rec_vec(put_empty_file(s1, 8), 2, 34, 0) in
    // 3: Valid empty, flen=16 (blen=42)
    let s3 = rec_vec(put_empty_file(s2, 16), 3, 42, 0) in
    // 4: Valid 1 msg (8), flen=4 (blen=46)
    let s4 = rec_vec(put_1msg_file(s3, 8, 4), 4, 46, 0) in
    // 5: Valid 1 msg (16), flen=4 (blen=54)
    let s5 = rec_vec(put_1msg_file(s4, 16, 4), 5, 54, 0) in
    // 6: Valid 1 msg (24), flen=8 (blen=66)
    let s6 = rec_vec(put_1msg_file(s5, 24, 8), 6, 66, 0) in
    // 7: Valid 2 msgs (8, 16), flen=4 (blen=70)
    let s7 = rec_vec(put_2msg_file(s6, 8, 16, 4), 7, 70, 0) in
    // 8: Valid 3 msgs (8, 8, 8), flen=4 (blen=78)
    let s8 = rec_vec(put_3msg_file(s7, 8, 8, 8, 4), 8, 78, 0) in
    // 9: Valid 4 msgs (8x4), flen=1 (blen=91)
    let r9a = put_hdr(s8, 91, 1) in
    let r9b = put_eos(put_msg(put_msg(put_msg(put_msg(r9a, 8, 8), 24, 8), 40, 8), 56, 8), 72) in
    let s9 = rec_vec(r9b, 9, 91, 0) in
    // 10: Valid 1 large msg (64), flen=8 (blen=106)
    let s10 = rec_vec(put_1msg_file(s9, 64, 8), 10, 106, 0) in
    // 11: Valid 1 msg (8), flen=32 (blen=74)
    let s11 = rec_vec(put_1msg_file(s10, 8, 32), 11, 74, 0) in
    // 12: Valid 2 msgs (32, 16), flen=12 (blen=102)
    let s12 = rec_vec(put_2msg_file(s11, 32, 16, 12), 12, 102, 0) in
    // 13: Valid 1 msg (40), flen=4 (blen=78)
    let s13 = rec_vec(put_1msg_file(s12, 40, 4), 13, 78, 0) in
    // 14: Valid empty with nonzero footer bytes (flen=4, blen=30)
    let r14 = sb(sb(sb(sb(put_empty_file(s13, 4), 16, 222), 17, 173), 18, 190), 19, 239) in
    let s14 = rec_vec(r14, 14, 30, 0) in
    // 15: Valid 1 msg (8) with nonzero payload bytes
    let r15 = sb(sb(put_1msg_file(s14, 8, 4), 16, 17), 23, 34) in
    let s15 = rec_vec(r15, 15, 46, 0) in
    s15;

fn run_tests_b(s: ints) -> ints =
    // 16: Truncated blen=0 -> err=1
    let s16 = rec_vec(s, 16, 0, 1) in
    // 17: Truncated blen=8 -> err=1
    let s17 = rec_vec(s16, 17, 8, 1) in
    // 18: Truncated blen=25 -> err=1
    let s18 = rec_vec(s17, 18, 25, 1) in
    // 19: Bad leading magic byte 0 -> err=2
    let s19 = rec_vec(sb(put_empty_file(s18, 4), 0, 88), 19, 30, 2) in
    // 20: Bad leading magic byte 4 -> err=2
    let s20 = rec_vec(sb(put_empty_file(s19, 4), 4, 88), 20, 30, 2) in
    // 21: Bad leading magic byte 5 ('2') -> err=2
    let s21 = rec_vec(sb(put_empty_file(s20, 4), 5, 50), 21, 30, 2) in
    // 22: Nonzero pad byte 6 -> err=3
    let s22 = rec_vec(sb(put_empty_file(s21, 4), 6, 1), 22, 30, 3) in
    // 23: Nonzero pad byte 7 -> err=3
    let s23 = rec_vec(sb(put_empty_file(s22, 4), 7, 255), 23, 30, 3) in
    // 24: Bad trailing magic byte blen-6 -> err=4
    let s24 = rec_vec(sb(put_empty_file(s23, 4), 24, 88), 24, 30, 4) in
    // 25: Bad trailing magic byte blen-1 -> err=4
    let s25 = rec_vec(sb(put_empty_file(s24, 4), 29, 50), 25, 30, 4) in
    // 26: footer_len == 0 -> err=5
    let s26 = rec_vec(put_u32_le(put_empty_file(s25, 4), 20, 0), 26, 30, 5) in
    // 27: footer_len == blen - 17 (13 for blen=30, 1B OOB) -> err=5
    let s27 = rec_vec(put_u32_le(put_empty_file(s26, 4), 20, 13), 27, 30, 5) in
    // 28: footer_len == blen (30) -> err=5
    let s28 = rec_vec(put_u32_le(put_empty_file(s27, 4), 20, 30), 28, 30, 5) in
    // 29: footer_len bit-31 set (0x80000004) -> err=5
    let r29 = sb(put_u32_le(put_empty_file(s28, 4), 20, 4), 23, 128) in
    let s29 = rec_vec(r29, 29, 30, 5) in
    // 30: footer_len huge positive (0x01000000) -> err=5
    let r30 = sb(put_u32_le(put_empty_file(s29, 4), 20, 0), 23, 1) in
    let s30 = rec_vec(r30, 30, 30, 5) in
    s30;

fn run_tests_c(s: ints) -> ints =
    // 31: Missing EOS marker (1 msg of len 8 filling up to eos_off=24 with no EOS) -> err=9
    let r31 = put_msg(put_hdr(s, 38, 4), 8, 8) in
    let s31 = rec_vec(r31, 31, 38, 9) in
    // 32: Bad continuation marker byte 0 (0xFE) -> err=7
    let s32 = rec_vec(sb(put_empty_file(s31, 4), 8, 254), 32, 30, 7) in
    // 33: Bad continuation marker byte 3 (0x00) -> err=7
    let s33 = rec_vec(sb(put_empty_file(s32, 4), 11, 0), 33, 30, 7) in
    // 34: Legacy zero continuation marker (0x00000000) -> err=7
    let s34 = rec_vec(put_u32_le(put_empty_file(s33, 4), 8, 0), 34, 30, 7) in
    // 35: Misaligned meta_len=1 -> err=10
    let s35 = rec_vec(put_1msg_file(s34, 1, 4), 35, 39, 10) in
    // 36: Misaligned meta_len=4 -> err=10
    let s36 = rec_vec(put_1msg_file(s35, 4, 4), 36, 42, 10) in
    // 37: Misaligned meta_len=7 -> err=10
    let s37 = rec_vec(put_1msg_file(s36, 7, 4), 37, 45, 10) in
    // 38: Misaligned meta_len=9 -> err=10
    let s38 = rec_vec(put_1msg_file(s37, 9, 4), 38, 47, 10) in
    // 39: Misaligned meta_len=12 -> err=10
    let s39 = rec_vec(put_1msg_file(s38, 12, 4), 39, 50, 10) in
    // 40: Bit-31 negative meta_len (0x80000008) -> err=8
    let r40 = sb(put_1msg_file(s39, 8, 4), 15, 128) in
    let s40 = rec_vec(r40, 40, 46, 8) in
    // 41: OOB meta_len (24 when only 16 bytes remain before eos_off=32) -> err=6
    let r41 = put_msg(put_1msg_file(s40, 8, 4), 8, 24) in
    let s41 = rec_vec(r41, 41, 46, 6) in
    // 42: Truncated message header (only 4 bytes before footer: blen=30, flen=8 -> eos=12) -> err=6
    let r42 = put_hdr(s41, 30, 8) in
    let s42 = rec_vec(r42, 42, 30, 6) in
    // 43: Early EOS before eos_off (extra 8 bytes between EOS and footer) -> err=9
    let r43 = put_eos(put_hdr(s42, 38, 4), 8) in
    let s43 = rec_vec(r43, 43, 38, 9) in
    s43;

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1095910962) in // 0x41524632 ("ARF2")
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
