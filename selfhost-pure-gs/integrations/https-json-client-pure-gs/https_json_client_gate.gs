// Unified Pure-GS Zero-Libc HTTPS/1.1 + JSON REST Client Gate (ABI v1)
// Reuses without duplication:
//   - std/{binary,url,json,sha256,hmac,hkdf,chacha20,poly1305}
//   - ../http-json-rest-pure-gs/http_json_rest_codec.gs
//   - ../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs
//   - ../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs
// All `ints`-returning bindings are strictly single-use (linear parameter passing)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Seccomp-BPF contract:
//   EF_TIME    = 8
//   EF_NET_TCP = 64
//   EF_MASK    = EF_NET_TCP | EF_TIME = 72
//
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
// Output summary at s[10240..10247]:
//   s[10240] = ok (1 = ALL PASS, 0 = FAIL)
//   s[10241] = checks_passed
//   s[10242] = checks_total (26)
//   s[10243] = first_fail_id (0 = none)
//   s[10244] = http_json_ok
//   s[10245] = tls13_ok
//   s[10246] = security_ok
//   s[10247] = seccomp_mask (72)

import std/binary
import std/url
import std/json
import std/sha256
import std/hmac
import std/hkdf
import std/chacha20
import std/poly1305
import "../http-json-rest-pure-gs/http_json_rest_codec.gs"
import "../tls13-pure-gs/tls13_kdf.gs"
import "../tls13-pure-gs/tls13_record.gs"
import "../tls13-pure-gs/tls13_handshake.gs"
import "../tls13-pure-gs/x25519-1rtt/tls13_x25519.gs"
import "../tls13-pure-gs/x25519-1rtt/tls13_1rtt_sm.gs"

