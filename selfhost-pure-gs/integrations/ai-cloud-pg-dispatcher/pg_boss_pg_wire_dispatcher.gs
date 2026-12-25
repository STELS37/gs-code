// Unified Pure-GS Zero-Libc AI-Cloud PG v3 + pg-boss Dispatcher Harness (ABI v1)
// Reuses ../pg-wire-pure-gs/{pg_wire_proto,pg_wire_scram}.gs and std/{binary,sha256,hmac,pbkdf2,base64}.
// Zero heap, zero libc, zero .sh/.py/.mjs/.c, strictly fail-closed, deterministic.
// All `ints`-returning `let` bindings are strictly single-use (linear) under gs_driver_p3.elf.
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result

import std/binary
import std/sha256
import std/hmac
import std/pbkdf2
import std/base64
import "../pg-wire-pure-gs/pg_wire_proto.gs"
import "../pg-wire-pure-gs/pg_wire_scram.gs"

fn dw(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn d_err(s:ints, code:int, phase:int) -> ints =
  dw(dw(s, 4600, phase), 4601, code);

fn d_zero_step(s:ints, i:int, off:int) -> ints =
  ints_set(s, off + i, 0);

fn d_zero(s:ints, off:int, n:int) -> ints =
  n <= 0 ? s : iterate(d_zero_step, n, s, off);

fn d_inc(s:ints, off:int) -> ints =
  ints_set(s, off, ints_get(s, off, 0) + 1);

fn d_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  dw(dw(dw(s, 7938, tot), 7937, pas), 7939, nff);

fn d_mark(s:ints, slot:int, expected_tot:int) -> ints =
  let ok = (ints_get(s, 7938, 0) == expected_tot && ints_get(s, 7937, 0) == expected_tot) ? 1 : 0 in
  dw(s, slot, ok);

// ---- pg-boss primitives (pure-GS, zero heap, overflow-safe) ----

fn pgb_add_ok(a:int, b:int) -> int =
  (a >= 0 && b > 0 && a <= 2147483647 - b) ? 1 : 0;

fn pgb_tok_valid(lo:int, hi:int) -> int =
  ((lo | hi) != 0) ? 1 : 0;

fn pgb_tok_eq(la:int, ha:int, lb:int, hb:int) -> int =
  (pgb_tok_valid(la, ha) == 1 && (((la ^ lb) | (ha ^ hb)) == 0)) ? 1 : 0;

fn pgb_bo_step(cur:int, i:int, cap:int) -> int =
  (cur >= cap || cur > 1073741823 || cur > (cap / 2)) ? cap : (cur * 2);

fn pgb_backoff(base_s:int, max_s:int, attempt:int) -> int =
  (max_s <= 0) ? 0 :
  ((base_s <= 0) ? 0 :
  ((base_s >= max_s) ? max_s :
  ((attempt <= 0) ? base_s :
    iterate(pgb_bo_step, (attempt > 31) ? 31 : attempt, base_s, max_s))));

// ---- Static parameterized SQL template emitter (zero user-payload interpolation) ----
//   1: "BEGIN;" (6B, 0 params)
//   2: "SELECT id FROM pgboss.job WHERE name=$1 AND state=$2 FOR UPDATE SKIP LOCKED;" (76B, 2 params)
//   3: "UPDATE pgboss.job SET state='completed' WHERE id=$1 AND token=$2 AND state=$3;" (78B, 3 params)
//   4: "UPDATE pgboss.job SET state='retry',retry=$1,start_after=$2 WHERE id=$3 AND token=$4;" (85B, 4 params)
//   5: "UPDATE pgboss.job SET state='failed' WHERE id=$1 AND token=$2 AND retry>=$3;" (76B, 3 params)
//   6: "COMMIT;" (7B, 0 params)
//   7: "ROLLBACK;" (9B, 0 params)
//   8: "UPDATE pgboss.job SET started=$1,expire=$2 WHERE id=$3 AND token=$4;" (68B, 4 params)

fn sql_ok(s:ints, id:int, len:int, params:int) -> ints =
  dw(dw(dw(dw(s, 4601, 0), 4617, id), 4618, len), 4619, params);

fn sql_fail(s:ints) -> ints =
  dw(dw(dw(dw(s, 4601, 11), 4617, 0), 4618, 0), 4619, 0);

fn sql_emit_begin(s:ints, o:int) -> ints =
  dw(dw(dw(dw(dw(dw(s, o, 66), o+1, 69), o+2, 71), o+3, 73), o+4, 78), o+5, 59);

fn sql_emit_commit(s:ints, o:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(s, o, 67), o+1, 79), o+2, 77), o+3, 77), o+4, 73), o+5, 84), o+6, 59);

fn sql_emit_rollback(s:ints, o:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(s, o, 82), o+1, 79), o+2, 76), o+3, 76), o+4, 66), o+5, 65), o+6, 67), o+7, 75), o+8, 59);

fn sql_emit_upd_hdr(s:ints, o:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s,
    o, 85), o+1, 80), o+2, 68), o+3, 65), o+4, 84), o+5, 69), o+6, 32),
    o+7, 112), o+8, 103), o+9, 98), o+10, 111), o+11, 115), o+12, 115), o+13, 46),
    o+14, 106), o+15, 111), o+16, 98), o+17, 32),
    o+18, 83), o+19, 69), o+20, 84), o+21, 32);

fn sql_emit_fetch_p1(s:ints, o:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s,
    o, 83), o+1, 69), o+2, 76), o+3, 69), o+4, 67), o+5, 84), o+6, 32),
    o+7, 105), o+8, 100), o+9, 32),
    o+10, 70), o+11, 82), o+12, 79), o+13, 77), o+14, 32),
    o+15, 112), o+16, 103), o+17, 98), o+18, 111), o+19, 115), o+20, 115), o+21, 46),
    o+22, 106), o+23, 111), o+24, 98), o+25, 32),
    o+26, 87), o+27, 72), o+28, 69), o+29, 82), o+30, 69), o+31, 32),
    o+32, 110), o+33, 97), o+34, 109), o+35, 101), o+36, 61), o+37, 36), o+38, 49), o+39, 32);

