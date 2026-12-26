// Pure-GS zero-libc strict parser & security verifier for PlayStation 1 (.vab) sound bank 32-byte header & program table
// Strict linear s:ints, no recursion, no nested iterate, no signed bit-31 shifts.
//
// Summary layout (s[0..7]):
//   s[0] = total tests (44)
//   s[1] = pass count
//   s[2] = fail count
//   s[3] = 0
//   s[4] = 1 (gate marker)
//   s[5] = 32 (VabHdr size)
//   s[6] = 1 if (total >= 40 && pass == total && fail == 0) else 0
//   s[7] = 1 (done)
//
// Per-test result slots (starting at 10, stride 3):
//   s[10 + i*3] = 1 (PASS) / 0 (FAIL)
//   s[11 + i*3] = expected error code
//   s[12 + i*3] = actual error code
//
// Scratch slots (500..503):
//   500 = err_code (0=OK, 1..11=reject codes)
//   501 = buf_len
//   502 = full_file (1 to enforce waveform_size <= buf_len)
//   503 = check_prog_table (1 to enforce 32 + 128*16 <= buf_len)
//
// Buffer workspace: s[1000..1031] (32-byte VabHdr, 1 byte per slot)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn zero_hdr_step(s: ints, i: int, p: int) -> ints =
    w(s, 1000 + i, 0);

fn set_le16(s: ints, off: int, v: int) -> ints =
    let b = 1000 + off in
    let hi = v / 256 in
    let lo = v - hi * 256 in
    w(w(s, b, lo), b + 1, hi);

fn set_le32(s: ints, off: int, v: int) -> ints =
    let b = 1000 + off in
    let b0 = v - (v / 256) * 256 in
    let t1 = v / 256 in
    let b1 = t1 - (t1 / 256) * 256 in
    let t2 = t1 / 256 in
    let b2 = t2 - (t2 / 256) * 256 in
    let b3 = t2 / 256 in
    w(w(w(w(s, b, b0), b + 1, b1), b + 2, b2), b + 3, b3);

fn le16(s: ints, off: int) -> int =
    let b = 1000 + off in
    r(s, b) + r(s, b + 1) * 256;

fn le32_bit31(s: ints, off: int) -> int =
    r(s, 1000 + off + 3) >= 128 ? 1 : 0;

fn le32_hi_nz(s: ints, off: int) -> int =
    let b = 1000 + off in
    (r(s, b + 2) != 0 || r(s, b + 3) != 0) ? 1 : 0;

fn le32_safe_val(s: ints, off: int) -> int =
    let b = 1000 + off in
    r(s, b) + r(s, b + 1) * 256 + r(s, b + 2) * 65536;

// Minimal valid PSX VAB 32-byte header:
//   magic = "pBAV" (112, 66, 65, 86)
//   version = 7, vab_id = 0, waveform_size = 0
//   programs = 1, tones = 1, vags = 0
//   master_vol = 127, master_pan = 64
fn write_valid_base(s: ints) -> ints =
    let s0 = iterate(zero_hdr_step, 32, s, 0) in
    let s1 = w(w(w(w(s0, 500, 0), 501, 32), 502, 0), 503, 0) in
    let s2 = w(w(w(w(s1, 1000, 112), 1001, 66), 1002, 65), 1003, 86) in // "pBAV"
    let s3 = set_le32(s2, 4, 7) in    // version = 7
    let s4 = set_le16(s3, 18, 1) in   // programs = 1
    let s5 = set_le16(s4, 20, 1) in   // tones = 1
    let s6 = set_le16(s5, 22, 0) in   // vags = 0
    w(w(s6, 1024, 127), 1025, 64);    // master_vol=127, master_pan=64

