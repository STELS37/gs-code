// Pure-GS zero-libc strict parser & security verifier for EA IFF-85 SMUS (Simple Musical Score) container
// Strict linear s:ints, no recursion, no nested iterate, no signed bit-31 shifts.
//
// Summary layout (s[0..7]):
//   s[0] = total tests (44)
//   s[1] = pass count
//   s[2] = fail count
//   s[3] = 0
//   s[4] = 1 (gate marker)
//   s[5] = 4 (SHDR header size)
//   s[6] = 1 if (total >= 40 && pass == total && fail == 0) else 0
//   s[7] = 1 (done)
//
// Per-test result slots (starting at 10, stride 3):
//   s[10 + i*3] = 1 (PASS) / 0 (FAIL)
//   s[11 + i*3] = expected error code
//   s[12 + i*3] = actual error code
//
// Scratch slots (500..506):
//   500 = err_code (0=OK, 1..16=reject codes)
//   501 = buf_len
//   502 = offset
//   503 = shdr_count
//   504 = ctrack
//   505 = trak_count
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

fn set_form_size(s: ints, fsz: int) -> ints =
    let hi = fsz / 256 in
    let lo = fsz - hi * 256 in
    w(w(w(w(s, 1004, 0), 1005, 0), 1006, hi), 1007, lo);

fn write_shdr_at(s: ints, off: int, tempo_hi: int, tempo_lo: int, vol: int, ctrack: int) -> ints =
    let b = 1000 + off in
    let s1 = w(w(w(w(s, b, 83), b + 1, 72), b + 2, 68), b + 3, 82) in // "SHDR"
    let s2 = w(w(w(w(s1, b + 4, 0), b + 5, 0), b + 6, 0), b + 7, 4) in // size=4
    w(w(w(w(s2, b + 8, tempo_hi), b + 9, tempo_lo), b + 10, vol), b + 11, ctrack);

fn write_trak_at(s: ints, off: int, sz: int) -> ints =
    let b = 1000 + off in
    let s1 = w(w(w(w(s, b, 84), b + 1, 82), b + 2, 65), b + 3, 75) in // "TRAK"
    w(w(w(w(s1, b + 4, 0), b + 5, 0), b + 6, 0), b + 7, sz);

fn write_pad_at(s: ints, off: int) -> ints =
    let b = 1000 + off in
    let s1 = w(w(w(w(s, b, 80), b + 1, 65), b + 2, 68), b + 3, 32) in // "PAD "
    w(w(w(w(s1, b + 4, 0), b + 5, 0), b + 6, 0), b + 7, 0);

fn write_pad_step(s: ints, i: int, p: int) -> ints =
    write_pad_at(s, 36 + i * 8);

fn write_trak_step(s: ints, i: int, p: int) -> ints =
    write_trak_at(s, 24 + i * 8, 0);

// Minimal valid SMUS:
//   0..3:   "FORM"
//   4..7:   form_size = 28 (BE32)
//   8..11:  "SMUS"
//   12..23: "SHDR" (size=4, tempo=0x4000, vol=100, ctrack=1)
//   24..35: "TRAK" (size=4 + 4 bytes)
// Total buf_len = 36
fn write_valid_base(s: ints) -> ints =
    let s0 = iterate(zero_buf_step, 300, s, 0) in
    let s1 = clear_scratch(s0) in
    let s2 = w(w(w(w(s1, 1000, 70), 1001, 79), 1002, 82), 1003, 77) in // "FORM"
    let s3 = set_form_size(s2, 28) in
    let s4 = w(w(w(w(s3, 1008, 83), 1009, 77), 1010, 85), 1011, 83) in // "SMUS"
    let s5 = write_shdr_at(s4, 12, 64, 0, 100, 1) in
    let s6 = write_trak_at(s5, 24, 4) in
    w(s6, 501, 36);