fn sql_emit_fetch_p2(s:ints, o:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s,
    o, 65), o+1, 78), o+2, 68), o+3, 32),
    o+4, 115), o+5, 116), o+6, 97), o+7, 116), o+8, 101), o+9, 61), o+10, 36), o+11, 50), o+12, 32),
    o+13, 70), o+14, 79), o+15, 82), o+16, 32),
    o+17, 85), o+18, 80), o+19, 68), o+20, 65), o+21, 84), o+22, 69), o+23, 32),
    o+24, 83), o+25, 75), o+26, 73), o+27, 80), o+28, 32),
    o+29, 76), o+30, 79), o+31, 67), o+32, 75), o+33, 69), o+34, 68), o+35, 59);

fn sql_emit_where_id_tok(s:ints, o:int, p_id:int, p_tok:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s,
    o, 32), o+1, 87), o+2, 72), o+3, 69), o+4, 82), o+5, 69), o+6, 32),
    o+7, 105), o+8, 100), o+9, 61), o+10, 36), o+11, p_id), o+12, 32),
    o+13, 65), o+14, 78), o+15, 68), o+16, 32),
    o+17, 116), o+18, 111), o+19, 107), o+20, 101), o+21, 110), o+22, 61), o+23, 36), o+24, p_tok), o+25, 59);

fn sql_emit_complete(s:ints, o:int) -> ints =
  let s1 = sql_emit_upd_hdr(s, o) in
  let s2 = dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s1,
    o+22, 115), o+23, 116), o+24, 97), o+25, 116), o+26, 101), o+27, 61),
    o+28, 39), o+29, 99), o+30, 111), o+31, 109), o+32, 112), o+33, 108),
    o+34, 101), o+35, 116), o+36, 101), o+37, 100), o+38, 39) in
  let s3 = sql_emit_where_id_tok(s2, o+39, 49, 50) in
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s3,
    o+64, 32), o+65, 65), o+66, 78), o+67, 68), o+68, 32),
    o+69, 115), o+70, 116), o+71, 97), o+72, 116), o+73, 101), o+74, 61), o+75, 36), o+76, 51), o+77, 59);

fn sql_emit_fail_retry(s:ints, o:int) -> ints =
  let s1 = sql_emit_upd_hdr(s, o) in
  let s2 = dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s1,
    o+22, 115), o+23, 116), o+24, 97), o+25, 116), o+26, 101), o+27, 61),
    o+28, 39), o+29, 114), o+30, 101), o+31, 116), o+32, 114), o+33, 121), o+34, 39),
    o+35, 44), o+36, 114), o+37, 101), o+38, 116), o+39, 114), o+40, 121) in
  let s3 = dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s2,
    o+41, 61), o+42, 36), o+43, 49), o+44, 44),
    o+45, 115), o+46, 116), o+47, 97), o+48, 114), o+49, 116), o+50, 95),
    o+51, 97), o+52, 102), o+53, 116), o+54, 101), o+55, 114), o+56, 61), o+57, 36), o+58, 50) in
  sql_emit_where_id_tok(s3, o+59, 51, 52);

fn sql_emit_dead_letter(s:ints, o:int) -> ints =
  let s1 = sql_emit_upd_hdr(s, o) in
  let s2 = dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s1,
    o+22, 115), o+23, 116), o+24, 97), o+25, 116), o+26, 101), o+27, 61),
    o+28, 39), o+29, 102), o+30, 97), o+31, 105), o+32, 108), o+33, 101), o+34, 100), o+35, 39) in
  let s3 = sql_emit_where_id_tok(s2, o+36, 49, 50) in
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s3,
    o+61, 32), o+62, 65), o+63, 78), o+64, 68), o+65, 32),
    o+66, 114), o+67, 101), o+68, 116), o+69, 114), o+70, 121), o+71, 62), o+72, 61), o+73, 36), o+74, 51), o+75, 59);

fn sql_emit_heartbeat(s:ints, o:int) -> ints =
  let s1 = sql_emit_upd_hdr(s, o) in
  let s2 = dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s1,
    o+22, 115), o+23, 116), o+24, 97), o+25, 114), o+26, 116), o+27, 101), o+28, 100),
    o+29, 61), o+30, 36), o+31, 49), o+32, 44),
    o+33, 101), o+34, 120), o+35, 112), o+36, 105), o+37, 114), o+38, 101),
    o+39, 61), o+40, 36), o+41, 50) in
  sql_emit_where_id_tok(s2, o+42, 51, 52);

fn dsp_emit_sql(s:ints, id:int, out:int, max_len:int) -> ints =
  id == 1 ? (max_len < 6 ? sql_fail(s) : sql_ok(sql_emit_begin(s, out), 1, 6, 0)) :
  id == 2 ? (max_len < 76 ? sql_fail(s) : sql_ok(sql_emit_fetch_p2(sql_emit_fetch_p1(s, out), out + 40), 2, 76, 2)) :
  id == 3 ? (max_len < 78 ? sql_fail(s) : sql_ok(sql_emit_complete(s, out), 3, 78, 3)) :
  id == 4 ? (max_len < 85 ? sql_fail(s) : sql_ok(sql_emit_fail_retry(s, out), 4, 85, 4)) :
  id == 5 ? (max_len < 76 ? sql_fail(s) : sql_ok(sql_emit_dead_letter(s, out), 5, 76, 3)) :
  id == 6 ? (max_len < 7 ? sql_fail(s) : sql_ok(sql_emit_commit(s, out), 6, 7, 0)) :
  id == 7 ? (max_len < 9 ? sql_fail(s) : sql_ok(sql_emit_rollback(s, out), 7, 9, 0)) :
  id == 8 ? (max_len < 68 ? sql_fail(s) : sql_ok(sql_emit_heartbeat(s, out), 8, 68, 4)) :
  sql_fail(s);

// ---- Dispatcher core transitions (all `ints` args passed linearly!) ----

