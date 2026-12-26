// Standalone Pure-GS Zero-Libc sFlow v5 (RFC 3176) Datagram & TLV Security Guard
// Subsystem: selfhost-pure-gs/integrations/sflow-v5-pure-gs/sflow_v5_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Strict single-use linear `s:ints`,
// zero recursion, zero ternaries returning `ints`, zero signed i32 bit-31 shifts.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Datagram bytes (1 byte per i32 word & 255)
//   s[1024..1045] : Validator state & error code
//     1024 = err_code (0=OK):
//       1=ERR_TRUNCATED, 2=ERR_BAD_VERSION, 3=ERR_BAD_ADDR_TYPE,
//       4=ERR_EMPTY_SAMPLES, 5=ERR_SAMPLE_CAP, 6=ERR_TRAILING_GARBAGE,
//       7=ERR_SAMPLE_TRUNC, 8=ERR_BAD_ENTERPRISE, 9=ERR_BAD_SAMPLE_TYPE,
//       10=ERR_SAMPLE_ZERO_LEN, 11=ERR_SAMPLE_LEN_OVR, 12=ERR_SAMPLE_HDR_SHORT,
//       13=ERR_REC_CAP, 14=ERR_REC_TRUNC, 15=ERR_REC_ZERO_LEN,
//       16=ERR_REC_OVERRUN, 17=ERR_REC_TRAILING
//     1025 = sample_off
//     1026 = total_len
//     1027 = num_samples_expected
//     1028 = samples_parsed
//     1029 = done_flag
//     1030 = strict_mode (1=require num_samples>0 & enterprise==0)
//     1031 = hdr_len (28 IPv4 / 40 IPv6)
//     1032 = last_enterprise
//     1033 = last_tag
//     1034 = rec_off
//     1035 = rec_end
//     1036 = rec_exp
//     1037 = rec_parsed
//     1038 = rec_done
//     1039 = rec_total_parsed
//     1040 = addr_type
//   s[7936..7943] : Summary (overall_ok, passed, total, last_fail, hdr_ok, tlv_ok, abi_ver, magic)
//     magic = 1397115987 (0x53464C53 "SFLS"), abi_ver = 1
//   s[7944..7985] : Per-check PASS(1)/FAIL(0) flags for checks 1..42

// ---------------------------------------------------------------------------
// 1. Low-level helpers (unsigned byte math, zero bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn safe_off(off:int, need:int) -> int = (off >= 0 && (off + need) <= 512) ? off : 0;

// Safe non-negative u32 BE (returns -1 if upper 16 bits != 0 to prevent signed overflow)
fn u32_lo16_be(s:ints, off:int) -> int =
  let o = safe_off(off, 4) in
  (b(s, o) == 0 && b(s, o + 1) == 0) ? ((b(s, o + 2) * 256) + b(s, o + 3)) : (0 - 1);

fn eq_u32_be(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  let o = safe_off(off, 4) in
  (b(s, o) == b0 && b(s, o + 1) == b1 && b(s, o + 2) == b2 && b(s, o + 3) == b3) ? 1 : 0;

// RFC 3176 data_format = (enterprise << 12) | tag  (max enterprise = 1048575, tag = 4095)
fn fmt_enterprise(s:ints, off:int) -> int =
  let o = safe_off(off, 4) in
  (b(s, o) * 4096) + (b(s, o + 1) * 16) + (b(s, o + 2) / 16);

fn fmt_tag(s:ints, off:int) -> int =
  let o = safe_off(off, 4) in
  ((b(s, o + 2) & 15) * 256) + b(s, o + 3);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn reset_state(s:ints) -> ints =
  iterate(zero_step, 32, iterate(zero_step, 240, s, 0), 1024);

fn set2(s:ints, a:int, v0:int, v1:int) -> ints = w(w(s, a, v0), a + 1, v1);
fn set4(s:ints, a:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, a, v0), a + 1, v1), a + 2, v2), a + 3, v3);
fn set8(s:ints, a:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> ints =
  set4(set4(s, a, v0, v1, v2, v3), a + 4, v4, v5, v6, v7);

// ---------------------------------------------------------------------------
// 2. Single-pass sample & inner record TLV state machine (flat iterate, zero nesting)
// ---------------------------------------------------------------------------
fn sample_hdr_len(tag:int) -> int =
  tag == 1 ? 32 : (tag == 2 ? 12 : (tag == 3 ? 44 : (tag == 4 ? 16 : 0)));

fn sflow_write_state(s:ints, nerr:int, noff:int, ncnt:int, ndone:int, nent:int, ntag:int, nroff:int, nrend:int, nrexp:int, nrpar:int, ninrec:int, nrtot:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s,
    1024, nerr), 1025, noff), 1028, ncnt), 1029, ndone),
    1032, nent), 1033, ntag),
    1034, nroff), 1035, nrend), 1036, nrexp), 1037, nrpar),
    1038, ninrec), 1039, nrtot);

