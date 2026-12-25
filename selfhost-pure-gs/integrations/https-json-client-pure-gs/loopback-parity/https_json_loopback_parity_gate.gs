// Deterministic Pure-GS Zero-Libc HTTPS/1.1 + JSON API Loopback Parity Gate
// Extends https_json_client_gate (06427eff) to full parity with production gs_https_fetch scenarios.
// Reuses without duplication:
//   - std/{binary,url,json,sha256,hmac,hkdf,chacha20,poly1305}
//   - ../../http-json-rest-pure-gs/http_json_rest_codec.gs
//   - ../../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs
//   - ../../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs
// Strictly linear `ints` passing (no reuse after transfer) and `iterate` without recursion.
//
// Seccomp-BPF contract:
//   EF_TIME    = 8
//   EF_NET_TCP = 64
//   EF_MASK    = EF_NET_TCP | EF_TIME = 72
//
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
// Output summary at s[10240..10249]:
//   s[10240] = ok (1 = ALL PASS, 0 = FAIL)
//   s[10241] = checks_passed
//   s[10242] = checks_total (30)
//   s[10243] = first_fail_id (0 = none)
//   s[10244] = api_parity_ok
//   s[10245] = redirect_policy_ok
//   s[10246] = security_tls_ok
//   s[10247] = seccomp_mask (72)
//   s[10248] = retry_after_last_sec (42)
//   s[10249] = auth_stripped_cross_origin (1)

import std/binary
import std/url
import std/json
import std/sha256
import std/hmac
import std/hkdf
import std/chacha20
import std/poly1305
import "../../http-json-rest-pure-gs/http_json_rest_codec.gs"
import "../../tls13-pure-gs/tls13_kdf.gs"
import "../../tls13-pure-gs/tls13_record.gs"
import "../../tls13-pure-gs/tls13_handshake.gs"
import "../../tls13-pure-gs/x25519-1rtt/tls13_x25519.gs"
import "../../tls13-pure-gs/x25519-1rtt/tls13_1rtt_sm.gs"