fn dsp_after_send(s:ints, next_phase:int) -> ints =
  ints_get(s, 7168, 0) != 1 ? d_err(s, 1, 99) :
  dw(d_inc(dw(s, 4601, 0), 4609), 4600, next_phase);

fn dsp_send_sql_after(s:ints, next_phase:int) -> ints =
  ints_get(s, 4601, 0) != 0 ? s :
  dsp_after_send(pg_encode_query(s, 6144, ints_get(s, 4618, 0), 5120, 512, 7168), next_phase);

fn dsp_startup(s:ints, user_len:int, db_len:int) -> ints =
  ints_get(s, 4600, 0) != 0 ? d_err(s, 3, 99) :
  dsp_after_send(pg_encode_startup(s, 4096, user_len, 4112, db_len, 5120, 512, 7168), 2);

fn dsp_on_auth_sasl_after(s:ints) -> ints =
  ints_get(s, 7168, 0) != 1 ? d_err(s, 2, 99) :
  dsp_after_send(pg_encode_sasl_initial(s, 4128, 13, 4400, ints_get(s, 7170, 0), 5120, 512, 7168), 3);

fn dsp_on_auth_sasl_p(p:ints, user_len:int, cnonce_len:int) -> ints =
  ints_get(p, 7168, 0) != 1 ? d_err(p, 1, 99) :
  ints_get(p, 7171, 0) != 10 ? d_err(p, 2, 99) :
  dsp_on_auth_sasl_after(pg_scram_build_client_first(d_inc(p, 4610), 4096, user_len, 4144, cnonce_len, 4400, 128, 7168));

fn dsp_on_auth_sasl(s:ints, rx_off:int, rx_len:int, user_len:int, cnonce_len:int) -> ints =
  dsp_on_auth_sasl_p(pg_parse_auth(s, rx_off, rx_len, 512, 7168), user_len, cnonce_len);

fn dsp_on_auth_cont_s2(s:ints) -> ints =
  ints_get(s, 7168, 0) != 1 ? d_err(s, 2, 99) :
  dsp_after_send(pg_encode_sasl_response(s, 4464, ints_get(s, 7170, 0), 5120, 512, 7168), 4);

fn dsp_on_auth_cont_s1(s:ints, sf_off:int, sf_len:int, pw_len:int, bare_off:int, bare_len:int) -> ints =
  ints_get(s, 7168, 0) != 1 ? d_err(s, 2, 99) :
  let salt_len = ints_get(s, 7170, 0) in
  let iters = ints_get(s, 7171, 0) in
  let rn_off = ints_get(s, 7172, 0) in
  let rn_len = ints_get(s, 7173, 0) in
  dsp_on_auth_cont_s2(
    pg_scram_compute_final(
      dw(dw(dw(dw(dw(dw(dw(dw(dw(s,
        7176, pw_len), 7177, salt_len), 7178, iters),
        7179, bare_off), 7180, bare_len),
        7181, sf_off), 7182, sf_len),
        7183, rn_off), 7184, rn_len),
      4464, 128, 7168));

fn dsp_on_auth_cont_p(p:ints, pw_len:int, cnonce_len:int, bare_off:int, bare_len:int) -> ints =
  ints_get(p, 7168, 0) != 1 ? d_err(p, 1, 99) :
  ints_get(p, 7171, 0) != 11 ? d_err(p, 2, 99) :
  let sf_off = ints_get(p, 7172, 0) in
  let sf_len = ints_get(p, 7173, 0) in
  dsp_on_auth_cont_s1(
    pg_scram_parse_server_first(d_inc(p, 4610), sf_off, sf_len, 4144, cnonce_len, 7168),
    sf_off, sf_len, pw_len, bare_off, bare_len);

fn dsp_on_auth_cont(s:ints, rx_off:int, rx_len:int, pw_len:int, cnonce_len:int, bare_off:int, bare_len:int) -> ints =
  dsp_on_auth_cont_p(pg_parse_auth(s, rx_off, rx_len, 512, 7168), pw_len, cnonce_len, bare_off, bare_len);

fn dsp_on_auth_final_after(s:ints) -> ints =
  ints_get(s, 7168, 0) != 1 ? d_err(dw(s, 4611, 0), 2, 99) :
  dw(dw(s, 4611, 1), 4601, 0);

fn dsp_on_auth_final_p(p:ints) -> ints =
  ints_get(p, 7168, 0) != 1 ? d_err(p, 1, 99) :
  ints_get(p, 7171, 0) != 12 ? d_err(p, 2, 99) :
  let sf_off = ints_get(p, 7172, 0) in
  let sf_len = ints_get(p, 7173, 0) in
  dsp_on_auth_final_after(pg_scram_verify_server_final(d_inc(p, 4610), sf_off, sf_len, 2752, 7168));

fn dsp_on_auth_final(s:ints, rx_off:int, rx_len:int) -> ints =
  dsp_on_auth_final_p(pg_parse_auth(s, rx_off, rx_len, 512, 7168));

fn dsp_on_ready_p(p:ints) -> ints =
  ints_get(p, 7168, 0) != 1 ? d_err(p, 1, 99) :
  let st = ints_get(p, 7171, 0) in
  let tx = st == 73 ? 0 : (st == 84 ? 1 : 2) in
  let next_ph = st == 73 ? 5 : (st == 84 ? 7 : 12) in
  dw(dw(dw(d_inc(p, 4610), 4602, tx), 4600, next_ph), 4601, 0);

fn dsp_on_ready(s:ints, rx_off:int, rx_len:int) -> ints =
  dsp_on_ready_p(pg_parse_ready_for_query(s, rx_off, rx_len, 512, 7168));

// ---- Transaction & job-worker loop primitives ----

fn dsp_tx_begin(s:ints) -> ints =
  ints_get(s, 4600, 0) != 5 ? d_err(s, 3, 99) :
  dsp_send_sql_after(dsp_emit_sql(s, 1, 6144, 512), 6);

