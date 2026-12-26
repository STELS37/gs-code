// ===========================================================================
// IPFIX (RFC 7011, ver==10) & NetFlow v9 (RFC 3954, ver==9) Pure-GS Zero-Libc Guard
// Strict linear s:ints, flat iterate (zero recursion, zero nested iterate),
// zero signed i32 bit-31 shifts.
// ===========================================================================
// Layout:
//   s[0..239]     : packet bytes (1 byte per slot, 0..255)
//   s[1024..1055] : parser state
//   s[7936..7943] : summary (abi_ver=1, passed, total=42, failed, det=1, zero_libc=1, parity=1, magic=1229997656)
//   s[7944..7985] : 42 per-check pass flags (1 = PASS)
//
// Error codes:
//   0  OK
//   1  truncated header (<16B IPFIX, <20B NetFlow v9)
//   2  invalid version (not 9 or 10)
//   3  IPFIX header length mismatch or <16
//   4  empty packet in strict mode / NetFlow v9 count > 32
//   5  trailing garbage after sets
//   6  truncated set header (<4B remaining)
//   7  invalid set_len (<4 or overflow)
//   8  reserved/invalid set_id (v10: 2,3,>=256; v9: 0,1,>=256)
//   9  anti-DoS set cap exceeded (>=32 sets)
//   10 truncated template header
//   11 invalid template_id (<256)
//   12 invalid template field count (0 or >32)
//   13 truncated template field entry (or missing 4B enterprise PEN)
//   14 IPFIX enterprise IE disallowed (allow_ent==0)
//   15 invalid IE field length (0, or 0xFFFF outside IPFIX)
//   16 template set trailing bytes/padding
//   17 NetFlow v9 options template invalid scope_len/option_len
//   18 IPFIX options template invalid scope_field_count
//   19 empty data set (set_len==4) in strict mode
//   20 NetFlow v9 header count mismatch

// ---------------------------------------------------------------------------
// 1. Safe byte & big-endian helpers (zero bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn safe_off(off:int, n:int) -> int =
  off < 0 ? 0 : (off + n > 240 ? (240 - n) : off);

fn b(s:ints, off:int) -> int =
  let o = safe_off(off, 1) in
  r(s, o) & 255;

fn u16be(s:ints, off:int) -> int =
  let o = safe_off(off, 2) in
  (b(s, o) * 256) + b(s, o + 1);

fn u32_lo16_be(s:ints, off:int) -> int =
  let o = safe_off(off, 4) in
  (b(s, o + 2) * 256) + b(s, o + 3);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn reset_state(s:ints) -> ints =
  iterate(zero_step, 32, iterate(zero_step, 240, s, 0), 1024);

fn set2(s:ints, a:int, v0:int, v1:int) -> ints = w(w(s, a, v0), a + 1, v1);
fn set4(s:ints, a:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, a, v0), a + 1, v1), a + 2, v2), a + 3, v3);
fn set8(s:ints, a:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> ints =
  set4(set4(s, a, v0, v1, v2, v3), a + 4, v4, v5, v6, v7);

// ---------------------------------------------------------------------------
// 2. Flat single-pass IPFIX / NetFlow v9 state machine
// ---------------------------------------------------------------------------
fn write_state_a(s:ints, nerr:int, noff:int, nsets:int, ndone:int, nsid:int, nintmpl:int,
                 nfoff:int, nfend:int, nfexp:int, nfpar:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s,
    1024, nerr), 1025, noff), 1030, nsets), 1029, ndone),
    1032, nsid), 1033, nintmpl),
    1034, nfoff), 1035, nfend), 1036, nfexp), 1037, nfpar);

fn write_state_b(s:ints, nent:int, ndata:int, ntmpl:int, nopt:int, ntotf:int, nie:int, npen:int) -> ints =
  w(w(w(w(w(w(w(s,
    1039, nent), 1040, ndata), 1041, ntmpl), 1042, nopt),
    1043, ntotf), 1046, nie), 1047, npen);

