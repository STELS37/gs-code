// Standalone Pure-GS Zero-Libc 3GPP TS 38.413 NGAP / TS 36.413 S1AP ASN.1 APER PDU Verifier.
// Subsystem: selfhost-pure-gs/integrations/ngap-s1ap-aper-pure-gs/ngap_s1ap_aper_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure flat iterate(...) loops (zero recursion, zero nested iterate),
// strict single-use linear s:ints parameter passing, zero signed bit-31 shifts.

// ---------------------------------------------------------------------------
// Region layout (8192 i32 words / 32768 B LE)
// s[0..511]     : APER PDU bytes (1 byte per word, & 255)
// s[1024]       : error code (0=OK, 1=bad choice tag, 2=bad ProcedureCode, 3=bad PDU Criticality,
//                 4=bad/non-canonical/fragmented APER length, 5=truncation/trailing garbage,
//                 6=IE count > 16, 7=bad IE Criticality, 8=IE bounds/sum mismatch, 9=duplicate IE ID)
// s[1025]       : buf_len
// s[1026]       : APER len out val
// s[1027]       : APER len out next_p
// s[1028]       : pdu_choice (0..2)
// s[1029]       : proc_code (0..66)
// s[1030]       : pdu_crit (0..2)
// s[1031]       : pdu_val_end
// s[1032]       : ie_cursor
// s[1033]       : ie_count
// s[1034]       : ie_done
// s[1035]       : seen_count
// s[1044]       : fixture write cursor
// s[1100..1115] : seen IE IDs (max 16)
// s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1313292624)
// s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_zero(s:ints, id:int) -> ints = rec(s, id, r(s, 1024) == 0 ? 1 : 0);
fn rec_err(s:ints, id:int, code:int) -> ints = rec(s, id, r(s, 1024) == code ? 1 : 0);

fn be16(s:ints, p:int) -> int = r(s, p) * 256 + r(s, p + 1);

// ---------------------------------------------------------------------------
// APER 1/2-byte canonical length determinant (strict: rejects >= 0xC0)
// Writes val -> s[1026], next_p -> s[1027], or error -> s[1024]
// ---------------------------------------------------------------------------
fn aper_len_2(s:ints, p:int, lim:int, b:int, err_trunc:int) -> ints =
  (p + 2 > lim) ? w(s, 1024, err_trunc) :
  let v = (b & 63) * 256 + r(s, p + 1) in
  (v < 128) ? w(s, 1024, 4) :
  w(w(s, 1026, v), 1027, p + 2);

fn read_aper_len(s:ints, p:int, lim:int, err_trunc:int) -> ints =
  (p >= lim) ? w(s, 1024, err_trunc) :
  let b = r(s, p) in
  (b < 128) ? w(w(s, 1026, b), 1027, p + 1) :
  ((b < 192) ? aper_len_2(s, p, lim, b, err_trunc) : w(s, 1024, 4));

// Unrolled duplicate IE ID check (zero nested iterate)
fn eq_at(s:ints, idx:int, cnt:int, id:int) -> int =
  (idx < cnt && r(s, 1100 + idx) == id) ? 1 : 0;

fn seen_dup(s:ints, cnt:int, id:int) -> int =
  (eq_at(s, 0, cnt, id) == 1 || eq_at(s, 1, cnt, id) == 1 ||
   eq_at(s, 2, cnt, id) == 1 || eq_at(s, 3, cnt, id) == 1 ||
   eq_at(s, 4, cnt, id) == 1 || eq_at(s, 5, cnt, id) == 1 ||
   eq_at(s, 6, cnt, id) == 1 || eq_at(s, 7, cnt, id) == 1 ||
   eq_at(s, 8, cnt, id) == 1 || eq_at(s, 9, cnt, id) == 1 ||
   eq_at(s, 10, cnt, id) == 1 || eq_at(s, 11, cnt, id) == 1 ||
   eq_at(s, 12, cnt, id) == 1 || eq_at(s, 13, cnt, id) == 1 ||
   eq_at(s, 14, cnt, id) == 1 || eq_at(s, 15, cnt, id) == 1) ? 1 : 0;

