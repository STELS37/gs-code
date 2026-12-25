// Standalone Pure-GS HTTP/1.1 + Chunked + Strict Header/Status + JSON REST Gate
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// All `ints`-returning calls are passed linearly to avoid gs_driver_p3 AST bloat.
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result
// Returns 0 if ALL 28/28 checks PASS; otherwise returns first failing test ID (1..28).
//
// Summary slots s[7936..7939]:
//   s[7936] = ok (1/0), s[7937] = passed, s[7938] = total (28), s[7939] = first_fail_id
import std/binary
import std/url
import std/json
import "./http_json_rest_codec.gs"

fn g_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  ints_set(ints_set(ints_set(s, 7938, tot), 7937, pas), 7939, nff);

fn g_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

// ---- Input builders (caller buffers at s[3072..5119]) ----
fn g_host(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    3100, 97), 3101, 112), 3102, 105), 3103, 46), 3104, 115),
    3105, 97), 3106, 108), 3107, 97), 3108, 100), 3109, 46),
    3110, 99), 3111, 111), 3112, 109);

fn g_path(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    3120, 47), 3121, 97), 3122, 112), 3123, 105), 3124, 47),
    3125, 118), 3126, 49), 3127, 47), 3128, 110), 3129, 111),
    3130, 100), 3131, 101), 3132, 115);

fn g_tok(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    3140, 116), 3141, 111), 3142, 107), 3143, 95), 3144, 97),
    3145, 98), 3146, 99), 3147, 49), 3148, 50), 3149, 51);

fn g_body_ok(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    3160, 123), 3161, 34), 3162, 111), 3163, 107), 3164, 34),
    3165, 58), 3166, 116), 3167, 114), 3168, 117), 3169, 101), 3170, 125);

fn g_body_n1(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    3180, 123), 3181, 34), 3182, 110), 3183, 34), 3184, 58), 3185, 49), 3186, 125);

fn g_url_ok(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    3200, 104), 3201, 116), 3202, 116), 3203, 112), 3204, 115), 3205, 58),
    3206, 47), 3207, 47), 3208, 97), 3209, 112), 3210, 105), 3211, 46),
    3212, 115), 3213, 97), 3214, 108), 3215, 97), 3216, 100), 3217, 46),
    3218, 99), 3219, 111), 3220, 109), 3221, 47), 3222, 118), 3223, 49);

fn g_http11(s:ints, o:int) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    o, 72), o + 1, 84), o + 2, 84), o + 3, 80), o + 4, 47),
    o + 5, 49), o + 6, 46), o + 7, 49), o + 8, 32);

fn g_status_ok_crlf(s:ints, o:int, d0:int, d1:int, d2:int) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    o, d0), o + 1, d1), o + 2, d2), o + 3, 32), o + 4, 79), o + 5, 75), o + 6, 13), o + 7, 10);

fn g_emit_te_chunked(s:ints, o:int) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
    o, 84), o + 1, 114), o + 2, 97), o + 3, 110), o + 4, 115), o + 5, 102), o + 6, 101), o + 7, 114),
    o + 8, 45), o + 9, 69), o + 10, 110), o + 11, 99), o + 12, 111), o + 13, 100), o + 14, 105),
    o + 15, 110), o + 16, 103), o + 17, 58), o + 18, 32), o + 19, 99), o + 20, 104), o + 21, 117),
    o + 22, 110), o + 23, 107), o + 24, 101), o + 25, 100), o + 26, 13), o + 27, 10);

fn g_resp_200_cl(s:ints) -> ints =
  hj_copy(
    hj_emit_crlf(
      hj_emit_conn_close(
        hj_emit_crlf(
          g_w(g_w(
            hj_emit_cl_pfx(g_status_ok_crlf(g_http11(s, 2048), 2057, 50, 48, 48), 2065),
            2081, 49), 2082, 49),
          2083),
        2085),
      2104),
    3160, 2106, 11);

fn g_resp_201_cl(s:ints) -> ints =
  hj_copy(
    hj_emit_crlf(
      hj_emit_crlf(
        g_w(hj_emit_cl_pfx(g_status_ok_crlf(g_http11(s, 2048), 2057, 50, 48, 49), 2065), 2081, 55),
        2082),
      2084),
    3180, 2086, 7);

