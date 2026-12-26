// Thomson MO5/TO7 .sap Floppy Disk Image Header & Sector Descriptor Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..5119]    : bounded input buffer (66B header + up to 16 sector records)
//   s[5120..5184] : expected 65B signature
//                   "SYSTEME D'ARCHIVAGE PUKALL S.A.P. (c) Alexandre PUKALL Avril 1998"
//   s[7000..7015] : parsed state
//     7000=err (0=OK, 1=trunc_hdr, 2=bad_ver, 3=bad_sig, 4=trunc_sec,
//               5=bad_fmt, 6=bad_prot, 7=bad_trk, 8=bad_sec, 9=trailing)
//     7001=ver, 7002=pos, 7003=sec_count, 7004=total_payload,
//     7005=prot_count, 7006=fmt2_count, 7007=last_trk, 7008=last_sec,
//     7009=last_fmt, 7010=buf_len, 7011=fail_idx, 7012=sig_ok,
//     7013=crc_lo_last, 7014=crc_hi_last
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x53415054)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_sig_step(s:ints, i:int, _d:int) -> ints =
  let b = r(s, 5120 + i) in
  w(s, 1 + i, b);

fn init_sig_a(s0:ints) -> ints =
  let s1 = w(w(w(w(s0, 5120, 83), 5121, 89), 5122, 83), 5123, 84) in
  let s2 = w(w(w(w(s1, 5124, 69), 5125, 77), 5126, 69), 5127, 32) in
  let s3 = w(w(w(w(s2, 5128, 68), 5129, 39), 5130, 65), 5131, 82) in
  w(w(w(w(s3, 5132, 67), 5133, 72), 5134, 73), 5135, 86);

fn init_sig_b(s0:ints) -> ints =
  let s1 = w(w(w(w(s0, 5136, 65), 5137, 71), 5138, 69), 5139, 32) in
  let s2 = w(w(w(w(s1, 5140, 80), 5141, 85), 5142, 75), 5143, 65) in
  let s3 = w(w(w(w(s2, 5144, 76), 5145, 76), 5146, 32), 5147, 83) in
  w(w(w(w(s3, 5148, 46), 5149, 65), 5150, 46), 5151, 80);

fn init_sig_c(s0:ints) -> ints =
  let s1 = w(w(w(w(s0, 5152, 46), 5153, 32), 5154, 40), 5155, 99) in
  let s2 = w(w(w(w(s1, 5156, 41), 5157, 32), 5158, 65), 5159, 108) in
  let s3 = w(w(w(w(s2, 5160, 101), 5161, 120), 5162, 97), 5163, 110) in
  w(w(w(w(s3, 5164, 100), 5165, 114), 5166, 101), 5167, 32);

fn init_sig_d(s0:ints) -> ints =
  let s1 = w(w(w(w(s0, 5168, 80), 5169, 85), 5170, 75), 5171, 65) in
  let s2 = w(w(w(w(s1, 5172, 76), 5173, 76), 5174, 32), 5175, 65) in
  let s3 = w(w(w(w(s2, 5176, 118), 5177, 114), 5178, 105), 5179, 108) in
  let s4 = w(w(w(w(s3, 5180, 32), 5181, 49), 5182, 57), 5183, 57) in
  w(s4, 5184, 56);

fn init_sig(s0:ints) -> ints = init_sig_d(init_sig_c(init_sig_b(init_sig_a(s0))));

fn mk_hdr(s0:ints, ver:int) -> ints =
  let s1 = zero_range(s0, 0, 66) in
  let s2 = w(s1, 0, ver & 255) in
  iterate(copy_sig_step, 65, s2, 0);

fn wb_sec(s0:ints, off:int, fmt:int, prot:int, trk:int, sec:int, clo:int, chi:int) -> ints =
  let psz = fmt == 2 ? 128 : 256 in
  let s1 = w(w(w(w(s0, off, fmt & 255), off + 1, prot & 255), off + 2, trk & 255), off + 3, sec & 255) in
  let s2 = zero_range(s1, off + 4, psz) in
  w(w(s2, off + 4 + psz, clo & 255), off + 5 + psz, chi & 255);

fn fill_fmt2_step(s:ints, i:int, _d:int) -> ints =
  wb_sec(s, 66 + i * 134, 2, 0, i, (i & 15) + 1, 17, 34);

fn fill_fmt0_step(s:ints, i:int, _d:int) -> ints =
  wb_sec(s, 66 + i * 262, 0, 0, i, (i & 15) + 1, 165, 90);

fn sig_chk_step(s:ints, i:int, _d:int) -> ints =
  let cur_ok = r(s, 7012) in
  let got = u8(s, 1 + i) in
  let exp = r(s, 5120 + i) in
  w(s, 7012, (cur_ok == 1 && got == exp) ? 1 : 0);

