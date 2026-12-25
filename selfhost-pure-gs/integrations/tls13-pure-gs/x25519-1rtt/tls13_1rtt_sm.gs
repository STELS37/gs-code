// Pure-GS Zero-Libc TLS 1.3 1-RTT Client Handshake State Machine (RFC 8446 §4 & App. A.1)
// Deterministic state progression:
//   0=START -> 1=WAIT_SH -> 2=WAIT_EE -> 3=WAIT_CERT_CR -> 4=WAIT_CERT (optional)
//           -> 5=WAIT_CV -> 6=WAIT_FINISHED -> 7=CONNECTED -> 8=CLOSED
// Reuses:
//   - ../tls13_kdf.gs       (RFC 8446 §7.1 key schedule)
//   - ../tls13_record.gs    (RFC 8446 §5.2 ChaCha20-Poly1305 AEAD 0x1303)
//   - ../tls13_handshake.gs (ClientHello encode, ServerHello parse)
//   - ./tls13_x25519.gs     (RFC 7748 constant-time Curve25519 ECDH)
// Strict single-use linear `ints` passing (zero multi-use let bindings).
//
// Region ABI: >= 12288 i32 words
//   s[8600..8607] : state, ok, err, tx_len, keys_mode, got_cr, hs_seq, app_seq
//   s[8640..8671] : early_secret (32B)
//   s[8672..8703] : handshake_secret (32B)
//   s[8704..8735] : master_secret (32B)
//   s[8736..8767] : c_hs_traffic (32B)
//   s[8768..8799] : s_hs_traffic (32B)
//   s[8800..8831] : c_hs_key (32B), s[8832..8843] : c_hs_iv (12B)
//   s[8844..8875] : s_hs_key (32B), s[8876..8887] : s_hs_iv (12B)
//   s[8888..8919] : c_ap_traffic (32B)
//   s[8920..8951] : s_ap_traffic (32B)
//   s[8952..8983] : c_ap_key (32B), s[8984..8995] : c_ap_iv (12B)
//   s[8996..9027] : s_ap_key (32B), s[9028..9039] : s_ap_iv (12B)
//   s[9040..9071] : ecdhe_shared (32B)
//   s[9072..9103] : transcript_hash (32B)
//   s[9104..9135] : fin_key scratch (32B)
//   s[9136..9167] : verify_data scratch (32B)
//   s[9168..9183] : label scratch (16B)
//   s[9184..9199] : sub_status scratch (16 words)
//   s[9200..10223]: transcript bytes (max 1024 B)

import std/binary
import std/sha256
import std/hmac
import std/hkdf
import std/chacha20
import std/poly1305
import "../tls13_kdf.gs"
import "../tls13_record.gs"
import "../tls13_handshake.gs"
import "./tls13_x25519.gs"

fn sm_u8(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn sm_w8(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn sm_u24(s:ints, o:int) -> int =
  (sm_u8(s, o) << 16) | (sm_u8(s, o + 1) << 8) | sm_u8(s, o + 2);

fn sm_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);
fn sm_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(sm_copy_step, n, s, src, dst);

fn sm_zero_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn sm_zero(s:ints, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(sm_zero_step, n, s, dst);

fn sm_fail(s:ints, err_code:int) -> ints =
  ints_set(ints_set(ints_set(s, 8600, 8), 8601, 0), 8602, err_code);

fn sm_set_state_if_ok(s:ints, next_state:int) -> ints =
  ints_get(s, 8601, 0) != 1 ? s : ints_set(s, 8600, next_state);

fn sm_tx_append(s:ints, msg_off:int, msg_len:int) -> ints =
  let cur = ints_get(s, 8603, 0) in
  (msg_len < 0 || cur + msg_len > 1024) ? sm_fail(s, 7) :
  ints_set(sm_copy(s, msg_off, 9200 + cur, msg_len), 8603, cur + msg_len);

fn sm_tx_hash_finish(s:ints) -> ints =
  ints_get(s, 192, 0) != 1 ? sm_fail(s, 3) : sm_copy(s, 96, 9072, 32);

fn sm_tx_hash(s:ints) -> ints =
  let n = ints_get(s, 8603, 0) in
  sm_tx_hash_finish(std_sha256_digest_bytes_run(s, 9200, n));

fn sm_ct_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  let diff = sm_u8(s, a + i) ^ sm_u8(s, b + i) in
  ints_set(s, 9199, ints_get(s, 9199, 0) | diff);

fn sm_ct_eq(s:ints, a:int, b:int, n:int) -> ints =
  iterate(sm_ct_eq_step, n, ints_set(s, 9199, 0), a, b);

fn sm_label_hs_traffic(s:ints, is_server:int) -> ints =
  let first = is_server == 1 ? 115 : 99 in
  sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(s,
    9168, first), 9169, 32), 9170, 104), 9171, 115),
    9172, 32), 9173, 116), 9174, 114), 9175, 97),
    9176, 102), 9177, 102), 9178, 105), 9179, 99);

