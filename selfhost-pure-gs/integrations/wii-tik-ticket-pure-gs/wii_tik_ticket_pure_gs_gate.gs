// Nintendo Wii .tik v0 Signed Ticket Header & Title Metadata Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : bounded input buffer (exact 676B = 0x2A4 Wii v0 ticket)
//   s[7000..7015] : parsed state
//     7000=err (0=OK, 1=bad_size, 2=bad_sig_type, 3=bad_sig_pad,
//               4=bad_issuer, 5=bad_tik_ver, 6=zero_title_id, 7=bad_ck_idx)
//     7001=sig_kind (0=RSA4096, 1=RSA2048, 2=ECDSA, -1=bad)
//     7002=pad_ok, 7003=issuer_ok, 7004=issuer_seen_nul, 7005=issuer_len,
//     7006=tik_ver, 7007=ca_crl_ver, 7008=signer_crl_ver, 7009=tid_nz,
//     7010=ck_idx, 7011=bad_off, 7012=buf_len
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, meta_ok, abi_ver=1, magic=0x54494B30)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn write_issuer(s0:ints) -> ints =
  // "Root-CA00000001-XS00000003" (26B ASCII at 0x140 = 320, rest NUL)
  let s1 = w(w(w(w(s0, 320, 82), 321, 111), 322, 111), 323, 116) in
  let s2 = w(w(w(w(s1, 324, 45), 325, 67), 326, 65), 327, 48) in
  let s3 = w(w(w(w(s2, 328, 48), 329, 48), 330, 48), 331, 48) in
  let s4 = w(w(w(w(s3, 332, 48), 333, 48), 334, 48), 335, 49) in
  let s5 = w(w(w(w(s4, 336, 45), 337, 88), 338, 83), 339, 48) in
  let s6 = w(w(w(w(s5, 340, 48), 341, 48), 342, 48), 343, 48) in
  w(w(s6, 344, 48), 345, 51);

fn mk_tik(s0:ints, sig_b3:int, ck_idx:int) -> ints =
  let s1 = zero_range(s0, 0, 700) in
  // BE32 sig_type = 0x00 0x01 0x00 sig_b3
  let s2 = w(w(w(w(s1, 0, 0), 1, 1), 2, 0), 3, sig_b3 & 255) in
  // Issuer at 0x140 (320)
  let s3 = write_issuer(s2) in
  // tik_version=0 (444), ca_crl_ver=1 (445), signer_crl_ver=2 (446)
  let s4 = w(w(w(s3, 444, 0), 445, 1), 446, 2) in
  // title_id 00010000-00000001 at 0x1DC (476..483)
  let s5 = w(w(s4, 477, 1), 483, 1) in
  // common_key_index at 0x1F1 (497)
  w(s5, 497, ck_idx & 255);

fn pad_step(s:ints, i:int, _d:int) -> ints =
  let cur_ok = r(s, 7002) in
  let cur_bad = r(s, 7011) in
  let off = 260 + i in
  let v = u8(s, off) in
  let is_bad = (cur_ok == 1 && v != 0) ? 1 : 0 in
  let s1 = w(s, 7002, is_bad == 1 ? 0 : cur_ok) in
  w(s1, 7011, is_bad == 1 ? off : cur_bad);

fn issuer_step(s:ints, i:int, _d:int) -> ints =
  let cur_ok = r(s, 7003) in
  let cur_nul = r(s, 7004) in
  let cur_len = r(s, 7005) in
  let cur_bad = r(s, 7011) in
  let off = 320 + i in
  let b = u8(s, off) in
  let is_print = (b >= 32 && b <= 126) ? 1 : 0 in
  let bad_after_nul = (cur_nul == 1 && b != 0) ? 1 : 0 in
  let bad_char = (b != 0 && is_print == 0) ? 1 : 0 in
  let is_bad = (cur_ok == 1 && (bad_after_nul == 1 || bad_char == 1)) ? 1 : 0 in
  let new_nul = (cur_nul == 1 || b == 0) ? 1 : 0 in
  let inc = (cur_ok == 1 && new_nul == 0 && is_print == 1) ? 1 : 0 in
  let s1 = w(s, 7003, is_bad == 1 ? 0 : cur_ok) in
  let s2 = w(s1, 7004, new_nul) in
  let s3 = w(s2, 7005, cur_len + inc) in
  w(s3, 7011, is_bad == 1 ? off : cur_bad);

fn tid_step(s:ints, i:int, _d:int) -> ints =
  let cur_nz = r(s, 7009) in
  let v = u8(s, 476 + i) in
  w(s, 7009, (cur_nz == 1 || v != 0) ? 1 : 0);