fn validate_vab(s: ints) -> ints =
    let blen = r(s, 501) in
    let full = r(s, 502) in
    let cpt = r(s, 503) in
    let m0 = r(s, 1000) in
    let m1 = r(s, 1001) in
    let m2 = r(s, 1002) in
    let m3 = r(s, 1003) in
    let ver = le16(s, 4) in
    let ver_hi = le32_hi_nz(s, 4) in
    let id_b31 = le32_bit31(s, 8) in
    let wf_b31 = le32_bit31(s, 12) in
    let wf_b3 = r(s, 1015) in
    let wf_val = le32_safe_val(s, 12) in
    let wf_over = (full == 1 && (wf_b3 != 0 || wf_val > blen)) ? 1 : 0 in
    let prog = le16(s, 18) in
    let tones = le16(s, 20) in
    let vags = le16(s, 22) in
    let mvol = r(s, 1024) in
    let mpan = r(s, 1025) in
    let e =
        blen < 32 ? 1 :
        (m0 != 112 || m1 != 66 || m2 != 65 || m3 != 86) ? 2 :
        (ver_hi != 0 || ver < 5 || ver > 7) ? 3 :
        id_b31 != 0 ? 4 :
        (wf_b31 != 0 || wf_over == 1) ? 5 :
        (prog < 1 || prog > 128) ? 6 :
        (tones < 1 || tones > 256) ? 7 :
        vags > 254 ? 8 :
        mvol > 127 ? 9 :
        mpan > 127 ? 10 :
        (cpt == 1 && blen < 2080) ? 11 : 0
    in
    w(s, 500, e);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_vab(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn __l_0_14(s: ints) -> ints =
    // 0: minimal valid
    let s0 = record_case(write_valid_base(s), 0, 0) in
    // 1..3: version 5, 6, 7
    let s1 = record_case(set_le32(write_valid_base(s0), 4, 5), 1, 0) in
    let s2 = record_case(set_le32(write_valid_base(s1), 4, 6), 2, 0) in
    let s3 = record_case(set_le32(write_valid_base(s2), 4, 7), 3, 0) in
    // 4: non-zero vab_id
    let s4 = record_case(set_le32(write_valid_base(s3), 8, 42), 4, 0) in
    // 5: full_file=1, wf=64, buf_len=96
    let s5 = record_case(w(w(set_le32(write_valid_base(s4), 12, 64), 501, 96), 502, 1), 5, 0) in
    // 6: full_file=1, wf=2080, buf_len=2080
    let s6 = record_case(w(w(set_le32(write_valid_base(s5), 12, 2080), 501, 2080), 502, 1), 6, 0) in
    // 7: max programs=128
    let s7 = record_case(set_le16(write_valid_base(s6), 18, 128), 7, 0) in
    // 8: max tones=256
    let s8 = record_case(set_le16(write_valid_base(s7), 20, 256), 8, 0) in
    // 9: max vags=254
    let s9 = record_case(set_le16(write_valid_base(s8), 22, 254), 9, 0) in
    // 10: master_vol=0, master_pan=0
    let s10 = record_case(w(w(write_valid_base(s9), 1024, 0), 1025, 0), 10, 0) in
    // 11: master_vol=127, master_pan=127
    let s11 = record_case(w(w(write_valid_base(s10), 1024, 127), 1025, 127), 11, 0) in
    // 12: check_prog_table=1, buf_len=2080 exact fit
    let s12 = record_case(w(w(write_valid_base(s11), 501, 2080), 503, 1), 12, 0) in
    // 13: check_prog_table=1, buf_len=4096 extra bytes
    let s13 = record_case(w(w(write_valid_base(s12), 501, 4096), 503, 1), 13, 0) in
    // 14: non-zero bank attrs
    record_case(w(w(write_valid_base(s13), 1026, 1), 1027, 2), 14, 0);

fn __l_15_29(s: ints) -> ints =
    // 15..17: truncated header
    let s15 = record_case(w(write_valid_base(s), 501, 0), 15, 1) in
    let s16 = record_case(w(write_valid_base(s15), 501, 31), 16, 1) in
    let s17 = record_case(w(write_valid_base(s16), 501, 4), 17, 1) in
    // 18..21: bad magic bytes
    let s18 = record_case(w(write_valid_base(s17), 1000, 88), 18, 2) in
    let s19 = record_case(w(write_valid_base(s18), 1001, 88), 19, 2) in
    let s20 = record_case(w(write_valid_base(s19), 1002, 88), 20, 2) in
    let s21 = record_case(w(write_valid_base(s20), 1003, 88), 21, 2) in
    // 22..25: bad version
    let s22 = record_case(set_le32(write_valid_base(s21), 4, 4), 22, 3) in
    let s23 = record_case(set_le32(write_valid_base(s22), 4, 8), 23, 3) in
    let s24 = record_case(set_le32(write_valid_base(s23), 4, 0), 24, 3) in
    let s25 = record_case(w(write_valid_base(s24), 1007, 128), 25, 3) in
    // 26: vab_id bit-31 set
    let s26 = record_case(w(write_valid_base(s25), 1011, 128), 26, 4) in
    // 27..29: bad waveform_size
    let s27 = record_case(w(write_valid_base(s26), 1015, 128), 27, 5) in
    let s28 = record_case(w(set_le32(write_valid_base(s27), 12, 100), 502, 1), 28, 5) in
    record_case(w(set_le32(write_valid_base(s28), 12, 33), 502, 1), 29, 5);

fn __l_30_43(s: ints) -> ints =
    // 30..32: bad programs
    let s30 = record_case(set_le16(write_valid_base(s), 18, 0), 30, 6) in
    let s31 = record_case(set_le16(write_valid_base(s30), 18, 129), 31, 6) in
    let s32 = record_case(set_le16(write_valid_base(s31), 18, 65535), 32, 6) in
    // 33..35: bad tones
    let s33 = record_case(set_le16(write_valid_base(s32), 20, 0), 33, 7) in
    let s34 = record_case(set_le16(write_valid_base(s33), 20, 257), 34, 7) in
    let s35 = record_case(set_le16(write_valid_base(s34), 20, 65535), 35, 7) in
    // 36..37: bad vags
    let s36 = record_case(set_le16(write_valid_base(s35), 22, 255), 36, 8) in
    let s37 = record_case(set_le16(write_valid_base(s36), 22, 256), 37, 8) in
    // 38..39: bad master_vol
    let s38 = record_case(w(write_valid_base(s37), 1024, 128), 38, 9) in
    let s39 = record_case(w(write_valid_base(s38), 1024, 255), 39, 9) in
    // 40..41: bad master_pan
    let s40 = record_case(w(write_valid_base(s39), 1025, 128), 40, 10) in
    let s41 = record_case(w(write_valid_base(s40), 1025, 255), 41, 10) in
    // 42..43: program attr table truncated
    let s42 = record_case(w(w(write_valid_base(s41), 501, 2079), 503, 1), 42, 11) in
    record_case(w(write_valid_base(s42), 503, 1), 43, 11);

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
    let s1 = __l_0_14(s) in
    let s2 = __l_15_29(s1) in
    let s3 = __l_30_43(s2) in
    finalize_summary(s3, 44);

fn main(s: ints) -> ints = run_main(s);
