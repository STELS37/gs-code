// Pure-GS zero-libc strict parser & security verifier for Amiga MacroSystem MAUD (IFF) audio container
// Strict linear s:ints, no recursion, no nested iterate, no signed bit-31 shifts.
//
// Summary layout (s[0..7]):
//   s[0] = total tests (45)
//   s[1] = pass count
//   s[2] = fail count
//   s[3] = 0
//   s[4] = 1 (gate marker)
//   s[5] = 32 (MHDR header size)
//   s[6] = 1 if (total >= 40 && pass == total && fail == 0) else 0
//   s[7] = 1 (done)
//
// Per-test result slots (starting at 10, stride 3):
//   s[10 + i*3] = 1 (PASS) / 0 (FAIL)
//   s[11 + i*3] = expected error code
//   s[12 + i*3] = actual error code
//
// Scratch slots (500..510):
//   500 = err_code (0=OK, 1..20=reject codes)
//   501 = buf_len
//   502 = offset
//   503 = chunks_seen
//   504 = mhdr_count
//   505 = mdat_count
//
// Buffer workspace: s[1000..1511] (up to 512 bytes, 1 byte per slot)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn zero_buf_step(s: ints, i: int, p: int) -> ints =
    w(s, 1000 + i, 0);

fn clear_scratch(s: ints) -> ints =
    let s1 = w(s, 500, 0) in
    let s2 = w(s1, 501, 0) in
    let s3 = w(s2, 502, 12) in
    let s4 = w(s3, 503, 0) in
    let s5 = w(s4, 504, 0) in
    w(s5, 505, 0);

// Write minimal valid IFF/MAUD container:
//   0..3:  "FORM"
//   4..7:  form_size = 52 (BE32)
//   8..11: "MAUD"
//   12..15: "MHDR"
//   16..19: size = 32 (BE32)
//   20..51: MHDR body (samples=100, sample_size_c=16, sample_size_u=16,
//                      rate_source=44100, rate_devide=1, channel_info=0, channels=1, compression=0)
//   52..55: "MDAT"
//   56..59: size = 4 (BE32)
//   60..63: 4 sample bytes
// Total buf_len = 64 (8 + 56 = 64 -> form_size = 56)
fn write_mhdr_at(s: ints, off: int) -> ints =
    let b = 1000 + off in
    let s1 = w(w(w(w(s, b, 77), b + 1, 72), b + 2, 68), b + 3, 82) in // "MHDR"
    let s2 = w(w(w(w(s1, b + 4, 0), b + 5, 0), b + 6, 0), b + 7, 32) in // size=32
    let s3 = w(w(w(w(s2, b + 8, 0), b + 9, 0), b + 10, 0), b + 11, 100) in // samples=100
    let s4 = w(w(s3, b + 12, 0), b + 13, 16) in // sample_size_c=16
    let s5 = w(w(s4, b + 14, 0), b + 15, 16) in // sample_size_u=16
    let s6 = w(w(w(w(s5, b + 16, 0), b + 17, 0), b + 18, 172), b + 19, 68) in // rate_source=44100
    let s7 = w(w(s6, b + 20, 0), b + 21, 1) in // rate_devide=1
    let s8 = w(w(s7, b + 22, 0), b + 23, 0) in // channel_info=0
    let s9 = w(w(s8, b + 24, 0), b + 25, 1) in // channels=1
    w(w(s9, b + 26, 0), b + 27, 0); // compression=0

fn write_mdat_at(s: ints, off: int, sz: int) -> ints =
    let b = 1000 + off in
    let s1 = w(w(w(w(s, b, 77), b + 1, 68), b + 2, 65), b + 3, 84) in // "MDAT"
    w(w(w(w(s1, b + 4, 0), b + 5, 0), b + 6, 0), b + 7, sz);

fn write_pad_at(s: ints, off: int) -> ints =
    let b = 1000 + off in
    let s1 = w(w(w(w(s, b, 80), b + 1, 65), b + 2, 68), b + 3, 32) in // "PAD "
    w(w(w(w(s1, b + 4, 0), b + 5, 0), b + 6, 0), b + 7, 0);