fn parse_tik(s_in:ints, buf_len:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let s1 = w(w(w(s0, 7012, buf_len), 7002, 1), 7003, 1) in
  let bad_size = buf_len != 676 ? 1 : 0 in
  let st0 = u8(s1, 0) in
  let st1 = u8(s1, 1) in
  let st2 = u8(s1, 2) in
  let st3 = u8(s1, 3) in
  let sig_kind = (st0 == 0 && st1 == 1 && st2 == 0 && st3 == 0) ? 0 :
                 (st0 == 0 && st1 == 1 && st2 == 0 && st3 == 1) ? 1 :
                 (st0 == 0 && st1 == 1 && st2 == 0 && st3 == 2) ? 2 : -1 in
  let s2 = w(s1, 7001, sig_kind) in
  let s3 = iterate(pad_step, 60, s2, 0) in
  let s4 = iterate(issuer_step, 64, s3, 0) in
  let s5 = iterate(tid_step, 8, s4, 0) in
  let pad_ok = r(s5, 7002) in
  let iss_ok = (r(s5, 7003) == 1 && r(s5, 7005) > 0) ? 1 : 0 in
  let tver = u8(s5, 444) in
  let ca_v = u8(s5, 445) in
  let sg_v = u8(s5, 446) in
  let tid_nz = r(s5, 7009) in
  let cki = u8(s5, 497) in
  let err = bad_size == 1 ? 1 :
    sig_kind < 0 ? 2 :
    pad_ok == 0 ? 3 :
    iss_ok == 0 ? 4 :
    tver != 0 ? 5 :
    tid_nz == 0 ? 6 :
    (cki != 0 && cki != 1) ? 7 : 0 in
  let s6 = w(w(w(s5, 7006, tver), 7007, ca_v), 7008, sg_v) in
  let s7 = w(s6, 7010, cki) in
  w(s7, 7000, err);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, r(s, 7000) == want ? 1 : 0);

fn run_t1(s_in:ints) -> ints =
  let z0 = zero_range(s_in, 7936, 64) in
  // 0..1: valid RSA-2048 retail ticket (ck_idx=0)
  let a0 = chk_err(parse_tik(mk_tik(z0, 1, 0), 676), 0, 0) in
  let k1 = (r(a0, 7001) == 1 && r(a0, 7005) == 26 && r(a0, 7006) == 0 && r(a0, 7007) == 1 && r(a0, 7008) == 2) ? 1 : 0 in
  let a1 = rec_chk(a0, 1, k1) in
  // 2..3: valid RSA-4096 retail ticket
  let a2 = chk_err(parse_tik(mk_tik(a1, 0, 0), 676), 2, 0) in
  let k3 = r(a2, 7001) == 0 ? 1 : 0 in
  let a3 = rec_chk(a2, 3, k3) in
  // 4..5: valid ECDSA Korean ticket (ck_idx=1)
  let a4 = chk_err(parse_tik(mk_tik(a3, 2, 1), 676), 4, 0) in
  let k5 = (r(a4, 7001) == 2 && r(a4, 7010) == 1) ? 1 : 0 in
  let a5 = rec_chk(a4, 5, k5) in
  // 6..7: valid title_id only in high word / only in low word
  let t6 = w(w(mk_tik(a5, 1, 0), 476, 128), 483, 0) in
  let a6 = chk_err(parse_tik(t6, 676), 6, 0) in
  let t7 = w(w(mk_tik(a6, 1, 0), 477, 0), 483, 255) in
  chk_err(parse_tik(t7, 676), 7, 0);

fn run_t2(b0:ints) -> ints =
  // 8..9: valid full 64-byte printable issuer; min 1-byte issuer
  let t8 = w(mk_tik(b0, 1, 0), 383, 65) in
  let b1 = chk_err(parse_tik(zero_range(mk_tik(b0, 1, 0), 320, 64), 676), 8, 4) in
  let b2 = chk_err(parse_tik(w(zero_range(mk_tik(b1, 1, 0), 320, 64), 320, 65), 676), 9, 0) in
  // 10..11: CRL version fields preserved; arbitrary non-zero signature bytes accepted
  let t10 = w(w(mk_tik(b2, 1, 0), 445, 7), 446, 9) in
  let b3 = parse_tik(t10, 676) in
  let k10 = (r(b3, 7000) == 0 && r(b3, 7007) == 7 && r(b3, 7008) == 9) ? 1 : 0 in
  let b4 = rec_chk(b3, 10, k10) in
  let t11 = w(w(mk_tik(b4, 1, 0), 4, 255), 259, 170) in
  let b5 = chk_err(parse_tik(t11, 676), 11, 0) in
  // 12..16: bad size (0, 3, 675, 677, 700)
  let b6 = chk_err(parse_tik(mk_tik(b5, 1, 0), 0), 12, 1) in
  let b7 = chk_err(parse_tik(mk_tik(b6, 1, 0), 3), 13, 1) in
  let b8 = chk_err(parse_tik(mk_tik(b7, 1, 0), 675), 14, 1) in
  let b9 = chk_err(parse_tik(mk_tik(b8, 1, 0), 677), 15, 1) in
  chk_err(parse_tik(mk_tik(b9, 1, 0), 700), 16, 1);