fn step_field(s:ints) -> ints =
  let err0 = r(s, 1024) in
  let off = r(s, 1025) in
  let total = r(s, 1026) in
  let ver = r(s, 1027) in
  let sets = r(s, 1030) in
  let sid0 = r(s, 1032) in
  let foff = r(s, 1034) in
  let fend = r(s, 1035) in
  let fexp = r(s, 1036) in
  let fpar = r(s, 1037) in
  let ent0 = r(s, 1039) in
  let data0 = r(s, 1040) in
  let tmpl0 = r(s, 1041) in
  let opt0 = r(s, 1042) in
  let totf0 = r(s, 1043) in
  let allow_ent = r(s, 1045) in
  let ie0 = r(s, 1046) in
  let pen0 = r(s, 1047) in
  let e_tr4 = (foff + 4) > fend ? 13 : 0 in
  let ie_raw = u16be(s, foff) in
  let flen = u16be(s, foff + 2) in
  let is_ent = (ver == 10 && (ie_raw & 32768) != 0) ? 1 : 0 in
  let ie_id = ie_raw & 32767 in
  let step_sz = is_ent == 1 ? 8 : 4 in
  let e_ea = (e_tr4 == 0 && is_ent == 1 && allow_ent == 0) ? 14 : 0 in
  let e_tr8 = (e_tr4 == 0 && e_ea == 0 && is_ent == 1 && (foff + 8) > fend) ? 13 : 0 in
  let e_flen = (e_tr4 == 0 && e_ea == 0 && e_tr8 == 0 && (flen == 0 || (ver == 9 && flen == 65535))) ? 15 : 0 in
  let pen_raw = u32_lo16_be(s, foff + 4) in
  let pen_val = is_ent == 1 ? pen_raw : pen0 in
  let e1 = e_tr4 != 0 ? e_tr4 : (e_ea != 0 ? e_ea : (e_tr8 != 0 ? e_tr8 : e_flen)) in
  let nfoff = e1 == 0 ? (foff + step_sz) : foff in
  let nfpar = e1 == 0 ? (fpar + 1) : fpar in
  let ntotf = e1 == 0 ? (totf0 + 1) : totf0 in
  let nent = (e1 == 0 && is_ent == 1) ? (ent0 + 1) : ent0 in
  let fin_f = (e1 == 0 && nfpar >= fexp) ? 1 : 0 in
  let e_trl = (fin_f == 1 && nfoff != fend) ? 16 : 0 in
  let enew = e1 != 0 ? e1 : e_trl in
  let nerr = enew != 0 ? enew : err0 in
  let nintmpl = (enew == 0 && fin_f == 0) ? 1 : 0 in
  let ndone = (enew != 0 || (fin_f == 1 && off >= total)) ? 1 : 0 in
  let nie = (e1 == 0) ? ie_id : ie0 in
  write_state_b(write_state_a(s, nerr, off, sets, ndone, sid0, nintmpl, nfoff, fend, fexp, nfpar),
                nent, data0, tmpl0, opt0, ntotf, nie, pen_val);

