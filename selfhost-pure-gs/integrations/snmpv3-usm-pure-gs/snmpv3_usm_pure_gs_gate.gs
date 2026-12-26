// Standalone Pure-GS Zero-Libc RFC 3412 SNMPv3 & RFC 3414 USM Security
// Verifier (strict BER/DER TLV header, msgVersion=3, msgFlags policy guard,
// EngineID/EngineBoots/EngineTime timeliness window anti-replay).
// Subsystem: selfhost-pure-gs/integrations/snmpv3-usm-pure-gs/snmpv3_usm_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and STRICT single-use linear s:ints parameter passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers (zero multi-use let bindings on s:ints)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn wb(s:ints, p:int, a:int) -> ints = w(s, p, a & 255);
fn fill_step(s:ints, i:int, val:int) -> ints = w(s, r(s, 1060) + i, val & 255);
fn fill_bytes(s:ints, base:int, n:int, val:int) -> ints =
  iterate(fill_step, n, w(s, 1060, base), val);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_err(s:ints, id:int, code:int) -> ints =
  rec(s, id, r(s, 1024) == code ? 1 : 0);

// ---------------------------------------------------------------------------
// Error codes (s[1024]):
//   0  OK
//   1  ERR_BER_TAG          (unexpected BER tag)
//   2  ERR_BER_LEN          (indefinite, non-canonical, >3B len, or truncated)
//   3  ERR_TRAILING_BYTES   (extra bytes after SEQUENCE)
//   4  ERR_VERSION          (msgVersion != 3)
//   5  ERR_MAX_SIZE         (msgMaxSize outside 484..65507)
//   6  ERR_MSG_FLAGS        (noAuthNoPriv, privWithoutAuth, reserved, or len!=1)
//   7  ERR_SEC_MODEL        (msgSecurityModel != 3)
//   8  ERR_ENGINE_ID        (EngineID len outside 5..32)
//   9  ERR_ENGINE_BOOTS     (negative, latched >=2147483647, or rollback)
//   10 ERR_ENGINE_TIME      (negative, latched, or |now - msg_time| > 150)
//   11 ERR_USERNAME         (empty, >32, or control bytes)
//   12 ERR_AUTH_PARAMS      (auth set and authParams len <12 or >64)
//   13 ERR_PRIV_PARAMS      (priv set and privParams len !=8)
//   14 ERR_INT_RANGE        (negative/oversized BER INTEGER)
//   15 ERR_MSG_DATA         (missing/empty msgData)
//
// State layout (s[1024..1071]):
//   1024 err_code        1025 pkt_len         1026 pos             1027 tlv_val_pos
//   1028 tlv_len         1029 tlv_end         1030 int_val         1031 outer_end
//   1032 gdata_end       1033 secp_end        1034 usm_end         1035 version
//   1036 msg_id          1037 max_size        1038 flags           1039 sec_model
//   1040 eng_len         1041 boots           1042 eng_time        1043 user_len
//   1044 auth_len        1045 priv_len        1046 known_boots     1047 now_time
//   1048 len_acc         1049 int_acc         1050 int_neg         1051 user_bad
//   1060 tmp_base
//
// Region layout:
//   s[0..511]     : packet bytes (1 byte per word, & 255)
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1397640531)
//   s[7944..7985] : per-check flags 1..42
// ---------------------------------------------------------------------------

fn read_len_step(s:ints, i:int, lbase:int) -> ints =
  w(s, 1048, r(s, 1048) * 256 + r(s, lbase + i));

fn ber_finish_tlv(s:ints, vpos:int, tlen:int, limit:int) -> ints =
  (vpos + tlen > limit) ? w(s, 1024, 2) :
  w(w(w(w(s, 1027, vpos), 1028, tlen), 1029, vpos + tlen), 1026, vpos + tlen);

fn ber_check_long_len(s:ints, vpos:int, nbytes:int, limit:int) -> ints =
  let lval = r(s, 1048) in
  ((lval < 128) || (nbytes == 2 && lval < 256)) ? w(s, 1024, 2) : // non-canonical
  ber_finish_tlv(s, vpos, lval, limit);