// ---------------------------------------------------------------------------
// ProtocolIE container walker (flat iterate, max 16 IEs)
// ---------------------------------------------------------------------------
fn ie_after_len(s:ints, vend:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let vlen = r(s, 1026) in
  let voff = r(s, 1027) in
  (voff + vlen > vend) ? w(s, 1024, 8) :
  w(s, 1032, voff + vlen);

fn ie_after_hdr(s:ints, p:int, vend:int) -> ints =
  let ie_id = be16(s, p) in
  let crit = r(s, p + 2) in
  let sc = r(s, 1035) in
  (crit > 2) ? w(s, 1024, 7) :
  ((seen_dup(s, sc, ie_id) == 1) ? w(s, 1024, 9) :
   ie_after_len(read_aper_len(w(w(s, 1100 + sc, ie_id), 1035, sc + 1), p + 3, vend, 8), vend));

fn ie_step(s:ints, i:int, vend:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1034) == 1) ? s :
  let cnt = r(s, 1033) in
  let p = r(s, 1032) in
  (i >= cnt) ? w(s, 1034, 1) :
  ((p + 3 > vend) ? w(s, 1024, 8) : ie_after_hdr(s, p, vend));

fn ie_finish(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1032) != r(s, 1031)) ? w(s, 1024, 8) : s);

fn parse_ie_container(s:ints, vstart:int, vend:int) -> ints =
  (vstart + 2 > vend) ? w(s, 1024, 8) :
  let cnt = be16(s, vstart) in
  (cnt > 16) ? w(s, 1024, 6) :
  ie_finish(iterate(ie_step, 16, w(w(w(w(s, 1032, vstart + 2), 1033, cnt), 1034, 0), 1035, 0), vend));

