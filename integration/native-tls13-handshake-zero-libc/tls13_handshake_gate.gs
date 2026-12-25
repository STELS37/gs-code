// Pure-GS zero-libc gate exercising std/tls13 ClientHello/ServerHello framing,
// HKDF-Label geometry, and record-layer encrypt/decrypt contracts.
import std/tls13

fn tls13_gate_main(ch_sid:int, ch_suites:int, ch_exts:int, sh_sid:int, sh_exts:int, pt_len:int, pad_len:int, suite:int) -> int =
  let ch_total = std_tls13_handshake_total_bytes(std_tls13_client_hello_body_bytes(ch_sid, ch_suites, ch_exts)) in
  let sh_total = std_tls13_handshake_total_bytes(std_tls13_server_hello_body_bytes(sh_sid, sh_exts)) in
  let rec_enc = std_tls13_record_encrypt_len(pt_len, pad_len) in
  let rec_ok = std_tls13_record_len_ok(std_tls13_ct_application_data(), std_tls13_legacy_version(), rec_enc) in
  let hrr_ok = std_tls13_is_hrr_marker(207, 33, 173, 116) in
  let hrr_bad = std_tls13_is_hrr_marker(1, 2, 3, 4) in
  let ks_ok = std_tls13_x25519_key_share_bytes() in
  let klen = std_tls13_key_len_for_suite(suite) in
  let lbl = std_tls13_hkdf_label_len(7, 32) in
  let nonce = std_tls13_nonce_word(16, 1) in
  let st_ok = std_tls13_key_schedule_stage_valid(1) in
  let st_bad = std_tls13_key_schedule_stage_valid(3) in
  (rec_ok == 1 && hrr_ok == 1 && hrr_bad == 0 && st_ok == 1 && st_bad == 0 &&
   ks_ok == 36 && klen == 32 && lbl == 49 && nonce == 17)
    ? (ch_total * 1000 + sh_total + rec_enc)
    : -1;