fn dsp_tx_claim_job(s:ints, now:int, lease_dur:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 4700, 0) in
  let ca = ints_get(s, 4705, 0) in
  let sa = ints_get(s, 4710, 0) in
  (st != 1 && st != 2) ? dw(dw(s, 4601, 4), 4713, 4) :
  pgb_tok_valid(tok_lo, tok_hi) == 0 ? dw(dw(s, 4601, 5), 4713, 5) :
  now < ca ? dw(dw(s, 4601, 6), 4713, 6) :
  now < sa ? dw(dw(s, 4601, 4), 4713, 4) :
  pgb_add_ok(now, lease_dur) == 0 ? dw(dw(s, 4601, 7), 4713, 7) :
  dsp_send_sql_after(
    dsp_emit_sql(
      dw(dw(dw(dw(dw(dw(dw(dw(d_inc(s, 4603),
        4700, 3), 4703, tok_lo), 4704, tok_hi),
        4706, now), 4707, now + lease_dur),
        4613, now), 4621, ints_get(s, 4712, 0)), 4713, 0),
      2, 6144, 512),
    9);

fn dsp_job_heartbeat(s:ints, now:int, extend_s:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 4700, 0) in
  let lo = ints_get(s, 4703, 0) in
  let hi = ints_get(s, 4704, 0) in
  let started = ints_get(s, 4706, 0) in
  let exp = ints_get(s, 4707, 0) in
  st != 3 ? dw(s, 4601, 4) :
  pgb_tok_eq(lo, hi, tok_lo, tok_hi) == 0 ? dw(s, 4601, 5) :
  now < started ? dw(s, 4601, 6) :
  now >= exp ? dw(s, 4601, 4) :
  pgb_add_ok(now, extend_s) == 0 ? dw(s, 4601, 7) :
  dsp_emit_sql(dw(dw(dw(s, 4706, now), 4707, now + extend_s), 4613, now), 8, 6144, 512);

fn dsp_job_complete(s:ints, now:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 4700, 0) in
  let lo = ints_get(s, 4703, 0) in
  let hi = ints_get(s, 4704, 0) in
  let started = ints_get(s, 4706, 0) in
  let exp = ints_get(s, 4707, 0) in
  st != 3 ? dw(s, 4601, 4) :
  pgb_tok_eq(lo, hi, tok_lo, tok_hi) == 0 ? dw(s, 4601, 5) :
  now < started ? dw(s, 4601, 6) :
  now >= exp ? dw(s, 4601, 4) :
  dsp_send_sql_after(
    dsp_emit_sql(dw(dw(d_inc(s, 4604), 4700, 4), 4613, now), 3, 6144, 512),
    11);

fn dsp_job_fail_retry(s:ints, now:int, rc:int, base_s:int, max_s:int) -> ints =
  let bo = pgb_backoff(base_s, max_s, rc) in
  (bo > 0 && pgb_add_ok(now, bo) == 0) ? dw(s, 4601, 7) :
  dsp_send_sql_after(
    dsp_emit_sql(
      dw(dw(dw(dw(dw(dw(dw(dw(d_inc(s, 4605),
        4700, 2), 4701, rc + 1), 4703, 0), 4704, 0),
        4710, now + bo), 4620, bo), 4713, 10), 4613, now),
      4, 6144, 512),
    12);

fn dsp_job_fail_dl(s:ints, now:int) -> ints =
  dsp_send_sql_after(
    dsp_emit_sql(
      dw(dw(dw(dw(dw(dw(d_inc(s, 4606),
        4700, 7), 4703, 0), 4704, 0),
        4713, 8), 4601, 8), 4613, now),
      5, 6144, 512),
    11);

fn dsp_job_fail(s:ints, now:int, tok_lo:int, tok_hi:int) -> ints =
  let st = ints_get(s, 4700, 0) in
  let rc = ints_get(s, 4701, 0) in
  let rl = ints_get(s, 4702, 0) in
  let lo = ints_get(s, 4703, 0) in
  let hi = ints_get(s, 4704, 0) in
  let started = ints_get(s, 4706, 0) in
  let exp = ints_get(s, 4707, 0) in
  let base_s = ints_get(s, 4708, 0) in
  let max_s = ints_get(s, 4709, 0) in
  st != 3 ? dw(s, 4601, 4) :
  pgb_tok_eq(lo, hi, tok_lo, tok_hi) == 0 ? dw(s, 4601, 5) :
  now < started ? dw(s, 4601, 6) :
  now >= exp ? dw(s, 4601, 4) :
  rc < rl ? dsp_job_fail_retry(s, now, rc, base_s, max_s) :
  dsp_job_fail_dl(s, now);

fn dsp_tx_commit(s:ints) -> ints =
  ints_get(s, 4602, 0) != 1 ? d_err(s, 3, 99) :
  dsp_send_sql_after(dsp_emit_sql(d_inc(dw(s, 4602, 0), 4607), 6, 6144, 512), 5);

fn dsp_tx_rollback(s:ints) -> ints =
  dsp_send_sql_after(dsp_emit_sql(d_inc(dw(s, 4602, 0), 4608), 7, 6144, 512), 5);

fn dsp_shutdown(s:ints) -> ints =
  ints_get(s, 4600, 0) != 5 ? d_err(s, 3, 99) :
  dsp_after_send(pg_encode_terminate(dw(s, 4612, 1), 5120, 512, 7168), 14);

// ---- Partial packet framing accumulator (buf at s[6656..6911], cap=256) ----

fn dsp_partial_reset(s:ints) -> ints =
  dw(dw(dw(s, 4614, 0), 4615, 0), 4616, 0);

fn dsp_partial_after(s1:ints, avail:int, expect_tag:int) -> ints =
  let total = pg_validate_frame(s1, 6656, avail, 256, expect_tag) in
  total == -2 ? dw(dw(dw(s1, 4614, 1), 4616, avail), 4601, 9) :
  total < 0 ? dw(dw(s1, 4614, 0), 4601, 1) :
  dw(dw(dw(dw(s1, 4614, 0), 4615, total), 4616, avail), 4601, 0);