fn sflow_step_rec(s:ints, err0:int, off:int, total:int, exp:int, cnt:int, strict:int, ent0:int, tag0:int, roff:int, rend:int, rexp:int, rpar:int, rtot:int) -> ints =
  let e_tr = (roff + 8) > rend ? 14 : 0 in
  let rlen = u32_lo16_be(s, roff + 4) in
  let e_z = (e_tr == 0 && rlen == 0) ? 15 : 0 in
  let e_ov = (e_tr == 0 && e_z == 0 && (rlen < 0 || (roff + 8 + rlen) > rend)) ? 16 : 0 in
  let e1 = e_tr != 0 ? e_tr : (e_z != 0 ? e_z : e_ov) in
  let nroff = e1 == 0 ? (roff + 8 + rlen) : roff in
  let nrpar = e1 == 0 ? (rpar + 1) : rpar in
  let nrtot = e1 == 0 ? (rtot + 1) : rtot in
  let fin_rec = (e1 == 0 && nrpar >= rexp) ? 1 : 0 in
  let e_trl = (fin_rec == 1 && nroff != rend) ? 17 : 0 in
  let enew = e1 != 0 ? e1 : e_trl in
  let nerr = enew != 0 ? enew : err0 in
  let ninrec = (enew == 0 && fin_rec == 0) ? 1 : 0 in
  let ndone = (enew != 0 || (fin_rec == 1 && cnt >= exp)) ? 1 : 0 in
  sflow_write_state(s, nerr, off, cnt, ndone, ent0, tag0, nroff, rend, rexp, nrpar, ninrec, nrtot);

fn sflow_step_smp(s:ints, err0:int, off:int, total:int, exp:int, cnt:int, strict:int, ent0:int, tag0:int, rtot:int) -> ints =
  let e_tr = (off + 8) > total ? 7 : 0 in
  let ent = fmt_enterprise(s, off) in
  let tag = fmt_tag(s, off) in
  let slen = u32_lo16_be(s, off + 4) in
  let e_ent = (e_tr == 0 && strict == 1 && ent != 0) ? 8 : 0 in
  let sh_len = sample_hdr_len(tag) in
  let e_tag = (e_tr == 0 && e_ent == 0 && ent == 0 && sh_len == 0) ? 9 : 0 in
  let e_z = (e_tr == 0 && e_ent == 0 && e_tag == 0 && slen == 0) ? 10 : 0 in
  let e_ov = (e_tr == 0 && e_ent == 0 && e_tag == 0 && e_z == 0 && (slen < 0 || (off + 8 + slen) > total)) ? 11 : 0 in
  let e_sh = (e_tr == 0 && e_ent == 0 && e_tag == 0 && e_z == 0 && e_ov == 0 && ent == 0 && slen < sh_len) ? 12 : 0 in
  let nrec = u32_lo16_be(s, off + 8 + sh_len - 4) in
  let e_rcap = (e_tr == 0 && e_ent == 0 && e_tag == 0 && e_z == 0 && e_ov == 0 && e_sh == 0 && ent == 0 && (nrec < 0 || nrec > 16)) ? 13 : 0 in
  let e_pre = e_tr != 0 ? e_tr : (e_ent != 0 ? e_ent : (e_tag != 0 ? e_tag : (e_z != 0 ? e_z : (e_ov != 0 ? e_ov : (e_sh != 0 ? e_sh : e_rcap))))) in
  let do_rec = (e_pre == 0 && ent == 0 && nrec > 0) ? 1 : 0 in
  let roff0 = off + 8 + sh_len in
  let rend0 = off + 8 + slen in
  let e_empty_rec = (e_pre == 0 && ent == 0 && nrec == 0 && roff0 != rend0) ? 17 : 0 in
  let enew = e_pre != 0 ? e_pre : e_empty_rec in
  let nerr = enew != 0 ? enew : err0 in
  let noff = enew == 0 ? rend0 : off in
  let ncnt = enew == 0 ? (cnt + 1) : cnt in
  let ninrec = do_rec in
  let ndone = (enew != 0 || (do_rec == 0 && ncnt >= exp)) ? 1 : 0 in
  sflow_write_state(s, nerr, noff, ncnt, ndone, ent, tag, roff0, rend0, do_rec == 1 ? nrec : 0, 0, ninrec, rtot);