fn step_set_err(sid:int, slen:int, tid:int, w2:int, w3:int, off:int, total:int, ver:int, sets:int, strict:int) -> int =
  let e_cap = sets >= 32 ? 9 : 0 in
  let e_tr = (e_cap == 0 && (off + 4) > total) ? 6 : 0 in
  let e_slen = (e_cap == 0 && e_tr == 0 && (slen < 4 || (off + slen) > total)) ? 7 : 0 in
  let is_t = ((ver == 10 && sid == 2) || (ver == 9 && sid == 0)) ? 1 : 0 in
  let is_o = ((ver == 10 && sid == 3) || (ver == 9 && sid == 1)) ? 1 : 0 in
  let is_d = sid >= 256 ? 1 : 0 in
  let e_sid = (e_cap == 0 && e_tr == 0 && e_slen == 0 && is_t == 0 && is_o == 0 && is_d == 0) ? 8 : 0 in
  let e_demp = (e_cap == 0 && e_tr == 0 && e_slen == 0 && e_sid == 0 && is_d == 1 && strict == 1 && slen == 4) ? 19 : 0 in
  let thdr_min = is_o == 1 ? 10 : (is_t == 1 ? 8 : 4) in
  let e_ttr = (e_cap == 0 && e_tr == 0 && e_slen == 0 && e_sid == 0 && (is_t == 1 || is_o == 1) && slen < thdr_min) ? 10 : 0 in
  let e_tid = (e_cap == 0 && e_tr == 0 && e_slen == 0 && e_sid == 0 && e_ttr == 0 && (is_t == 1 || is_o == 1) && tid < 256) ? 11 : 0 in
  let e_v9o = (e_cap == 0 && e_tr == 0 && e_slen == 0 && e_sid == 0 && e_ttr == 0 && e_tid == 0 && ver == 9 && is_o == 1 &&
               ((w2 & 3) != 0 || (w3 & 3) != 0 || (w2 + w3) == 0 || (10 + w2 + w3) > slen)) ? 17 : 0 in
  let e_v10o = (e_cap == 0 && e_tr == 0 && e_slen == 0 && e_sid == 0 && e_ttr == 0 && e_tid == 0 && ver == 10 && is_o == 1 &&
                (w3 == 0 || w3 > w2)) ? 18 : 0 in
  let fcnt_calc = (ver == 9 && is_o == 1) ? ((w2 + w3) / 4) : w2 in
  let e_fcnt = (e_cap == 0 && e_tr == 0 && e_slen == 0 && e_sid == 0 && e_ttr == 0 && e_tid == 0 && e_v9o == 0 && e_v10o == 0 &&
                (is_t == 1 || is_o == 1) && (fcnt_calc == 0 || fcnt_calc > 32)) ? 12 : 0 in
  let e_a = e_cap != 0 ? e_cap : (e_tr != 0 ? e_tr : (e_slen != 0 ? e_slen : (e_sid != 0 ? e_sid : e_demp))) in
  let e_b = e_ttr != 0 ? e_ttr : (e_tid != 0 ? e_tid : (e_v9o != 0 ? e_v9o : (e_v10o != 0 ? e_v10o : e_fcnt))) in
  e_a != 0 ? e_a : e_b;

fn step_set_eval(s:ints, sid:int, slen:int, tid:int, w2:int, w3:int) -> ints =
  let err0 = r(s, 1024) in
  let off = r(s, 1025) in
  let total = r(s, 1026) in
  let ver = r(s, 1027) in
  let sets = r(s, 1030) in
  let foff0 = r(s, 1034) in
  let fend0 = r(s, 1035) in
  let fexp0 = r(s, 1036) in
  let ent0 = r(s, 1039) in
  let data0 = r(s, 1040) in
  let tmpl0 = r(s, 1041) in
  let opt0 = r(s, 1042) in
  let totf0 = r(s, 1043) in
  let strict = r(s, 1044) in
  let ie0 = r(s, 1046) in
  let pen0 = r(s, 1047) in
  let enew = step_set_err(sid, slen, tid, w2, w3, off, total, ver, sets, strict) in
  let is_t = ((ver == 10 && sid == 2) || (ver == 9 && sid == 0)) ? 1 : 0 in
  let is_o = ((ver == 10 && sid == 3) || (ver == 9 && sid == 1)) ? 1 : 0 in
  let is_d = sid >= 256 ? 1 : 0 in
  let thdr_min = is_o == 1 ? 10 : (is_t == 1 ? 8 : 4) in
  let fcnt_calc = (ver == 9 && is_o == 1) ? ((w2 + w3) / 4) : w2 in
  let nerr = enew != 0 ? enew : err0 in
  let noff = enew == 0 ? (off + slen) : off in
  let nsets = enew == 0 ? (sets + 1) : sets in
  let nintmpl = (enew == 0 && (is_t == 1 || is_o == 1)) ? 1 : 0 in
  let ndone = (enew != 0 || (nintmpl == 0 && noff >= total)) ? 1 : 0 in
  write_state_b(write_state_a(s, nerr, noff, nsets, ndone, sid, nintmpl,
                              nintmpl == 1 ? (off + thdr_min) : foff0,
                              nintmpl == 1 ? (off + slen) : fend0,
                              nintmpl == 1 ? fcnt_calc : fexp0, 0),
                ent0,
                (enew == 0 && is_d == 1) ? (data0 + 1) : data0,
                (enew == 0 && is_t == 1) ? (tmpl0 + 1) : tmpl0,
                (enew == 0 && is_o == 1) ? (opt0 + 1) : opt0,
                totf0, ie0, pen0);

fn step_set(s:ints) -> ints =
  let off = r(s, 1025) in
  step_set_eval(s, u16be(s, off), u16be(s, off + 2), u16be(s, off + 4), u16be(s, off + 6), u16be(s, off + 8));