fn ber_read_long_len(s:ints, lbase:int, limit:int, nbytes:int) -> ints =
  (nbytes <= 0 || nbytes > 2 || lbase + nbytes > limit) ? w(s, 1024, 2) :
  ber_check_long_len(iterate(read_len_step, nbytes, w(s, 1048, 0), lbase), lbase + nbytes, nbytes, limit);

fn ber_read_len(s:ints, lp:int, limit:int, lb:int) -> ints =
  (lb < 128) ? ber_finish_tlv(s, lp + 1, lb, limit) :
  (lb == 128 ? w(s, 1024, 2) : // indefinite length forbidden
  ber_read_long_len(s, lp + 1, limit, lb - 128));

fn ber_read_tlv(s:ints, pos:int, limit:int, expect_tag:int) -> ints =
  (pos + 2 > limit) ? w(s, 1024, 2) :
  (r(s, pos) != expect_tag ? w(s, 1024, 1) :
  ber_read_len(s, pos + 1, limit, r(s, pos + 1)));

fn int_acc_step(s:ints, i:int, vpos:int) -> ints =
  let b = r(s, vpos + i) in
  let acc = r(s, 1049) in
  (i == 0 && b >= 128) ? w(s, 1050, 1) :
  ((i == 0 && acc == 0 && b > 127) ? w(s, 1050, 1) :
   w(s, 1049, acc * 256 + b));

fn ber_finish_int(s:ints) -> ints =
  (r(s, 1050) == 1) ? w(s, 1024, 14) :
  w(s, 1030, r(s, 1049));

fn ber_decode_int(s:ints) -> ints =
  let vpos = r(s, 1027) in
  let tlen = r(s, 1028) in
  (tlen <= 0 || tlen > 4) ? w(s, 1024, 14) :
  ((tlen > 1 && r(s, vpos) == 0 && r(s, vpos + 1) < 128) ? w(s, 1024, 2) : // non-minimal
  ber_finish_int(iterate(int_acc_step, tlen, w(w(s, 1049, 0), 1050, 0), vpos)));

fn ber_read_int_after(s:ints) -> ints =
  (r(s, 1024) != 0) ? s : ber_decode_int(s);

fn ber_read_int(s:ints, pos:int, limit:int) -> ints =
  ber_read_int_after(ber_read_tlv(s, pos, limit, 2));

fn check_user_step(s:ints, i:int, vpos:int) -> ints =
  let c = r(s, vpos + i) in
  (c < 32 || c == 127) ? w(s, 1051, 1) : s;

// ---------------------------------------------------------------------------
// Full SNMPv3 (RFC 3412) + USM (RFC 3414) parser & security verifier
// ---------------------------------------------------------------------------
fn snmp_after_msgdata(s:ints) -> ints =
  let pos = r(s, 1033) in
  let lim = r(s, 1031) in
  (pos >= lim) ? w(s, 1024, 15) :
  (r(s, pos) == 4 || r(s, pos) == 48 || r(s, pos) == 160 ? s : w(s, 1024, 1));

fn snmp_after_priv(s:ints) -> ints =
  let pl = r(s, 1028) in
  let fv = r(s, 1038) in
  (r(s, 1024) != 0) ? s :
  (((fv & 2) == 2 && pl != 8) ? w(s, 1024, 13) :
  (r(s, 1026) != r(s, 1034) ? w(s, 1024, 3) :
   snmp_after_msgdata(w(s, 1045, pl))));

fn snmp_after_auth(s:ints) -> ints =
  let al = r(s, 1028) in
  let fv = r(s, 1038) in
  (r(s, 1024) != 0) ? s :
  (((fv & 1) == 1 && (al < 12 || al > 64)) ? w(s, 1024, 12) :
   snmp_after_priv(ber_read_tlv(w(s, 1044, al), r(s, 1026), r(s, 1034), 4)));

fn snmp_after_user_chk(s:ints) -> ints =
  (r(s, 1051) != 0) ? w(s, 1024, 11) :
  snmp_after_auth(ber_read_tlv(s, r(s, 1026), r(s, 1034), 4));

fn snmp_after_user(s:ints) -> ints =
  let ul = r(s, 1028) in
  (r(s, 1024) != 0) ? s :
  ((ul <= 0 || ul > 32) ? w(s, 1024, 11) :
   snmp_after_user_chk(iterate(check_user_step, ul, w(w(s, 1043, ul), 1051, 0), r(s, 1027))));