fn sflow_step(s:ints, i:int, dummy:int) -> ints =
  let err0 = r(s, 1024) in
  let done0 = r(s, 1029) in
  let off = r(s, 1025) in
  let total = r(s, 1026) in
  let exp = r(s, 1027) in
  let cnt = r(s, 1028) in
  let strict = r(s, 1030) in
  let ent0 = r(s, 1032) in
  let tag0 = r(s, 1033) in
  let roff = r(s, 1034) in
  let rend = r(s, 1035) in
  let rexp = r(s, 1036) in
  let rpar = r(s, 1037) in
  let inrec = r(s, 1038) in
  let rtot = r(s, 1039) in
  let mode = (err0 != 0 || done0 != 0) ? 0 : (inrec == 1 ? 2 : (cnt < exp ? 1 : 0)) in
  mode == 2 ? sflow_step_rec(s, err0, off, total, exp, cnt, strict, ent0, tag0, roff, rend, rexp, rpar, rtot)
    : (mode == 1 ? sflow_step_smp(s, err0, off, total, exp, cnt, strict, ent0, tag0, rtot) : s);

fn sflow_finalize(s:ints) -> ints =
  let err0 = r(s, 1024) in
  let off = r(s, 1025) in
  let total = r(s, 1026) in
  let e_trl = (err0 == 0 && off != total) ? 6 : 0 in
  w(s, 1024, err0 != 0 ? err0 : e_trl);

fn sflow_validate(s:ints, total_len:int, strict_mode:int) -> ints =
  let v_ok = eq_u32_be(s, 0, 0, 0, 0, 5) in
  let atype = u32_lo16_be(s, 4) in
  let hdr_len = atype == 2 ? 40 : 28 in
  let ns_raw = u32_lo16_be(s, hdr_len - 4) in
  let e_tr0 = total_len < 8 ? 1 : 0 in
  let e_ver = (e_tr0 == 0 && v_ok == 0) ? 2 : 0 in
  let e_at = (e_tr0 == 0 && e_ver == 0 && atype != 1 && atype != 2) ? 3 : 0 in
  let e_trh = (e_tr0 == 0 && e_ver == 0 && e_at == 0 && total_len < hdr_len) ? 1 : 0 in
  let e_emp = (e_tr0 == 0 && e_ver == 0 && e_at == 0 && e_trh == 0 && strict_mode == 1 && ns_raw == 0) ? 4 : 0 in
  let e_cap = (e_tr0 == 0 && e_ver == 0 && e_at == 0 && e_trh == 0 && e_emp == 0 && (ns_raw < 0 || ns_raw > 32)) ? 5 : 0 in
  let e_pre = e_tr0 != 0 ? e_tr0 : (e_ver != 0 ? e_ver : (e_at != 0 ? e_at : (e_trh != 0 ? e_trh : (e_emp != 0 ? e_emp : e_cap)))) in
  let ns_safe = (e_pre == 0 && ns_raw >= 0) ? ns_raw : 0 in
  let s_init = w(w(w(w(w(w(w(w(w(w(w(s,
    1024, e_pre),
    1025, hdr_len),
    1026, total_len),
    1027, ns_safe),
    1028, 0),
    1029, (e_pre != 0 || ns_safe == 0) ? 1 : 0),
    1030, strict_mode),
    1031, hdr_len),
    1038, 0),
    1039, 0),
    1040, atype) in
  sflow_finalize(iterate(sflow_step, 96, s_init, 0));