fn sm_label_ap_traffic(s:ints, is_server:int) -> ints =
  let first = is_server == 1 ? 115 : 99 in
  sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(sm_w8(s,
    9168, first), 9169, 32), 9170, 97), 9171, 112),
    9172, 32), 9173, 116), 9174, 114), 9175, 97),
    9176, 102), 9177, 102), 9178, 105), 9179, 99);

// RFC 8446 §4.1.3 downgrade sentinel check in ServerHello.random[24..31]
fn sm_dw_check7(s:ints, r:int) -> int =
  sm_u8(s, r) != 68 ? 0 :
  sm_u8(s, r + 1) != 79 ? 0 :
  sm_u8(s, r + 2) != 87 ? 0 :
  sm_u8(s, r + 3) != 78 ? 0 :
  sm_u8(s, r + 4) != 71 ? 0 :
  sm_u8(s, r + 5) != 82 ? 0 :
  sm_u8(s, r + 6) != 68 ? 0 : 1;

fn sm_has_downgrade_sentinel(s:ints, sh_off:int) -> int =
  sm_dw_check7(s, sh_off + 30) != 1 ? 0 :
  sm_u8(s, sh_off + 37) == 0 ? 1 :
  sm_u8(s, sh_off + 37) == 1 ? 1 : 0;

fn tls13_sm_init(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    sm_zero(s, 8640, 560),
    8600, 0), 8601, 1), 8602, 0), 8603, 0),
    8604, 0), 8605, 0), 8606, 0), 8607, 0);

fn sm_ch_finish(s:ints, ch_out_off:int) -> ints =
  ints_get(s, 9184, 0) != 1 ? sm_fail(s, 3) :
  sm_set_state_if_ok(sm_tx_append(s, ch_out_off, ints_get(s, 9186, 0)), 1);

fn sm_ch_after_keygen(s:ints, rand_off:int, pub_out_off:int, ch_out_off:int) -> ints =
  ints_get(s, 9184, 0) != 1 || ints_get(s, 9185, 0) == 1 ? sm_fail(s, 5) :
  sm_ch_finish(tls13_encode_client_hello(s, rand_off, pub_out_off, ch_out_off, 9184), ch_out_off);

fn tls13_sm_send_client_hello(s:ints, rand_off:int, client_priv_off:int, pub_out_off:int, ch_out_off:int) -> ints =
  ints_get(s, 8600, 0) != 0 ? sm_fail(s, 1) :
  sm_ch_after_keygen(tls13_x25519_base(s, client_priv_off, pub_out_off, 9184), rand_off, pub_out_off, ch_out_off);

fn sm_sh_finish_keys(s:ints) -> ints =
  ints_get(s, 192, 0) != 1 ? sm_fail(s, 3) :
  ints_set(ints_set(ints_set(s, 8604, 1), 8606, 0), 8600, 2);