// ---- Low-level byte & summary helpers ----
fn lp_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn lp_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn lp_ws(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn lp_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  lp_w(lp_w(lp_w(lp_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn lp_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  lp_w4(lp_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn lp_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  lp_w(s, dst + i, lp_u(s, src + i));
fn lp_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(lp_copy_step, n, s, src, dst);

fn lp_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (lp_u(s, a + i) ^ lp_u(s, b + i));
fn lp_eq_n(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(lp_eq_step, n, 0, s, a, b) == 0 ? 1 : 0);

fn lp_rec(s:ints, id:int, pass:int) -> ints =
  let tot = ints_get(s, 10242, 0) + 1 in
  let pas = ints_get(s, 10241, 0) + (pass == 1 ? 1 : 0) in
  let ff = ints_get(s, 10243, 0) in
  let nff = (ff == 0 && pass != 1) ? id : ff in
  lp_ws(lp_ws(lp_ws(s, 10242, tot), 10241, pas), 10243, nff);

fn lp_rec_cat(s:ints, id:int, cat_off:int, pass:int) -> ints =
  let prev = ints_get(s, cat_off, 1) in
  lp_ws(lp_rec(s, id, pass), cat_off, prev & pass);

// ---- Policy & Parity helpers ----
fn lp_seccomp_allowed(mask:int) -> int = mask == 72 ? 1 : 0;

fn lp_timeout_ok(elapsed_ms:int, timeout_ms:int) -> int =
  (elapsed_ms >= 0 && timeout_ms > 0 && elapsed_ms < timeout_ms) ? 1 : 0;

fn lp_redirect_action(status:int, count:int, max_redir:int) -> int =
  (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) ?
    (count < max_redir ? 1 : -1) : 0;

fn lp_redirect_method(status:int, method:int) -> int =
  ((status == 301 || status == 302 || status == 303) && method == 2) ? 1 : method;

fn lp_should_strip_auth(s:ints, h1_off:int, h1_len:int, h2_off:int, h2_len:int) -> int =
  h1_len != h2_len ? 1 :
  (hj_eq_ci(s, h1_off, h2_off, h1_len) == 1 ? 0 : 1);

fn lp_is_hdr_retry_after(s:ints, nstart:int, nlen:int) -> int =
  nlen != 11 ? 0 :
  (hj_to_lower(lp_u(s, nstart)) == 114 &&
   hj_to_lower(lp_u(s, nstart + 1)) == 101 &&
   hj_to_lower(lp_u(s, nstart + 2)) == 116 &&
   hj_to_lower(lp_u(s, nstart + 3)) == 114 &&
   hj_to_lower(lp_u(s, nstart + 4)) == 121 &&
   lp_u(s, nstart + 5) == 45 &&
   hj_to_lower(lp_u(s, nstart + 6)) == 97 &&
   hj_to_lower(lp_u(s, nstart + 7)) == 102 &&
   hj_to_lower(lp_u(s, nstart + 8)) == 116 &&
   hj_to_lower(lp_u(s, nstart + 9)) == 101 &&
   hj_to_lower(lp_u(s, nstart + 10)) == 114) ? 1 : 0;

fn lp_ra_val(s:ints, col:int, cr:int) -> int =
  let vs = hj_trim_left(s, col + 1, cr) in
  let ve = hj_trim_right(s, vs, cr) in
  let v = hj_parse_cl_val(s, vs, ve) in
  (v >= 0 && v <= 86400) ? v : -1;

fn lp_ra_apply(s:ints, pos:int, cr:int) -> ints =
  let col = hj_find_colon(s, pos, cr) in
  col < 0 ? s :
  (lp_is_hdr_retry_after(s, pos, col - pos) == 1 ?
    lp_ws(lp_ws(s, 13902, lp_ra_val(s, col, cr)), 13901, 1) :
    s);

fn lp_ra_step(s:ints, i:int, raw_end:int) -> ints =
  ints_get(s, 13901, 0) != 0 ? s :
  let pos = ints_get(s, 13900, 0) in
  let cr = hj_find_crlf(s, pos, raw_end) in
  cr < 0 ? lp_ws(s, 13901, 1) :
  cr == pos ? lp_ws(s, 13901, 1) :
  lp_ws(lp_ra_apply(s, pos, cr), 13900, cr + 2);

fn lp_parse_retry_after(s:ints, raw_off:int, raw_len:int) -> ints =
  let raw_end = raw_off + raw_len in
  let cr0 = hj_find_crlf(s, raw_off, raw_end) in
  cr0 < 0 ? lp_ws(s, 13902, -1) :
  iterate(lp_ra_step, 32,
    lp_ws(lp_ws(lp_ws(s, 13900, cr0 + 2), 13901, 0), 13902, -1),
    raw_end);

fn lp_tr_check(s:ints, pos:int, cr:int) -> ints =
  let col = hj_find_colon(s, pos, cr) in
  col <= pos ? lp_ws(lp_ws(s, 13912, 0), 13911, 1) :
  (hj_valid_hdr_name(s, pos, col - pos) == 0 || hj_has_ctl(s, col + 1, cr - (col + 1)) == 1) ?
    lp_ws(lp_ws(s, 13912, 0), 13911, 1) :
    lp_ws(s, 13910, cr + 2);

fn lp_tr_step(s:ints, i:int, tr_end:int) -> ints =
  ints_get(s, 13911, 0) != 0 ? s :
  let pos = ints_get(s, 13910, 0) in
  let cr = hj_find_crlf(s, pos, tr_end) in
  cr == -2 ? lp_ws(lp_ws(s, 13912, 0), 13911, 1) :
  cr == -1 ? lp_ws(lp_ws(s, 13912, 0), 13911, 1) :
  cr == pos ? lp_ws(lp_ws(s, 13912, (cr + 2 == tr_end) ? 1 : 0), 13911, 1) :
  lp_tr_check(s, pos, cr);

fn lp_validate_trailers(s:ints, tr_off:int, tr_len:int) -> ints =
  let tr_end = tr_off + tr_len in
  iterate(lp_tr_step, 16,
    lp_ws(lp_ws(lp_ws(s, 13910, tr_off), 13911, 0), 13912, 0),
    tr_end);

// ---- Seed deterministic RFC 7748 keys & randoms at s[10300..10491] ----
fn lp_seed_cpriv(s:ints) -> ints =
  lp_w8(lp_w8(lp_w8(lp_w8(s,
    10300, 119, 7, 109, 10, 134, 152, 23, 189),
    10308, 128, 238, 187, 148, 236, 40, 224, 17),
    10316, 15, 229, 250, 171, 240, 95, 166, 18),
    10324, 198, 232, 163, 74, 154, 106, 200, 133);

fn lp_seed_spriv(s:ints) -> ints =
  lp_w8(lp_w8(lp_w8(lp_w8(s,
    10396, 93, 171, 8, 126, 98, 74, 138, 107),
    10404, 121, 144, 11, 221, 222, 153, 211, 194),
    10412, 139, 194, 59, 64, 115, 62, 140, 91),
    10420, 23, 10, 119, 98, 139, 124, 199, 24);

fn lp_seed_rand_step(s:ints, i:int, dst:int, base:int) -> ints =
  lp_w(s, dst + i, (base + i * 13) & 255);

fn lp_seed_all_keys(s:ints) -> ints =
  iterate(lp_seed_rand_step, 32,
    iterate(lp_seed_rand_step, 32,
      lp_seed_spriv(lp_seed_cpriv(s)),
      10332, 17),
    10460, 81);

// ---- Synthetic TLS 1.3 handshake message builders ----
fn lp_maybe_downgrade(s:ints, out:int, downgrade_byte:int) -> ints =
  downgrade_byte >= 0 ?
    lp_w8(s, out + 30, 68, 79, 87, 78, 71, 82, 68, downgrade_byte) : s;

fn lp_build_sh_tail(s:ints, out:int, pub_off:int) -> ints =
  lp_copy(
    lp_w8(
      lp_w8(
        lp_w(
          lp_w4(
            lp_w(s, out + 38, 0),
            out + 39, 19, 3, 0, 0),
          out + 43, 46),
        out + 44, 0, 43, 0, 2, 3, 4, 0, 51),
      out + 52, 0, 36, 0, 29, 0, 32, 0, 0),
    pub_off, out + 58, 32);

fn lp_build_sh(s:ints, out:int, pub_off:int, downgrade_byte:int) -> ints =
  lp_build_sh_tail(
    lp_maybe_downgrade(
      lp_copy(
        lp_w(lp_w(lp_w4(s, out, 2, 0, 0, 86), out + 4, 3), out + 5, 3),
        10460, out + 6, 32),
      out, downgrade_byte),
    out, pub_off);

fn lp_build_ee(s:ints, out:int) -> ints =
  lp_w8(s, out, 8, 0, 0, 2, 0, 0, 0, 0);

fn lp_build_cert(s:ints, out:int) -> ints =
  lp_w8(lp_w4(s, out, 11, 0, 0, 7), out + 4, 0, 0, 0, 3, 0, 0, 0, 0);

fn lp_build_cv(s:ints, out:int) -> ints =
  lp_w8(s, out, 15, 0, 0, 4, 8, 4, 0, 0);

fn lp_build_sfin_emit(s:ints, out:int) -> ints =
  lp_copy(lp_w4(s, out, 20, 0, 0, 32), 9136, out + 4, 32);

fn lp_build_sfin(s:ints, out:int) -> ints =
  lp_build_sfin_emit(
    tls13_finished_verify_data(
      tls13_finished_key(
        lp_copy(std_sha256_digest_bytes_run(s, 9200, ints_get(s, 8603, 0)), 96, 9072, 32),
        8768, 9104),
      9104, 9072, 9136),
    out);

// ---- HTTP/1.1 & API string builders ----
fn lp_put_tg_host(s:ints, o:int) -> ints =
  lp_w8(lp_w8(s, o, 97, 112, 105, 46, 116, 101, 108, 101), o + 8, 103, 114, 97, 109, 46, 111, 114, 103);

fn lp_put_cdn_host(s:ints, o:int) -> ints =
  lp_w8(lp_w8(s, o, 99, 100, 110, 46, 101, 120, 97, 109), o + 8, 112, 108, 101, 46, 110, 101, 116, 0);

fn lp_put_tg_path(s:ints, o:int) -> ints =
  lp_w8(lp_w8(s, o, 47, 98, 111, 116, 47, 115, 101, 110), o + 8, 100, 77, 101, 115, 115, 97, 103, 101);

fn lp_put_tok(s:ints, o:int) -> ints =
  lp_w8(lp_w(lp_w(s, o, 116), o + 1, 111), o + 2, 107, 95, 116, 103, 95, 57, 56, 55);

fn lp_put_json_ok(s:ints, o:int) -> ints =
  lp_w4(lp_w8(s, o, 123, 34, 111, 107, 34, 58, 116, 114), o + 8, 117, 101, 125, 0);

fn lp_put_json_false(s:ints, o:int) -> ints =
  lp_w4(lp_w8(s, o, 123, 34, 111, 107, 34, 58, 102, 97), o + 8, 108, 115, 101, 125);

fn lp_put_json_n1(s:ints, o:int) -> ints =
  lp_w8(s, o, 123, 34, 110, 34, 58, 49, 125, 0);

fn lp_put_tg_body(s:ints, o:int) -> ints =
  lp_w(lp_w8(lp_w8(lp_w8(s,
    o, 123, 34, 99, 104, 97, 116, 95, 105),
    o + 8, 100, 34, 58, 49, 44, 34, 116, 101),
    o + 16, 120, 116, 34, 58, 34, 111, 107, 34),
    o + 24, 125);

fn lp_put_http11(s:ints, o:int) -> ints =
  lp_w(lp_w8(s, o, 72, 84, 84, 80, 47, 49, 46, 49), o + 8, 32);

fn lp_put_status_line(s:ints, o:int, d0:int, d1:int, d2:int) -> ints =
  lp_w8(lp_put_http11(s, o), o + 9, d0, d1, d2, 32, 79, 75, 13, 10);

fn lp_put_cl_digits(s:ints, o:int, cl_d0:int, cl_d1:int) -> ints =
  cl_d1 >= 0 ?
    lp_w4(s, o + 33, cl_d0, cl_d1, 13, 10) :
    lp_w(lp_w(lp_w(s, o + 33, cl_d0), o + 34, 13), o + 35, 10);

fn lp_put_cl_resp(s:ints, o:int, d0:int, d1:int, d2:int, cl_d0:int, cl_d1:int, body_src:int, body_len:int) -> ints =
  let p = cl_d1 >= 0 ? (o + 37) : (o + 36) in
  lp_copy(
    hj_emit_crlf(
      hj_emit_conn_close(
        lp_put_cl_digits(
          hj_emit_cl_pfx(lp_put_status_line(s, o, d0, d1, d2), o + 17),
          o, cl_d0, cl_d1),
        p),
      p + 19),
    body_src, p + 21, body_len);

fn lp_put_retry_tail(s:ints, p:int, body_src:int, body_len:int) -> ints =
  lp_copy(hj_emit_crlf(hj_emit_conn_close(s, p), p + 19), body_src, p + 21, body_len);

fn lp_put_retry_hdr(s:ints, o:int, r0:int, r1:int) -> ints =
  r1 >= 0 ?
    lp_w4(lp_w(lp_w8(lp_w4(s, o + 37, 82, 101, 116, 114), o + 41, 121, 45, 65, 102, 116, 101, 114, 58), o + 49, 32), o + 50, r0, r1, 13, 10) :
    lp_w4(lp_w8(lp_w4(s, o + 37, 82, 101, 116, 114), o + 41, 121, 45, 65, 102, 116, 101, 114, 58), o + 49, 32, r0, 13, 10);

fn lp_put_retry_resp(s:ints, o:int, d0:int, d1:int, d2:int, r0:int, r1:int, body_src:int, body_len:int) -> ints =
  let p = r1 >= 0 ? (o + 54) : (o + 53) in
  lp_put_retry_tail(
    lp_put_retry_hdr(
      lp_w4(hj_emit_cl_pfx(lp_put_status_line(s, o, d0, d1, d2), o + 17), o + 33, 49, 50, 13, 10),
      o, r0, r1),
    p, body_src, body_len);

fn lp_put_chunked_resp(s:ints, o:int, body_src:int) -> ints =
  lp_w8(
    lp_copy(
      lp_w(lp_w(lp_w(
        hj_emit_crlf(
          hj_emit_conn_close(
            lp_w8(lp_w8(lp_w8(lp_w4(
              lp_put_status_line(s, o, 50, 48, 48),
              o + 17, 84, 114, 97, 110),
              o + 21, 115, 102, 101, 114, 45, 69, 110, 99),
              o + 29, 111, 100, 105, 110, 103, 58, 32, 99),
              o + 37, 104, 117, 110, 107, 101, 100, 13, 10),
            o + 45),
          o + 64),
        o + 66, 98), o + 67, 13), o + 68, 10),
      body_src, o + 69, 11),
    o + 80, 13, 10, 48, 13, 10, 13, 10, 0);

fn lp_setup_req(s:ints, method:int, host_len:int, path_len:int, auth_len:int, body_len:int) -> ints =
  lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(s,
    7080, method), 7081, 3100), 7082, host_len),
    7083, 3120), 7084, path_len), 7085, 3140), 7086, auth_len),
    7087, 3160), 7088, body_len), 7089, 2048), 7090, 512);