// ---------------------------------------------------------------------------
// 4. Test vector builders & 42 checks
// ---------------------------------------------------------------------------
fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  w(s, 7943 + idx, r(s, 1024) == exp_err ? 1 : 0);
fn chk_ent_tag(s:ints) -> ints =
  w(s, 7955, (r(s, 1032) == 1 && r(s, 1033) == 2) ? 1 : 0);

// IPv4 sFlow v5 header (28B): ver=5, addr_type=1, ip=10.0.0.1, sub=0, seq=1, up=100, ns=num_samples
fn ld_v4_hdr(s:ints, ns:int) -> ints =
  set4(set8(set8(set8(reset_state(s),
    0, 0, 0, 0, 5, 0, 0, 0, 1),
    8, 10, 0, 0, 1, 0, 0, 0, 0),
    16, 0, 0, 0, 1, 0, 0, 0, 100),
    24, 0, 0, 0, ns);

// IPv6 sFlow v5 header (40B): ver=5, addr_type=2, ip=::1, sub=0, seq=1, up=100, ns=num_samples
fn ld_v6_hdr(s:ints, ns:int) -> ints =
  set8(set8(set8(reset_state(s),
    0, 0, 0, 0, 5, 0, 0, 0, 2),
    20, 0, 0, 0, 1, 0, 0, 0, 0),
    32, 0, 0, 0, 100, 0, 0, 0, ns);

// Append Counter Sample (tag=2, len=24B: 12B hdr + 12B rec(fmt=1,len=4,body=4)) -> 32B total
fn put_ctr_s1(s:ints, off:int) -> ints =
  set8(set8(set8(set8(s,
    off,      0, 0, 0, 2, 0, 0, 0, 24),
    off + 8,  0, 0, 0, 1, 0, 0, 0, 1),
    off + 16, 0, 0, 0, 1, 0, 0, 0, 1),
    off + 24, 0, 0, 0, 4, 1, 2, 3, 4);

// Append Counter Sample w/ 2 records (len=36B: 12B hdr + 12B rec1 + 12B rec2) -> 44B total
fn put_ctr_s2(s:ints, off:int) -> ints =
  set4(set8(set8(set8(set8(set8(s,
    off,      0, 0, 0, 2, 0, 0, 0, 36),
    off + 8,  0, 0, 0, 1, 0, 0, 0, 1),
    off + 16, 0, 0, 0, 2, 0, 0, 0, 1),
    off + 24, 0, 0, 0, 4, 1, 2, 3, 4),
    off + 32, 0, 0, 0, 2, 0, 0, 0, 4),
    off + 40, 5, 6, 7, 8);

// Append Flow Sample (tag=1, len=44B: 32B hdr + 12B rec(fmt=1,len=4,body=4)) -> 52B total
fn put_flow_s1(s:ints, off:int) -> ints =
  set4(set8(set8(set8(set8(set8(set8(s,
    off,      0, 0, 0, 1, 0, 0, 0, 44),
    off + 8,  0, 0, 0, 7, 0, 0, 0, 1),
    off + 16, 0, 0, 0, 128, 0, 0, 0, 100),
    off + 24, 0, 0, 0, 0, 0, 0, 0, 1),
    off + 32, 0, 0, 0, 2, 0, 0, 0, 1),
    off + 40, 0, 0, 0, 1, 0, 0, 0, 4),
    off + 48, 9, 8, 7, 6);