fn nf_step(s:ints, i:int, dummy:int) -> ints =
  let err0 = r(s, 1024) in
  let off = r(s, 1025) in
  let total = r(s, 1026) in
  let done0 = r(s, 1029) in
  let intmpl = r(s, 1033) in
  let mode = (err0 != 0 || done0 != 0) ? 0 : (intmpl == 1 ? 2 : (off < total ? 1 : 0)) in
  mode == 2 ? step_field(s) : (mode == 1 ? step_set(s) : s);

fn nf_finalize(s:ints) -> ints =
  let err0 = r(s, 1024) in
  let off = r(s, 1025) in
  let total = r(s, 1026) in
  let ver = r(s, 1027) in
  let sets = r(s, 1030) in
  let count_hdr = r(s, 1031) in
  let intmpl = r(s, 1033) in
  let e_trl = (err0 == 0 && (off != total || intmpl != 0)) ? 5 : 0 in
  let e_cnt = (err0 == 0 && e_trl == 0 && ver == 9 && count_hdr != sets) ? 20 : 0 in
  w(s, 1024, err0 != 0 ? err0 : (e_trl != 0 ? e_trl : e_cnt));

fn nf_validate(s:ints, total_len:int, strict_mode:int, allow_ent:int) -> ints =
  let ver = u16be(s, 0) in
  let f2 = u16be(s, 2) in
  let e_tr0 = total_len < 16 ? 1 : 0 in
  let e_ver = (e_tr0 == 0 && ver != 9 && ver != 10) ? 2 : 0 in
  let e_tr9 = (e_tr0 == 0 && e_ver == 0 && ver == 9 && total_len < 20) ? 1 : 0 in
  let e_l10 = (e_tr0 == 0 && e_ver == 0 && ver == 10 && (f2 < 16 || f2 != total_len)) ? 3 : 0 in
  let e_emp = (e_tr0 == 0 && e_ver == 0 && e_tr9 == 0 && e_l10 == 0 && strict_mode == 1 && ((ver == 10 && total_len == 16) || (ver == 9 && f2 == 0))) ? 4 : 0 in
  let e_c9 = (e_tr0 == 0 && e_ver == 0 && e_tr9 == 0 && e_emp == 0 && ver == 9 && f2 > 32) ? 4 : 0 in
  let e_pre = e_tr0 != 0 ? e_tr0 : (e_ver != 0 ? e_ver : (e_tr9 != 0 ? e_tr9 : (e_l10 != 0 ? e_l10 : (e_emp != 0 ? e_emp : e_c9)))) in
  let hdr_len = ver == 9 ? 20 : 16 in
  let u4 = u32_lo16_be(s, 4) in
  let u8 = u32_lo16_be(s, 8) in
  let u12 = u32_lo16_be(s, 12) in
  let u16 = u32_lo16_be(s, 16) in
  let seq_lo = ver == 9 ? u12 : u8 in
  let time_lo = ver == 9 ? u8 : u4 in
  let dom_lo = ver == 9 ? u16 : u12 in
  let s_init = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1024, e_pre), 1025, hdr_len), 1026, total_len), 1027, ver),
    1028, hdr_len), 1029, (e_pre != 0 || hdr_len >= total_len) ? 1 : 0),
    1030, 0), 1031, ver == 9 ? f2 : 0), 1033, 0),
    1039, 0), 1040, 0), 1041, 0), 1042, 0), 1043, 0),
    1044, strict_mode), 1045, allow_ent), 1048, dom_lo) in
  let s_init2 = w(w(s_init, 1052, seq_lo), 1053, time_lo) in
  nf_finalize(iterate(nf_step, 128, s_init2, 0));

// ---------------------------------------------------------------------------
// 3. Check helpers & packet builders (42 checks)
// ---------------------------------------------------------------------------
fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  w(s, 7943 + idx, r(s, 1024) == exp_err ? 1 : 0);

fn chk_tmpl_2(s:ints) -> ints =
  w(s, 7945, (r(s, 1024) == 0 && r(s, 1041) == 1 && r(s, 1043) == 2) ? 1 : 0);

fn chk_ent_pen(s:ints) -> ints =
  w(s, 7947, (r(s, 1024) == 0 && r(s, 1039) == 1 && r(s, 1047) == 42) ? 1 : 0);