fn sec_step(s:ints, idx:int, buf_len:int) -> ints =
  let cur_err = r(s, 7000) in
  let cur_pos = r(s, 7002) in
  let cur_cnt = r(s, 7003) in
  let cur_pay = r(s, 7004) in
  let cur_prot = r(s, 7005) in
  let cur_f2 = r(s, 7006) in
  let cur_trk = r(s, 7007) in
  let cur_sec = r(s, 7008) in
  let cur_fmt = r(s, 7009) in
  let cur_fi = r(s, 7011) in
  let cur_clo = r(s, 7013) in
  let cur_chi = r(s, 7014) in
  let active = (cur_err == 0 && cur_pos < buf_len) ? 1 : 0 in
  let need_hdr = (active == 1 && (buf_len - cur_pos) < 4) ? 1 : 0 in
  let fmt = u8(s, cur_pos) in
  let prot = u8(s, cur_pos + 1) in
  let trk = u8(s, cur_pos + 2) in
  let sec = u8(s, cur_pos + 3) in
  let fmt_ok = (fmt == 0 || fmt == 1 || fmt == 2 || fmt == 4) ? 1 : 0 in
  let psz = fmt == 2 ? 128 : 256 in
  let rec_len = 4 + psz + 2 in
  let err = active == 0 ? 0 :
    need_hdr == 1 ? 4 :
    fmt_ok == 0 ? 5 :
    prot > 1 ? 6 :
    trk > 83 ? 7 :
    (sec < 1 || sec > 16) ? 8 :
    (buf_len - cur_pos) < rec_len ? 4 : 0 in
  let ok = (active == 1 && err == 0) ? 1 : 0 in
  let clo = ok == 1 ? u8(s, cur_pos + 4 + psz) : cur_clo in
  let chi = ok == 1 ? u8(s, cur_pos + 5 + psz) : cur_chi in
  let s1 = w(s, 7000, err != 0 ? err : cur_err) in
  let s2 = w(s1, 7011, err != 0 ? idx : cur_fi) in
  let s3 = w(s2, 7002, ok == 1 ? (cur_pos + rec_len) : cur_pos) in
  let s4 = w(s3, 7003, cur_cnt + ok) in
  let s5 = w(s4, 7004, cur_pay + (ok == 1 ? psz : 0)) in
  let s6 = w(s5, 7005, cur_prot + ((ok == 1 && prot == 1) ? 1 : 0)) in
  let s7 = w(s6, 7006, cur_f2 + ((ok == 1 && fmt == 2) ? 1 : 0)) in
  let s8 = w(s7, 7007, ok == 1 ? trk : cur_trk) in
  let s9 = w(s8, 7008, ok == 1 ? sec : cur_sec) in
  let s10 = w(s9, 7009, ok == 1 ? fmt : cur_fmt) in
  let s11 = w(s10, 7013, clo) in
  w(s11, 7014, chi);

fn check_trailing(s:ints, buf_len:int) -> ints =
  let cur_err = r(s, 7000) in
  let cur_pos = r(s, 7002) in
  let cur_fi = r(s, 7011) in
  let trail = (cur_err == 0 && cur_pos != buf_len) ? 1 : 0 in
  let s1 = w(s, 7000, trail == 1 ? 9 : cur_err) in
  w(s1, 7011, trail == 1 ? 16 : cur_fi);

fn parse_sap(s_in:ints, buf_len:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let s1 = w(w(s0, 7010, buf_len), 7012, 1) in
  let trunc = buf_len < 66 ? 1 : 0 in
  let ver = u8(s1, 0) in
  let bad_ver = (trunc == 0 && ver != 1 && ver != 2) ? 1 : 0 in
  let s2 = w(s1, 7001, ver) in
  let s3 = iterate(sig_chk_step, 65, s2, 0) in
  let sig_ok = r(s3, 7012) in
  let hdr_err = trunc == 1 ? 1 : bad_ver == 1 ? 2 : sig_ok == 0 ? 3 : 0 in
  let s4 = w(s3, 7000, hdr_err) in
  let s5 = w(s4, 7002, hdr_err == 0 ? 66 : 0) in
  let s6 = iterate(sec_step, 16, s5, buf_len) in
  check_trailing(s6, buf_len);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, r(s, 7000) == want ? 1 : 0);