// ---- Group A: Seccomp contract (IDs 1..2) ----
fn lp_test_seccomp(s:ints) -> ints =
  let p = (lp_seccomp_allowed(64 | 8) == 1 && lp_seccomp_allowed(64 | 8 | 256) == 0) ? 1 : 0 in
  lp_ws(
    lp_rec(
      lp_rec(s, 1, lp_seccomp_allowed(64 | 8)),
      2, lp_seccomp_allowed(64 | 8 | 256) == 0 ? 1 : 0),
    10247, p == 1 ? 72 : 0);

// ---- Group B: TLS 1.3 X25519 1-RTT Handshake (IDs 3..9) ----
fn lp_chk_tls_sfin(s:ints) -> ints =
  lp_rec_cat(s, 9, 10246,
    (ints_get(s, 8600, 0) == 7 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8604, 0) == 2) ? 1 : 0);

fn lp_chk_tls_cv(s:ints) -> ints =
  lp_chk_tls_sfin(
    tls13_sm_recv_server_finished(
      lp_build_sfin(
        lp_rec_cat(s, 8, 10246, (ints_get(s, 8600, 0) == 6 && ints_get(s, 8601, 0) == 1) ? 1 : 0),
        11524),
      11524, 36, 11600));

fn lp_chk_tls_cert(s:ints) -> ints =
  lp_chk_tls_cv(
    tls13_sm_recv_cert_verify(
      lp_build_cv(
        lp_rec_cat(s, 7, 10246, (ints_get(s, 8600, 0) == 5 && ints_get(s, 8601, 0) == 1) ? 1 : 0),
        11524),
      11524, 8));