fn chk_combo(s:ints) -> ints =
  w(s, 7949, (r(s, 1024) == 0 && r(s, 1030) == 2 && r(s, 1041) == 1 && r(s, 1040) == 1) ? 1 : 0);

fn chk_dom(s:ints) -> ints =
  w(s, 7952, (r(s, 1024) == 0 && r(s, 1048) == 4660) ? 1 : 0);

fn chk_seq_time(s:ints) -> ints =
  w(s, 7953, (r(s, 1024) == 0 && r(s, 1052) == 7 && r(s, 1053) == 55) ? 1 : 0);

// IPFIX header (16B): ver=10, len, export_time=55, seq=7, obs_domain=0x1234 (4660)
fn ld_v10_hdr(s:ints, pkt_len:int) -> ints =
  set8(set8(reset_state(s),
    0, 0, 10, (pkt_len / 256) & 255, pkt_len & 255, 0, 0, 0, 55),
    8, 0, 0, 0, 7, 0, 0, 18, 52);

// NetFlow v9 header (20B): ver=9, count, sys_uptime=100, unix_secs=55, seq=7, source_id=9
fn ld_v9_hdr(s:ints, cnt:int) -> ints =
  set4(set8(set8(reset_state(s),
    0, 0, 9, (cnt / 256) & 255, cnt & 255, 0, 0, 0, 100),
    8, 0, 0, 0, 55, 0, 0, 0, 7),
    16, 0, 0, 0, 9);

// Standard IPFIX template set at off=16 (16B: set_id=2, set_len=16, tid=256, fcnt=2, ie=8 len=4, ie=12 len=4)
fn ld_v10_tmpl_ok(s:ints) -> ints =
  set8(set8(ld_v10_hdr(s, 32),
    16, 0, 2, 0, 16, 1, 0, 0, 2),
    24, 0, 8, 0, 4, 0, 12, 0, 4);

// IPFIX template with enterprise IE (0x8000 | 100, len=4, PEN=42) -> total 16+16=32B
fn ld_v10_ent_ok(s:ints) -> ints =
  set8(set8(ld_v10_hdr(s, 32),
    16, 0, 2, 0, 16, 1, 0, 0, 1),
    24, 128, 100, 0, 4, 0, 0, 0, 42);

// IPFIX data set (id=256, len=12, 8B payload) -> total 28B
fn ld_v10_data_ok(s:ints) -> ints =
  set4(set8(ld_v10_hdr(s, 28),
    16, 1, 0, 0, 12, 10, 0, 0, 1),
    24, 10, 0, 0, 2);

// IPFIX template + data set -> total 44B
fn ld_v10_combo(s:ints) -> ints =
  set4(set8(set8(set8(ld_v10_hdr(s, 44),
    16, 0, 2, 0, 16, 1, 0, 0, 2),
    24, 0, 8, 0, 4, 0, 12, 0, 4),
    32, 1, 0, 0, 12, 10, 0, 0, 1),
    40, 10, 0, 0, 2);

// IPFIX options template (id=3, len=18, tid=257, fcnt=2, scope_fcnt=1, ie=144 len=4, ie=148 len=8) -> total 34B
fn ld_v10_opt_ok(s:ints) -> ints =
  set2(set8(set8(ld_v10_hdr(s, 34),
    16, 0, 3, 0, 18, 1, 1, 0, 2),
    24, 0, 1, 0, 144, 0, 4, 0, 148),
    32, 0, 8);