fn dsp_partial_feed(s:ints, src_off:int, chunk_len:int, expect_tag:int) -> ints =
  let cur = ints_get(s, 4616, 0) in
  (chunk_len < 0 || cur + chunk_len > 256) ? d_err(s, 1, 99) :
  dsp_partial_after(pg_copy_bytes(s, src_off, 6656 + cur, chunk_len), cur + chunk_len, expect_tag);

// ---- Self-test fixtures (all deterministic, zero external I/O) ----

fn g_seed_ident(s:ints) -> ints =
  dw(dw(dw(dw(dw(dw(
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(
  dw(dw(dw(dw(dw(dw(dw(dw(
  dw(dw(dw(dw(dw(dw(dw(dw(s,
    4096, 97), 4097, 105), 4098, 95), 4099, 99), 4100, 108), 4101, 111), 4102, 117), 4103, 100),
    4112, 97), 4113, 105), 4114, 95), 4115, 99), 4116, 108), 4117, 111), 4118, 117), 4119, 100),
    4128, 83), 4129, 67), 4130, 82), 4131, 65), 4132, 77), 4133, 45),
    4134, 83), 4135, 72), 4136, 65), 4137, 45), 4138, 50), 4139, 53), 4140, 54),
    4144, 99), 4145, 78), 4146, 111), 4147, 110), 4148, 99), 4149, 101),
    4150, 48), 4151, 49), 4152, 50), 4153, 51), 4154, 52), 4155, 53),
    4156, 54), 4157, 55), 4158, 56), 4159, 57),
    2048, 115), 2049, 101), 2050, 99), 2051, 114), 2052, 101), 2053, 116);

fn g_mk_auth_sasl(s:ints, o:int) -> ints =
  dw(pg_copy_bytes(pg_put_i32_be(pg_put_i32_be(pg_put_u8(s, o, 82), o+1, 22), o+5, 10), 4128, o+9, 13), o+22, 0);

fn g_mk_auth_cont_p1(s:ints, o:int, p:int) -> ints =
  pg_copy_bytes(
    dw(dw(pg_put_i32_be(pg_put_i32_be(pg_put_u8(s, o, 82), o+1, 53), o+5, 11), p, 114), p+1, 61),
    4144, p+2, 16);

fn g_mk_auth_cont_p2(s:ints, p:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s,
    p+18, 115), p+19, 114), p+20, 118), p+21, 49),
    p+22, 44), p+23, 115), p+24, 61),
    p+25, 99), p+26, 50), p+27, 70), p+28, 115);

fn g_mk_auth_cont_p3(s:ints, p:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s,
    p+29, 100), p+30, 68), p+31, 69), p+32, 121),
    p+33, 77), p+34, 122), p+35, 81), p+36, 49),
    p+37, 78), p+38, 106), p+39, 99), p+40, 52),
    p+41, 44), p+42, 105), p+43, 61), p+44, 50);

fn g_mk_auth_cont_exact(s:ints, o:int) -> ints =
  g_mk_auth_cont_p3(g_mk_auth_cont_p2(g_mk_auth_cont_p1(s, o, o + 9), o + 9), o + 9);

fn g_mk_auth_final_from_sig(s:ints, o:int) -> ints =
  let p = o + 9 in
  pg_b64_encode_at(
    dw(dw(pg_put_i32_be(pg_put_i32_be(pg_put_u8(s, o, 82), o+1, 54), o+5, 12), p, 118), p+1, 61),
    2752, 32, p+2, 44, 7250);

fn g_mk_rfq(s:ints, o:int, st_byte:int) -> ints =
  dw(pg_put_i32_be(pg_put_u8(s, o, 90), o+1, 5), o+5, st_byte);

fn g_mk_cmd_select1(s:ints, o:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(pg_put_i32_be(pg_put_u8(s, o, 67), o+1, 13),
    o+5, 83), o+6, 69), o+7, 76), o+8, 69), o+9, 67), o+10, 84), o+11, 32), o+12, 49), o+13, 0);

fn g_mk_err_40p01(s:ints, o:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(pg_put_i32_be(pg_put_u8(s, o, 69), o+1, 17),
    o+5, 67), o+6, 52), o+7, 48), o+8, 80), o+9, 48), o+10, 49), o+11, 0),
    o+12, 77), o+13, 100), o+14, 108), o+15, 107), o+16, 0), o+17, 0);

// ---- Group A: PG v3 Startup + SCRAM-SHA-256 Auth (1..6) ----

fn g_c1(s:ints) -> ints =
  d_rec(s, 1, (ints_get(s, 4600, 0) == 2 && ints_get(s, 4601, 0) == 0 && ints_get(s, 4609, 0) == 1 && pg_get_i32_be(s, 5124) == 196608) ? 1 : 0);

fn g_c2(s:ints) -> ints =
  let ok = (ints_get(s, 4600, 0) == 3 && ints_get(s, 4601, 0) == 0 && pg_get_u8(s, 5120) == 112) ? 1 : 0 in
  d_rec(dw(dw(s, 7200, 4403), 7201, 31), 2, ok);

fn g_c3(s:ints) -> ints =
  d_rec(s, 3, (ints_get(s, 4600, 0) == 4 && ints_get(s, 4601, 0) == 0 && pg_get_u8(s, 5120) == 112) ? 1 : 0);

fn g_c4(s:ints) -> ints =
  d_rec(s, 4, (ints_get(s, 4611, 0) == 1 && ints_get(s, 4601, 0) == 0) ? 1 : 0);

fn g_c5(s:ints) -> ints =
  d_rec(s, 5, (ints_get(s, 4600, 0) == 5 && ints_get(s, 4602, 0) == 0 && ints_get(s, 4601, 0) == 0) ? 1 : 0);

fn g_c6_res(s:ints) -> ints =
  let bad = (ints_get(s, 4600, 0) == 99 && ints_get(s, 4601, 0) == 2 && ints_get(s, 4611, 0) == 0) ? 1 : 0 in
  d_mark(d_rec(dw(dw(dw(s, 4600, 5), 4601, 0), 4611, 1), 6, bad), 7940, 6);