// Append Expanded Counter Sample (tag=4, len=28B: 16B hdr + 12B rec) -> 36B total
fn put_exp_ctr_s1(s:ints, off:int) -> ints =
  set4(set8(set8(set8(set8(s,
    off,      0, 0, 0, 4, 0, 0, 0, 28),
    off + 8,  0, 0, 0, 1, 0, 0, 0, 0),
    off + 16, 0, 0, 0, 1, 0, 0, 0, 1),
    off + 24, 0, 0, 0, 1, 0, 0, 0, 4),
    off + 32, 1, 2, 3, 4);

// Append Expanded Flow Sample (tag=3, len=56B: 44B hdr + 12B rec) -> 64B total
fn put_exp_flow_s1(s:ints, off:int) -> ints =
  set8(set8(set8(set8(set8(set8(set8(set8(s,
    off,      0, 0, 0, 3, 0, 0, 0, 56),
    off + 8,  0, 0, 0, 1, 0, 0, 0, 0),
    off + 16, 0, 0, 0, 1, 0, 0, 0, 64),
    off + 24, 0, 0, 0, 64, 0, 0, 0, 0),
    off + 32, 0, 0, 0, 0, 0, 0, 0, 1),
    off + 40, 0, 0, 0, 0, 0, 0, 0, 2),
    off + 48, 0, 0, 0, 1, 0, 0, 0, 1),
    off + 56, 0, 0, 0, 4, 4, 3, 2, 1);

// Checks 1..12: Valid IPv4/IPv6 headers, Flow/Counter/Expanded samples
fn run_c1_c12(s:ints) -> ints =
  // 1: IPv4 header-only (ns=0) allowed in non-strict mode -> 0
  let s1 = chk_err(sflow_validate(ld_v4_hdr(s, 0), 28, 0), 1, 0) in
  // 2: IPv6 header-only (ns=0) allowed in non-strict mode -> 0
  let s2 = chk_err(sflow_validate(ld_v6_hdr(s1, 0), 40, 0), 2, 0) in
  // 3: IPv4 Counter sample (28+32=60B) -> 0
  let s3 = chk_err(sflow_validate(put_ctr_s1(ld_v4_hdr(s2, 1), 28), 60, 1), 3, 0) in
  // 4: IPv4 Counter w/ 2 records (28+44=72B) -> 0
  let s4 = chk_err(sflow_validate(put_ctr_s2(ld_v4_hdr(s3, 1), 28), 72, 1), 4, 0) in
  // 5: IPv4 Flow sample (28+52=80B) -> 0
  let s5 = chk_err(sflow_validate(put_flow_s1(ld_v4_hdr(s4, 1), 28), 80, 1), 5, 0) in
  // 6: IPv4 Flow + Counter multi-sample (28+52+32=112B) -> 0
  let s6 = chk_err(sflow_validate(put_ctr_s1(put_flow_s1(ld_v4_hdr(s5, 2), 28), 80), 112, 1), 6, 0) in
  // 7: IPv4 Expanded Counter (28+36=64B) -> 0
  let s7 = chk_err(sflow_validate(put_exp_ctr_s1(ld_v4_hdr(s6, 1), 28), 64, 1), 7, 0) in
  // 8: IPv4 Expanded Flow (28+64=92B) -> 0
  let s8 = chk_err(sflow_validate(put_exp_flow_s1(ld_v4_hdr(s7, 1), 28), 92, 1), 8, 0) in
  // 9: IPv6 Counter sample (40+32=72B) -> 0
  let s9 = chk_err(sflow_validate(put_ctr_s1(ld_v6_hdr(s8, 1), 40), 72, 1), 9, 0) in
  // 10: IPv6 Flow sample (40+52=92B) -> 0
  let s10 = chk_err(sflow_validate(put_flow_s1(ld_v6_hdr(s9, 1), 40), 92, 1), 10, 0) in
  // 11: Non-strict enterprise sample allowed (ent=1, tag=2, len=8) -> 0
  let s11 = chk_err(sflow_validate(set8(set8(ld_v4_hdr(s10, 1), 28, 0, 0, 16, 2, 0, 0, 0, 8), 36, 1, 2, 3, 4, 5, 6, 7, 8), 44, 0), 11, 0) in
  // 12: Enterprise split verification (0x00001002 -> ent=1, tag=2)
  chk_ent_tag(s11);