// ---------------------------------------------------------------------------
// 4. Test batches (42 checks)
// ---------------------------------------------------------------------------
fn run_c1_c12(s0:ints) -> ints =
  let s1  = chk_err(nf_validate(ld_v10_tmpl_ok(s0), 32, 1, 1), 1, 0) in
  let s2  = chk_tmpl_2(nf_validate(ld_v10_tmpl_ok(s1), 32, 1, 1)) in
  let s3  = chk_err(nf_validate(ld_v10_ent_ok(s2), 32, 1, 1), 3, 0) in
  let s4  = chk_ent_pen(nf_validate(ld_v10_ent_ok(s3), 32, 1, 1)) in
  let s5  = chk_err(nf_validate(ld_v10_data_ok(s4), 28, 1, 1), 5, 0) in
  let s6  = chk_combo(nf_validate(ld_v10_combo(s5), 44, 1, 1)) in
  let s7  = chk_err(nf_validate(ld_v10_opt_ok(s6), 34, 1, 1), 7, 0) in
  // c8: IPFIX variable-length IE (0xFFFF) allowed
  let s8  = chk_err(nf_validate(set8(set4(ld_v10_hdr(s7, 28), 16, 0, 2, 0, 12), 20, 1, 0, 0, 1, 0, 10, 255, 255), 28, 1, 1), 8, 0) in
  let s9  = chk_dom(nf_validate(ld_v10_tmpl_ok(s8), 32, 1, 1)) in
  let s10 = chk_seq_time(nf_validate(ld_v10_tmpl_ok(s9), 32, 1, 1)) in
  let s11 = chk_err(nf_validate(ld_v10_hdr(s10, 16), 16, 0, 1), 11, 0) in
  chk_err(nf_validate(ld_v10_hdr(s11, 16), 16, 1, 1), 12, 4);

fn run_c13_c24(s0:ints) -> ints =
  let s13 = chk_err(nf_validate(ld_v10_hdr(s0, 12), 12, 0, 1), 13, 1) in
  let s14 = chk_err(nf_validate(w(ld_v10_hdr(s13, 16), 1, 5), 16, 0, 1), 14, 2) in
  let s15 = chk_err(nf_validate(w(ld_v10_hdr(s14, 16), 1, 11), 16, 0, 1), 15, 2) in
  let s16 = chk_err(nf_validate(ld_v10_hdr(s15, 24), 16, 0, 1), 16, 3) in
  let s17 = chk_err(nf_validate(ld_v10_hdr(s16, 12), 20, 0, 1), 17, 3) in
  let s18 = chk_err(nf_validate(ld_v10_hdr(s17, 16), 20, 0, 1), 18, 3) in
  let s19 = chk_err(nf_validate(ld_v10_hdr(s18, 18), 18, 1, 1), 19, 6) in
  let s20 = chk_err(nf_validate(set4(ld_v10_hdr(s19, 20), 16, 1, 0, 0, 2), 20, 1, 1), 20, 7) in
  let s21 = chk_err(nf_validate(set4(ld_v10_hdr(s20, 24), 16, 1, 0, 0, 32), 24, 1, 1), 21, 7) in
  let s22 = chk_err(nf_validate(set4(ld_v10_hdr(s21, 20), 16, 0, 0, 0, 4), 20, 1, 1), 22, 8) in
  let s23 = chk_err(nf_validate(set4(ld_v10_hdr(s22, 20), 16, 0, 1, 0, 4), 20, 1, 1), 23, 8) in
  chk_err(nf_validate(set4(ld_v10_hdr(s23, 20), 16, 0, 4, 0, 4), 20, 1, 1), 24, 8);

fn run_c25_c34(s0:ints) -> ints =
  let s25 = chk_err(nf_validate(set4(ld_v10_hdr(s0, 20), 16, 0, 255, 0, 4), 20, 1, 1), 25, 8) in
  // c26: tmpl_id < 256 (100)
  let s26 = chk_err(nf_validate(set8(set4(ld_v10_hdr(s25, 28), 16, 0, 2, 0, 12), 20, 0, 100, 0, 1, 0, 8, 0, 4), 28, 1, 1), 26, 11) in
  // c27: fcnt == 0
  let s27 = chk_err(nf_validate(set8(ld_v10_hdr(s26, 24), 16, 0, 2, 0, 8, 1, 0, 0, 0), 24, 1, 1), 27, 12) in
  // c28: fcnt == 33 (>32 anti-DoS cap)
  let s28 = chk_err(nf_validate(set8(ld_v10_hdr(s27, 24), 16, 0, 2, 0, 8, 1, 0, 0, 33), 24, 1, 1), 28, 12) in
  // c29: truncated field entry (only 2B left)
  let s29 = chk_err(nf_validate(set2(set8(ld_v10_hdr(s28, 26), 16, 0, 2, 0, 10, 1, 0, 0, 1), 24, 0, 8), 26, 1, 1), 29, 13) in
  // c30: enterprise IE missing 4B PEN
  let s30 = chk_err(nf_validate(set4(set8(ld_v10_hdr(s29, 28), 16, 0, 2, 0, 12, 1, 0, 0, 1), 24, 128, 100, 0, 4), 28, 1, 1), 30, 13) in
  // c31: enterprise IE disallowed when allow_ent == 0
  let s31 = chk_err(nf_validate(ld_v10_ent_ok(s30), 32, 1, 0), 31, 14) in
  // c32: IE flen == 0 rejected
  let s32 = chk_err(nf_validate(set4(set8(ld_v10_hdr(s31, 28), 16, 0, 2, 0, 12, 1, 0, 0, 1), 24, 0, 8, 0, 0), 28, 1, 1), 32, 15) in
  // c33: IPFIX options template scope_fcnt == 0
  let s33 = chk_err(nf_validate(set2(set8(set8(ld_v10_hdr(s32, 34), 16, 0, 3, 0, 18, 1, 1, 0, 2), 24, 0, 0, 0, 144, 0, 4, 0, 148), 32, 0, 8), 34, 1, 1), 33, 18) in
  // c34: IPFIX options template scope_fcnt > fcnt
  chk_err(nf_validate(set2(set8(set8(ld_v10_hdr(s33, 34), 16, 0, 3, 0, 18, 1, 1, 0, 2), 24, 0, 3, 0, 144, 0, 4, 0, 148), 32, 0, 8), 34, 1, 1), 34, 18);