// ---- Low-level byte & gate helpers ----
fn hg_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn hg_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn hg_ws(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn hg_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  hg_w(hg_w(hg_w(hg_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn hg_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  hg_w4(hg_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn hg_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  hg_w(s, dst + i, hg_u(s, src + i));
fn hg_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(hg_copy_step, n, s, src, dst);

fn hg_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (hg_u(s, a + i) ^ hg_u(s, b + i));
fn hg_eq_n(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(hg_eq_step, n, 0, s, a, b) == 0 ? 1 : 0);

fn hg_rec(s:ints, id:int, pass:int) -> ints =
  let tot = ints_get(s, 10242, 0) + 1 in
  let pas = ints_get(s, 10241, 0) + (pass == 1 ? 1 : 0) in
  let ff = ints_get(s, 10243, 0) in
  let nff = (ff == 0 && pass != 1) ? id : ff in
  hg_ws(hg_ws(hg_ws(s, 10242, tot), 10241, pas), 10243, nff);

fn hg_rec_cat(s:ints, id:int, cat_off:int, pass:int) -> ints =
  let prev = ints_get(s, cat_off, 1) in
  hg_ws(hg_rec(s, id, pass), cat_off, prev & pass);

// ---- Policy helpers ----
// EF_NET_TCP (64) | EF_TIME (8) = 72. Reject any extra privileged bit (e.g. EF_PROC=256).
fn hg_seccomp_allowed(mask:int) -> int = mask == 72 ? 1 : 0;

// Strict redirect limit: max_redirects = 5.
// Returns: 1 = follow redirect, 0 = not a redirect, -1 = E_REDIRECT_LOOP.
fn hg_redirect_action(status:int, count:int, max_redir:int) -> int =
  (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) ?
    (count < max_redir ? 1 : -1) : 0;

// ---- Seed deterministic RFC 7748 §6.1 keys & randoms at s[10300..10491] ----
fn hg_seed_cpriv(s:ints) -> ints =
  hg_w8(hg_w8(hg_w8(hg_w8(s,
    10300, 119, 7, 109, 10, 134, 152, 23, 189),
    10308, 128, 238, 187, 148, 236, 40, 224, 17),
    10316, 15, 229, 250, 171, 240, 95, 166, 18),
    10324, 198, 232, 163, 74, 154, 106, 200, 133);

fn hg_seed_spriv(s:ints) -> ints =
  hg_w8(hg_w8(hg_w8(hg_w8(s,
    10396, 93, 171, 8, 126, 98, 74, 138, 107),
    10404, 121, 144, 11, 221, 222, 153, 211, 194),
    10412, 139, 194, 59, 64, 115, 62, 140, 91),
    10420, 23, 10, 119, 98, 139, 124, 199, 24);

fn hg_seed_rand_step(s:ints, i:int, dst:int, base:int) -> ints =
  hg_w(s, dst + i, (base + i * 13) & 255);

fn hg_seed_all_keys(s:ints) -> ints =
  iterate(hg_seed_rand_step, 32,
    iterate(hg_seed_rand_step, 32,
      hg_seed_spriv(hg_seed_cpriv(s)),
      10332, 17),
    10460, 81);

// ---- Synthetic TLS 1.3 handshake message builders (linear ints) ----
fn hg_maybe_downgrade(s:ints, out:int, downgrade_byte:int) -> ints =
  downgrade_byte >= 0 ?
    hg_w8(s, out + 30, 68, 79, 87, 78, 71, 82, 68, downgrade_byte) : s;

fn hg_build_sh_tail(s:ints, out:int, pub_off:int) -> ints =
  hg_copy(
    hg_w8(
      hg_w8(
        hg_w(
          hg_w4(
            hg_w(s, out + 38, 0),
            out + 39, 19, 3, 0, 0),
          out + 43, 46),
        out + 44, 0, 43, 0, 2, 3, 4, 0, 51),
      out + 52, 0, 36, 0, 29, 0, 32, 0, 0),
    pub_off, out + 58, 32);

fn hg_build_sh(s:ints, out:int, pub_off:int, downgrade_byte:int) -> ints =
  hg_build_sh_tail(
    hg_maybe_downgrade(
      hg_copy(
        hg_w(hg_w(hg_w4(s, out, 2, 0, 0, 86), out + 4, 3), out + 5, 3),
        10460, out + 6, 32),
      out, downgrade_byte),
    out, pub_off);

fn hg_build_ee(s:ints, out:int) -> ints =
  hg_w8(s, out, 8, 0, 0, 2, 0, 0, 0, 0);

fn hg_build_cert(s:ints, out:int) -> ints =
  hg_w8(hg_w4(s, out, 11, 0, 0, 7), out + 4, 0, 0, 0, 3, 0, 0, 0, 0);

fn hg_build_cv(s:ints, out:int) -> ints =
  hg_w8(s, out, 15, 0, 0, 4, 8, 4, 0, 0);

fn hg_build_sfin_emit(s:ints, out:int) -> ints =
  hg_copy(hg_w4(s, out, 20, 0, 0, 32), 9136, out + 4, 32);

fn hg_build_sfin(s:ints, out:int) -> ints =
  hg_build_sfin_emit(
    tls13_finished_verify_data(
      tls13_finished_key(
        hg_copy(std_sha256_digest_bytes_run(s, 9200, ints_get(s, 8603, 0)), 96, 9072, 32),
        8768, 9104),
      9104, 9072, 9136),
    out);

// ---- HTTP/1.1 string builders ----
fn hg_put_host(s:ints, o:int) -> ints =
  hg_w4(hg_w8(hg_w(s, o, 97), o + 1, 112, 105, 46, 115, 97, 108, 97, 100), o + 9, 46, 99, 111, 109);

fn hg_put_path(s:ints, o:int) -> ints =
  hg_w4(hg_w8(hg_w(s, o, 47), o + 1, 97, 112, 105, 47, 118, 49, 47, 110), o + 9, 111, 100, 101, 115);

fn hg_put_tok(s:ints, o:int) -> ints =
  hg_w8(hg_w(hg_w(s, o, 116), o + 1, 111), o + 2, 107, 95, 97, 98, 99, 49, 50, 51);

fn hg_put_json_ok(s:ints, o:int) -> ints =
  hg_w4(hg_w8(s, o, 123, 34, 111, 107, 34, 58, 116, 114), o + 8, 117, 101, 125, 0);

fn hg_put_json_n1(s:ints, o:int) -> ints =
  hg_w8(s, o, 123, 34, 110, 34, 58, 49, 125, 0);

fn hg_put_http11(s:ints, o:int) -> ints =
  hg_w(hg_w8(s, o, 72, 84, 84, 80, 47, 49, 46, 49), o + 8, 32);

fn hg_put_status_line(s:ints, o:int, d0:int, d1:int, d2:int) -> ints =
  hg_w8(hg_put_http11(s, o), o + 9, d0, d1, d2, 32, 79, 75, 13, 10);

fn hg_put_cl_digits(s:ints, o:int, cl_d0:int, cl_d1:int) -> ints =
  cl_d1 >= 0 ?
    hg_w4(s, o + 33, cl_d0, cl_d1, 13, 10) :
    hg_w(hg_w(hg_w(s, o + 33, cl_d0), o + 34, 13), o + 35, 10);

fn hg_put_cl_resp(s:ints, o:int, d0:int, d1:int, d2:int, cl_d0:int, cl_d1:int, body_src:int, body_len:int) -> ints =
  let p = cl_d1 >= 0 ? (o + 37) : (o + 36) in
  hg_copy(
    hj_emit_crlf(
      hj_emit_conn_close(
        hg_put_cl_digits(
          hj_emit_cl_pfx(hg_put_status_line(s, o, d0, d1, d2), o + 17),
          o, cl_d0, cl_d1),
        p),
      p + 19),
    body_src, p + 21, body_len);

fn hg_put_chunked_resp(s:ints, o:int, body_src:int) -> ints =
  hg_w8(
    hg_copy(
      hg_w(
        hg_w(
          hg_w(
            hj_emit_crlf(
              hj_emit_conn_close(
                hg_w8(hg_w8(hg_w8(hg_w4(
                  hg_put_status_line(s, o, 50, 48, 48),
                  o + 17, 84, 114, 97, 110),
                  o + 21, 115, 102, 101, 114, 45, 69, 110, 99),
                  o + 29, 111, 100, 105, 110, 103, 58, 32, 99),
                  o + 37, 104, 117, 110, 107, 101, 100, 13, 10),
                o + 45),
              o + 64),
            o + 66, 98),
          o + 67, 13),
        o + 68, 10),
      body_src, o + 69, 11),
    o + 80, 13, 10, 48, 13, 10, 13, 10, 0);

fn hg_setup_req(s:ints, method:int, host_len:int, path_len:int, auth_len:int, body_len:int) -> ints =
  hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(s,
    7080, method), 7081, 3100), 7082, host_len),
    7083, 3120), 7084, path_len), 7085, 3140), 7086, auth_len),
    7087, 3160), 7088, body_len), 7089, 2048), 7090, 350);