fn write_n_pads(s: ints, count: int) -> ints =
    let s0 = write_valid_base(s) in
    let s1 = iterate(write_pad_step, count, s0, 0) in
    let fsz = 28 + count * 8 in
    w(set_form_size(s1, fsz), 501, 8 + fsz);

fn write_16_traks(s: ints) -> ints =
    let s0 = write_valid_base(s) in
    let s1 = w(s0, 1023, 16) in // ctrack=16
    let s2 = iterate(write_trak_step, 16, s1, 0) in
    let fsz = 16 + 16 * 8 in // 4 (SMUS) + 12 (SHDR) + 128 (16 TRAKs) = 144
    w(set_form_size(s2, fsz), 501, 8 + fsz);

fn is_print(b: int) -> int =
    (b >= 32 && b <= 126) ? 1 : 0;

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
        (t0 != 83 || t1 != 77 || t2 != 85 || t3 != 83) ? 4 : 0
    in
    w(s, 500, e);

fn chunk_step(s: ints, i: int, p: int) -> ints =
    let err = r(s, 500) in
    let blen = r(s, 501) in
    let off = r(s, 502) in
    let sc = r(s, 503) in
    let ct = r(s, 504) in
    let tc = r(s, 505) in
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
    let is_shdr = (c0 == 83 && c1 == 72 && c2 == 68 && c3 == 82) ? 1 : 0 in
    let is_trak = (c0 == 84 && c1 == 82 && c2 == 65 && c3 == 75) ? 1 : 0 in
    let tempo = r(s, 1000 + off + 8) * 256 + r(s, 1000 + off + 9) in
    let vol = r(s, 1000 + off + 10) in
    let ctrk = r(s, 1000 + off + 11) in
    let shdr_e =
        sc != 0 ? 9 :
        sz != 4 ? 10 :
        tempo == 0 ? 11 :
        vol > 127 ? 12 :
        (ctrk < 1 || ctrk > 16) ? 13 : 0
    in
    let trak_e = odd != 0 ? 14 : 0 in
    let step_e =
        active == 0 ? err :
        rem < 8 ? 5 :
        id_ok == 0 ? 6 :
        (sz_big != 0 || off + 8 + psz > blen) ? 7 :
        is_shdr == 1 ? shdr_e :
        is_trak == 1 ? trak_e : 0
    in
    let nxt_off = (active == 1 && step_e == 0) ? off + 8 + psz : off in
    let nxt_sc = (active == 1 && step_e == 0 && is_shdr == 1) ? sc + 1 : sc in
    let nxt_ct = (active == 1 && step_e == 0 && is_shdr == 1) ? ctrk : ct in
    let nxt_tc = (active == 1 && step_e == 0 && is_trak == 1) ? tc + 1 : tc in
    let o1 = w(s, 500, step_e) in
    let o2 = w(o1, 502, nxt_off) in
    let o3 = w(o2, 503, nxt_sc) in
    let o4 = w(o3, 504, nxt_ct) in
    w(o4, 505, nxt_tc);

fn finalize_walk(s: ints) -> ints =
    let e = r(s, 500) in
    let blen = r(s, 501) in
    let off = r(s, 502) in
    let sc = r(s, 503) in
    let ct = r(s, 504) in
    let tc = r(s, 505) in
    let fe =
        e != 0 ? e :
        off < blen ? 8 :
        sc != 1 ? 15 :
        tc != ct ? 16 : 0
    in
    w(s, 500, fe);