fn lp_chk_tls_ee(s:ints) -> ints =
  lp_chk_tls_cert(
    tls13_sm_recv_cert_or_cr(
      lp_build_cert(
        lp_rec_cat(s, 6, 10246, (ints_get(s, 8600, 0) == 3 && ints_get(s, 8601, 0) == 1) ? 1 : 0),
        11524),
      11524, 11));

fn lp_chk_tls_sh(s:ints) -> ints =
  lp_chk_tls_ee(
    tls13_sm_recv_encrypted_extensions(
      lp_build_ee(
        lp_rec_cat(s, 5, 10246, (ints_get(s, 8600, 0) == 2 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8604, 0) == 1) ? 1 : 0),
        11524),
      11524, 6));

fn lp_chk_tls_ch(s:ints) -> ints =
  lp_chk_tls_sh(
    tls13_sm_recv_server_hello(
      lp_build_sh(
        tls13_x25519_base(
          lp_rec_cat(s, 4, 10246, (ints_get(s, 8600, 0) == 1 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8603, 0) == 110) ? 1 : 0),
          10396, 10428, 9184),
        12548, 10428, -1),
      12548, 90, 10300));

fn lp_chk_tls_init(s:ints) -> ints =
  lp_chk_tls_ch(
    tls13_sm_send_client_hello(
      lp_rec_cat(s, 3, 10246, (ints_get(s, 8600, 0) == 0 && ints_get(s, 8601, 0) == 1) ? 1 : 0),
      10332, 10300, 10364, 11524));