// ---- Group 1: Seccomp contract (IDs 1..2) ----
fn hg_test_seccomp(s:ints) -> ints =
  let p = (hg_seccomp_allowed(64 | 8) == 1 && hg_seccomp_allowed(64 | 8 | 256) == 0) ? 1 : 0 in
  hg_ws(
    hg_rec(
      hg_rec(s, 1, hg_seccomp_allowed(64 | 8)),
      2, hg_seccomp_allowed(64 | 8 | 256) == 0 ? 1 : 0),
    10247, p == 1 ? 72 : 0);

// ---- Group 2: TLS 1.3 1-RTT Handshake (IDs 3..9) ----
fn hg_chk_tls_sfin(s:ints) -> ints =
  hg_rec_cat(s, 9, 10245,
    (ints_get(s, 8600, 0) == 7 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8604, 0) == 2) ? 1 : 0);

fn hg_chk_tls_cv(s:ints) -> ints =
  hg_chk_tls_sfin(
    tls13_sm_recv_server_finished(
      hg_build_sfin(
        hg_rec_cat(s, 8, 10245, (ints_get(s, 8600, 0) == 6 && ints_get(s, 8601, 0) == 1) ? 1 : 0),
        11524),
      11524, 36, 11600));

fn hg_chk_tls_cert(s:ints) -> ints =
  hg_chk_tls_cv(
    tls13_sm_recv_cert_verify(
      hg_build_cv(
        hg_rec_cat(s, 7, 10245, (ints_get(s, 8600, 0) == 5 && ints_get(s, 8601, 0) == 1) ? 1 : 0),
        11524),
      11524, 8));