fn set_form_size(s: ints, fsz: int) -> ints =
    let hi = fsz / 256 in
    let lo = fsz - hi * 256 in
    w(w(w(w(s, 1004, 0), 1005, 0), 1006, hi), 1007, lo);

fn write_valid_base(s: ints) -> ints =
    let s0 = iterate(zero_buf_step, 260, s, 0) in
    let s1 = clear_scratch(s0) in
    let s2 = w(w(w(w(s1, 1000, 70), 1001, 79), 1002, 82), 1003, 77) in // "FORM"
    let s3 = set_form_size(s2, 56) in
    let s4 = w(w(w(w(s3, 1008, 77), 1009, 65), 1010, 85), 1011, 68) in // "MAUD"
    let s5 = write_mhdr_at(s4, 12) in
    let s6 = write_mdat_at(s5, 52, 4) in
    w(s6, 501, 64);

fn is_print(b: int) -> int =
    (b >= 32 && b <= 126) ? 1 : 0;

fn check_mhdr(s: ints, off: int, sz: int, mhdr_cnt: int) -> int =
    let b = 1000 + off + 8 in
    let s_b0 = r(s, b) in
    let s_b1 = r(s, b + 1) in
    let s_b2 = r(s, b + 2) in
    let s_b3 = r(s, b + 3) in
    let ssc = r(s, b + 4) * 256 + r(s, b + 5) in
    let rs_b0 = r(s, b + 8) in
    let rs_b1 = r(s, b + 9) in
    let rs_b2 = r(s, b + 10) in
    let rs_b3 = r(s, b + 11) in
    let rd = r(s, b + 12) * 256 + r(s, b + 13) in
    let cinfo = r(s, b + 14) * 256 + r(s, b + 15) in
    let ch = r(s, b + 16) * 256 + r(s, b + 17) in
    let comp = r(s, b + 18) * 256 + r(s, b + 19) in
    let smp_zero = (s_b0 == 0 && s_b1 == 0 && s_b2 == 0 && s_b3 == 0) ? 1 : 0 in
    let rs_zero = (rs_b0 == 0 && rs_b1 == 0 && rs_b2 == 0 && rs_b3 == 0) ? 1 : 0 in
    let ssc_ok = (ssc == 8 || ssc == 16 || ssc == 24 || ssc == 32) ? 1 : 0 in
    let ci_ok = (cinfo == 0 || cinfo == 1) ? 1 : 0 in
    let ch_ok = (ch == 1 || ch == 2) ? 1 : 0 in
    let cmp_ok = (comp >= 0 && comp <= 4) ? 1 : 0 in
    mhdr_cnt != 0 ? 9 :
    sz != 32 ? 10 :
    (s_b0 >= 128 || smp_zero == 1) ? 11 :
    ssc_ok == 0 ? 12 :
    (rs_b0 >= 128 || rs_zero == 1 || rd == 0) ? 13 :
    ci_ok == 0 ? 14 :
    ch_ok == 0 ? 15 :
    cmp_ok == 0 ? 16 : 0;