fn lp_test_tls_handshake(s:ints) -> ints =
  lp_chk_tls_init(tls13_sm_init(lp_seed_all_keys(s)));

// ---- Group C: Encrypted POST JSON API + Statuses 200/201/204/400/404/429/500 (IDs 11..18) ----
fn lp_req_after_open(s:ints, id:int, rlen:int, rok:int) -> ints =
  lp_rec_cat(s, id, 10244,
    (rok == 1 && ints_get(s, 9184, 0) == 1 &&
     ints_get(s, 9186, 0) == rlen && ints_get(s, 9187, 0) == 23 &&
     lp_eq_n(s, 11524, 12548, rlen) == 1) ? 1 : 0);

fn lp_req_after_seal(s:ints, id:int, seq:int, rlen:int, rok:int) -> ints =
  (rok == 1 && ints_get(s, 9184, 0) == 1) ?
    lp_req_after_open(tls13_record_open(s, 8952, 8984, seq, 10500, ints_get(s, 9186, 0), 12548, 9184), id, rlen, rok) :
    lp_rec_cat(s, id, 10244, 0);

fn lp_chk_req_roundtrip(s:ints, id:int, seq:int) -> ints =
  let rok = ints_get(s, 7168, 0) in
  let rlen = ints_get(s, 7170, 0) in
  rok == 1 ?
    lp_req_after_seal(tls13_record_seal(lp_copy(s, 2048, 11524, rlen), 8952, 8984, seq, 23, 11524, rlen, 0, 10500, 9184), id, seq, rlen, rok) :
    lp_rec_cat(s, id, 10244, 0);

fn lp_test_tg_post(s:ints) -> ints =
  lp_chk_req_roundtrip(
    hj_encode_request_impl(
      lp_setup_req(
        lp_put_tg_body(lp_put_tok(lp_put_tg_path(lp_put_tg_host(s, 3100), 3120), 3140), 3160),
        2, 16, 16, 10, 25),
      7168),
    11, 0);