fn hg_chk_tls_ee(s:ints) -> ints =
  hg_chk_tls_cert(
    tls13_sm_recv_cert_or_cr(
      hg_build_cert(
        hg_rec_cat(s, 6, 10245, (ints_get(s, 8600, 0) == 3 && ints_get(s, 8601, 0) == 1) ? 1 : 0),
        11524),
      11524, 11));

fn hg_chk_tls_sh(s:ints) -> ints =
  hg_chk_tls_ee(
    tls13_sm_recv_encrypted_extensions(
      hg_build_ee(
        hg_rec_cat(s, 5, 10245, (ints_get(s, 8600, 0) == 2 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8604, 0) == 1) ? 1 : 0),
        11524),
      11524, 6));

fn hg_chk_tls_ch(s:ints) -> ints =
  hg_chk_tls_sh(
    tls13_sm_recv_server_hello(
      hg_build_sh(
        tls13_x25519_base(
          hg_rec_cat(s, 4, 10245, (ints_get(s, 8600, 0) == 1 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8603, 0) == 110) ? 1 : 0),
          10396, 10428, 9184),
        12548, 10428, -1),
      12548, 90, 10300));

fn hg_chk_tls_init(s:ints) -> ints =
  hg_chk_tls_ch(
    tls13_sm_send_client_hello(
      hg_rec_cat(s, 3, 10245, (ints_get(s, 8600, 0) == 0 && ints_get(s, 8601, 0) == 1) ? 1 : 0),
      10332, 10300, 10364, 11524));

fn hg_test_tls_handshake(s:ints) -> ints =
  hg_chk_tls_init(tls13_sm_init(hg_seed_all_keys(s)));

// ---- Group 3: Encrypted HTTPS/1.1 GET/POST + Chunked + CL + JSON (IDs 10..15) ----
fn hg_req_after_open(s:ints, id:int, rlen:int, rok:int) -> ints =
  hg_rec_cat(s, id, 10244,
    (rok == 1 && ints_get(s, 9184, 0) == 1 &&
     ints_get(s, 9186, 0) == rlen && ints_get(s, 9187, 0) == 23 &&
     hg_eq_n(s, 11524, 12548, rlen) == 1) ? 1 : 0);

fn hg_req_after_seal(s:ints, id:int, seq:int, rlen:int, rok:int) -> ints =
  (rok == 1 && ints_get(s, 9184, 0) == 1) ?
    hg_req_after_open(tls13_record_open(s, 8952, 8984, seq, 10500, ints_get(s, 9186, 0), 12548, 9184), id, rlen, rok) :
    hg_rec_cat(s, id, 10244, 0);

fn hg_chk_req_roundtrip(s:ints, id:int, seq:int) -> ints =
  let rok = ints_get(s, 7168, 0) in
  let rlen = ints_get(s, 7170, 0) in
  rok == 1 ?
    hg_req_after_seal(tls13_record_seal(hg_copy(s, 2048, 11524, rlen), 8952, 8984, seq, 23, 11524, rlen, 0, 10500, 9184), id, seq, rlen, rok) :
    hg_rec_cat(s, id, 10244, 0);

fn hg_test_req_get(s:ints) -> ints =
  hg_chk_req_roundtrip(
    hj_encode_request_impl(
      hg_setup_req(hg_put_tok(hg_put_path(hg_put_host(s, 3100), 3120), 3140), 1, 13, 13, 10, 0),
      7168),
    10, 0);

fn hg_test_req_post(s:ints) -> ints =
  hg_chk_req_roundtrip(
    hj_encode_request_impl(
      hg_setup_req(hg_put_json_ok(s, 3160), 2, 13, 13, 10, 11),
      7168),
    11, 1);

fn hg_resp_after_json(s:ints, id:int, ok_p:int, want_blen:int) -> ints =
  hg_rec_cat(s, id, 10244, (ok_p == 1 && (want_blen == 0 || ints_get(s, 7168, 0) == 1)) ? 1 : 0);