fn validate_smus(s: ints) -> ints =
    let s1 = check_header(s) in
    let s2 = iterate(chunk_step, 24, s1, 0) in
    finalize_walk(s2);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_smus(s) in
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
    // 1: ctrack=2 with 2 TRAKs
    let b1 = w(write_valid_base(s0), 1023, 2) in
    let b1a = write_trak_at(b1, 36, 4) in
    let s1 = record_case(w(set_form_size(b1a, 40), 501, 48), 1, 0) in
    // 2: TRAK before SHDR
    let b2 = write_trak_at(write_valid_base(s1), 12, 4) in
    let s2 = record_case(write_shdr_at(b2, 24, 64, 0, 100, 1), 2, 0) in
    // 3: volume=0
    let s3 = record_case(w(write_valid_base(s2), 1022, 0), 3, 0) in
    // 4: volume=127
    let s4 = record_case(w(write_valid_base(s3), 1022, 127), 4, 0) in
    // 5: tempo=1
    let b5 = write_valid_base(s4) in
    let s5 = record_case(w(w(b5, 1020, 0), 1021, 1), 5, 0) in
    // 6: tempo=65535
    let b6 = write_valid_base(s5) in
    let s6 = record_case(w(w(b6, 1020, 255), 1021, 255), 6, 0) in
    // 7: TRAK size=0
    let b7 = w(write_valid_base(s6), 1031, 0) in
    let s7 = record_case(w(set_form_size(b7, 24), 501, 32), 7, 0) in
    // 8: extra unknown chunk "NAME"(4)
    let b8 = write_valid_base(s7) in
    let b8a = w(w(w(w(w(w(w(w(b8, 1036, 78), 1037, 65), 1038, 77), 1039, 69), 1040, 0), 1041, 0), 1042, 0), 1043, 4) in
    let s8 = record_case(w(set_form_size(b8a, 40), 501, 48), 8, 0) in
    // 9: odd unknown chunk "ANNO"(3) padded to 4
    let b9 = write_valid_base(s8) in
    let b9a = w(w(w(w(w(w(w(w(b9, 1036, 65), 1037, 78), 1038, 78), 1039, 79), 1040, 0), 1041, 0), 1042, 0), 1043, 3) in
    let s9 = record_case(w(set_form_size(b9a, 40), 501, 48), 9, 0) in
    // 10: ctrack=16 with 16 TRAKs
    let s10 = record_case(write_16_traks(s9), 10, 0) in
    // 11: exactly 24 chunks (SHDR + TRAK + 22 PAD)
    record_case(write_n_pads(s10, 22), 11, 0);

fn __l_12_23(s: ints) -> ints =
    // 12: truncated buf_len=0
    let s12 = record_case(w(write_valid_base(s), 501, 0), 12, 1) in
    // 13: truncated buf_len=11
    let s13 = record_case(w(write_valid_base(s12), 501, 11), 13, 1) in
    // 14: truncated buf_len=4
    let s14 = record_case(w(write_valid_base(s13), 501, 4), 14, 1) in
    // 15: bad FORM magic
    let s15 = record_case(w(write_valid_base(s14), 1000, 88), 15, 2) in
    // 16: form_size mismatch (+1)
    let s16 = record_case(set_form_size(write_valid_base(s15), 29), 16, 3) in
    // 17: form_size too small (-1)
    let s17 = record_case(set_form_size(write_valid_base(s16), 27), 17, 3) in
    // 18: form_size bit-31 set
    let s18 = record_case(w(write_valid_base(s17), 1004, 128), 18, 3) in
    // 19: bad SMUS type
    let s19 = record_case(w(write_valid_base(s18), 1008, 88), 19, 4) in
    // 20: truncated chunk header (4 trailing bytes)
    let s20 = record_case(w(set_form_size(write_valid_base(s19), 32), 501, 40), 20, 5) in
    // 21: non-printable 4CC ID (0x01)
    let s21 = record_case(w(write_valid_base(s20), 1012, 1), 21, 6) in
    // 22: non-printable 4CC ID (0x7F)
    let s22 = record_case(w(write_valid_base(s21), 1015, 127), 22, 6) in
    // 23: non-printable 4CC ID (0x80)
    record_case(w(write_valid_base(s22), 1024, 128), 23, 6);