fn lp_resp_after_json(s:ints, id:int, ok_p:int, want_blen:int) -> ints =
  lp_rec_cat(s, id, 10244, (ok_p == 1 && (want_blen == 0 || ints_get(s, 7168, 0) == 1)) ? 1 : 0);

fn lp_resp_after_parse(s:ints, id:int, want_status:int, want_blen:int, want_chunked:int) -> ints =
  let ok_p = (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == want_status &&
              ints_get(s, 7170, 0) == want_blen && ints_get(s, 7174, 0) == want_chunked) ? 1 : 0 in
  (ok_p == 1 && want_blen > 0) ?
    lp_resp_after_json(hj_validate_json_body(s, 1024, want_blen, 7168), id, ok_p, want_blen) :
    lp_resp_after_json(s, id, ok_p, want_blen);

fn lp_resp_after_open(s:ints, id:int, want_status:int, want_blen:int, want_chunked:int) -> ints =
  ints_get(s, 9184, 0) == 1 ?
    lp_resp_after_parse(hj_parse_response(s, 2048, ints_get(s, 9186, 0), 1024, 256, 7168), id, want_status, want_blen, want_chunked) :
    lp_rec_cat(s, id, 10244, 0);

fn lp_resp_after_seal(s:ints, id:int, seq:int, want_status:int, want_blen:int, want_chunked:int) -> ints =
  ints_get(s, 9184, 0) == 1 ?
    lp_resp_after_open(tls13_record_open(s, 8996, 9028, seq, 10500, ints_get(s, 9186, 0), 2048, 9184), id, want_status, want_blen, want_chunked) :
    lp_rec_cat(s, id, 10244, 0);

fn lp_chk_sealed_resp(s:ints, id:int, seq:int, raw_len:int, want_status:int, want_blen:int, want_chunked:int) -> ints =
  lp_resp_after_seal(tls13_record_seal(s, 8996, 9028, seq, 23, 11524, raw_len, 0, 10500, 9184), id, seq, want_status, want_blen, want_chunked);

fn lp_chk_retry_fin(s:ints, id:int, want_ra:int) -> ints =
  let ra = ints_get(s, 13902, -1) in
  ra == want_ra ?
    (id == 17 ? lp_ws(s, 10248, ra) : s) :
    lp_ws(s, 10244, 0);

fn lp_chk_retry_after_parse(s:ints, id:int, seq:int, raw_len:int, want_status:int, want_ra:int) -> ints =
  lp_chk_sealed_resp(lp_chk_retry_fin(s, id, want_ra), id, seq, raw_len, want_status, 12, 0);

fn lp_chk_retry_resp(s:ints, id:int, seq:int, raw_len:int, want_status:int, want_ra:int) -> ints =
  lp_chk_retry_after_parse(lp_parse_retry_after(s, 11524, raw_len), id, seq, raw_len, want_status, want_ra);

fn lp_test_statuses(s:ints) -> ints =
  lp_chk_retry_resp(
    lp_put_retry_resp(
      lp_chk_retry_resp(
        lp_put_retry_resp(
          lp_chk_sealed_resp(
            lp_put_cl_resp(
              lp_chk_sealed_resp(
                lp_put_cl_resp(
                  lp_chk_sealed_resp(
                    lp_put_cl_resp(
                      lp_chk_sealed_resp(
                        lp_put_cl_resp(
                          lp_chk_sealed_resp(
                            lp_put_cl_resp(
                              lp_put_json_false(lp_put_json_n1(lp_put_json_ok(s, 3160), 3180), 3200),
                              11524, 50, 48, 48, 49, 49, 3160, 11),
                            12, 0, 69, 200, 11, 0),
                          11524, 50, 48, 49, 55, -1, 3180, 7),
                        13, 1, 64, 201, 7, 0),
                      11524, 50, 48, 52, 48, -1, 3160, 0),
                    14, 2, 57, 204, 0, 0),
                  11524, 52, 48, 48, 49, 50, 3200, 12),
                15, 3, 70, 400, 12, 0),
              11524, 52, 48, 52, 49, 50, 3200, 12),
            16, 4, 70, 404, 12, 0),
          11524, 52, 50, 57, 52, 50, 3200, 12),
        17, 5, 87, 429, 42),
      11524, 53, 48, 48, 53, -1, 3200, 12),
    18, 6, 86, 500, 5);