fn hg_resp_after_parse(s:ints, id:int, want_status:int, want_blen:int, want_chunked:int) -> ints =
  let ok_p = (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == want_status &&
              ints_get(s, 7170, 0) == want_blen && ints_get(s, 7174, 0) == want_chunked) ? 1 : 0 in
  (ok_p == 1 && want_blen > 0) ?
    hg_resp_after_json(hj_validate_json_body(s, 1024, want_blen, 7168), id, ok_p, want_blen) :
    hg_resp_after_json(s, id, ok_p, want_blen);

fn hg_resp_after_open(s:ints, id:int, want_status:int, want_blen:int, want_chunked:int) -> ints =
  ints_get(s, 9184, 0) == 1 ?
    hg_resp_after_parse(hj_parse_response(s, 2048, ints_get(s, 9186, 0), 1024, 256, 7168), id, want_status, want_blen, want_chunked) :
    hg_rec_cat(s, id, 10244, 0);

fn hg_resp_after_seal(s:ints, id:int, seq:int, want_status:int, want_blen:int, want_chunked:int) -> ints =
  ints_get(s, 9184, 0) == 1 ?
    hg_resp_after_open(tls13_record_open(s, 8996, 9028, seq, 10500, ints_get(s, 9186, 0), 2048, 9184), id, want_status, want_blen, want_chunked) :
    hg_rec_cat(s, id, 10244, 0);

fn hg_chk_sealed_resp_json(s:ints, id:int, seq:int, raw_len:int, want_status:int, want_blen:int, want_chunked:int) -> ints =
  hg_resp_after_seal(tls13_record_seal(s, 8996, 9028, seq, 23, 11524, raw_len, 0, 10500, 9184), id, seq, want_status, want_blen, want_chunked);

fn hg_test_http_responses(s:ints) -> ints =
  hg_chk_sealed_resp_json(
    hg_put_cl_resp(
      hg_chk_sealed_resp_json(
        hg_put_cl_resp(
          hg_chk_sealed_resp_json(
            hg_put_chunked_resp(
              hg_chk_sealed_resp_json(
                hg_put_cl_resp(hg_put_json_n1(hg_put_json_ok(s, 3160), 3180), 11524, 50, 48, 48, 49, 49, 3160, 11),
                12, 0, 69, 200, 11, 0),
              11524, 3160),
            13, 1, 87, 200, 11, 1),
          11524, 50, 48, 49, 55, -1, 3180, 7),
        14, 2, 64, 201, 7, 0),
      11524, 50, 48, 52, 48, -1, 3160, 0),
    15, 3, 57, 204, 0, 0);

// ---- Group 4: Redirects & Negative Security Vectors (IDs 16..26) ----
fn hg_test_redirects(s:ints) -> ints =
  let ok_follow = (hg_redirect_action(302, 0, 5) == 1 &&
                   hg_redirect_action(301, 4, 5) == 1 &&
                   hg_redirect_action(200, 0, 5) == 0) ? 1 : 0 in
  let ok_loop = (hg_redirect_action(302, 5, 5) == -1 &&
                 hg_redirect_action(307, 6, 5) == -1) ? 1 : 0 in
  hg_rec_cat(hg_rec_cat(s, 16, 10246, ok_follow), 17, 10246, ok_loop);

fn hg_chk_meta_err(s:ints, id:int, want_err:int) -> ints =
  hg_rec_cat(s, id, 10246, (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == want_err) ? 1 : 0);

fn hg_test_neg_oversized(s:ints) -> ints =
  hg_chk_meta_err(
    hj_parse_response(hg_put_cl_resp(s, 2048, 50, 48, 48, 49, 49, 3160, 11), 2048, 69, 1024, 8, 7168),
    18, 1);