fn run_t3(c0:ints) -> ints =
  // 17..22: bad sig_type
  let c1 = chk_err(parse_tik(mk_tik(c0, 3, 0), 676), 17, 2) in
  let c2 = chk_err(parse_tik(mk_tik(c1, 255, 0), 676), 18, 2) in
  let c3 = chk_err(parse_tik(w(mk_tik(c2, 1, 0), 0, 1), 676), 19, 2) in
  let c4 = chk_err(parse_tik(w(mk_tik(c3, 1, 0), 1, 0), 676), 20, 2) in
  let c5 = chk_err(parse_tik(w(mk_tik(c4, 1, 0), 1, 2), 676), 21, 2) in
  let c6 = chk_err(parse_tik(w(mk_tik(c5, 1, 0), 2, 1), 676), 22, 2) in
  // 23..26: bad signature zero padding (0x104..0x13F = 260..319)
  let c7 = parse_tik(w(mk_tik(c6, 1, 0), 260, 1), 676) in
  let k23 = (r(c7, 7000) == 3 && r(c7, 7011) == 260) ? 1 : 0 in
  let c8 = rec_chk(c7, 23, k23) in
  let c9 = chk_err(parse_tik(w(mk_tik(c8, 1, 0), 290, 255), 676), 24, 3) in
  let c10 = parse_tik(w(mk_tik(c9, 1, 0), 319, 42), 676) in
  let k25 = (r(c10, 7000) == 3 && r(c10, 7011) == 319) ? 1 : 0 in
  let c11 = rec_chk(c10, 25, k25) in
  chk_err(parse_tik(w(mk_tik(c11, 0, 0), 265, 1), 676), 26, 3);

fn run_t4(d0:ints) -> ints =
  // 27..32: invalid issuer (control char, high byte, non-NUL after NUL)
  let d1 = chk_err(parse_tik(w(mk_tik(d0, 1, 0), 320, 1), 676), 27, 4) in
  let d2 = chk_err(parse_tik(w(mk_tik(d1, 1, 0), 325, 10), 676), 28, 4) in
  let d3 = chk_err(parse_tik(w(mk_tik(d2, 1, 0), 330, 127), 676), 29, 4) in
  let d4 = chk_err(parse_tik(w(mk_tik(d3, 1, 0), 335, 255), 676), 30, 4) in
  let d5 = parse_tik(w(mk_tik(d4, 1, 0), 360, 65), 676) in
  let k31 = (r(d5, 7000) == 4 && r(d5, 7011) == 360) ? 1 : 0 in
  let d6 = rec_chk(d5, 31, k31) in
  let d7 = chk_err(parse_tik(w(mk_tik(d6, 1, 0), 383, 88), 676), 32, 4) in
  // 33..35: bad tik_version (1, 2, 255)
  let d8 = chk_err(parse_tik(w(mk_tik(d7, 1, 0), 444, 1), 676), 33, 5) in
  let d9 = chk_err(parse_tik(w(mk_tik(d8, 1, 0), 444, 2), 676), 34, 5) in
  chk_err(parse_tik(w(mk_tik(d9, 1, 0), 444, 255), 676), 35, 5);

fn run_t5(e0:ints) -> ints =
  // 36..37: zero title_id rejected (all 8 bytes zero)
  let e1 = chk_err(parse_tik(zero_range(mk_tik(e0, 1, 0), 476, 8), 676), 36, 6) in
  let e2 = chk_err(parse_tik(zero_range(mk_tik(e1, 2, 1), 476, 8), 676), 37, 6) in
  // 38..41: invalid common_key_index (2, 3, 128, 255)
  let e3 = chk_err(parse_tik(mk_tik(e2, 1, 2), 676), 38, 7) in
  let e4 = chk_err(parse_tik(mk_tik(e3, 1, 3), 676), 39, 7) in
  let e5 = chk_err(parse_tik(mk_tik(e4, 1, 128), 676), 40, 7) in
  let e6 = chk_err(parse_tik(mk_tik(e5, 1, 255), 676), 41, 7) in
  // 42..43: boundary printable ASCII chars in issuer (0x20 space, 0x7E tilde)
  let e7 = chk_err(parse_tik(w(mk_tik(e6, 1, 0), 320, 32), 676), 42, 0) in
  chk_err(parse_tik(w(mk_tik(e7, 1, 0), 345, 126), 676), 43, 0);

fn sum_step(s:ints, i:int, _d:int) -> ints =
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  let ok = r(s, 7944 + i) in
  let s1 = w(s, 7937, passed + (ok == 1 ? 1 : 0)) in
  w(s1, 7939, ok == 1 ? last_fail : i);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let s1 = w(s, 7936, passed == 44 ? 1 : 0) in
  let s2 = w(s1, 7938, 44) in
  let s3 = w(s2, 7940, passed == 44 ? 1 : 0) in
  let s4 = w(s3, 7941, passed == 44 ? 1 : 0) in
  let s5 = w(s4, 7942, 1) in
  w(s5, 7943, 1414090032);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_t5(run_t4(run_t3(run_t2(run_t1(s))))), 0));