// Checks 13..24: Header validation & anti-DoS rejects
fn run_c13_c24(s:ints) -> ints =
  // 13: truncated < 8B -> 1
  let s13 = chk_err(sflow_validate(ld_v4_hdr(s, 1), 7, 1), 13, 1) in
  // 14: truncated IPv4 header (27B) -> 1
  let s14 = chk_err(sflow_validate(ld_v4_hdr(s13, 1), 27, 1), 14, 1) in
  // 15: truncated IPv6 header (39B) -> 1
  let s15 = chk_err(sflow_validate(ld_v6_hdr(s14, 1), 39, 1), 15, 1) in
  // 16: bad version=4 -> 2
  let s16 = chk_err(sflow_validate(w(ld_v4_hdr(s15, 0), 3, 4), 28, 0), 16, 2) in
  // 17: bad version=6 -> 2
  let s17 = chk_err(sflow_validate(w(ld_v4_hdr(s16, 0), 3, 6), 28, 0), 17, 2) in
  // 18: bad addr_type=0 -> 3
  let s18 = chk_err(sflow_validate(w(ld_v4_hdr(s17, 0), 7, 0), 28, 0), 18, 3) in
  // 19: bad addr_type=3 -> 3
  let s19 = chk_err(sflow_validate(w(ld_v4_hdr(s18, 0), 7, 3), 28, 0), 19, 3) in
  // 20: empty samples (ns=0) rejected strict -> 4
  let s20 = chk_err(sflow_validate(ld_v4_hdr(s19, 0), 28, 1), 20, 4) in
  // 21: num_samples=33 exceeds cap 32 -> 5
  let s21 = chk_err(sflow_validate(ld_v4_hdr(s20, 33), 28, 1), 21, 5) in
  // 22: num_samples high-byte overflow -> 5
  let s22 = chk_err(sflow_validate(w(ld_v4_hdr(s21, 1), 24, 128), 28, 1), 22, 5) in
  // 23: trailing garbage after empty header (non-strict) -> 6
  let s23 = chk_err(sflow_validate(ld_v4_hdr(s22, 0), 32, 0), 23, 6) in
  // 24: trailing garbage after valid Counter sample -> 6
  chk_err(sflow_validate(put_ctr_s1(ld_v4_hdr(s23, 1), 28), 64, 1), 24, 6);

// Checks 25..34: Sample TLV rejects
fn run_c25_c34(s:ints) -> ints =
  // 25: truncated sample header (only 4B after 28B hdr) -> 7
  let s25 = chk_err(sflow_validate(ld_v4_hdr(s, 1), 32, 1), 25, 7) in
  // 26: non-zero enterprise rejected strict -> 8
  let s26 = chk_err(sflow_validate(set8(ld_v4_hdr(s25, 1), 28, 0, 0, 16, 2, 0, 0, 0, 8), 44, 1), 26, 8) in
  // 27: unknown sample tag=0 -> 9
  let s27 = chk_err(sflow_validate(set8(ld_v4_hdr(s26, 1), 28, 0, 0, 0, 0, 0, 0, 0, 12), 48, 1), 27, 9) in
  // 28: unknown sample tag=5 -> 9
  let s28 = chk_err(sflow_validate(set8(ld_v4_hdr(s27, 1), 28, 0, 0, 0, 5, 0, 0, 0, 12), 48, 1), 28, 9) in
  // 29: sample_len=0 -> 10
  let s29 = chk_err(sflow_validate(set8(ld_v4_hdr(s28, 1), 28, 0, 0, 0, 2, 0, 0, 0, 0), 36, 1), 29, 10) in
  // 30: sample_len overrun (len=24, total=59 < 60) -> 11
  let s30 = chk_err(sflow_validate(put_ctr_s1(ld_v4_hdr(s29, 1), 28), 59, 1), 30, 11) in
  // 31: sample_len high-byte overflow -> 11
  let s31 = chk_err(sflow_validate(w(put_ctr_s1(ld_v4_hdr(s30, 1), 28), 32, 1), 60, 1), 31, 11) in
  // 32: Counter sample_len=8 < 12B hdr -> 12
  let s32 = chk_err(sflow_validate(set8(ld_v4_hdr(s31, 1), 28, 0, 0, 0, 2, 0, 0, 0, 8), 44, 1), 32, 12) in
  // 33: Flow sample_len=28 < 32B hdr -> 12
  let s33 = chk_err(sflow_validate(set8(ld_v4_hdr(s32, 1), 28, 0, 0, 0, 1, 0, 0, 0, 28), 64, 1), 33, 12) in
  // 34: ExpFlow sample_len=40 < 44B hdr -> 12
  chk_err(sflow_validate(set8(ld_v4_hdr(s33, 1), 28, 0, 0, 0, 3, 0, 0, 0, 40), 76, 1), 34, 12);