fn hg_test_neg_crlf(s:ints) -> ints =
  hg_put_tok(hg_put_path(hg_put_host(
    hg_chk_meta_err(
      hj_encode_request_impl(
        hg_setup_req(hg_w(hg_put_tok(hg_put_path(
          hg_chk_meta_err(
            hj_encode_request_impl(
              hg_setup_req(hg_w(hg_put_path(hg_put_host(
                hg_chk_meta_err(
                  hj_encode_request_impl(
                    hg_setup_req(hg_w(hg_put_host(s, 3100), 3105, 13), 1, 13, 13, 10, 0),
                    7168),
                  19, 3),
                3100), 3120), 3124, 10), 1, 13, 13, 10, 0),
              7168),
            20, 3),
          3120), 3140), 3143, 13), 1, 13, 13, 10, 0),
        7168),
      21, 3),
    3100), 3120), 3140);

fn hg_build_conflict_resp(s:ints) -> ints =
  hj_emit_crlf(
    hg_w8(hg_w8(hg_w8(hg_w4(
      hg_w4(hj_emit_cl_pfx(hg_put_status_line(s, 2048, 50, 48, 48), 2065), 2081, 49, 49, 13, 10),
      2085, 84, 114, 97, 110),
      2089, 115, 102, 101, 114, 45, 69, 110, 99),
      2097, 111, 100, 105, 110, 103, 58, 32, 99),
      2105, 104, 117, 110, 107, 101, 100, 13, 10),
    2113);

fn hg_test_neg_framing_and_json(s:ints) -> ints =
  hg_chk_meta_err(
    hj_validate_json_body(
      hg_w4(
        hg_chk_meta_err(hj_parse_response(hg_build_conflict_resp(s), 2048, 67, 1024, 256, 7168), 22, 12),
        1024, 123, 98, 97, 100),
      1024, 4, 7168),
    23, 10);

fn hg_chk_tamper_open(s:ints) -> ints =
  hg_rec_cat(s, 25, 10246, (ints_get(s, 9184, 0) == 0 && ints_get(s, 9185, 0) == 3) ? 1 : 0);

fn hg_chk_downgrade(s:ints) -> ints =
  hg_rec_cat(s, 24, 10246,
    (ints_get(s, 8600, 0) == 8 && ints_get(s, 8601, 0) == 0 && ints_get(s, 8602, 0) == 4) ? 1 : 0);

fn hg_chk_close(s:ints) -> ints =
  hg_rec_cat(s, 26, 10245, ints_get(s, 8600, 0) == 8 ? 1 : 0);

fn hg_tamper_and_open(s:ints) -> ints =
  let rlen = ints_get(s, 9186, 0) in
  hg_chk_tamper_open(
    tls13_record_open(
      hg_w(s, 10508, hg_u(s, 10508) ^ 1),
      8996, 9028, 9, 10500, rlen, 12548, 9184));

fn hg_test_neg_tls_and_close(s:ints) -> ints =
  hg_chk_downgrade(
    tls13_sm_recv_server_hello(
      hg_build_sh(
        tls13_sm_send_client_hello(
          tls13_sm_init(
            hg_chk_close(
              tls13_sm_close(
                hg_tamper_and_open(
                  tls13_record_seal(s, 8996, 9028, 9, 23, 3160, 11, 0, 10500, 9184))))),
          10332, 10300, 10364, 11524),
        12548, 10428, 1),
      12548, 90, 10300));

fn hg_finish(s:ints) -> ints =
  let pas = ints_get(s, 10241, 0) in
  let tot = ints_get(s, 10242, 0) in
  let ok = (pas == tot && tot == 26 && ints_get(s, 10247, 0) == 72) ? 1 : 0 in
  hg_ws(s, 10240, ok);

fn hg_init_summary(s:ints) -> ints =
  hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(hg_ws(s,
    10240, 0), 10241, 0), 10242, 0), 10243, 0),
    10244, 1), 10245, 1), 10246, 1), 10247, 0);

fn main(s:ints) -> ints =
  hg_finish(
    hg_test_neg_tls_and_close(
      hg_test_neg_framing_and_json(
        hg_test_neg_crlf(
          hg_test_neg_oversized(
            hg_test_redirects(
              hg_test_http_responses(
                hg_test_req_post(
                  hg_test_req_get(
                    hg_test_tls_handshake(
                      hg_test_seccomp(
                        hg_init_summary(s))))))))))));