fn sm_sh_derive_keys(s:ints) -> ints =
  let s0 = tls13_early_secret(s, 2944, 0, 8640) in
  let s1 = tls13_handshake_secret(s0, 8640, 9040, 8672) in
  let s2 = tls13_derive_secret(sm_label_hs_traffic(s1, 0), 8672, 9168, 12, 9072, 8736) in
  let s3 = tls13_derive_secret(sm_label_hs_traffic(s2, 1), 8672, 9168, 12, 9072, 8768) in
  let s4 = tls13_traffic_keys(s3, 8736, 8800, 8832) in
  sm_sh_finish_keys(tls13_traffic_keys(s4, 8768, 8844, 8876));

fn sm_sh_derive_if_ok(s:ints) -> ints =
  ints_get(s, 8601, 0) != 1 ? s : sm_sh_derive_keys(s);

fn sm_sh_hash_if_ok(s:ints) -> ints =
  ints_get(s, 8601, 0) != 1 ? s : sm_sh_derive_if_ok(sm_tx_hash(s));

fn sm_sh_after_ecdh(s:ints, sh_off:int, sh_len:int) -> ints =
  ints_get(s, 9184, 0) != 1 || ints_get(s, 9185, 0) == 1 ? sm_fail(s, 5) :
  sm_sh_hash_if_ok(sm_tx_append(s, sh_off, sh_len));

fn sm_sh_after_parse(s:ints, sh_off:int, sh_len:int, client_priv_off:int) -> ints =
  ints_get(s, 9184, 0) != 1 ? sm_fail(s, ints_get(s, 9185, 0) == 3 ? 4 : 3) :
  ints_get(s, 9186, 0) != 4867 ? sm_fail(s, 4) :
  ints_get(s, 9188, 0) != 29 || ints_get(s, 9190, 0) != 32 ? sm_fail(s, 5) :
  sm_sh_after_ecdh(tls13_x25519_scalarmult(s, client_priv_off, ints_get(s, 9189, 0), 9040, 9184), sh_off, sh_len);

fn tls13_sm_recv_server_hello(s:ints, sh_off:int, sh_len:int, client_priv_off:int) -> ints =
  ints_get(s, 8600, 0) != 1 ? sm_fail(s, 1) :
  sh_len < 42 ? sm_fail(s, 3) :
  sm_has_downgrade_sentinel(s, sh_off) == 1 ? sm_fail(s, 4) :
  sm_sh_after_parse(tls13_parse_server_hello(s, sh_off, sh_len, 9184), sh_off, sh_len, client_priv_off);

fn sm_recv_hs_msg(s:ints, msg_off:int, msg_len:int, want_type:int, next_state:int) -> ints =
  msg_len < 4 ? sm_fail(s, 3) :
  sm_u8(s, msg_off) != want_type ? sm_fail(s, 2) :
  sm_u24(s, msg_off + 1) + 4 != msg_len ? sm_fail(s, 3) :
  sm_set_state_if_ok(sm_tx_append(s, msg_off, msg_len), next_state);

fn tls13_sm_recv_encrypted_extensions(s:ints, ee_off:int, ee_len:int) -> ints =
  ints_get(s, 8600, 0) != 2 ? sm_fail(s, 1) :
  sm_recv_hs_msg(s, ee_off, ee_len, 8, 3);

fn tls13_sm_recv_cert_or_cr(s:ints, msg_off:int, msg_len:int) -> ints =
  ints_get(s, 8600, 0) != 3 ? sm_fail(s, 1) :
  msg_len < 4 ? sm_fail(s, 3) :
  sm_u8(s, msg_off) == 13 ? ints_set(sm_recv_hs_msg(s, msg_off, msg_len, 13, 4), 8605, 1) :
  sm_u8(s, msg_off) == 11 ? sm_recv_hs_msg(s, msg_off, msg_len, 11, 5) :
  sm_fail(s, 2);