fn run_c35_c42(s0:ints) -> ints =
  // c35: IPFIX empty data set (set_len==4) in strict mode
  let s35 = chk_err(nf_validate(set4(ld_v10_hdr(s0, 20), 16, 1, 0, 0, 4), 20, 1, 1), 35, 19) in
  // c36: NetFlow v9 valid 20B hdr + template flowset (id=0, 2 fields) -> total 36B
  let s36 = chk_err(nf_validate(set8(set8(ld_v9_hdr(s35, 1), 20, 0, 0, 0, 16, 1, 0, 0, 2), 28, 0, 8, 0, 4, 0, 12, 0, 4), 36, 1, 0), 36, 0) in
  // c37: NetFlow v9 valid options template (id=1, scope_len=4, opt_len=4) -> total 38B
  let s37 = chk_err(nf_validate(set2(set8(set8(ld_v9_hdr(s36, 1), 20, 0, 1, 0, 18, 1, 1, 0, 4), 28, 0, 4, 0, 1, 0, 4, 0, 8), 36, 0, 4), 38, 1, 0), 37, 0) in
  // c38: NetFlow v9 valid data flowset (id=256, 8B payload) -> total 32B
  let s38 = chk_err(nf_validate(set4(set8(ld_v9_hdr(s37, 1), 20, 1, 0, 0, 12, 10, 0, 0, 1), 28, 10, 0, 0, 2), 32, 1, 0), 38, 0) in
  // c39: NetFlow v9 truncated header (18B)
  let s39 = chk_err(nf_validate(ld_v9_hdr(s38, 1), 18, 1, 0), 39, 1) in
  // c40: NetFlow v9 invalid set_id == 2 (IPFIX template ID rejected in v9)
  let s40 = chk_err(nf_validate(set4(ld_v9_hdr(s39, 1), 20, 0, 2, 0, 4), 24, 1, 0), 40, 8) in
  // c41: NetFlow v9 count == 33 (>32 anti-DoS cap)
  let s41 = chk_err(nf_validate(ld_v9_hdr(s40, 33), 24, 1, 0), 41, 4) in
  // c42: NetFlow v9 options template invalid scope_len == 3 (not multiple of 4)
  chk_err(nf_validate(set8(set8(ld_v9_hdr(s41, 1), 20, 0, 1, 0, 16, 1, 1, 0, 3), 28, 0, 4, 0, 1, 0, 4, 0, 0), 36, 1, 0), 42, 17);

// ---------------------------------------------------------------------------
// 5. Summary & main
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, acc_idx:int) -> ints =
  w(s, acc_idx, r(s, acc_idx) + r(s, 7944 + i));

fn write_summary(s:ints) -> ints =
  let s1 = iterate(sum_step, 42, w(s, 7937, 0), 7937) in
  let passed = r(s1, 7937) in
  set8(s1, 7936, 1, passed, 42, 42 - passed, 1, 1, 1, 1229997656);

fn main(s0:ints) -> ints =
  write_summary(run_c35_c42(run_c25_c34(run_c13_c24(run_c1_c12(s0)))));