fn snmp_after_time(s:ints) -> ints =
  let t = r(s, 1030) in
  let b = r(s, 1041) in
  let kb = r(s, 1046) in
  let now = r(s, 1047) in
  let diff = (t >= now) ? (t - now) : (now - t) in
  (r(s, 1024) != 0) ? s :
  ((t < 0 || t >= 2147483647) ? w(s, 1024, 10) :
  ((b == kb && diff > 150) ? w(s, 1024, 10) :
   snmp_after_user(ber_read_tlv(w(s, 1042, t), r(s, 1026), r(s, 1034), 4))));

fn snmp_after_boots(s:ints) -> ints =
  let b = r(s, 1030) in
  let kb = r(s, 1046) in
  (r(s, 1024) != 0) ? s :
  ((b < 0 || b >= 2147483647 || b < kb) ? w(s, 1024, 9) :
   snmp_after_time(ber_read_int(w(s, 1041, b), r(s, 1026), r(s, 1034))));

fn snmp_after_engid(s:ints) -> ints =
  let el = r(s, 1028) in
  (r(s, 1024) != 0) ? s :
  ((el < 5 || el > 32) ? w(s, 1024, 8) :
   snmp_after_boots(ber_read_int(w(s, 1040, el), r(s, 1026), r(s, 1034))));