fn g_resp_204(s:ints) -> ints =
  hj_emit_crlf(g_status_ok_crlf(g_http11(s, 2048), 2057, 50, 48, 52), 2065);

fn g_resp_200_chunked(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
    hj_emit_crlf(g_emit_te_chunked(g_status_ok_crlf(g_http11(s, 2048), 2057, 50, 48, 48), 2065), 2093),
    2095, 52), 2096, 13), 2097, 10), 2098, 123), 2099, 34), 2100, 110), 2101, 34), 2102, 13), 2103, 10),
    2104, 51), 2105, 13), 2106, 10), 2107, 58), 2108, 49), 2109, 125), 2110, 13), 2111, 10),
    2112, 48), 2113, 13), 2114, 10), 2115, 13), 2116, 10);

fn g_resp_status(s:ints, d0:int, d1:int, d2:int) -> ints =
  hj_emit_crlf(g_status_ok_crlf(g_http11(s, 2048), 2057, d0, d1, d2), 2065);

fn g_resp_dual_smuggle(s:ints) -> ints =
  hj_emit_crlf(
    g_emit_te_chunked(
      hj_emit_crlf(
        g_w(hj_emit_cl_pfx(g_status_ok_crlf(g_http11(s, 2048), 2057, 50, 48, 48), 2065), 2081, 49),
        2082),
      2084),
    2112);

// ---- Single-use linear check helpers (s used strictly once as return/arg) ----
fn g_chk_ok_v3(s:ints, id:int, exp_v3:int) -> ints =
  g_rec(s, id, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == exp_v3) ? 1 : 0);

fn g_chk_err(s:ints, id:int, exp_err:int) -> ints =
  g_rec(s, id, (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == exp_err) ? 1 : 0);

fn g_chk_req(s:ints, id:int, b0:int, b1:int) -> ints =
  g_rec(s, id, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7170, 0) > 40 &&
                hj_u8(s, 2048) == b0 && hj_u8(s, 2049) == b1) ? 1 : 0);

fn g_chk_t6(s:ints) -> ints =
  g_rec(s, 6, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == 200 &&
               ints_get(s, 7170, 0) == 11 && ints_get(s, 7173, 0) == 1) ? 1 : 0);

fn g_chk_json_ok(s:ints, id:int) -> ints =
  g_rec(s, id, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7175, 0) == 1) ? 1 : 0);

fn g_chk_t8(s:ints) -> ints =
  g_rec(s, 8, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == 201 && ints_get(s, 7170, 0) == 7) ? 1 : 0);

fn g_chk_t9(s:ints) -> ints =
  g_rec(s, 9, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == 204 && ints_get(s, 7170, 0) == 0) ? 1 : 0);

fn g_chk_t10(s:ints) -> ints =
  g_rec(s, 10, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7174, 0) == 1 &&
                ints_get(s, 7170, 0) == 7 && hj_eq(s, 1024, 3180, 7) == 1) ? 1 : 0);

fn g_chk_t12_part(s:ints, slot:int, exp_code:int) -> ints =
  g_w(s, slot, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == exp_code) ? 1 : 0);

fn g_chk_t12(s:ints) -> ints =
  g_rec(s, 12, (ints_get(s, 7200, 0) == 1 && ints_get(s, 7201, 0) == 1 && ints_get(s, 7202, 0) == 1) ? 1 : 0);

// ---- Test phases (strictly linear threading) ----
fn g_enc_req(s:ints, method:int, auth_len:int, body_off:int, body_len:int) -> ints =
  hj_encode_request_impl(
    hj_set_req_auth_body(
      hj_set_req_host_path(s, method, 3100, 13, 3120, 13),
      3140, auth_len, body_off, body_len, 2048, 512),
    7168);

fn g_pos_1_5(s:ints) -> ints =
  g_chk_req(g_enc_req(
    g_chk_req(g_enc_req(
      g_chk_req(g_enc_req(
        g_chk_ok_v3(hj_validate_url(
          g_rec(s, 1, std_binary_block_bytes() == 65536 ? 1 : 0),
          3200, 24, 7168), 2, 443),
        1, 10, 0, 0), 3, 71, 69),
      2, 10, 3160, 11), 4, 80, 79),
    3, 0, 3180, 7), 5, 80, 85);

