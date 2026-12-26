// Pure-GS zero-libc strict parser & security verifier for id Software Quake 1 Alias Model (.mdl) 84-byte LE header
// Strict linear s:ints, no recursion, no nested iterate, no signed bit-31 shifts.
//
// Summary layout (s[0..7]):
//   s[0] = total tests (44)
//   s[1] = pass count
//   s[2] = fail count
//   s[3] = 0
//   s[4] = 1 (gate marker)
//   s[5] = 84 (header size)
//   s[6] = 1 if (total >= 40 && pass == total && fail == 0) else 0
//   s[7] = 1 (done)
//
// Per-test result slots (starting at 10, stride 3):
//   s[10 + i*3] = 1 (PASS) / 0 (FAIL)
//   s[11 + i*3] = expected error code
//   s[12 + i*3] = actual error code
//
// Scratch slots (500..501):
//   500 = err_code (0=OK, 1..11=reject codes)
//   501 = buf_len
//
// Buffer workspace: s[1000..1083] (84-byte header, 1 byte per slot)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn zero_hdr_step(s: ints, i: int, p: int) -> ints =
    w(s, 1000 + i, 0);

fn set_le32(s: ints, off: int, v: int) -> ints =
    let b = 1000 + off in
    let b0 = v - (v / 256) * 256 in
    let t1 = v / 256 in
    let b1 = t1 - (t1 / 256) * 256 in
    let t2 = t1 / 256 in
    let b2 = t2 - (t2 / 256) * 256 in
    let b3 = t2 / 256 in
    w(w(w(w(s, b, b0), b + 1, b1), b + 2, b2), b + 3, b3);

fn le32_low16(s: ints, off: int) -> int =
    let b = 1000 + off in
    r(s, b) + r(s, b + 1) * 256;

fn le32_hi_nz(s: ints, off: int) -> int =
    let b = 1000 + off in
    (r(s, b + 2) != 0 || r(s, b + 3) != 0) ? 1 : 0;

// Minimal valid Quake 1 .mdl header:
//   magic = "IDPO", version = 6
//   numskins = 1, skinwidth = 8, skinheight = 8
//   numverts = 3, numtris = 1, numframes = 1, synctype = 0, flags = 0
//   min body = 84 + 1 * (4 + 8 * 8) = 152
fn write_valid_base(s: ints) -> ints =
    let s0 = iterate(zero_hdr_step, 84, s, 0) in
    let s1 = w(w(s0, 500, 0), 501, 152) in
    let s2 = w(w(w(w(s1, 1000, 73), 1001, 68), 1002, 80), 1003, 79) in // "IDPO"
    let s3 = set_le32(s2, 4, 6) in    // version = 6
    let s4 = set_le32(s3, 48, 1) in   // numskins = 1
    let s5 = set_le32(s4, 52, 8) in   // skinwidth = 8
    let s6 = set_le32(s5, 56, 8) in   // skinheight = 8
    let s7 = set_le32(s6, 60, 3) in   // numverts = 3
    let s8 = set_le32(s7, 64, 1) in   // numtris = 1
    let s9 = set_le32(s8, 68, 1) in   // numframes = 1
    set_le32(s9, 72, 0);              // synctype = 0