fn g_c6_run(t6:ints) -> ints =
  let orig = pg_get_u8(t6, 5644) in
  let flipped = orig == 65 ? 66 : 65 in
  g_c6_res(dsp_on_auth_final(dw(t6, 5644, flipped), 5632, 55));

fn g_group_a_s3(s2:ints) -> ints =
  let bare_off = ints_get(s2, 7200, 0) in
  let bare_len = ints_get(s2, 7201, 0) in
  let s3 = g_c3(dsp_on_auth_cont(g_mk_auth_cont_exact(s2, 5632), 5632, 54, 6, 16, bare_off, bare_len)) in
  let s4 = g_c4(dsp_on_auth_final(g_mk_auth_final_from_sig(s3, 5632), 5632, 55)) in
  let s5 = g_c5(dsp_on_ready(g_mk_rfq(s4, 5632, 73), 5632, 6)) in
  g_c6_run(g_mk_auth_final_from_sig(s5, 5632));

fn g_group_a(s:ints) -> ints =
  let s1 = g_c1(dsp_startup(g_seed_ident(d_zero(s, 4600, 60)), 8, 8)) in
  let s2 = g_c2(dsp_on_auth_sasl(g_mk_auth_sasl(s1, 5632), 5632, 23, 8, 16)) in
  g_group_a_s3(s2);

// ---- Group B: SQL Parameterized Contract Templates (7..11) ----

fn g_c7(s:ints) -> ints =
  d_rec(s, 7, (ints_get(s, 4601, 0) == 0 && ints_get(s, 4618, 0) == 6 && ints_get(s, 4619, 0) == 0 && pg_get_u8(s, 6144) == 66) ? 1 : 0);

fn g_c8(s:ints) -> ints =
  d_rec(s, 8, (ints_get(s, 4601, 0) == 0 && ints_get(s, 4618, 0) == 76 && ints_get(s, 4619, 0) == 2 &&
               pg_get_u8(s, 6208) == 83 && pg_get_u8(s, 6209) == 75 && pg_get_u8(s, 6210) == 73 && pg_get_u8(s, 6211) == 80) ? 1 : 0);

fn g_c9a(s:ints) -> ints =
  dw(s, 7210, (ints_get(s, 4601, 0) == 0 && ints_get(s, 4618, 0) == 78 && ints_get(s, 4619, 0) == 3) ? 1 : 0);
fn g_c9b(s:ints) -> ints =
  dw(s, 7211, (ints_get(s, 4601, 0) == 0 && ints_get(s, 4618, 0) == 85 && ints_get(s, 4619, 0) == 4) ? 1 : 0);
fn g_c9c(s:ints) -> ints =
  d_rec(s, 9, (ints_get(s, 7210, 0) & ints_get(s, 7211, 0) &
               ((ints_get(s, 4601, 0) == 0 && ints_get(s, 4618, 0) == 76 && ints_get(s, 4619, 0) == 3) ? 1 : 0)));

fn g_c10a(s:ints) -> ints =
  dw(s, 7212, (ints_get(s, 4601, 0) == 0 && ints_get(s, 4618, 0) == 7 && ints_get(s, 4619, 0) == 0) ? 1 : 0);
fn g_c10b(s:ints) -> ints =
  d_rec(s, 10, (ints_get(s, 7212, 0) &
                ((ints_get(s, 4601, 0) == 0 && ints_get(s, 4618, 0) == 9 && ints_get(s, 4619, 0) == 0) ? 1 : 0)));

fn g_c11a(s:ints) -> ints =
  dw(s, 7213, ints_get(s, 4601, 0) == 11 ? 1 : 0);
fn g_c11b(s:ints) -> ints =
  d_rec(dw(s, 4601, 0), 11, (ints_get(s, 7213, 0) & (ints_get(s, 4601, 0) == 11 ? 1 : 0)));

fn g_group_b(s:ints) -> ints =
  let r7   = g_c7(dsp_emit_sql(s, 1, 6144, 512)) in
  let r8   = g_c8(dsp_emit_sql(r7, 2, 6144, 512)) in
  let r9a  = g_c9a(dsp_emit_sql(r8, 3, 6144, 512)) in
  let r9b  = g_c9b(dsp_emit_sql(r9a, 4, 6144, 512)) in
  let r9c  = g_c9c(dsp_emit_sql(r9b, 5, 6144, 512)) in
  let r10a = g_c10a(dsp_emit_sql(r9c, 6, 6144, 512)) in
  let r10b = g_c10b(dsp_emit_sql(r10a, 7, 6144, 512)) in
  let r11a = g_c11a(dsp_emit_sql(r10b, 99, 6144, 512)) in
  g_c11b(dsp_emit_sql(r11a, 2, 6144, 4));

// ---- Group C: Happy-Path Transactional Job-Worker Loop (12..17) ----

fn g_seed_job(s:ints, id:int, retry_lim:int, created:int) -> ints =
  dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(dw(s,
    4700, 1), 4701, 0), 4702, retry_lim), 4703, 0), 4704, 0),
    4705, created), 4706, 0), 4707, 0),
    4708, 5), 4709, 60), 4710, created),
    4711, id), 4712, 9001 + id), 4713, 0);

fn g_c12(s:ints) -> ints =
  d_rec(s, 12, (ints_get(s, 4600, 0) == 7 && ints_get(s, 4602, 0) == 1 && ints_get(s, 4601, 0) == 0) ? 1 : 0);

fn g_c13(s:ints) -> ints =
  d_rec(s, 13, (ints_get(s, 4700, 0) == 3 && ints_get(s, 4603, 0) == 1 && ints_get(s, 4601, 0) == 0 && ints_get(s, 4617, 0) == 2) ? 1 : 0);

fn g_c14(s:ints) -> ints =
  d_rec(s, 14, (ints_get(s, 4700, 0) == 4 && ints_get(s, 4604, 0) == 1 && ints_get(s, 4601, 0) == 0 && ints_get(s, 4617, 0) == 3) ? 1 : 0);