fn g_pos_6_11(s:ints) -> ints =
  g_chk_json_ok(hj_validate_json_body(
    g_chk_t10(hj_parse_response(g_resp_200_chunked(
      g_chk_t9(hj_parse_response(g_resp_204(
        g_chk_t8(hj_parse_response(g_resp_201_cl(
          g_chk_json_ok(hj_validate_json_body(
            g_chk_t6(hj_parse_response(g_resp_200_cl(s), 2048, 69, 1024, 512, 7168)),
            1024, 11, 7168), 7)),
          2048, 45, 1024, 512, 7168))),
        2048, 19, 1024, 512, 7168))),
      2048, 69, 1024, 512, 7168)),
    1024, 7, 7168), 11);

fn g_pos_12_14(s:ints) -> ints =
  g_chk_ok_v3(hj_parse_response(g_resp_status(
    g_chk_ok_v3(hj_parse_response(g_resp_status(
      g_chk_t12(g_chk_t12_part(hj_parse_response(g_resp_status(
        g_chk_t12_part(hj_parse_response(g_resp_status(
          g_chk_t12_part(hj_parse_response(g_resp_status(s, 52, 48, 48), 2048, 19, 1024, 512, 7168), 7200, 400),
          52, 48, 49), 2048, 19, 1024, 512, 7168), 7201, 401),
        52, 48, 52), 2048, 19, 1024, 512, 7168), 7202, 404)),
      52, 50, 57), 2048, 19, 1024, 512, 7168), 13, 429),
    53, 48, 51), 2048, 19, 1024, 512, 7168), 14, 503);

fn g_neg_15_20(s:ints) -> ints =
  g_url_ok(g_chk_err(hj_validate_url(g_w(
    g_path(g_chk_err(g_enc_req(g_w(
      g_path(g_chk_err(g_enc_req(g_w(
        g_tok(g_chk_err(g_enc_req(g_w(
          g_host(g_chk_err(g_enc_req(g_w(g_w(
            g_chk_err(g_enc_req(s, 9, 0, 0, 0), 15, 2),
            3103, 13), 3104, 10), 1, 0, 0, 0), 16, 3)),
          3144, 10), 1, 10, 0, 0), 17, 3)),
        3125, 13), 1, 0, 0, 0), 18, 3)),
      3120, 97), 1, 0, 0, 0), 19, 4)),
    3210, 13), 3200, 24, 7168), 20, 3));

fn g_neg_21_24(s:ints) -> ints =
  g_chk_err(hj_parse_response(g_resp_dual_smuggle(
    g_chk_err(hj_parse_response(g_w(g_w(g_resp_200_cl(
      g_chk_err(hj_parse_response(g_w(g_w(g_w(g_w(g_w(g_http11(
        g_chk_err(hj_parse_response(g_resp_status(s, 57, 57, 57), 2048, 19, 1024, 512, 7168), 21, 5),
        2048), 2057, 50), 2058, 48), 2059, 48), 2060, 10), 2061, 10),
        2048, 14, 1024, 512, 7168), 22, 4)),
      2081, 97), 2082, 98), 2048, 69, 1024, 512, 7168), 23, 6)),
    2048, 66, 1024, 512, 7168), 24, 12);

fn g_neg_25_28(s:ints) -> ints =
  g_chk_err(hj_validate_json_body(g_w(g_w(g_w(g_w(
    g_chk_err(hj_parse_response(g_w(g_resp_200_cl(
      g_chk_err(hj_parse_response(g_resp_200_cl(
        g_chk_err(hj_parse_response(g_w(g_resp_200_chunked(s), 2095, 90), 2048, 69, 1024, 512, 7168), 25, 7)),
        2048, 60, 1024, 512, 7168), 26, 8)),
      2117, 88), 2048, 70, 1024, 512, 7168), 27, 9),
    1024, 123), 1025, 98), 1026, 97), 1027, 100), 1024, 4, 7168), 28, 10);

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total = ints_get(s, 7938, 0) in
  let ok = (passed == total && total == 28) ? 1 : 0 in
  g_w(s, 7936, ok);

fn main(s:ints) -> ints =
  g_finish(
    g_neg_25_28(g_neg_21_24(g_neg_15_20(g_pos_12_14(g_pos_6_11(g_pos_1_5(
      g_url_ok(g_body_n1(g_body_ok(g_tok(g_path(g_host(
        g_w(g_w(g_w(g_w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0))))))))))))));