fn tls13_sm_recv_certificate(s:ints, msg_off:int, msg_len:int) -> ints =
  ints_get(s, 8600, 0) != 4 ? sm_fail(s, 1) :
  sm_recv_hs_msg(s, msg_off, msg_len, 11, 5);

fn tls13_sm_recv_cert_verify(s:ints, msg_off:int, msg_len:int) -> ints =
  ints_get(s, 8600, 0) != 5 ? sm_fail(s, 1) :
  sm_recv_hs_msg(s, msg_off, msg_len, 15, 6);

fn sm_sfin_emit_cfin(s:ints, c_fin_out_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? sm_fail(s, 3) :
  let s0 = sm_w8(sm_w8(sm_w8(sm_w8(s, c_fin_out_off, 20), c_fin_out_off + 1, 0), c_fin_out_off + 2, 0), c_fin_out_off + 3, 32) in
  ints_set(ints_set(ints_set(sm_copy(s0, 9136, c_fin_out_off + 4, 32), 8604, 2), 8607, 0), 8600, 7);

fn sm_sfin_derive_app_and_cfin(s:ints, c_fin_out_off:int) -> ints =
  let s0 = tls13_master_secret(s, 8672, 8704) in
  let s1 = tls13_derive_secret(sm_label_ap_traffic(s0, 0), 8704, 9168, 12, 9072, 8888) in
  let s2 = tls13_derive_secret(sm_label_ap_traffic(s1, 1), 8704, 9168, 12, 9072, 8920) in
  let s3 = tls13_traffic_keys(s2, 8888, 8952, 8984) in
  let s4 = tls13_traffic_keys(s3, 8920, 8996, 9028) in
  let s5 = tls13_finished_key(s4, 8736, 9104) in
  sm_sfin_emit_cfin(tls13_finished_verify_data(s5, 9104, 9072, 9136), c_fin_out_off);

fn sm_sfin_app_if_ok(s:ints, c_fin_out_off:int) -> ints =
  ints_get(s, 8601, 0) != 1 ? s : sm_sfin_derive_app_and_cfin(s, c_fin_out_off);

fn sm_sfin_post_hash_if_ok(s:ints, c_fin_out_off:int) -> ints =
  ints_get(s, 8601, 0) != 1 ? s : sm_sfin_app_if_ok(sm_tx_hash(s), c_fin_out_off);

fn sm_sfin_after_verify(s:ints, msg_off:int, msg_len:int, c_fin_out_off:int) -> ints =
  ints_get(s, 9199, 0) != 0 ? sm_fail(s, 6) :
  sm_sfin_post_hash_if_ok(sm_tx_append(s, msg_off, msg_len), c_fin_out_off);

fn sm_sfin_ct_check(s:ints, msg_off:int, msg_len:int, c_fin_out_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? sm_fail(s, 3) :
  sm_sfin_after_verify(sm_ct_eq(s, 9136, msg_off + 4, 32), msg_off, msg_len, c_fin_out_off);

fn sm_sfin_after_hash(s:ints, msg_off:int, msg_len:int, c_fin_out_off:int) -> ints =
  ints_get(s, 8601, 0) != 1 ? s :
  sm_sfin_ct_check(tls13_finished_verify_data(tls13_finished_key(s, 8768, 9104), 9104, 9072, 9136), msg_off, msg_len, c_fin_out_off);

fn tls13_sm_recv_server_finished(s:ints, msg_off:int, msg_len:int, c_fin_out_off:int) -> ints =
  ints_get(s, 8600, 0) != 6 ? sm_fail(s, 1) :
  msg_len != 36 ? sm_fail(s, 3) :
  sm_u8(s, msg_off) != 20 ? sm_fail(s, 2) :
  sm_u24(s, msg_off + 1) != 32 ? sm_fail(s, 3) :
  sm_sfin_after_hash(sm_tx_hash(s), msg_off, msg_len, c_fin_out_off);

fn tls13_sm_close(s:ints) -> ints =
  ints_set(s, 8600, 8);