fn g_c15(s:ints) -> ints =
  d_rec(s, 15, (ints_get(s, 4600, 0) == 5 && ints_get(s, 4602, 0) == 0 && ints_get(s, 4607, 0) == 1 && ints_get(s, 4601, 0) == 0) ? 1 : 0);

fn g_c16(s:ints) -> ints =
  d_rec(s, 16, (ints_get(s, 4700, 0) == 3 && ints_get(s, 4707, 0) == 1150 && ints_get(s, 4617, 0) == 8 && ints_get(s, 4601, 0) == 0) ? 1 : 0);

fn g_c17a(s:ints) -> ints =
  dw(s, 7220, (ints_get(s, 4601, 0) == 5 && ints_get(s, 4700, 0) == 3) ? 1 : 0);
fn g_c17b(s:ints) -> ints =
  d_mark(d_rec(dw(s, 4601, 0), 17, (ints_get(s, 7220, 0) & ((ints_get(s, 4601, 0) == 5 && ints_get(s, 4700, 0) == 1) ? 1 : 0))), 7941, 17);

fn g_group_c(s:ints) -> ints =
  let s12a = dsp_tx_begin(g_seed_job(s, 101, 2, 1000)) in
  let s12  = g_c12(dsp_on_ready(g_mk_rfq(s12a, 5632, 84), 5632, 6)) in
  let s13  = g_c13(dsp_tx_claim_job(s12, 1000, 120, 41408, 1)) in
  let s14  = g_c14(dsp_job_complete(s13, 1010, 41408, 1)) in
  let s15a = dsp_tx_commit(s14) in
  let s15  = g_c15(dsp_on_ready(g_mk_rfq(s15a, 5632, 73), 5632, 6)) in
  let s16a = dsp_tx_claim_job(g_seed_job(s15, 102, 2, 1000), 1000, 100, 41408, 2) in
  let s16  = g_c16(dsp_job_heartbeat(s16a, 1050, 100, 41408, 2)) in
  let s17a = g_c17a(dsp_job_complete(s16, 1060, 99999, 2)) in
  g_c17b(dsp_tx_claim_job(g_seed_job(s17a, 103, 2, 1000), 1000, 60, 0, 0));

// ---- Group D: Rollback, Idempotent Retry & Poison-Pill Dead-Letter (18..23) ----

fn g_c18(s:ints) -> ints =
  d_rec(s, 18, (ints_get(s, 4700, 0) == 2 && ints_get(s, 4701, 0) == 1 && ints_get(s, 4710, 0) == 2005 &&
                ints_get(s, 4605, 0) == 1 && ints_get(s, 4608, 0) == 1 && ints_get(s, 4602, 0) == 0 && ints_get(s, 4600, 0) == 5) ? 1 : 0);

fn g_c19a(s:ints) -> ints =
  dw(s, 7230, (ints_get(s, 4601, 0) == 4 && ints_get(s, 4700, 0) == 2) ? 1 : 0);
fn g_c19b(s:ints) -> ints =
  d_rec(s, 19, (ints_get(s, 7230, 0) & ((ints_get(s, 4700, 0) == 3 && ints_get(s, 4701, 0) == 1 && ints_get(s, 4621, 0) == 9201) ? 1 : 0)));

fn g_c20(s:ints) -> ints =
  let ok = (pgb_backoff(5, 60, 0) == 5 &&
            pgb_backoff(5, 60, 1) == 10 &&
            pgb_backoff(5, 60, 2) == 20 &&
            pgb_backoff(5, 60, 3) == 40 &&
            pgb_backoff(5, 60, 4) == 60 &&
            pgb_backoff(5, 60, 30) == 60 &&
            pgb_backoff(1000000000, 2000000000, 10) == 2000000000) ? 1 : 0 in
  d_rec(s, 20, ok);

fn g_c21(s:ints) -> ints =
  d_rec(s, 21, (ints_get(s, 4700, 0) == 2 && ints_get(s, 4701, 0) == 2 && ints_get(s, 4620, 0) == 10 && ints_get(s, 4710, 0) == 2016) ? 1 : 0);

fn g_c22_pre(s:ints) -> ints =
  dw(s, 7232, (ints_get(s, 4700, 0) == 7 && ints_get(s, 4617, 0) == 5) ? 1 : 0);

fn g_c22(s:ints) -> ints =
  d_rec(s, 22, (ints_get(s, 7232, 0) == 1 && ints_get(s, 4700, 0) == 7 && ints_get(s, 4606, 0) == 1 &&
                ints_get(s, 4617, 0) == 6 && ints_get(s, 4703, 0) == 0 && ints_get(s, 4704, 0) == 0 &&
                ints_get(s, 4600, 0) == 5) ? 1 : 0);

fn g_c23a(s:ints) -> ints =
  dw(s, 7231, ints_get(s, 4601, 0) == 4 ? 1 : 0);
fn g_c23b(s:ints) -> ints =
  d_mark(d_rec(dw(s, 4601, 0), 23, (ints_get(s, 7231, 0) & (ints_get(s, 4601, 0) == 4 ? 1 : 0))), 7942, 23);

fn g_group_d(s:ints) -> ints =
  let j0 = dsp_tx_claim_job(g_seed_job(s, 200, 2, 2000), 2000, 60, 41408, 10) in
  let j1 = dsp_job_fail(j0, 2000, 41408, 10) in
  let j2 = g_c18(dsp_on_ready(g_mk_rfq(dsp_tx_rollback(j1), 5632, 73), 5632, 6)) in
  let j3a = g_c19a(dsp_tx_claim_job(j2, 2004, 60, 41408, 11)) in
  let j3b = g_c19b(dsp_tx_claim_job(j3a, 2005, 60, 41408, 11)) in
  let j4  = g_c20(j3b) in
  let j5a = g_c21(dsp_job_fail(j4, 2006, 41408, 11)) in
  let j5b = dsp_tx_claim_job(j5a, 2016, 60, 41408, 12) in
  let j6a = g_c22_pre(dsp_job_fail(j5b, 2017, 41408, 12)) in
  let j6  = g_c22(dsp_on_ready(g_mk_rfq(dsp_tx_commit(dw(j6a, 4602, 1)), 5632, 73), 5632, 6)) in
  let j7a = g_c23a(dsp_job_complete(j6, 2020, 41408, 12)) in
  g_c23b(dsp_tx_claim_job(j7a, 2020, 60, 41408, 12));