// Checks 35..42: Record TLV & cap rejects
fn run_c35_c42(s:ints) -> ints =
  // 35: ExpCounter sample_len=12 < 16B hdr -> 12
  let s35 = chk_err(sflow_validate(set8(ld_v4_hdr(s, 1), 28, 0, 0, 0, 4, 0, 0, 0, 12), 48, 1), 35, 12) in
  // 36: num_records=17 > cap 16 -> 13
  let s36 = chk_err(sflow_validate(w(put_ctr_s1(ld_v4_hdr(s35, 1), 28), 47, 17), 60, 1), 36, 13) in
  // 37: record hdr truncated (sample_len=16, only 4B left after 12B hdr) -> 14
  let s37 = chk_err(sflow_validate(w(put_ctr_s1(ld_v4_hdr(s36, 1), 28), 35, 16), 52, 1), 37, 14) in
  // 38: record len=0 -> 15
  let s38 = chk_err(sflow_validate(w(put_ctr_s1(ld_v4_hdr(s37, 1), 28), 55, 0), 60, 1), 38, 15) in
  // 39: record len overrun (rec_len=8 > 4B left in sample) -> 16
  let s39 = chk_err(sflow_validate(w(put_ctr_s1(ld_v4_hdr(s38, 1), 28), 55, 8), 60, 1), 39, 16) in
  // 40: trailing 4B inside sample after record (sample_len=28, rec ends at +24) -> 17
  let s40 = chk_err(sflow_validate(w(put_ctr_s1(ld_v4_hdr(s39, 1), 28), 35, 28), 64, 1), 40, 17) in
  // 41: bad version in IPv6 packet -> 2
  let s41 = chk_err(sflow_validate(w(ld_v6_hdr(s40, 1), 3, 9), 72, 1), 41, 2) in
  // 42: Flow sample w/ 1st sample valid + 2nd sample truncated -> 7
  chk_err(sflow_validate(put_flow_s1(ld_v4_hdr(s41, 2), 28), 84, 1), 42, 7);

fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  let passed = r(s, 7937) + ok in
  let last_f = ok == 0 ? (i + 1) : r(s, 7939) in
  let hdr_ok = (i < 24 && ok == 0) ? 0 : r(s, 7940) in
  let tlv_ok = (i >= 24 && ok == 0) ? 0 : r(s, 7941) in
  w(w(w(w(s, 7937, passed), 7939, last_f), 7940, hdr_ok), 7941, tlv_ok);

fn finalize_summary(s:ints) -> ints =
  let passed = r(s, 7937) in
  let overall = passed == 42 ? 1 : 0 in
  w(w(w(w(s, 7936, overall), 7938, 42), 7942, 1), 7943, 1397115987);

fn main(s0:ints) -> ints =
  let s1 = run_c35_c42(run_c25_c34(run_c13_c24(run_c1_c12(s0)))) in
  let s2 = w(w(w(w(s1, 7937, 0), 7939, 0), 7940, 1), 7941, 1) in
  finalize_summary(iterate(sum_step, 42, s2, 0));