fn chunk_step(s: ints, i: int, p: int) -> ints =
    let err = r(s, 500) in
    let blen = r(s, 501) in
    let off = r(s, 502) in
    let cnt = r(s, 503) in
    let mc = r(s, 504) in
    let dc = r(s, 505) in
    let active = (err == 0 && off < blen) ? 1 : 0 in
    let rem = blen - off in
    let c0 = r(s, 1000 + off) in
    let c1 = r(s, 1000 + off + 1) in
    let c2 = r(s, 1000 + off + 2) in
    let c3 = r(s, 1000 + off + 3) in
    let s0 = r(s, 1000 + off + 4) in
    let s1 = r(s, 1000 + off + 5) in
    let s2 = r(s, 1000 + off + 6) in
    let s3 = r(s, 1000 + off + 7) in
    let id_ok = (is_print(c0) == 1 && is_print(c1) == 1 && is_print(c2) == 1 && is_print(c3) == 1) ? 1 : 0 in
    let sz_big = (s0 != 0 || s1 != 0) ? 1 : 0 in
    let sz = s2 * 256 + s3 in
    let odd = sz - (sz / 2) * 2 in
    let psz = sz + odd in
    let is_mhdr = (c0 == 77 && c1 == 72 && c2 == 68 && c3 == 82) ? 1 : 0 in
    let is_mdat = (c0 == 77 && c1 == 68 && c2 == 65 && c3 == 84) ? 1 : 0 in
    let mhdr_e = (active == 1 && is_mhdr == 1) ? check_mhdr(s, off, sz, mc) : 0 in
    let mdat_e = (active == 1 && is_mdat == 1) ? (dc != 0 ? 17 : (sz == 0 ? 18 : 0)) : 0 in
    let step_e =
        active == 0 ? err :
        rem < 8 ? 5 :
        id_ok == 0 ? 6 :
        (sz_big != 0 || off + 8 + psz > blen) ? 7 :
        is_mhdr == 1 ? mhdr_e :
        is_mdat == 1 ? mdat_e : 0
    in
    let nxt_off = (active == 1 && step_e == 0) ? off + 8 + psz : off in
    let nxt_cnt = (active == 1 && step_e == 0) ? cnt + 1 : cnt in
    let nxt_mc = (active == 1 && step_e == 0 && is_mhdr == 1) ? mc + 1 : mc in
    let nxt_dc = (active == 1 && step_e == 0 && is_mdat == 1) ? dc + 1 : dc in
    let o1 = w(s, 500, step_e) in
    let o2 = w(o1, 502, nxt_off) in
    let o3 = w(o2, 503, nxt_cnt) in
    let o4 = w(o3, 504, nxt_mc) in
    w(o4, 505, nxt_dc);

fn check_header(s: ints) -> ints =
    let blen = r(s, 501) in
    let f0 = r(s, 1000) in
    let f1 = r(s, 1001) in
    let f2 = r(s, 1002) in
    let f3 = r(s, 1003) in
    let s0 = r(s, 1004) in
    let s1 = r(s, 1005) in
    let s2 = r(s, 1006) in
    let s3 = r(s, 1007) in
    let t0 = r(s, 1008) in
    let t1 = r(s, 1009) in
    let t2 = r(s, 1010) in
    let t3 = r(s, 1011) in
    let fsz_big = (s0 != 0 || s1 != 0) ? 1 : 0 in
    let fsz = s2 * 256 + s3 in
    let e =
        blen < 12 ? 1 :
        (f0 != 70 || f1 != 79 || f2 != 82 || f3 != 77) ? 2 :
        (fsz_big != 0 || 8 + fsz != blen) ? 3 :
        (t0 != 77 || t1 != 65 || t2 != 85 || t3 != 68) ? 4 : 0
    in
    w(s, 500, e);

fn finalize_walk(s: ints) -> ints =
    let e = r(s, 500) in
    let blen = r(s, 501) in
    let off = r(s, 502) in
    let mc = r(s, 504) in
    let dc = r(s, 505) in
    let fe =
        e != 0 ? e :
        off < blen ? 8 :
        mc != 1 ? 19 :
        dc != 1 ? 20 : 0
    in
    w(s, 500, fe);