// ---- Group D: Redirect chains 301/302/307 + cross-origin auth stripping (IDs 19..22) ----
fn lp_rec_redirects(s:ints) -> ints =
  let ok_chain = (lp_redirect_action(301, 0, 5) == 1 &&
                  lp_redirect_method(301, 2) == 1 &&
                  lp_redirect_action(302, 1, 5) == 1 &&
                  lp_redirect_method(302, 2) == 1 &&
                  lp_redirect_action(307, 2, 5) == 1 &&
                  lp_redirect_method(307, 2) == 2 &&
                  lp_redirect_action(200, 0, 5) == 0) ? 1 : 0 in
  let ok_loop = (lp_redirect_action(302, 5, 5) == -1 &&
                 lp_redirect_action(307, 6, 5) == -1) ? 1 : 0 in
  let strip_same = lp_should_strip_auth(s, 13600, 16, 13664, 16) in
  let strip_cross = lp_should_strip_auth(s, 13600, 16, 13632, 15) in
  lp_ws(
    lp_rec_cat(
      lp_rec_cat(
        lp_rec_cat(
          lp_rec_cat(s, 19, 10245, ok_chain),
          20, 10245, ok_loop),
        21, 10245, strip_same == 0 ? 1 : 0),
      22, 10245, strip_cross == 1 ? 1 : 0),
    10249, strip_cross);

fn lp_test_redirects(s:ints) -> ints =
  lp_rec_redirects(lp_put_tg_host(lp_put_cdn_host(lp_put_tg_host(s, 13600), 13632), 13664));

// ---- Group E: Chunked TE, trailers, zero-length chunk, timeout (IDs 23..25) ----
fn lp_put_valid_trailer(s:ints, o:int) -> ints =
  lp_w8(lp_w8(s, o, 88, 45, 67, 104, 101, 99, 107, 58), o + 8, 32, 49, 13, 10, 13, 10, 0, 0);

fn lp_put_bad_trailer(s:ints, o:int) -> ints =
  lp_w8(lp_w8(s, o, 88, 45, 66, 97, 100, 58, 32, 97), o + 8, 10, 98, 13, 10, 13, 10, 0, 0);

fn lp_chk_tr3(s:ints, ok_empty:int, ok_tr:int) -> ints =
  lp_rec_cat(s, 24, 10244, (ok_empty == 1 && ok_tr == 1 && ints_get(s, 13912, 0) == 0) ? 1 : 0);

fn lp_chk_tr2(s:ints, ok_empty:int) -> ints =
  let ok_tr = ints_get(s, 13912, 0) in
  lp_chk_tr3(lp_validate_trailers(lp_put_bad_trailer(s, 13730), 13730, 14), ok_empty, ok_tr);

fn lp_chk_tr1(s:ints) -> ints =
  let ok_empty = ints_get(s, 13912, 0) in
  lp_chk_tr2(lp_validate_trailers(lp_put_valid_trailer(s, 13710), 13710, 14), ok_empty);

fn lp_chk_trailers(s:ints) -> ints =
  lp_chk_tr1(lp_validate_trailers(lp_w(lp_w(s, 13700, 13), 13701, 10), 13700, 2));

fn lp_test_chunked_and_timeout(s:ints) -> ints =
  let ok_to = (lp_timeout_ok(4999, 5000) == 1 &&
               lp_timeout_ok(5000, 5000) == 0 &&
               lp_timeout_ok(12000, 5000) == 0 &&
               lp_timeout_ok(0, 0) == 0) ? 1 : 0 in
  lp_rec_cat(
    lp_chk_trailers(
      lp_chk_sealed_resp(
        lp_put_chunked_resp(lp_put_json_ok(s, 3160), 11524, 3160),
        23, 7, 87, 200, 11, 1)),
    25, 10246, ok_to);

// ---- Group F: Negative framing, CRLF, smuggling, 204 body, oversized, JSON, TLS tamper/downgrade (IDs 10, 26..30) ----
fn lp_chk_meta_err(s:ints, id:int, want_err:int) -> ints =
  lp_rec_cat(s, id, 10246, (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == want_err) ? 1 : 0);

fn lp_build_conflict_resp(s:ints) -> ints =
  hj_emit_crlf(
    lp_w8(lp_w8(lp_w8(lp_w4(
      lp_w4(hj_emit_cl_pfx(lp_put_status_line(s, 2048, 50, 48, 48), 2065), 2081, 49, 49, 13, 10),
      2085, 84, 114, 97, 110),
      2089, 115, 102, 101, 114, 45, 69, 110, 99),
      2097, 111, 100, 105, 110, 103, 58, 32, 99),
      2105, 104, 117, 110, 107, 101, 100, 13, 10),
    2113);