// ---------------------------------------------------------------------------
// NGAP / S1AP PDU envelope verifier
// ---------------------------------------------------------------------------
fn pdu_after_len(s:ints, blen:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let vlen = r(s, 1026) in
  let vstart = r(s, 1027) in
  let vend = vstart + vlen in
  (vend != blen) ? w(s, 1024, 5) :
  parse_ie_container(w(s, 1031, vend), vstart, vend);

fn verify_hdr(s:ints, blen:int) -> ints =
  (blen < 4 || blen > 512) ? w(s, 1024, 5) :
  let choice = r(s, 0) in
  let pcode = r(s, 1) in
  let crit = r(s, 2) in
  (choice > 2) ? w(s, 1024, 1) :
  ((pcode > 66) ? w(s, 1024, 2) :
   ((crit > 2) ? w(s, 1024, 3) :
    pdu_after_len(read_aper_len(w(w(w(s, 1028, choice), 1029, pcode), 1030, crit), 3, blen, 5), blen)));

fn verify_ngap(s:ints) -> ints =
  let blen = r(s, 1044) in
  verify_hdr(w(w(s, 1024, 0), 1025, blen), blen);

// ---------------------------------------------------------------------------
// Fixture builder helpers (append cursor at s[1044])
// ---------------------------------------------------------------------------
fn reset_buf(s:ints) -> ints = w(w(zero_range(s, 0, 256), 1044, 0), 1024, 0);

fn wb(s:ints, b:int) -> ints =
  let p = r(s, 1044) in
  w(w(s, p, b & 255), 1044, p + 1);

fn wb2(s:ints, a:int, b:int) -> ints = wb(wb(s, a), b);
fn wb3(s:ints, a:int, b:int, c:int) -> ints = wb(wb(wb(s, a), b), c);
fn wb4(s:ints, a:int, b:int, c:int, d:int) -> ints = wb(wb(wb(wb(s, a), b), c), d);
fn wbe16(s:ints, v:int) -> ints = wb2(s, (v / 256) & 255, v & 255);

fn mk_pdu_s(s:ints, choice:int, pcode:int, crit:int, vlen:int, ie_cnt:int) -> ints =
  wbe16(wb4(reset_buf(s), choice, pcode, crit, vlen), ie_cnt);

fn add_ie(s:ints, id:int, crit:int, vlen:int) -> ints =
  wb2(wbe16(s, id), crit, vlen);

fn add_zero_step(s:ints, i:int, unused:int) -> ints = wb(s, 0);
fn add_zeros(s:ints, n:int) -> ints = iterate(add_zero_step, n, s, 0);

// 1-IE PDU: value = 2 (cnt) + 4 (ie hdr) + 2 (ie val) = 8
fn mk_1ie(s:ints, choice:int, pcode:int, crit:int, id:int, icrit:int) -> ints =
  wb2(add_ie(mk_pdu_s(s, choice, pcode, crit, 8, 1), id, icrit, 2), 17, 34);

// 2-IE PDU: value = 2 + (4+1) + (4+1) = 12
fn mk_2ie(s:ints, id1:int, id2:int) -> ints =
  wb(add_ie(wb(add_ie(mk_pdu_s(s, 0, 15, 1, 12, 2), id1, 0, 1), 17), id2, 1, 1), 34);

// 3-IE PDU: value = 2 + 3*4 = 14 (0-byte values)
fn mk_3ie(s:ints, id1:int, id2:int, id3:int) -> ints =
  add_ie(add_ie(add_ie(mk_pdu_s(s, 0, 15, 1, 14, 3), id1, 0, 0), id2, 0, 0), id3, 0, 0);

// 16-IE PDU: value = 2 + 16*4 = 66 (distinct IDs 0..15)
fn add_ie_idx(s:ints, i:int, unused:int) -> ints = add_ie(s, i, 0, 0);
fn mk_16ie(s:ints) -> ints = iterate(add_ie_idx, 16, mk_pdu_s(s, 0, 15, 1, 66, 16), 0);

// 2-byte APER length PDU header: choice=0, pcode=15, crit=1, len=(hi,lo), ie_cnt=1
fn mk_pdu_l2(s:ints, hi:int, lo:int) -> ints =
  wbe16(wb2(wb3(reset_buf(s), 0, 15, 1), hi, lo), 1);

// ---------------------------------------------------------------------------
// 42 Checks (1..17 valid, 18..42 framing/security rejects)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 15, 1, 10, 0)), 1);     // InitiatingMessage
fn t02(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 1, 15, 1, 10, 0)), 2);     // SuccessfulOutcome
fn t03(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 2, 15, 1, 10, 0)), 3);     // UnsuccessfulOutcome
fn t04(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 15, 0, 10, 0)), 4);     // crit=0 reject
fn t05(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 15, 1, 10, 1)), 5);     // crit=1 ignore
fn t06(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 15, 2, 10, 2)), 6);     // crit=2 notify
fn t07(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 0, 0, 1, 0)), 7);       // pcode=0
fn t08(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 15, 1, 38, 0)), 8);     // pcode=15
fn t09(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 66, 1, 85, 0)), 9);     // pcode=66 max
fn t10(s:ints) -> ints = rec_zero(verify_ngap(mk_pdu_s(s, 0, 15, 1, 2, 0)), 10);    // 0-IE empty container
fn t11(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 21, 0, 1, 0)), 11);     // 1-IE NGSetup
fn t12(s:ints) -> ints = rec_zero(verify_ngap(mk_2ie(s, 10, 20)), 12);             // 2-IE distinct
fn t13(s:ints) -> ints = rec_zero(verify_ngap(mk_16ie(s)), 13);                    // 16-IE max cap
fn t14(s:ints) -> ints = rec_zero(verify_ngap(add_zeros(add_ie(mk_pdu_l2(s, 128, 128), 1, 0, 122), 122)), 14); // 2B len=128
fn t15(s:ints) -> ints = rec_zero(verify_ngap(add_zeros(wb2(wb(wbe16(mk_pdu_l2(s, 128, 200), 1), 0), 128, 193), 193)), 15); // 2B len=200 + 2B IE len=193
fn t16(s:ints) -> ints = rec_zero(verify_ngap(add_ie(mk_pdu_s(s, 0, 15, 1, 6, 1), 42, 0, 0)), 16); // IE vlen=0
fn t17(s:ints) -> ints = rec_zero(verify_ngap(mk_1ie(s, 0, 15, 1, 4660, 2)), 17);  // IE id=0x1234