fn validate_maud(s: ints) -> ints =
    let s1 = check_header(s) in
    let s2 = iterate(chunk_step, 16, s1, 0) in
    finalize_walk(s2);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_maud(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn write_pad_step(s: ints, i: int, p: int) -> ints =
    write_pad_at(s, 64 + i * 8);

fn write_16_chunks(s: ints, count: int) -> ints =
    let s0 = write_valid_base(s) in
    let s1 = iterate(write_pad_step, count, s0, 0) in
    let fsz = 56 + count * 8 in
    w(set_form_size(s1, fsz), 501, 8 + fsz);

fn __l_0_12(s: ints) -> ints =
    // 0: minimal valid
    let s0 = record_case(write_valid_base(s), 0, 0) in
    // 1: odd MDAT size=3 padded to 4
    let s1 = record_case(w(write_valid_base(s0), 1059, 3), 1, 0) in
    // 2: MDAT before MHDR
    let b2 = write_valid_base(s1) in
    let b2a = write_mdat_at(b2, 12, 4) in
    let s2 = record_case(write_mhdr_at(b2a, 24), 2, 0) in
    // 3: extra unknown chunk "ANNO"(4)
    let b3 = write_valid_base(s2) in
    let b3a = w(w(w(w(w(w(w(w(b3, 1064, 65), 1065, 78), 1066, 78), 1067, 79), 1068, 0), 1069, 0), 1070, 0), 1071, 4) in
    let s3 = record_case(w(set_form_size(b3a, 68), 501, 76), 3, 0) in
    // 4: sample_size_c=8
    let s4 = record_case(w(write_valid_base(s3), 1025, 8), 4, 0) in
    // 5: sample_size_c=24
    let s5 = record_case(w(write_valid_base(s4), 1025, 24), 5, 0) in
    // 6: sample_size_c=32
    let s6 = record_case(w(write_valid_base(s5), 1025, 32), 6, 0) in
    // 7: channel_info=1, channels=2
    let s7 = record_case(w(w(write_valid_base(s6), 1035, 1), 1037, 2), 7, 0) in
    // 8..11: compression=1..4
    let s8 = record_case(w(write_valid_base(s7), 1039, 1), 8, 0) in
    let s9 = record_case(w(write_valid_base(s8), 1039, 2), 9, 0) in
    let s10 = record_case(w(write_valid_base(s9), 1039, 3), 10, 0) in
    let s11 = record_case(w(write_valid_base(s10), 1039, 4), 11, 0) in
    // 12: exactly 16 chunks (MHDR + MDAT + 14 PAD)
    record_case(write_16_chunks(s11, 14), 12, 0);

fn __l_13_25(s: ints) -> ints =
    // 13: truncated buf_len=0
    let s13 = record_case(w(write_valid_base(s), 501, 0), 13, 1) in
    // 14: truncated buf_len=11
    let s14 = record_case(w(write_valid_base(s13), 501, 11), 14, 1) in
    // 15: bad FORM magic
    let s15 = record_case(w(write_valid_base(s14), 1000, 88), 15, 2) in
    // 16: form_size mismatch (+1)
    let s16 = record_case(set_form_size(write_valid_base(s15), 57), 16, 3) in
    // 17: form_size bit-31 set
    let s17 = record_case(w(write_valid_base(s16), 1004, 128), 17, 3) in
    // 18: form_size too small (-1)
    let s18 = record_case(set_form_size(write_valid_base(s17), 55), 18, 3) in
    // 19: bad MAUD type
    let s19 = record_case(w(write_valid_base(s18), 1008, 88), 19, 4) in
    // 20: truncated chunk header (4 trailing bytes)
    let s20 = record_case(w(set_form_size(write_valid_base(s19), 60), 501, 68), 20, 5) in
    // 21: non-printable 4CC ID (0x01)
    let s21 = record_case(w(write_valid_base(s20), 1012, 1), 21, 6) in
    // 22: non-printable 4CC ID (0x7F)
    let s22 = record_case(w(write_valid_base(s21), 1015, 127), 22, 6) in
    // 23: chunk size bit-31 set
    let s23 = record_case(w(write_valid_base(s22), 1016, 128), 23, 7) in
    // 24: chunk size overflows buffer
    let s24 = record_case(w(write_valid_base(s23), 1059, 5), 24, 7) in
    // 25: odd chunk missing padding byte
    let b25 = w(write_valid_base(s24), 1059, 3) in
    record_case(w(set_form_size(b25, 55), 501, 63), 25, 7);

fn __l_26_35(s: ints) -> ints =
    // 26: 17 chunks (> cap 16)
    let s26 = record_case(write_16_chunks(s, 15), 26, 8) in
    // 27: duplicate MHDR
    let b27 = write_mhdr_at(write_valid_base(s26), 64) in
    let s27 = record_case(w(set_form_size(b27, 96), 501, 104), 27, 9) in
    // 28: MHDR size=30
    let b28 = w(write_valid_base(s27), 1019, 30) in
    let b28a = write_mdat_at(b28, 50, 4) in
    let s28 = record_case(w(set_form_size(b28a, 54), 501, 62), 28, 10) in
    // 29: MHDR size=36
    let b29 = w(write_valid_base(s28), 1019, 36) in
    let b29a = write_mdat_at(b29, 56, 4) in
    let s29 = record_case(w(set_form_size(b29a, 60), 501, 68), 29, 10) in
    // 30: samples == 0
    let s30 = record_case(w(write_valid_base(s29), 1023, 0), 30, 11) in
    // 31: samples bit-31 set
    let s31 = record_case(w(write_valid_base(s30), 1020, 128), 31, 11) in
    // 32: sample_size_c == 12
    let s32 = record_case(w(write_valid_base(s31), 1025, 12), 32, 12) in
    // 33: sample_size_c == 0
    let s33 = record_case(w(write_valid_base(s32), 1025, 0), 33, 12) in
    // 34: rate_source == 0
    let b34 = write_valid_base(s33) in
    let s34 = record_case(w(w(b34, 1030, 0), 1031, 0), 34, 13) in
    // 35: rate_source bit-31 set
    record_case(w(write_valid_base(s34), 1028, 128), 35, 13);

fn __l_36_44(s: ints) -> ints =
    // 36: rate_devide == 0
    let s36 = record_case(w(write_valid_base(s), 1033, 0), 36, 13) in
    // 37: channel_info == 2
    let s37 = record_case(w(write_valid_base(s36), 1035, 2), 37, 14) in
    // 38: channels == 0
    let s38 = record_case(w(write_valid_base(s37), 1037, 0), 38, 15) in
    // 39: channels == 3
    let s39 = record_case(w(write_valid_base(s38), 1037, 3), 39, 15) in
    // 40: compression == 5
    let s40 = record_case(w(write_valid_base(s39), 1039, 5), 40, 16) in
    // 41: duplicate MDAT
    let b41 = write_mdat_at(write_valid_base(s40), 64, 4) in
    let s41 = record_case(w(set_form_size(b41, 68), 501, 76), 41, 17) in
    // 42: empty MDAT (size=0)
    let b42 = w(write_valid_base(s41), 1059, 0) in
    let s42 = record_case(w(set_form_size(b42, 52), 501, 60), 42, 18) in
    // 43: missing MHDR (only MDAT)
    let b43 = write_valid_base(s42) in
    let b43a = write_mdat_at(b43, 12, 4) in
    let s43 = record_case(w(set_form_size(b43a, 16), 501, 24), 43, 19) in
    // 44: missing MDAT (only MHDR)
    let b44 = write_valid_base(s43) in
    record_case(w(set_form_size(b44, 44), 501, 52), 44, 20);

fn tally_step(s: ints, i: int, total: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let np = ok == 1 ? p + 1 : p in
    let nf = ok == 1 ? f : f + 1 in
    let s1 = w(s, 1, np) in
    w(s1, 2, nf);

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(w(s, 1, 0), 2, 0) in
    let s1 = iterate(tally_step, total, s0, total) in
    let p = r(s1, 1) in
    let f = r(s1, 2) in
    let all_ok = (total >= 40 && p == total && f == 0) ? 1 : 0 in
    let s2 = w(s1, 0, total) in
    let s3 = w(s2, 3, 0) in
    let s4 = w(s3, 4, 1) in
    let s5 = w(s4, 5, 32) in
    let s6 = w(s5, 6, all_ok) in
    w(s6, 7, 1);

fn run_main(s: ints) -> ints =
    let s1 = __l_0_12(s) in
    let s2 = __l_13_25(s1) in
    let s3 = __l_26_35(s2) in
    let s4 = __l_36_44(s3) in
    finalize_summary(s4, 45);

fn main(s: ints) -> ints = run_main(s);