fn validate_mdl(s: ints) -> ints =
    let blen = r(s, 501) in
    let m0 = r(s, 1000) in
    let m1 = r(s, 1001) in
    let m2 = r(s, 1002) in
    let m3 = r(s, 1003) in
    let ver = le32_low16(s, 4) in
    let ver_hi = le32_hi_nz(s, 4) in
    let nsk = le32_low16(s, 48) in
    let nsk_hi = le32_hi_nz(s, 48) in
    let sw = le32_low16(s, 52) in
    let sw_hi = le32_hi_nz(s, 52) in
    let sh = le32_low16(s, 56) in
    let sh_hi = le32_hi_nz(s, 56) in
    let nv = le32_low16(s, 60) in
    let nv_hi = le32_hi_nz(s, 60) in
    let nt = le32_low16(s, 64) in
    let nt_hi = le32_hi_nz(s, 64) in
    let nf = le32_low16(s, 68) in
    let nf_hi = le32_hi_nz(s, 68) in
    let st = le32_low16(s, 72) in
    let st_hi = le32_hi_nz(s, 72) in
    let hdr_e =
        blen < 84 ? 1 :
        (m0 != 73 || m1 != 68 || m2 != 80 || m3 != 79) ? 2 :
        (ver_hi != 0 || ver != 6) ? 3 :
        (nsk_hi != 0 || nsk < 1 || nsk > 64) ? 4 :
        (sw_hi != 0 || sw < 1 || sw > 1024) ? 5 :
        (sh_hi != 0 || sh < 1 || sh > 1024) ? 6 :
        (nv_hi != 0 || nv < 3 || nv > 2048) ? 7 :
        (nt_hi != 0 || nt < 1 || nt > 4096) ? 8 :
        (nf_hi != 0 || nf < 1 || nf > 1024) ? 9 :
        (st_hi != 0 || (st != 0 && st != 1)) ? 10 : 0
    in
    let min_body = hdr_e == 0 ? 84 + nsk * (4 + sw * sh) : 0 in
    let fe = (hdr_e == 0 && min_body > blen) ? 11 : hdr_e in
    w(s, 500, fe);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_mdl(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn __l_0_11(s: ints) -> ints =
    // 0: minimal valid
    let s0 = record_case(write_valid_base(s), 0, 0) in
    // 1: synctype=1
    let s1 = record_case(set_le32(write_valid_base(s0), 72, 1), 1, 0) in
    // 2: max numskins=64 (w=1, h=1, min=404)
    let b2 = set_le32(set_le32(set_le32(write_valid_base(s1), 48, 64), 52, 1), 56, 1) in
    let s2 = record_case(w(b2, 501, 404), 2, 0) in
    // 3: max skinwidth=1024 (nsk=1, h=1, min=1112)
    let b3 = set_le32(set_le32(write_valid_base(s2), 52, 1024), 56, 1) in
    let s3 = record_case(w(b3, 501, 1112), 3, 0) in
    // 4: max skinheight=1024 (nsk=1, w=1, min=1112)
    let b4 = set_le32(set_le32(write_valid_base(s3), 52, 1), 56, 1024) in
    let s4 = record_case(w(b4, 501, 1112), 4, 0) in
    // 5: max numverts=2048
    let s5 = record_case(set_le32(write_valid_base(s4), 60, 2048), 5, 0) in
    // 6: max numtris=4096
    let s6 = record_case(set_le32(write_valid_base(s5), 64, 4096), 6, 0) in
    // 7: max numframes=1024
    let s7 = record_case(set_le32(write_valid_base(s6), 68, 1024), 7, 0) in
    // 8: max all bounds (64*1024*1024 -> 67109204)
    let b8 = set_le32(set_le32(set_le32(write_valid_base(s7), 48, 64), 52, 1024), 56, 1024) in
    let b8a = set_le32(set_le32(set_le32(b8, 60, 2048), 64, 4096), 68, 1024) in
    let s8 = record_case(w(b8a, 501, 67109204), 8, 0) in
    // 9: extra trailing payload
    let s9 = record_case(w(write_valid_base(s8), 501, 1024), 9, 0) in
    // 10: non-zero flags
    let s10 = record_case(set_le32(write_valid_base(s9), 76, 1), 10, 0) in
    // 11: numskins=2, w=16, h=16 -> 84 + 2*(4+256) = 604
    let b11 = set_le32(set_le32(set_le32(write_valid_base(s10), 48, 2), 52, 16), 56, 16) in
    record_case(w(b11, 501, 604), 11, 0);

fn __l_12_27(s: ints) -> ints =
    // 12..14: truncated header
    let s12 = record_case(w(write_valid_base(s), 501, 0), 12, 1) in
    let s13 = record_case(w(write_valid_base(s12), 501, 83), 13, 1) in
    let s14 = record_case(w(write_valid_base(s13), 501, 4), 14, 1) in
    // 15..18: bad magic bytes
    let s15 = record_case(w(write_valid_base(s14), 1000, 88), 15, 2) in
    let s16 = record_case(w(write_valid_base(s15), 1001, 88), 16, 2) in
    let s17 = record_case(w(write_valid_base(s16), 1002, 88), 17, 2) in
    let s18 = record_case(w(write_valid_base(s17), 1003, 88), 18, 2) in
    // 19..21: bad version
    let s19 = record_case(set_le32(write_valid_base(s18), 4, 5), 19, 3) in
    let s20 = record_case(set_le32(write_valid_base(s19), 4, 7), 20, 3) in
    let s21 = record_case(w(write_valid_base(s20), 1007, 128), 21, 3) in
    // 22..24: bad numskins
    let s22 = record_case(set_le32(write_valid_base(s21), 48, 0), 22, 4) in
    let s23 = record_case(set_le32(write_valid_base(s22), 48, 65), 23, 4) in
    let s24 = record_case(w(write_valid_base(s23), 1051, 128), 24, 4) in
    // 25..27: bad skinwidth
    let s25 = record_case(set_le32(write_valid_base(s24), 52, 0), 25, 5) in
    let s26 = record_case(set_le32(write_valid_base(s25), 52, 1025), 26, 5) in
    record_case(w(write_valid_base(s26), 1055, 128), 27, 5);

fn __l_28_43(s: ints) -> ints =
    // 28..30: bad skinheight
    let s28 = record_case(set_le32(write_valid_base(s), 56, 0), 28, 6) in
    let s29 = record_case(set_le32(write_valid_base(s28), 56, 1025), 29, 6) in
    let s30 = record_case(w(write_valid_base(s29), 1059, 128), 30, 6) in
    // 31..33: bad numverts
    let s31 = record_case(set_le32(write_valid_base(s30), 60, 2), 31, 7) in
    let s32 = record_case(set_le32(write_valid_base(s31), 60, 2049), 32, 7) in
    let s33 = record_case(w(write_valid_base(s32), 1063, 128), 33, 7) in
    // 34..36: bad numtris
    let s34 = record_case(set_le32(write_valid_base(s33), 64, 0), 34, 8) in
    let s35 = record_case(set_le32(write_valid_base(s34), 64, 4097), 35, 8) in
    let s36 = record_case(w(write_valid_base(s35), 1067, 128), 36, 8) in
    // 37..39: bad numframes
    let s37 = record_case(set_le32(write_valid_base(s36), 68, 0), 37, 9) in
    let s38 = record_case(set_le32(write_valid_base(s37), 68, 1025), 38, 9) in
    let s39 = record_case(w(write_valid_base(s38), 1071, 128), 39, 9) in
    // 40..41: bad synctype
    let s40 = record_case(set_le32(write_valid_base(s39), 72, 2), 40, 10) in
    let s41 = record_case(w(write_valid_base(s40), 1075, 128), 41, 10) in
    // 42..43: body truncation
    let s42 = record_case(w(write_valid_base(s41), 501, 151), 42, 11) in
    let b43 = set_le32(set_le32(set_le32(write_valid_base(s42), 48, 64), 52, 1024), 56, 1024) in
    record_case(w(b43, 501, 67109203), 43, 11);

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
    let s5 = w(s4, 5, 84) in
    let s6 = w(s5, 6, all_ok) in
    w(s6, 7, 1);

fn run_main(s: ints) -> ints =
    let s1 = __l_0_11(s) in
    let s2 = __l_12_27(s1) in
    let s3 = __l_28_43(s2) in
    finalize_summary(s3, 44);

fn main(s: ints) -> ints = run_main(s);