fn run_t1a(s_in:ints) -> ints =
  let z0 = init_sig(zero_range(s_in, 7936, 64)) in
  // 0..1: valid v1 empty header (66B)
  let a0 = chk_err(parse_sap(mk_hdr(z0, 1), 66), 0, 0) in
  let _k1 = (r(a0, 7001) == 1 && r(a0, 7003) == 0 && r(a0, 7002) == 66 && r(a0, 7012) == 1) ? 1 : 0 in
  let a1 = rec_chk(a0, 1, _k1) in
  // 2..3: valid v2 empty header (66B)
  let a2 = chk_err(parse_sap(mk_hdr(a1, 2), 66), 2, 0) in
  let _k3 = r(a2, 7001) == 2 ? 1 : 0 in
  let a3 = rec_chk(a2, 3, _k3) in
  // 4..5: single fmt=0 sector (256B payload, 328B total)
  let t4 = wb_sec(mk_hdr(a3, 1), 66, 0, 0, 0, 1, 171, 205) in
  let a4 = chk_err(parse_sap(t4, 328), 4, 0) in
  let _k5 = (r(a4, 7003) == 1 && r(a4, 7004) == 256 && r(a4, 7002) == 328 && r(a4, 7013) == 171 && r(a4, 7014) == 205) ? 1 : 0 in
  rec_chk(a4, 5, _k5);

fn run_t1b(a5:ints) -> ints =
  // 6..7: single fmt=1 sector (256B)
  let t6 = wb_sec(mk_hdr(a5, 1), 66, 1, 0, 5, 8, 1, 2) in
  let a6 = chk_err(parse_sap(t6, 328), 6, 0) in
  let _k7 = (r(a6, 7009) == 1 && r(a6, 7004) == 256 && r(a6, 7007) == 5 && r(a6, 7008) == 8) ? 1 : 0 in
  let a7 = rec_chk(a6, 7, _k7) in
  // 8..9: single fmt=2 sector (128B payload, 200B total)
  let t8 = wb_sec(mk_hdr(a7, 1), 66, 2, 0, 1, 2, 3, 4) in
  let a8 = chk_err(parse_sap(t8, 200), 8, 0) in
  let _k9 = (r(a8, 7006) == 1 && r(a8, 7004) == 128 && r(a8, 7002) == 200) ? 1 : 0 in
  let a9 = rec_chk(a8, 9, _k9) in
  // 10..11: single fmt=4 sector (256B, prot=1)
  let t10 = wb_sec(mk_hdr(a9, 1), 66, 4, 1, 2, 3, 5, 6) in
  let a10 = chk_err(parse_sap(t10, 328), 10, 0) in
  let _k11 = (r(a10, 7005) == 1 && r(a10, 7009) == 4 && r(a10, 7004) == 256) ? 1 : 0 in
  rec_chk(a10, 11, _k11);

fn run_t2(b0:ints) -> ints =
  // 12..13: mixed 4 sectors (fmt 0,1,2,4 -> payload=896, total=986)
  let m1 = wb_sec(mk_hdr(b0, 2), 66, 0, 0, 0, 1, 1, 2) in
  let m2 = wb_sec(m1, 328, 1, 0, 0, 2, 3, 4) in
  let m3 = wb_sec(m2, 590, 2, 1, 0, 3, 5, 6) in
  let m4 = wb_sec(m3, 724, 4, 0, 0, 4, 7, 8) in
  let b1 = chk_err(parse_sap(m4, 986), 12, 0) in
  let _k13 = (r(b1, 7003) == 4 && r(b1, 7004) == 896 && r(b1, 7005) == 1 && r(b1, 7006) == 1) ? 1 : 0 in
  let b2 = rec_chk(b1, 13, _k13) in
  // 14: max track=83, max sector=16 accepted
  let t14 = wb_sec(mk_hdr(b2, 1), 66, 0, 1, 83, 16, 0, 0) in
  let b3 = chk_err(parse_sap(t14, 328), 14, 0) in
  // 15: min track=0, min sector=1 accepted
  let t15 = wb_sec(mk_hdr(b3, 1), 66, 2, 0, 0, 1, 0, 0) in
  let b4 = chk_err(parse_sap(t15, 200), 15, 0) in
  // 16..17: 16 fmt=2 sectors (66 + 16*134 = 2210)
  let t16 = iterate(fill_fmt2_step, 16, mk_hdr(b4, 1), 0) in
  let b5 = chk_err(parse_sap(t16, 2210), 16, 0) in
  let _k17 = (r(b5, 7003) == 16 && r(b5, 7004) == 2048) ? 1 : 0 in
  let b6 = rec_chk(b5, 17, _k17) in
  // 18..19: 16 fmt=0 sectors (66 + 16*262 = 4258)
  let t18 = iterate(fill_fmt0_step, 16, mk_hdr(b6, 2), 0) in
  let b7 = chk_err(parse_sap(t18, 4258), 18, 0) in
  let _k19 = (r(b7, 7003) == 16 && r(b7, 7004) == 4096) ? 1 : 0 in
  let b8 = rec_chk(b7, 19, _k19) in
  // 20..22: truncated header
  let b9 = chk_err(parse_sap(mk_hdr(b8, 1), 0), 20, 1) in
  let b10 = chk_err(parse_sap(mk_hdr(b9, 1), 65), 21, 1) in
  chk_err(parse_sap(mk_hdr(b10, 1), 1), 22, 1);