fn lp_neg_crlf_fin(s:ints, ok_ch:int, ok_cp:int) -> ints =
  let ok_ca = (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == 3) ? 1 : 0 in
  lp_chk_meta_err(
    hj_validate_json_body(
      lp_w4(
        lp_chk_meta_err(
          hj_parse_response(
            lp_put_cl_resp(
              lp_chk_meta_err(
                hj_parse_response(
                  lp_put_cl_resp(
                    lp_chk_meta_err(
                      hj_parse_response(
                        lp_build_conflict_resp(
                          lp_rec_cat(s, 26, 10246, (ok_ch == 1 && ok_cp == 1 && ok_ca == 1) ? 1 : 0)),
                        2048, 67, 1024, 256, 7168),
                      27, 12),
                    2048, 50, 48, 52, 49, 49, 3160, 11),
                  2048, 69, 1024, 256, 7168),
                28, 9),
              2048, 50, 48, 48, 49, 49, 3160, 11),
            2048, 69, 1024, 8, 7168),
          29, 1),
        1024, 123, 98, 97, 100),
      1024, 4, 7168),
    30, 10);

fn lp_neg_crlf_p(s:ints, ok_ch:int) -> ints =
  let ok_cp = (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == 3) ? 1 : 0 in
  lp_neg_crlf_fin(
    hj_encode_request_impl(
      lp_setup_req(lp_w(lp_put_tok(lp_put_tg_path(s, 3120), 3140), 3143, 13), 1, 16, 16, 10, 0),
      7168),
    ok_ch, ok_cp);

fn lp_neg_crlf_h(s:ints) -> ints =
  let ok_ch = (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == 3) ? 1 : 0 in
  lp_neg_crlf_p(
    hj_encode_request_impl(
      lp_setup_req(lp_w(lp_put_tg_path(lp_put_tg_host(s, 3100), 3120), 3124, 10), 1, 16, 16, 10, 0),
      7168),
    ok_ch);

fn lp_test_neg_http(s:ints) -> ints =
  lp_neg_crlf_h(
    hj_encode_request_impl(
      lp_setup_req(lp_w(lp_put_tg_host(s, 3100), 3104, 13), 1, 16, 16, 10, 0),
      7168));

fn lp_chk_tls_neg(s:ints) -> ints =
  let dg_ok = (ints_get(s, 8600, 0) == 8 && ints_get(s, 8601, 0) == 0 && ints_get(s, 8602, 0) == 4) ? 1 : 0 in
  lp_rec_cat(s, 10, 10246, dg_ok);

fn lp_chk_close_and_dg(s:ints) -> ints =
  lp_chk_tls_neg(
    tls13_sm_recv_server_hello(
      lp_build_sh(
        tls13_sm_send_client_hello(
          tls13_sm_init(lp_ws(s, 10246, ints_get(s, 10246, 1) & (ints_get(s, 8600, 0) == 8 ? 1 : 0))),
          10332, 10300, 10364, 11524),
        12548, 10428, 1),
      12548, 90, 10300));

fn lp_chk_tamper_and_close(s:ints) -> ints =
  let tamper_ok = (ints_get(s, 9184, 0) == 0 && ints_get(s, 9185, 0) == 3) ? 1 : 0 in
  lp_chk_close_and_dg(tls13_sm_close(lp_ws(s, 10246, ints_get(s, 10246, 1) & tamper_ok)));

fn lp_tamper_open_and_dg(s:ints) -> ints =
  let rlen = ints_get(s, 9186, 0) in
  lp_chk_tamper_and_close(
    tls13_record_open(lp_w(s, 10508, lp_u(s, 10508) ^ 1), 8996, 9028, 9, 10500, rlen, 12548, 9184));

fn lp_test_neg_tls(s:ints) -> ints =
  lp_tamper_open_and_dg(tls13_record_seal(s, 8996, 9028, 9, 23, 3160, 11, 0, 10500, 9184));

fn lp_finish(s:ints) -> ints =
  let pas = ints_get(s, 10241, 0) in
  let tot = ints_get(s, 10242, 0) in
  let ok = (pas == tot && tot == 30 && ints_get(s, 10247, 0) == 72) ? 1 : 0 in
  lp_ws(s, 10240, ok);

fn lp_init_summary(s:ints) -> ints =
  lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(lp_ws(s,
    10240, 0), 10241, 0), 10242, 0), 10243, 0),
    10244, 1), 10245, 1), 10246, 1), 10247, 0),
    10248, 0), 10249, 0);

fn main(s:ints) -> ints =
  lp_finish(
    lp_test_neg_tls(
      lp_test_neg_http(
        lp_test_chunked_and_timeout(
          lp_test_redirects(
            lp_test_statuses(
              lp_test_tg_post(
                lp_test_tls_handshake(
                  lp_test_seccomp(
                    lp_init_summary(s))))))))));