fn __l_24_33(s: ints) -> ints =
    // 24: chunk size bit-31 set
    let s24 = record_case(w(write_valid_base(s), 1016, 128), 24, 7) in
    // 25: chunk size overflows buffer
    let s25 = record_case(w(write_valid_base(s24), 1031, 6), 25, 7) in
    // 26: odd unknown chunk missing padding byte
    let b26 = write_valid_base(s25) in
    let b26a = w(w(w(w(w(w(w(w(b26, 1036, 65), 1037, 78), 1038, 78), 1039, 79), 1040, 0), 1041, 0), 1042, 0), 1043, 3) in
    let s26 = record_case(w(set_form_size(b26a, 39), 501, 47), 26, 7) in
    // 27: 25 chunks (> cap 24)
    let s27 = record_case(write_n_pads(s26, 23), 27, 8) in
    // 28: duplicate SHDR
    let b28 = write_shdr_at(write_valid_base(s27), 36, 64, 0, 100, 1) in
    let s28 = record_case(w(set_form_size(b28, 40), 501, 48), 28, 9) in
    // 29: SHDR size=2
    let b29 = w(write_valid_base(s28), 1019, 2) in
    let b29a = write_trak_at(b29, 22, 4) in
    let s29 = record_case(w(set_form_size(b29a, 26), 501, 34), 29, 10) in
    // 30: SHDR size=6
    let b30 = w(write_valid_base(s29), 1019, 6) in
    let b30a = write_trak_at(b30, 26, 4) in
    let s30 = record_case(w(set_form_size(b30a, 30), 501, 38), 30, 10) in
    // 31: tempo == 0
    let b31 = write_valid_base(s30) in
    let s31 = record_case(w(w(b31, 1020, 0), 1021, 0), 31, 11) in
    // 32: volume == 128
    let s32 = record_case(w(write_valid_base(s31), 1022, 128), 32, 12) in
    // 33: volume == 255
    record_case(w(write_valid_base(s32), 1022, 255), 33, 12);

fn __l_34_43(s: ints) -> ints =
    // 34: ctrack == 0
    let s34 = record_case(w(write_valid_base(s), 1023, 0), 34, 13) in
    // 35: ctrack == 17
    let s35 = record_case(w(write_valid_base(s34), 1023, 17), 35, 13) in
    // 36: ctrack == 255
    let s36 = record_case(w(write_valid_base(s35), 1023, 255), 36, 13) in
    // 37: TRAK odd size=1
    let b37 = w(write_valid_base(s36), 1031, 1) in
    let s37 = record_case(w(set_form_size(b37, 26), 501, 34), 37, 14) in
    // 38: TRAK odd size=3
    let s38 = record_case(w(write_valid_base(s37), 1031, 3), 38, 14) in
    // 39: missing SHDR (only TRAK)
    let b39 = write_trak_at(write_valid_base(s38), 12, 4) in
    let s39 = record_case(w(set_form_size(b39, 16), 501, 24), 39, 15) in
    // 40: missing SHDR (empty body)
    let b40 = write_valid_base(s39) in
    let s40 = record_case(w(set_form_size(b40, 4), 501, 12), 40, 15) in
    // 41: TRAK count mismatch (ctrack=1, 0 TRAK)
    let b41 = write_valid_base(s40) in
    let s41 = record_case(w(set_form_size(b41, 16), 501, 24), 41, 16) in
    // 42: TRAK count mismatch (ctrack=2, 1 TRAK)
    let s42 = record_case(w(write_valid_base(s41), 1023, 2), 42, 16) in
    // 43: TRAK count mismatch (ctrack=1, 2 TRAK)
    let b43 = write_trak_at(write_valid_base(s42), 36, 4) in
    record_case(w(set_form_size(b43, 40), 501, 48), 43, 16);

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
    let s5 = w(s4, 5, 4) in
    let s6 = w(s5, 6, all_ok) in
    w(s6, 7, 1);

fn run_main(s: ints) -> ints =
    let s1 = __l_0_11(s) in
    let s2 = __l_12_23(s1) in
    let s3 = __l_24_33(s2) in
    let s4 = __l_34_43(s3) in
    finalize_summary(s4, 44);

fn main(s: ints) -> ints = run_main(s);