fn run_t3(c0:ints) -> ints =
  // 23..25: bad version (0, 3, 255)
  let c1 = chk_err(parse_sap(mk_hdr(c0, 0), 66), 23, 2) in
  let c2 = chk_err(parse_sap(mk_hdr(c1, 3), 66), 24, 2) in
  let c3 = chk_err(parse_sap(mk_hdr(c2, 255), 66), 25, 2) in
  // 26..28: bad signature bytes (offset 1, 32, 65)
  let c4 = chk_err(parse_sap(w(mk_hdr(c3, 1), 1, 88), 66), 26, 3) in
  let c5 = chk_err(parse_sap(w(mk_hdr(c4, 1), 32, 88), 66), 27, 3) in
  let c6 = chk_err(parse_sap(w(mk_hdr(c5, 1), 65, 57), 66), 28, 3) in
  // 29..33: truncated sector header/payload/CRC
  let c7 = chk_err(parse_sap(mk_hdr(c6, 1), 67), 29, 4) in
  let c8 = chk_err(parse_sap(mk_hdr(c7, 1), 69), 30, 4) in
  let c9 = chk_err(parse_sap(wb_sec(mk_hdr(c8, 1), 66, 0, 0, 0, 1, 0, 0), 325), 31, 4) in
  let c10 = chk_err(parse_sap(wb_sec(mk_hdr(c9, 1), 66, 0, 0, 0, 1, 0, 0), 327), 32, 4) in
  chk_err(parse_sap(wb_sec(mk_hdr(c10, 1), 66, 2, 0, 0, 1, 0, 0), 199), 33, 4);

fn run_t4(d0:ints) -> ints =
  // 34..35: invalid format (3, 5)
  let d1 = chk_err(parse_sap(wb_sec(mk_hdr(d0, 1), 66, 3, 0, 0, 1, 0, 0), 328), 34, 5) in
  let d2 = chk_err(parse_sap(wb_sec(mk_hdr(d1, 1), 66, 5, 0, 0, 1, 0, 0), 328), 35, 5) in
  // 36: invalid protection (2)
  let d3 = chk_err(parse_sap(wb_sec(mk_hdr(d2, 1), 66, 0, 2, 0, 1, 0, 0), 328), 36, 6) in
  // 37..38: out-of-range track (84, 255)
  let d4 = chk_err(parse_sap(wb_sec(mk_hdr(d3, 1), 66, 0, 0, 84, 1, 0, 0), 328), 37, 7) in
  let d5 = chk_err(parse_sap(wb_sec(mk_hdr(d4, 1), 66, 0, 0, 255, 1, 0, 0), 328), 38, 7) in
  // 39..40: out-of-range sector (0, 17)
  let d6 = chk_err(parse_sap(wb_sec(mk_hdr(d5, 1), 66, 0, 0, 0, 0, 0, 0), 328), 39, 8) in
  let d7 = chk_err(parse_sap(wb_sec(mk_hdr(d6, 1), 66, 0, 0, 0, 17, 0, 0), 328), 40, 8) in
  // 41: trailing garbage after 16 max sectors (4258 + 1 = 4259 -> err=9)
  let t41 = w(iterate(fill_fmt0_step, 16, mk_hdr(d7, 1), 0), 4258, 222) in
  let d8 = chk_err(parse_sap(t41, 4259), 41, 9) in
  // 42: 2nd sector invalid format -> err=5, fail_idx=1
  let t42a = wb_sec(mk_hdr(d8, 1), 66, 2, 0, 0, 1, 0, 0) in
  let t42b = wb_sec(t42a, 200, 9, 0, 0, 2, 0, 0) in
  let d9 = parse_sap(t42b, 462) in
  let _k42 = (r(d9, 7000) == 5 && r(d9, 7011) == 1) ? 1 : 0 in
  let d10 = rec_chk(d9, 42, _k42) in
  // 43: 2nd sector truncated -> err=4, fail_idx=1
  let t43a = wb_sec(mk_hdr(d10, 1), 66, 2, 0, 0, 1, 0, 0) in
  let t43 = wb_sec(t43a, 200, 2, 0, 0, 2, 0, 0) in
  let d11 = parse_sap(t43, 250) in
  let _k43 = (r(d11, 7000) == 4 && r(d11, 7011) == 1) ? 1 : 0 in
  rec_chk(d11, 43, _k43);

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
  w(s5, 7943, 1396789332);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_t4(run_t3(run_t2(run_t1b(run_t1a(s))))), 0));