fn snmp_after_usm_seq(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  (r(s, 1029) != r(s, 1033) ? w(s, 1024, 3) : // trailing inside UsmSecurityParameters
   snmp_after_engid(ber_read_tlv(w(s, 1034, r(s, 1029)), r(s, 1027), r(s, 1029), 4)));

fn snmp_after_secp_oct(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  snmp_after_usm_seq(ber_read_tlv(w(s, 1033, r(s, 1029)), r(s, 1027), r(s, 1029), 48));

fn snmp_after_secmodel(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  (r(s, 1030) != 3 ? w(s, 1024, 7) : // require USM (3)
  (r(s, 1026) != r(s, 1032) ? w(s, 1024, 3) :
   snmp_after_secp_oct(ber_read_tlv(w(s, 1039, 3), r(s, 1032), r(s, 1031), 4))));

fn snmp_after_flags_tlv(s:ints) -> ints =
  let fl = r(s, 1028) in
  let fv = r(s, r(s, 1027)) in
  (r(s, 1024) != 0) ? s :
  (fl != 1 ? w(s, 1024, 6) :
  (((fv & 3) == 0) ? w(s, 1024, 6) :       // reject noAuthNoPriv
  (((fv & 2) == 2 && (fv & 1) == 0) ? w(s, 1024, 6) : // reject privWithoutAuth
  (((fv & 248) != 0) ? w(s, 1024, 6) :     // reject reserved bits
   snmp_after_secmodel(ber_read_int(w(s, 1038, fv), r(s, 1026), r(s, 1032)))))));

fn snmp_after_maxsize(s:ints) -> ints =
  let ms = r(s, 1030) in
  (r(s, 1024) != 0) ? s :
  ((ms < 484 || ms > 65507) ? w(s, 1024, 5) :
   snmp_after_flags_tlv(ber_read_tlv(w(s, 1037, ms), r(s, 1026), r(s, 1032), 4)));

fn snmp_after_msgid(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  snmp_after_maxsize(ber_read_int(w(s, 1036, r(s, 1030)), r(s, 1026), r(s, 1032)));

fn snmp_after_gdata_hdr(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  snmp_after_msgid(ber_read_int(w(s, 1032, r(s, 1029)), r(s, 1027), r(s, 1029)));

fn snmp_after_ver(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  (r(s, 1030) != 3 ? w(s, 1024, 4) : // msgVersion != 3
   snmp_after_gdata_hdr(ber_read_tlv(w(s, 1035, 3), r(s, 1026), r(s, 1031), 48)));

fn snmp_after_outer(s:ints, plen:int) -> ints =
  (r(s, 1024) != 0) ? s :
  (r(s, 1029) != plen ? w(s, 1024, 3) : // trailing bytes
   snmp_after_ver(ber_read_int(w(s, 1031, r(s, 1029)), r(s, 1027), r(s, 1029))));

fn snmp_verify(s:ints, plen:int, known_boots:int, now_time:int) -> ints =
  let s0 = w(w(w(w(s, 1024, 0), 1025, plen), 1046, known_boots), 1047, now_time) in
  (plen < 2 || plen > 512) ? w(s0, 1024, 2) :
  snmp_after_outer(ber_read_tlv(s0, 0, plen, 48), plen);

// ---------------------------------------------------------------------------
// Packet builder helper (builds canonical BER SNMPv3 USM packet in s[0..])
// ---------------------------------------------------------------------------
fn write_int_1(s:ints, p:int, v:int) -> ints = wb(wb(wb(s, p, 2), p + 1, 1), p + 2, v);
fn write_int_2(s:ints, p:int, v:int) -> ints =
  wb(wb(wb(wb(s, p, 2), p + 1, 2), p + 2, (v / 256) & 255), p + 3, v & 255);
fn write_int_3(s:ints, p:int, v:int) -> ints =
  wb(wb(wb(wb(wb(s, p, 2), p + 1, 3), p + 2, (v / 65536) & 255), p + 3, (v / 256) & 255), p + 4, v & 255);

fn pkt_append_int(s:ints, p:int, v:int) -> ints =
  (v < 128) ? w(write_int_1(s, p, v), 1060, p + 3) :
  (v < 32768 ? w(write_int_2(s, p, v), 1060, p + 4) :
  (v < 8388608 ? w(write_int_3(s, p, v), 1060, p + 5) :
   w(wb(wb(wb(wb(wb(wb(s, p, 2), p + 1, 4), p + 2, (v / 16777216) & 255), p + 3, (v / 65536) & 255), p + 4, (v / 256) & 255), p + 5, v & 255), 1060, p + 6)));

fn pkt_append_oct(s:ints, p:int, n:int, fill:int) -> ints =
  w(fill_bytes(wb(wb(s, p, 4), p + 1, n), p + 2, n, fill), 1060, p + 2 + n);

fn pa_int(s:ints, v:int) -> ints = pkt_append_int(s, r(s, 1060), v);
fn pa_oct(s:ints, n:int, fill:int) -> ints = pkt_append_oct(s, r(s, 1060), n, fill);

fn copy_step(s:ints, i:int, dst:int) -> ints = w(s, dst + i, r(s, r(s, 1060) + i));
fn copy_buf(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(copy_step, n, w(s, 1060, src), dst);

fn copy_from_saved_p(s:ints, src:int, g_total:int, usm_total:int) -> ints =
  let p_gd = r(s, 1060) in
  let p_sp = p_gd + g_total in
  let p_md = p_sp + 2 + usm_total in
  let m5 = wb(wb(wb(copy_buf(wb(wb(copy_buf(s, 64, p_gd, g_total), p_sp, 4), p_sp + 1, usm_total), 128, p_sp + 2, usm_total), p_md, 4), p_md + 1, 1), p_md + 2, 0) in
  let body_len = p_md in
  let m6 = (body_len < 128) ?
    copy_buf(wb(wb(m5, 0, 48), 1, body_len), 3, 2, body_len) :
    wb(wb(wb(m5, 0, 48), 1, 129), 2, body_len) in
  let total = (body_len < 128) ? (body_len + 2) : (body_len + 3) in
  w(m6, 1025, total);

fn build_pkt_asm(s:ints, ver:int, g_total:int, usm_total:int) -> ints =
  copy_from_saved_p(pkt_append_int(s, 3, ver), 64, g_total, usm_total);

fn build_pkt_gd_end(s:ints, ver:int, usm_total:int) -> ints =
  let g_body = r(s, 1060) - 66 in
  build_pkt_asm(wb(wb(s, 64, 48), 65, g_body), ver, g_body + 2, usm_total);

fn build_pkt_gd(s:ints, ver:int, max_sz:int, flags:int, sec_m:int, usm_total:int) -> ints =
  build_pkt_gd_end(pa_int(pa_oct(pa_int(pkt_append_int(s, 66, 1), max_sz), 1, flags), sec_m), ver, usm_total);

fn build_pkt_usm_end(s:ints, ver:int, max_sz:int, flags:int, sec_m:int) -> ints =
  let usm_body = r(s, 1060) - 130 in
  build_pkt_gd(wb(wb(s, 128, 48), 129, usm_body), ver, max_sz, flags, sec_m, usm_body + 2);

fn build_pkt(s:ints, ver:int, max_sz:int, flags:int, sec_m:int, eng_l:int, boots:int, etime:int, user_l:int, user_c:int, auth_l:int, priv_l:int) -> ints =
  build_pkt_usm_end(pa_oct(pa_oct(pa_oct(pa_int(pa_int(pkt_append_oct(zero_range(s, 0, 256), 130, eng_l, 128), boots), etime), user_l, user_c), auth_l, 170), priv_l, 187), ver, max_sz, flags, sec_m);

fn rec_zero(s:ints, id:int) -> ints =
  rec(s, id, r(s, 1024) == 0 ? 1 : 0);

// Single-use linear wrappers (avoid reusing `let b = ...` bindings)
fn sv_len(s:ints, kb:int, now:int) -> ints = snmp_verify(s, r(s, 1025), kb, now);
fn sv_len_delta(s:ints, d:int, kb:int, now:int) -> ints = snmp_verify(s, r(s, 1025) + d, kb, now);
fn sv_set1_and_verify(s:ints, idx:int, val:int, kb:int, now:int) -> ints =
  snmp_verify(w(s, idx, val), r(s, 1025), kb, now);
fn sv_set2_and_verify(s:ints, i1:int, v1:int, i2:int, v2:int, kb:int, now:int) -> ints =
  snmp_verify(w(w(s, i1, v1), i2, v2), r(s, 1025), kb, now);
fn sv_shorten_outer(s:ints, kb:int, now:int) -> ints =
  let nl = r(s, 1) - 3 in
  let l2 = r(s, 1025) - 3 in
  snmp_verify(w(s, 1, nl), l2, kb, now);

// Convenience: build + verify
fn run_v(s:ints, ver:int, max_sz:int, flags:int, sec_m:int, eng_l:int, boots:int, etime:int, user_l:int, user_c:int, auth_l:int, priv_l:int, kb:int, now:int) -> ints =
  sv_len(build_pkt(s, ver, max_sz, flags, sec_m, eng_l, boots, etime, user_l, user_c, auth_l, priv_l), kb, now);

// ---------------------------------------------------------------------------
// 42 Checks (10 positive + 32 fail-closed security/BER/USM checks)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(run_v(s, 3, 1500, 1, 3, 8, 10, 1000, 5, 97, 12, 0, 10, 1000), 1);
fn t02(s:ints) -> ints = rec_zero(run_v(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 2);
fn t03(s:ints) -> ints = rec_zero(run_v(s, 3, 1500, 7, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 3);
fn t04(s:ints) -> ints = rec_zero(run_v(s, 3, 484, 3, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 4);
fn t05(s:ints) -> ints = rec_zero(run_v(s, 3, 65507, 3, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 5);
fn t06(s:ints) -> ints = rec_zero(run_v(s, 3, 1500, 3, 3, 5, 10, 1000, 5, 97, 12, 8, 10, 1000), 6);
fn t07(s:ints) -> ints = rec_zero(run_v(s, 3, 1500, 3, 3, 32, 10, 1000, 5, 97, 12, 8, 10, 1000), 7);
fn t08(s:ints) -> ints = rec_zero(run_v(s, 3, 1500, 3, 3, 8, 10, 1150, 5, 97, 12, 8, 10, 1000), 8);
fn t09(s:ints) -> ints = rec_zero(run_v(s, 3, 1500, 3, 3, 8, 10, 850, 5, 97, 12, 8, 10, 1000), 9);
fn t10(s:ints) -> ints = rec_zero(run_v(s, 3, 1500, 3, 3, 8, 11, 5, 5, 97, 12, 8, 10, 1000), 10);

// BER/DER framing & truncation/trailing 11..18
fn t11(s:ints) -> ints = rec_err(sv_set1_and_verify(build_pkt(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8), 0, 49, 10, 1000), 11, 1);
fn t12(s:ints) -> ints = rec_err(sv_set1_and_verify(build_pkt(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8), 1, 128, 10, 1000), 12, 2);
fn t13(s:ints) -> ints = rec_err(sv_set2_and_verify(build_pkt(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8), 1, 129, 2, 32, 10, 1000), 13, 2);
fn t14(s:ints) -> ints = rec_err(sv_len_delta(build_pkt(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8), 0 - 1, 10, 1000), 14, 2);
fn t15(s:ints) -> ints = rec_err(sv_len_delta(build_pkt(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8), 1, 10, 1000), 15, 3);
fn t16(s:ints) -> ints =
  // Trailing byte inside msgSecurityParameters OCTET STRING (secp len=3, USM=30 00, trailing 0x00)
  let p = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(zero_range(s, 0, 64), 0, 48), 1, 23), 2, 2), 3, 1), 4, 3), 5, 48), 6, 13), 7, 2), 8, 1), 9, 1), 10, 2), 11, 2) in
  let p2 = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(p, 12, 5), 13, 220), 14, 4), 15, 1), 16, 1), 17, 2), 18, 1), 19, 3), 20, 4), 21, 3), 22, 48), 23, 0), 24, 0) in
  rec_err(snmp_verify(p2, 25, 10, 1000), 16, 3);