// ---- Group E: Partial Framing, Malformed Frames, Deadlock Rollback & Shutdown (24..28) ----

fn g_c24a(s:ints) -> ints =
  dw(s, 7240, (ints_get(s, 4601, 0) == 9 && ints_get(s, 4614, 0) == 1) ? 1 : 0);
fn g_c24b(s:ints) -> ints =
  d_rec(s, 24, (ints_get(s, 7240, 0) & ((ints_get(s, 4601, 0) == 0 && ints_get(s, 4614, 0) == 0 && ints_get(s, 4615, 0) == 6 && pg_get_u8(s, 6661) == 73) ? 1 : 0)));

fn g_c25a(s:ints) -> ints =
  dw(s, 7241, (ints_get(s, 4601, 0) == 9 && ints_get(s, 4616, 0) == 5) ? 1 : 0);
fn g_c25b(s:ints) -> ints =
  dw(s, 7242, (ints_get(s, 4601, 0) == 9 && ints_get(s, 4616, 0) == 9) ? 1 : 0);

fn g_c25c_p(p:ints) -> ints =
  d_mark(d_rec(p, 25, (ints_get(p, 7241, 0) & ints_get(p, 7242, 0) &
                       ((ints_get(p, 7168, 0) == 1 && ints_get(p, 7171, 0) == 1) ? 1 : 0))), 7944, 25);

fn g_c25c(s:ints) -> ints =
  g_c25c_p(pg_parse_command_complete(s, 6656, 14, 256, 7168));

fn g_c26_sv(s:ints, slot:int) -> ints =
  dw(s, slot, ints_get(s, 7168, 0) == 0 ? 1 : 0);

fn g_c26(s:ints) -> ints =
  let f1 = g_c26_sv(pg_parse_ready_for_query(g_mk_rfq(s, 5632, 88), 5632, 6, 512, 7168), 7243) in
  let f2 = g_c26_sv(pg_parse_command_complete(pg_put_i32_be(pg_put_u8(f1, 5632, 67), 5633, 2), 5632, 10, 512, 7168), 7244) in
  let f3 = g_c26_sv(pg_parse_command_complete(pg_put_i32_be(pg_put_u8(f2, 5632, 67), 5633, 999), 5632, 10, 512, 7168), 7245) in
  let f4 = g_c26_sv(pg_parse_command_complete(dw(g_mk_cmd_select1(f3, 5632), 5645, 33), 5632, 14, 512, 7168), 7246) in
  let ok = (ints_get(f4, 7243, 0) & ints_get(f4, 7244, 0) & ints_get(f4, 7245, 0) & ints_get(f4, 7246, 0)) in
  d_mark(d_rec(f4, 26, ok), 7943, 26);

fn g_c27_rb(rb:ints, is_40p01:int) -> ints =
  d_rec(rb, 27, (is_40p01 == 1 && ints_get(rb, 4600, 0) == 5 && ints_get(rb, 4602, 0) == 0) ? 1 : 0);

fn g_c27_p(p:ints) -> ints =
  let is_40p01 = (ints_get(p, 7168, 0) == 1 &&
                  ints_get(p, 7173, 0) == 5 &&
                  pg_get_u8(p, ints_get(p, 7172, 0)) == 52 &&
                  pg_get_u8(p, ints_get(p, 7172, 0) + 1) == 48 &&
                  pg_get_u8(p, ints_get(p, 7172, 0) + 2) == 80 &&
                  pg_get_u8(p, ints_get(p, 7172, 0) + 3) == 48 &&
                  pg_get_u8(p, ints_get(p, 7172, 0) + 4) == 49) ? 1 : 0 in
  g_c27_rb(dsp_on_ready(g_mk_rfq(dsp_tx_rollback(dw(p, 4622, is_40p01)), 5632, 73), 5632, 6), is_40p01);

fn g_c27(s:ints) -> ints =
  g_c27_p(pg_parse_error_or_notice(g_mk_err_40p01(s, 5632), 5632, 18, 512, 69, 7168));

fn g_c28a(s:ints) -> ints =
  dw(s, 7247, (ints_get(s, 4600, 0) == 14 && ints_get(s, 4612, 0) == 1 &&
               pg_get_u8(s, 5120) == 88 && pg_get_i32_be(s, 5121) == 4) ? 1 : 0);

fn g_c28b(s:ints) -> ints =
  d_mark(d_rec(s, 28, (ints_get(s, 7247, 0) & ((ints_get(s, 4600, 0) == 99 && ints_get(s, 4601, 0) == 3) ? 1 : 0))), 7945, 28);

fn g_group_e(s:ints) -> ints =
  let p0 = g_mk_rfq(dsp_partial_reset(s), 5632, 73) in
  let p1 = g_c24a(dsp_partial_feed(p0, 5632, 3, 90)) in
  let p2 = g_c24b(dsp_partial_feed(p1, 5635, 3, 90)) in
  let q0 = g_mk_cmd_select1(dsp_partial_reset(p2), 5632) in
  let q1 = g_c25a(dsp_partial_feed(q0, 5632, 5, 67)) in
  let q2 = g_c25b(dsp_partial_feed(q1, 5637, 4, 67)) in
  let q3 = g_c25c(dsp_partial_feed(q2, 5641, 5, 67)) in
  let m1 = g_c26(q3) in
  let e1 = g_c27(m1) in
  let sh = g_c28a(dsp_shutdown(e1)) in
  g_c28b(dsp_tx_begin(sh));

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  let ok     = (passed == total && total == 28) ? 1 : 0 in
  dw(s, 7936, ok);

fn main(s:ints) -> ints =
  g_finish(
    g_group_e(
      g_group_d(
        g_group_c(
          g_group_b(
            g_group_a(
              dw(dw(dw(dw(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0)))))));