// Rejects 18..20: reserved choice tag >= 3 (err 1)
fn t18(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 3, 15, 1, 2, 0)), 18, 1);
fn t19(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 4, 15, 1, 2, 0)), 19, 1);
fn t20(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 255, 15, 1, 2, 0)), 20, 1);

// Rejects 21..22: bad ProcedureCode > 66 (err 2)
fn t21(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 0, 67, 1, 2, 0)), 21, 2);
fn t22(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 0, 255, 1, 2, 0)), 22, 2);

// Rejects 23..24: bad PDU Criticality >= 3 (err 3)
fn t23(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 0, 15, 3, 2, 0)), 23, 3);
fn t24(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 0, 15, 255, 2, 0)), 24, 3);

// Rejects 25..29: APER length fragmented (>= 0xC0) & non-canonical 2-byte (err 4)
fn t25(s:ints) -> ints = rec_err(verify_ngap(wb4(reset_buf(s), 0, 15, 1, 192)), 25, 4);        // 0xC0
fn t26(s:ints) -> ints = rec_err(verify_ngap(wb4(reset_buf(s), 0, 15, 1, 193)), 26, 4);        // 0xC1
fn t27(s:ints) -> ints = rec_err(verify_ngap(wb4(reset_buf(s), 0, 15, 1, 255)), 27, 4);        // 0xFF
fn t28(s:ints) -> ints = rec_err(verify_ngap(wb2(wb3(reset_buf(s), 0, 15, 1), 128, 127)), 28, 4); // 0x80 0x7F
fn t29(s:ints) -> ints = rec_err(verify_ngap(wb2(wb3(reset_buf(s), 0, 15, 1), 128, 5)), 29, 4);   // 0x80 0x05

// Rejects 30..33: truncation / trailing garbage (err 5)
fn t30(s:ints) -> ints = rec_err(verify_ngap(wb2(reset_buf(s), 0, 15)), 30, 5);                // buf_len=2
fn t31(s:ints) -> ints = rec_err(verify_ngap(wb4(reset_buf(s), 0, 15, 1, 128)), 31, 5);        // trunc 2B len
fn t32(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 0, 15, 1, 10, 0)), 32, 5);            // trunc pdu val
fn t33(s:ints) -> ints = rec_err(verify_ngap(wb(mk_pdu_s(s, 0, 15, 1, 2, 0), 99)), 33, 5);     // trailing byte

// Rejects 34..35: IE count > 16 (err 6)
fn t34(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 0, 15, 1, 2, 17)), 34, 6);
fn t35(s:ints) -> ints = rec_err(verify_ngap(mk_pdu_s(s, 0, 15, 1, 2, 255)), 35, 6);

// Rejects 36..37: IE Criticality >= 3 (err 7)
fn t36(s:ints) -> ints = rec_err(verify_ngap(mk_1ie(s, 0, 15, 1, 10, 3)), 36, 7);
fn t37(s:ints) -> ints = rec_err(verify_ngap(mk_1ie(s, 0, 15, 1, 10, 99)), 37, 7);

// Rejects 38..40: IE bounds / sum mismatch (err 8)
fn t38(s:ints) -> ints = rec_err(verify_ngap(add_ie(mk_pdu_s(s, 0, 15, 1, 6, 1), 10, 0, 5)), 38, 8); // overflow
fn t39(s:ints) -> ints = rec_err(verify_ngap(wb(add_ie(mk_pdu_s(s, 0, 15, 1, 7, 1), 10, 0, 0), 0)), 39, 8); // sum mismatch
fn t40(s:ints) -> ints = rec_err(verify_ngap(wb2(mk_pdu_s(s, 0, 15, 1, 4, 1), 0, 10)), 40, 8);       // trunc IE hdr

// Rejects 41..42: duplicate IE IDs (err 9)
fn t41(s:ints) -> ints = rec_err(verify_ngap(mk_2ie(s, 10, 10)), 41, 9);
fn t42(s:ints) -> ints = rec_err(verify_ngap(mk_3ie(s, 5, 7, 5)), 42, 9);

fn run_p1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_p2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_p3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))));
fn run_p4(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1313292624);

fn main(s:ints) -> ints =
  finalize(run_p4(run_p3(run_p2(run_p1(zero_range(s, 7936, 50))))));