fn t17(s:ints) -> ints = rec_err(sv_shorten_outer(build_pkt(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8), 10, 1000), 17, 15);
fn t18(s:ints) -> ints = rec_err(sv_set1_and_verify(build_pkt(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8), 5, 4, 10, 1000), 18, 1);

// RFC 3412 policy guards 19..28
fn t19(s:ints) -> ints = rec_err(run_v(s, 0, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 19, 4);
fn t20(s:ints) -> ints = rec_err(run_v(s, 1, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 20, 4);
fn t21(s:ints) -> ints = rec_err(run_v(s, 4, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 21, 4);
fn t22(s:ints) -> ints = rec_err(run_v(s, 3, 483, 3, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 22, 5);
fn t23(s:ints) -> ints = rec_err(run_v(s, 3, 65508, 3, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 23, 5);
fn t24(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 0, 3, 8, 10, 1000, 5, 97, 0, 0, 10, 1000), 24, 6);
fn t25(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 4, 3, 8, 10, 1000, 5, 97, 0, 0, 10, 1000), 25, 6);
fn t26(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 2, 3, 8, 10, 1000, 5, 97, 0, 8, 10, 1000), 26, 6);
fn t27(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 11, 3, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 27, 6);
fn t28(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 2, 8, 10, 1000, 5, 97, 12, 8, 10, 1000), 28, 7);

// RFC 3414 USM anti-replay & param guards 29..42
fn t29(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 4, 10, 1000, 5, 97, 12, 8, 10, 1000), 29, 8);
fn t30(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 33, 10, 1000, 5, 97, 12, 8, 10, 1000), 30, 8);
fn t31(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 9, 1000, 5, 97, 12, 8, 10, 1000), 31, 9);
fn t32(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 2147483647, 1000, 5, 97, 12, 8, 10, 1000), 32, 9);
fn t33(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 849, 5, 97, 12, 8, 10, 1000), 33, 10);
fn t34(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 1151, 5, 97, 12, 8, 10, 1000), 34, 10);
fn t35(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 2147483647, 5, 97, 12, 8, 10, 1000), 35, 10);
fn t36(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 1000, 0, 97, 12, 8, 10, 1000), 36, 11);
fn t37(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 1000, 33, 97, 12, 8, 10, 1000), 37, 11);
fn t38(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 10, 12, 8, 10, 1000), 38, 11);
fn t39(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 0, 12, 8, 10, 1000), 39, 11);
fn t40(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 11, 8, 10, 1000), 40, 12);
fn t41(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 3, 3, 8, 10, 1000, 5, 97, 12, 7, 10, 1000), 41, 13);
fn t42(s:ints) -> ints = rec_err(run_v(s, 3, 1500, 1, 3, 8, 10, 1000, 5, 97, 2, 0, 10, 1000), 42, 12);

fn run_p1(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))));
fn run_p2(s:ints) -> ints =
  t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s))))))))))))));
fn run_p3(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(s))))))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1397640531);

fn main(s:ints) -> ints =
  finalize(run_p3(run_p2(run_p1(zero_range(s, 7936, 50)))));
