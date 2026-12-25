// Deterministic Pure-GS Zero-Libc WSS (RFC 6455 over TLS 1.3 X25519 1-RTT) Client Gate
// Reuses read-only without duplication:
//   - std/{binary,sha1,base64,sha256,hmac,hkdf,chacha20,poly1305}
//   - ../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs
//   - ../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs
//
// Seccomp-BPF contract (synced with effect_seccomp_plan.gs / 4f712df7):
//   EF_TIME    = 8
//   EF_NET_TCP = 64
//   EF_MASK    = EF_NET_TCP | EF_TIME = 72
//
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
// Memory layout (disjoint workspaces):
//   s[0..2047]     : std/sha1 + std/base64 workspace
//   s[2100..2299]  : WS key, GUID, expected/actual Sec-WebSocket-Accept
//   s[2300..2799]  : HTTP/1.1 Upgrade request & response buffers
//   s[2800..3599]  : WS frame tx/rx/payload/mask buffers
//   s[3600..3799]  : WS fragment reassembly & status slots
//   s[4800..10223] : TLS 1.3 X25519 1-RTT state machine workspace
//   s[10240..10247]: Output summary ABI:
//     s[10240] = ok (1 = ALL PASS, 0 = FAIL)
//     s[10241] = checks_passed
//     s[10242] = checks_total (24)
//     s[10243] = first_fail_id (0 = none)
//     s[10244] = handshake_ok
//     s[10245] = frame_codec_ok
//     s[10246] = tls13_sec_ok
//     s[10247] = seccomp_mask (72)
//   s[10248..10263]: Gate scratch slots
//
// Strict single-use linear `ints` parameter passing & `iterate` without recursion.

import std/binary
import std/sha1
import std/base64
import std/sha256
import std/hmac
import std/hkdf
import std/chacha20
import std/poly1305
import "../tls13-pure-gs/tls13_kdf.gs"
import "../tls13-pure-gs/tls13_record.gs"
import "../tls13-pure-gs/tls13_handshake.gs"
import "../tls13-pure-gs/x25519-1rtt/tls13_x25519.gs"
import "../tls13-pure-gs/x25519-1rtt/tls13_1rtt_sm.gs"

// ---- Low-level byte & comparison helpers ----
fn ws_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn ws_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn ws_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  ws_w(ws_w(ws_w(ws_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);
fn ws_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  ws_w4(ws_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn ws_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ws_w(s, dst + i, ws_u(s, src + i));
fn ws_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n > 0 ? iterate(ws_copy_step, n, s, src, dst) : s;

fn ws_zero_step(s:ints, i:int, dst:int) -> ints = ws_w(s, dst + i, 0);
fn ws_zero(s:ints, dst:int, n:int) -> ints =
  n > 0 ? iterate(ws_zero_step, n, s, dst) : s;

fn ws_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (ws_u(s, a + i) ^ ws_u(s, b + i));
fn ws_eq_n(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(ws_eq_step, n, 0, s, a, b) == 0 ? 1 : 0);

// Case-insensitive ASCII byte equality for HTTP header matching
fn ws_lc(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;
fn ws_eqi_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (ws_lc(ws_u(s, a + i)) ^ ws_lc(ws_u(s, b + i)));
fn ws_eqi_n(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(ws_eqi_step, n, 0, s, a, b) == 0 ? 1 : 0);

// Substring search (returns 1 if needle[0..nlen-1] found in hay[0..hlen-1])
fn ws_find_step(found:int, i:int, s:ints, h_off:int, n_off:int, n_len:int, ci:int) -> int =
  found >= 0 ? found :
  ((ci == 1 ? ws_eqi_n(s, h_off + i, n_off, n_len) : ws_eq_n(s, h_off + i, n_off, n_len)) == 1 ? i : -1);
fn ws_find(s:ints, h_off:int, h_len:int, n_off:int, n_len:int, ci:int) -> int =
  (n_len <= 0 || n_len > h_len) ? -1 :
  iterate(ws_find_step, h_len - n_len + 1, -1, s, h_off, n_off, n_len, ci);

// ---- Gate accounting helpers ----
fn ws_rec(s:ints, id:int, pass:int) -> ints =
  let tot = ints_get(s, 10242, 0) + 1 in
  let okp = ints_get(s, 10241, 0) + (pass == 1 ? 1 : 0) in
  let ff = ints_get(s, 10243, 0) in
  let nff = (ff == 0 && pass != 1) ? id : ff in
  ints_set(ints_set(ints_set(s, 10242, tot), 10241, okp), 10243, nff);

fn ws_rec_cat(s:ints, cat_off:int, pass:int) -> ints =
  let prev = ints_get(s, cat_off, 1) in
  ints_set(s, cat_off, prev & pass);

fn ws_rec_pair(s:ints, id:int, cat_off:int, pass:int) -> ints =
  ws_rec_cat(ws_rec(s, id, pass), cat_off, pass);

// ---- Seccomp-BPF contract helper (synced with effect_seccomp_plan.gs) ----
fn ws_eff_has(mask:int, bit:int) -> int = ((mask & bit) != 0) ? 1 : 0;
fn ws_eff_allowed(mask:int, nr:int) -> int =
  (nr == 60 || nr == 231 || nr == 0 || nr == 1 || nr == 9) ? 1 :
  (nr == 228 ? ws_eff_has(mask, 8) :
  ((nr == 3 || nr == 257) ? (((mask & 48) != 0) ? 1 : 0) :
  ((nr == 41 || nr == 232) ? ws_eff_has(mask, 64) :
  (nr == 11 ? ws_eff_has(mask, 128) :
  ((nr == 58 || nr == 59 || nr == 61 || nr == 293) ? ws_eff_has(mask, 256) : 0)))));
fn ws_eff_valid_mask(mask:int) -> int =
  (mask < 0 || mask > 504 || (mask & 7) != 0) ? 0 : 1;

// ---- RFC 6455 §1.3 Sec-WebSocket-Accept = Base64(SHA-1(Key || GUID)) ----
// Writes 36-byte GUID "258EAFA5-E914-47DA-95CA-C5AB0DC85B11" at s[dst..dst+35]
fn ws_load_guid(s:ints, dst:int) -> ints =
  let s0 = ws_w8(s, dst, 50, 53, 56, 69, 65, 70, 65, 53) in
  let s1 = ws_w8(s0, dst + 8, 45, 69, 57, 49, 52, 45, 52, 55) in
  let s2 = ws_w8(s1, dst + 16, 68, 65, 45, 57, 53, 67, 65, 45) in
  let s3 = ws_w8(s2, dst + 24, 67, 53, 65, 66, 48, 68, 67, 56) in
  ws_w4(s3, dst + 32, 53, 66, 49, 49);

// RFC 6455 §1.3 test key "dGhlIHNhbXBsZSBub25jZQ==" (24B) at s[dst..dst+23]
fn ws_load_rfc_key(s:ints, dst:int) -> ints =
  let s0 = ws_w8(s, dst, 100, 71, 104, 108, 73, 72, 78, 104) in
  let s1 = ws_w8(s0, dst + 8, 98, 88, 66, 115, 90, 83, 66, 117) in
  ws_w8(s1, dst + 16, 98, 50, 53, 106, 90, 81, 61, 61);

// Expected accept "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=" (28B) at s[dst..dst+27]
fn ws_load_rfc_accept(s:ints, dst:int) -> ints =
  let s0 = ws_w8(s, dst, 115, 51, 112, 80, 76, 77, 66, 105) in
  let s1 = ws_w8(s0, dst + 8, 84, 120, 97, 81, 57, 107, 89, 71) in
  let s2 = ws_w8(s1, dst + 16, 122, 122, 104, 90, 82, 98, 75, 43) in
  ws_w4(s2, dst + 24, 120, 79, 111, 61);

// Compute Sec-WebSocket-Accept from key at s[key_off..key_off+key_len-1],
// copy 28-byte Base64 output to s[out_off..out_off+27], and store ok in s[st_off], len in s[st_off+1].
fn ws_accept_finish(s:ints, out_off:int, st_off:int) -> ints =
  let ok = (ints_get(s, 2040, 0) == 1 && ints_get(s, 2041, 0) == 28) ? 1 : 0 in
  let ol = ints_get(s, 2041, 0) in
  let s0 = ok == 1 ? ws_copy(s, 1024, out_off, 28) : s in
  ints_set(ints_set(s0, st_off, ok), st_off + 1, ol);

fn ws_compute_accept(s:ints, key_off:int, key_len:int, out_off:int, st_off:int) -> ints =
  let s0 = ws_copy(s, key_off, 128, key_len) in
  let s1 = ws_load_guid(s0, 128 + key_len) in
  let s2 = std_sha1_run(s1, 128, key_len + 36) in
  let s3 = ws_copy(s2, 32, 0, 20) in
  let s4 = std_base64_run(s3, 0, 20, 0) in
  ws_accept_finish(s4, out_off, st_off);

// ---- HTTP/1.1 WebSocket Upgrade Request Builder & Response Validator ----
// Builds minimal valid RFC 6455 GET /ws HTTP/1.1 Upgrade request at s[out_off..].
// Returns length in s[st_off].
fn ws_build_upgrade_req(s:ints, key_off:int, key_len:int, out_off:int, st_off:int) -> ints =
  // "GET /ws HTTP/1.1\r\n" (18B)
  let s0 = ws_w8(s, out_off, 71, 69, 84, 32, 47, 119, 115, 32) in
  let s1 = ws_w8(s0, out_off + 8, 72, 84, 84, 80, 47, 49, 46, 49) in
  let s2 = ws_w(ws_w(s1, out_off + 16, 13), out_off + 17, 10) in
  // "Upgrade: websocket\r\n" (20B)
  let s3 = ws_w8(s2, out_off + 18, 85, 112, 103, 114, 97, 100, 101, 58) in
  let s4 = ws_w8(s3, out_off + 26, 32, 119, 101, 98, 115, 111, 99, 107) in
  let s5 = ws_w4(s4, out_off + 34, 101, 116, 13, 10) in
  // "Connection: Upgrade\r\n" (21B)
  let s6 = ws_w8(s5, out_off + 38, 67, 111, 110, 110, 101, 99, 116, 105) in
  let s7 = ws_w8(s6, out_off + 46, 111, 110, 58, 32, 85, 112, 103, 114) in
  let s8 = ws_w4(s7, out_off + 54, 97, 100, 101, 13) in
  let s9 = ws_w(s8, out_off + 58, 10) in
  // "Sec-WebSocket-Version: 13\r\n" (27B)
  let s10 = ws_w8(s9, out_off + 59, 83, 101, 99, 45, 87, 101, 98, 83) in
  let s11 = ws_w8(s10, out_off + 67, 111, 99, 107, 101, 116, 45, 86, 101) in
  let s12 = ws_w8(s11, out_off + 75, 114, 115, 105, 111, 110, 58, 32, 49) in
  let s13 = ws_w(ws_w(ws_w(s12, out_off + 83, 51), out_off + 84, 13), out_off + 85, 10) in
  // "Sec-WebSocket-Key: " (19B)
  let s14 = ws_w8(s13, out_off + 86, 83, 101, 99, 45, 87, 101, 98, 83) in
  let s15 = ws_w8(s14, out_off + 94, 111, 99, 107, 101, 116, 45, 75, 101) in
  let s16 = ws_w(ws_w(ws_w(s15, out_off + 102, 121), out_off + 103, 58), out_off + 104, 32) in
  let s17 = ws_copy(s16, key_off, out_off + 105, key_len) in
  let p = out_off + 105 + key_len in
  let s18 = ws_w4(s17, p, 13, 10, 13, 10) in
  ints_set(s18, st_off, 105 + key_len + 4);

// Validates HTTP/1.1 101 Upgrade response at s[resp_off..resp_off+resp_len-1]
// against expected accept hash at s[exp_off..exp_off+27].
// Writes s[st_off]=ok(1/0), s[st_off+1]=err(0=ok, 1=non-101, 2=bad accept, 3=missing upgrade)
fn ws_load_tok_101(s:ints, d:int) -> ints =
  ws_w8(ws_w4(s, d, 72, 84, 84, 80), d + 4, 47, 49, 46, 49, 32, 49, 48, 49);
fn ws_load_tok_upg(s:ints, d:int) -> ints =
  let s0 = ws_w8(s, d, 117, 112, 103, 114, 97, 100, 101, 58) in
  let s1 = ws_w8(s0, d + 8, 32, 119, 101, 98, 115, 111, 99, 107) in
  ws_w(ws_w(s1, d + 16, 101), d + 17, 116);
fn ws_load_tok_acc_hdr(s:ints, d:int) -> ints =
  let s0 = ws_w8(s, d, 115, 101, 99, 45, 119, 101, 98, 115) in
  let s1 = ws_w8(s0, d + 8, 111, 99, 107, 101, 116, 45, 97, 99) in
  ws_w4(ws_w(s1, d + 16, 99), d + 17, 101, 112, 116, 58);

fn ws_validate_upgrade_resp(s:ints, resp_off:int, resp_len:int, exp_off:int, st_off:int) -> ints =
  let s0 = ws_load_tok_101(s, 2700) in
  let s1 = ws_load_tok_upg(s0, 2720) in
  let s2 = ws_load_tok_acc_hdr(s1, 2744) in
  let is_101 = (resp_len >= 12 && ws_eq_n(s2, resp_off, 2700, 12) == 1) ? 1 : 0 in
  let has_upg = ws_find(s2, resp_off, resp_len, 2720, 18, 1) >= 0 ? 1 : 0 in
  let acc_pos = ws_find(s2, resp_off, resp_len, 2744, 21, 1) in
  let acc_val_off = acc_pos >= 0 ? (resp_off + acc_pos + 21) : -1 in
  let acc_skip = (acc_val_off >= 0 && ws_u(s2, acc_val_off) == 32) ? 1 : 0 in
  let av = acc_val_off >= 0 ? (acc_val_off + acc_skip) : -1 in
  let acc_ok = (av >= 0 && (av + 28) <= (resp_off + resp_len) && ws_eq_n(s2, av, exp_off, 28) == 1) ? 1 : 0 in
  let err = is_101 == 0 ? 1 : (has_upg == 0 ? 3 : (acc_ok == 0 ? 2 : 0)) in
  ints_set(ints_set(s2, st_off, err == 0 ? 1 : 0), st_off + 1, err);

// ---- RFC 6455 Frame Codec (encode/decode/mask/unmask/validate) ----
// Mask/unmask payload bytes using 4-byte masking key at s[mask_off..mask_off+3]
fn ws_xor_step(s:ints, i:int, src:int, dst:int, mask_off:int) -> ints =
  ws_w(s, dst + i, ws_u(s, src + i) ^ ws_u(s, mask_off + (i & 3)));
fn ws_xor_apply(s:ints, src:int, dst:int, n:int, mask_off:int) -> ints =
  n > 0 ? iterate(ws_xor_step, n, s, src, dst, mask_off) : s;

// Valid RFC 6455 §7.4.1 close status codes (for client validation)
fn ws_close_code_valid(code:int) -> int =
  (code == 1000 || code == 1001 || code == 1002 || code == 1003 ||
   code == 1007 || code == 1008 || code == 1009 || code == 1010 ||
   code == 1011 || (code >= 3000 && code <= 4999)) ? 1 : 0;

// Encode client-to-server masked frame (FIN, opcode, payload len, 4B mask key).
// Supports 7-bit (<126), 16-bit (126..65535), and explicit 64-bit mode via force64=1.
// Writes wire bytes to s[out_off..], stores frame_len in s[st_off].
fn ws_encode_frame(s:ints, fin:int, opcode:int, masked:int, mask_off:int, pl_off:int, pl_len:int, force64:int, out_off:int, st_off:int) -> ints =
  let b0 = ((fin & 1) << 7) | (opcode & 15) in
  let mbit = (masked & 1) << 7 in
  let len_mode = (force64 == 1) ? 2 : (pl_len <= 125 ? 0 : 1) in
  let hdr_len = len_mode == 0 ? 2 : (len_mode == 1 ? 4 : 10) in
  let s0 = ws_w(s, out_off, b0) in
  let s1 = len_mode == 0 ?
    ws_w(s0, out_off + 1, mbit | pl_len) :
    (len_mode == 1 ?
      ws_w(ws_w(ws_w(s0, out_off + 1, mbit | 126), out_off + 2, (pl_len >> 8) & 255), out_off + 3, pl_len & 255) :
      ws_w8(ws_w(s0, out_off + 1, mbit | 127), out_off + 2, 0, 0, 0, 0, 0, 0, (pl_len >> 8) & 255, pl_len & 255)) in
  let mpos = out_off + hdr_len in
  let s2 = (masked & 1) == 1 ? ws_copy(s1, mask_off, mpos, 4) : s1 in
  let ppos = mpos + ((masked & 1) == 1 ? 4 : 0) in
  let s3 = (masked & 1) == 1 ? ws_xor_apply(s2, pl_off, ppos, pl_len, mask_off) : ws_copy(s2, pl_off, ppos, pl_len) in
  ints_set(s3, st_off, (ppos - out_off) + pl_len);

// Decode & strictly validate a WebSocket frame from s[in_off..in_off+in_len-1].
// expect_masked: 0 for server->client (rejects MASK=1), 1 for client->server (allows/unmasks).
// Status written to s[st_off..st_off+4]:
//   [0]=ok(1/0), [1]=err(0=ok, 10=truncated, 11=bad_mask, 12=rsv_nonzero, 13=frag_ctrl, 14=ctrl_too_big, 15=bad_close_code)
//   [2]=fin, [3]=opcode, [4]=payload_len
fn ws_decode_finish(s:ints, ok:int, err:int, fin:int, op:int, plen:int, hdr_end:int, masked:int, pl_out:int, st_off:int) -> ints =
  let s0 = (ok == 1 && plen > 0) ?
    (masked == 1 ? ws_xor_apply(s, hdr_end + 4, pl_out, plen, hdr_end) : ws_copy(s, hdr_end, pl_out, plen)) :
    s in
  ints_set(ints_set(ints_set(ints_set(ints_set(s0, st_off, ok), st_off + 1, err), st_off + 2, fin), st_off + 3, op), st_off + 4, plen);

fn ws_decode_frame(s:ints, in_off:int, in_len:int, expect_masked:int, pl_out:int, st_off:int) -> ints =
  in_len < 2 ? ws_decode_finish(s, 0, 10, 0, 0, 0, 0, 0, pl_out, st_off) :
  let b0 = ws_u(s, in_off) in
  let b1 = ws_u(s, in_off + 1) in
  let fin = (b0 >> 7) & 1 in
  let rsv = (b0 >> 4) & 7 in
  let op = b0 & 15 in
  let masked = (b1 >> 7) & 1 in
  let l7 = b1 & 127 in
  let is_ctrl = op >= 8 ? 1 : 0 in
  let plen = l7 <= 125 ? l7 :
    (l7 == 126 ?
      (in_len >= 4 ? ((ws_u(s, in_off + 2) << 8) | ws_u(s, in_off + 3)) : -1) :
      (in_len >= 10 ?
        ((ws_u(s, in_off + 6) << 24) | (ws_u(s, in_off + 7) << 16) | (ws_u(s, in_off + 8) << 8) | ws_u(s, in_off + 9)) :
        -1)) in
  let hdr_len = l7 <= 125 ? 2 : (l7 == 126 ? 4 : 10) in
  let mask_bytes = masked == 1 ? 4 : 0 in
  let total_need = hdr_len + mask_bytes + (plen >= 0 ? plen : 0) in
  let err_pre = rsv != 0 ? 12 :
    ((expect_masked == 0 && masked == 1) ? 11 :
    ((expect_masked == 1 && masked == 0) ? 11 :
    ((is_ctrl == 1 && fin == 0) ? 13 :
    ((is_ctrl == 1 && (l7 > 125 || plen > 125)) ? 14 :
    ((plen < 0 || in_len < total_need) ? 10 : 0))))) in
  let close_bad = (err_pre == 0 && op == 8 && plen >= 2) ?
    (let p0 = in_off + hdr_len + mask_bytes in
     let cb0 = masked == 1 ? (ws_u(s, p0) ^ ws_u(s, in_off + hdr_len)) : ws_u(s, p0) in
     let cb1 = masked == 1 ? (ws_u(s, p0 + 1) ^ ws_u(s, in_off + hdr_len + 1)) : ws_u(s, p0 + 1) in
     ws_close_code_valid((cb0 << 8) | cb1) == 0 ? 1 : 0) : 0 in
  let err = err_pre != 0 ? err_pre : (close_bad == 1 ? 15 : 0) in
  ws_decode_finish(s, err == 0 ? 1 : 0, err, fin, op, plen >= 0 ? plen : 0, in_off + hdr_len, masked, pl_out, st_off);

// ---- TLS 1.3 X25519 1-RTT Test Fixture Helpers (reusing tls13_1rtt_sm.gs) ----
fn wt_load_alice_bob(s:ints) -> ints =
  let s0 = ws_w8(s, 4800, 119, 7, 109, 10, 115, 24, 165, 125) in
  let s1 = ws_w8(s0, 4808, 60, 22, 193, 114, 81, 178, 102, 69) in
  let s2 = ws_w8(s1, 4816, 223, 76, 47, 135, 235, 192, 153, 42) in
  let s3 = ws_w8(s2, 4824, 177, 119, 251, 165, 29, 185, 44, 42) in
  let s4 = ws_w8(s3, 4832, 93, 171, 8, 126, 98, 74, 138, 75) in
  let s5 = ws_w8(s4, 4840, 121, 225, 127, 139, 131, 128, 14, 230) in
  let s6 = ws_w8(s5, 4848, 111, 59, 177, 41, 38, 24, 182, 253) in
  ws_w8(s6, 4856, 28, 47, 139, 39, 255, 136, 224, 235);

fn wt_build_sh_exact(s:ints, pub_off:int, cipher:int, grp:int) -> ints =
  let s0 = ws_w4(s, 5160, 2, 0, 0, 86) in
  let s1 = ws_w4(s0, 5164, 3, 3, 0, 0) in
  let s2 = ws_zero(s1, 5166, 32) in
  let s3 = ws_w(s2, 5198, 0) in
  let s4 = ws_w4(s3, 5199, (cipher >> 8) & 255, cipher & 255, 0, 0) in
  let s5 = ws_w4(s4, 5202, 0, 46, 0, 43) in
  let s6 = ws_w4(s5, 5206, 0, 2, 3, 4) in
  let s7 = ws_w4(s6, 5210, 0, 51, 0, 36) in
  let s8 = ws_w4(s7, 5214, (grp >> 8) & 255, grp & 255, 0, 32) in
  ws_copy(s8, pub_off, 5218, 32);

fn wt_build_hs_msgs(s:ints) -> ints =
  let s0 = ws_w4(s, 5264, 8, 0, 0, 2) in
  let s1 = ws_w4(s0, 5268, 0, 0, 0, 0) in
  let s2 = ws_w8(s1, 5304, 13, 0, 0, 4, 0, 0, 0, 0) in
  let s3 = ws_w8(s2, 5344, 11, 0, 0, 8, 0, 0, 0, 0) in
  let s4 = ws_w4(s3, 5352, 0, 0, 0, 0) in
  let s5 = ws_w8(s4, 5384, 15, 0, 0, 8, 4, 3, 0, 4) in
  ws_w4(s5, 5392, 1, 2, 3, 4);

fn wt_build_valid_sfin(s:ints) -> ints =
  let s0 = sm_tx_hash(s) in
  let s1 = tls13_finished_key(s0, 8768, 9104) in
  let s2 = tls13_finished_verify_data(s1, 9104, 9072, 9136) in
  ws_copy(ws_w4(s2, 5424, 20, 0, 0, 32), 9136, 5428, 32);

// ---- Test Group A: Seccomp + RFC 6455 Handshake (Checks 1..7) ----
fn test_seccomp(s:ints) -> ints =
  let m = 64 | 8 in
  let p = (m == 72 &&
           ws_eff_valid_mask(m) == 1 &&
           ws_eff_allowed(m, 41) == 1 &&
           ws_eff_allowed(m, 228) == 1 &&
           ws_eff_allowed(m, 257) == 0 &&
           ws_eff_allowed(m, 59) == 0 &&
           ws_eff_valid_mask(511) == 0) ? 1 : 0 in
  ws_rec_pair(ints_set(s, 10247, m), 1, 10246, p);

fn test_rfc_accept_chk(s:ints) -> ints =
  let ok = (ints_get(s, 2200, 0) == 1 && ints_get(s, 2201, 0) == 28 && ws_eq_n(s, 2168, 2208, 28) == 1) ? 1 : 0 in
  ws_rec_pair(s, 2, 10244, ok);

fn test_build_upgrade_chk(s:ints) -> ints =
  let req_len = ints_get(s, 2496, 0) in
  // Check "Upgrade: websocket" and "Sec-WebSocket-Key: " present
  let s0 = ws_load_tok_upg(s, 2720) in
  let s1 = ws_w8(ws_w8(s0, 2768, 83, 101, 99, 45, 87, 101, 98, 83), 2776, 111, 99, 107, 101, 116, 45, 75, 101) in
  let ok = (req_len == 133 &&
            ws_find(s1, 2300, req_len, 2720, 18, 1) >= 0 &&
            ws_find(s1, 2300, req_len, 2768, 16, 0) >= 0) ? 1 : 0 in
  ws_rec_pair(s1, 3, 10244, ok);

// Build valid "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: <28B>\r\n\r\n"
fn build_resp_101(s:ints, dst:int, acc_off:int) -> ints =
  // "HTTP/1.1 101 Switching Protocols\r\n" (34B)
  let s0 = ws_w8(s, dst, 72, 84, 84, 80, 47, 49, 46, 49) in
  let s1 = ws_w8(s0, dst + 8, 32, 49, 48, 49, 32, 83, 119, 105) in
  let s2 = ws_w8(s1, dst + 16, 116, 99, 104, 105, 110, 103, 32, 80) in
  let s3 = ws_w8(s2, dst + 24, 114, 111, 116, 111, 99, 111, 108, 115) in
  let s4 = ws_w(ws_w(s3, dst + 32, 13), dst + 33, 10) in
  // "Upgrade: websocket\r\n" (20B)
  let s5 = ws_w8(s4, dst + 34, 85, 112, 103, 114, 97, 100, 101, 58) in
  let s6 = ws_w8(s5, dst + 42, 32, 119, 101, 98, 115, 111, 99, 107) in
  let s7 = ws_w4(s6, dst + 50, 101, 116, 13, 10) in
  // "Sec-WebSocket-Accept: " (22B)
  let s8 = ws_w8(s7, dst + 54, 83, 101, 99, 45, 87, 101, 98, 83) in
  let s9 = ws_w8(s8, dst + 62, 111, 99, 107, 101, 116, 45, 65, 99) in
  let s10 = ws_w4(s9, dst + 70, 99, 101, 112, 116) in
  let s11 = ws_w(ws_w(s10, dst + 74, 58), dst + 75, 32) in
  let s12 = ws_copy(s11, acc_off, dst + 76, 28) in
  ws_w4(s12, dst + 104, 13, 10, 13, 10);

fn test_hs_resp_chk(s:ints, id:int, want_ok:int, want_err:int) -> ints =
  let p = (ints_get(s, 2790, 0) == want_ok && ints_get(s, 2791, 0) == want_err) ? 1 : 0 in
  ws_rec_pair(s, id, 10244, p);

fn test_handshake(s:ints) -> ints =
  // #2: RFC 6455 §1.3 Sec-WebSocket-Accept
  let s0 = ws_load_rfc_accept(ws_load_rfc_key(s, 2100), 2208) in
  let s1 = test_rfc_accept_chk(ws_compute_accept(s0, 2100, 24, 2168, 2200)) in
  // #3: HTTP/1.1 Upgrade request builder
  let s2 = test_build_upgrade_chk(ws_build_upgrade_req(s1, 2100, 24, 2300, 2496)) in
  // #4: Valid 101 response
  let s3 = test_hs_resp_chk(ws_validate_upgrade_resp(build_resp_101(s2, 2500, 2208), 2500, 108, 2208, 2790), 4, 1, 0) in
  // #5: Neg non-101 ("200" instead of "101")
  let s4 = ws_w(ws_w(s3, 2509, 50), 2511, 48) in
  let s5 = test_hs_resp_chk(ws_validate_upgrade_resp(s4, 2500, 108, 2208, 2790), 5, 0, 1) in
  // #6: Neg bad Sec-WebSocket-Accept hash (flip 1 char)
  let s6 = build_resp_101(s5, 2500, 2208) in
  let s7 = ws_w(s6, 2576, 88) in
  let s8 = test_hs_resp_chk(ws_validate_upgrade_resp(s7, 2500, 108, 2208, 2790), 6, 0, 2) in
  // #7: Neg missing Upgrade: websocket ("X" corrupt)
  let s9 = ws_w(build_resp_101(s8, 2500, 2208), 2534, 88) in
  test_hs_resp_chk(ws_validate_upgrade_resp(s9, 2500, 108, 2208, 2790), 7, 0, 3);

// ---- Test Group B: RFC 6455 Frames (Checks 8..20) ----
fn ws_load_hello(s:ints, d:int) -> ints =
  ws_w(ws_w4(s, d, 72, 101, 108, 108), d + 4, 111); // "Hello"
fn ws_load_mask(s:ints, d:int) -> ints =
  ws_w4(s, d, 55, 250, 33, 61); // 0x37 0xfa 0x21 0x3d (RFC 6455 §5.7)
fn ws_fill_pat_step(s:ints, i:int, d:int) -> ints = ws_w(s, d + i, (i * 7 + 13) & 255);
fn ws_fill_pat(s:ints, d:int, n:int) -> ints = iterate(ws_fill_pat_step, n, s, d);

fn ws_chk_dec_ok(s:ints, id:int, want_fin:int, want_op:int, want_len:int, exp_off:int, got_off:int) -> ints =
  let p = (ints_get(s, 3550, 0) == 1 &&
           ints_get(s, 3551, 0) == 0 &&
           ints_get(s, 3552, 0) == want_fin &&
           ints_get(s, 3553, 0) == want_op &&
           ints_get(s, 3554, 0) == want_len &&
           (want_len == 0 || ws_eq_n(s, exp_off, got_off, want_len) == 1)) ? 1 : 0 in
  ws_rec_pair(s, id, 10245, p);

fn ws_chk_dec_err(s:ints, id:int, want_err:int) -> ints =
  let p = (ints_get(s, 3550, 0) == 0 && ints_get(s, 3551, 0) == want_err) ? 1 : 0 in
  ws_rec_pair(s, id, 10245, p);

fn ws_chk_f8(s:ints) -> ints =
  let p = (ints_get(s, 3560, 0) == 11 &&
           ws_u(s, 2900) == 129 && ws_u(s, 2901) == 133 &&
           ws_u(s, 2906) == 127 && ws_u(s, 2907) == 159 &&
           ws_u(s, 2908) == 77 && ws_u(s, 2909) == 81 && ws_u(s, 2910) == 88 &&
           ints_get(s, 3550, 0) == 1 && ws_eq_n(s, 2800, 3300, 5) == 1) ? 1 : 0 in
  ws_rec_pair(s, 8, 10245, p);

fn ws_chk_f11(s:ints) -> ints =
  let p = (ws_u(s, 3001) == 126 && ws_u(s, 3002) == 0 && ws_u(s, 3003) == 126 &&
           ints_get(s, 3550, 0) == 1 && ints_get(s, 3554, 0) == 126 &&
           ws_eq_n(s, 2800, 3300, 126) == 1) ? 1 : 0 in
  ws_rec_pair(s, 11, 10245, p);

fn ws_chk_f12(s:ints) -> ints =
  let p = (ws_u(s, 3001) == 127 && ws_u(s, 3009) == 200 &&
           ints_get(s, 3550, 0) == 1 && ints_get(s, 3554, 0) == 200 &&
           ws_eq_n(s, 2800, 3300, 200) == 1) ? 1 : 0 in
  ws_rec_pair(s, 12, 10245, p);

fn ws_decode_last(s:ints, in_off:int, expect_masked:int, pl_out:int, st_off:int) -> ints =
  let n = ints_get(s, 3560, 0) in
  ws_decode_frame(s, in_off, n, expect_masked, pl_out, st_off);

fn test_frames_pos(s:ints) -> ints =
  // #8: Client-to-server masked text frame "Hello" (RFC 6455 §5.7 wire bytes)
  let s0 = ws_load_mask(ws_load_hello(s, 2800), 2816) in
  let s1 = ws_encode_frame(s0, 1, 1, 1, 2816, 2800, 5, 0, 2900, 3560) in
  let s2 = ws_chk_f8(ws_decode_frame(s1, 2900, 11, 1, 3300, 3550)) in
  // #9: Client-to-server masked binary frame (8B)
  let s3 = ws_fill_pat(s2, 2824, 8) in
  let s4 = ws_encode_frame(s3, 1, 2, 1, 2816, 2824, 8, 0, 2900, 3560) in
  let s5 = ws_chk_dec_ok(ws_decode_last(s4, 2900, 1, 3300, 3550), 9, 1, 2, 8, 2824, 3300) in
  // #10: Server-to-client unmasked text frame "Hello"
  let s6 = ws_encode_frame(s5, 1, 1, 0, 2816, 2800, 5, 0, 2900, 3560) in
  let s7 = ws_chk_dec_ok(ws_decode_last(s6, 2900, 0, 3300, 3550), 10, 1, 1, 5, 2800, 3300) in
  // #11: Extended 16-bit payload length (len=126)
  let s8 = ws_fill_pat(s7, 2800, 126) in
  let s9 = ws_encode_frame(s8, 1, 2, 0, 2816, 2800, 126, 0, 3000, 3560) in
  let s10 = ws_chk_f11(ws_decode_last(s9, 3000, 0, 3300, 3550)) in
  // #12: Extended 64-bit payload length (force64=1, len=200)
  let s11 = ws_fill_pat(s10, 2800, 200) in
  let s12 = ws_encode_frame(s11, 1, 2, 0, 2816, 2800, 200, 1, 3000, 3560) in
  ws_chk_f12(ws_decode_last(s12, 3000, 0, 3300, 3550));

fn ws_chk_f14(s:ints) -> ints =
  let code_ok = ((ws_u(s, 3300) << 8) | ws_u(s, 3301)) == 1000 ? 1 : 0 in
  let p = (ints_get(s, 3550, 0) == 1 && ints_get(s, 3553, 0) == 8 && code_ok == 1 && ws_close_code_valid(1002) == 1) ? 1 : 0 in
  ws_rec_pair(s, 14, 10245, p);

fn ws_save_f1(s:ints) -> ints =
  ints_set(s, 10248, (ints_get(s, 3550, 0) == 1 && ints_get(s, 3552, 0) == 0 && ints_get(s, 3553, 0) == 1) ? 1 : 0);
fn ws_save_f2(s:ints) -> ints =
  ints_set(s, 10249, (ints_get(s, 3550, 0) == 1 && ints_get(s, 3552, 0) == 0 && ints_get(s, 3553, 0) == 0) ? 1 : 0);
fn ws_chk_f15(s:ints) -> ints =
  let f3_ok = (ints_get(s, 3550, 0) == 1 && ints_get(s, 3552, 0) == 1 && ints_get(s, 3553, 0) == 0) ? 1 : 0 in
  let p = (ints_get(s, 10248, 0) == 1 && ints_get(s, 10249, 0) == 1 && f3_ok == 1 && ws_eq_n(s, 2840, 3600, 8) == 1) ? 1 : 0 in
  ws_rec_pair(s, 15, 10245, p);

fn test_frames_ctrl_frag(s:ints) -> ints =
  // #13: Ping (0x9) -> Pong (0xA) payload echo "hi"
  let s0 = ws_w(ws_w(s, 2800, 104), 2801, 105) in
  let s1 = ws_encode_frame(s0, 1, 9, 1, 2816, 2800, 2, 0, 2900, 3560) in
  let s2 = ws_decode_last(s1, 2900, 1, 3300, 3550) in
  let s3 = ws_encode_frame(s2, 1, 10, 0, 2816, 3300, 2, 0, 2950, 3560) in
  let s4 = ws_decode_last(s3, 2950, 0, 3320, 3550) in
  let s5 = ws_chk_dec_ok(s4, 13, 1, 10, 2, 2800, 3320) in
  // #14: Close frame (0x8) with valid code 1000 (0x03 0xE8)
  let s6 = ws_w(ws_w(s5, 2800, 3), 2801, 232) in
  let s7 = ws_encode_frame(s6, 1, 8, 0, 2816, 2800, 2, 0, 2900, 3560) in
  let s8 = ws_chk_f14(ws_decode_last(s7, 2900, 0, 3300, 3550)) in
  // #15: Fragmented text reassembly: "Hel" (op=1,fin=0) + "lo " (op=0,fin=0) + "WS" (op=0,fin=1)
  let s9 = ws_w8(s8, 2840, 72, 101, 108, 108, 111, 32, 87, 83) in
  let s10 = ws_save_f1(ws_decode_frame(ws_encode_frame(s9, 0, 1, 0, 2816, 2840, 3, 0, 2900, 3560), 2900, 5, 0, 3600, 3550)) in
  let s11 = ws_save_f2(ws_decode_frame(ws_encode_frame(s10, 0, 0, 0, 2816, 2843, 3, 0, 2900, 3560), 2900, 5, 0, 3603, 3550)) in
  ws_chk_f15(ws_decode_frame(ws_encode_frame(s11, 1, 0, 0, 2816, 2846, 2, 0, 2900, 3560), 2900, 4, 0, 3606, 3550));

fn test_frames_neg(s:ints) -> ints =
  // #16: Neg masked server-to-client frame -> err=11
  let s0 = ws_load_mask(ws_load_hello(s, 2800), 2816) in
  let s1 = ws_encode_frame(s0, 1, 1, 1, 2816, 2800, 5, 0, 2900, 3560) in
  let s2 = ws_chk_dec_err(ws_decode_frame(s1, 2900, 11, 0, 3300, 3550), 16, 11) in
  // #17: Neg RSV1 bit set (0xC1 = FIN|RSV1|TEXT) -> err=12
  let s3 = ws_w(ws_encode_frame(s2, 1, 1, 0, 2816, 2800, 5, 0, 2900, 3560), 2900, 193) in
  let s4 = ws_chk_dec_err(ws_decode_frame(s3, 2900, 7, 0, 3300, 3550), 17, 12) in
  // #18: Neg fragmented control frame (ping FIN=0) -> err=13
  let s5 = ws_encode_frame(s4, 0, 9, 0, 2816, 2800, 2, 0, 2900, 3560) in
  let s6 = ws_chk_dec_err(ws_decode_frame(s5, 2900, 4, 0, 3300, 3550), 18, 13) in
  // #19: Neg control frame payload > 125B -> err=14
  let s7 = ws_encode_frame(s6, 1, 9, 0, 2816, 2800, 126, 0, 3000, 3560) in
  let s8 = ws_chk_dec_err(ws_decode_last(s7, 3000, 0, 3300, 3550), 19, 14) in
  // #20: Neg invalid close status code 1005 (0x03 0xED) -> err=15
  let s9 = ws_w(ws_w(s8, 2800, 3), 2801, 237) in
  let s10 = ws_encode_frame(s9, 1, 8, 0, 2816, 2800, 2, 0, 2900, 3560) in
  ws_chk_dec_err(ws_decode_frame(s10, 2900, 4, 0, 3300, 3550), 20, 15);

// ---- Test Group C: TLS 1.3 X25519 1-RTT Transport & Security (Checks 21..24) ----
fn wt_chk_hs(s:ints) -> ints =
  let p = (ints_get(s, 8600, 0) == 7 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8604, 0) == 2) ? 1 : 0 in
  ws_rec_pair(s, 21, 10246, p);

fn wt_chk_wss_rt(s:ints) -> ints =
  // s[4992] = record_open ok, s[5900..5910] = decrypted masked WS frame (11B)
  let s0 = ws_decode_frame(s, 5900, 11, 1, 3350, 3550) in
  let p = (ints_get(s0, 4992, 0) == 1 &&
           ints_get(s0, 3550, 0) == 1 &&
           ints_get(s0, 3553, 0) == 1 &&
           ints_get(s0, 3554, 0) == 5 &&
           ws_eq_n(s0, 2800, 3350, 5) == 1) ? 1 : 0 in
  ws_rec_pair(s0, 22, 10246, p);

fn wt_chk_downgrade(s:ints) -> ints =
  ws_rec_pair(s, 23, 10246, (ints_get(s, 8600, 0) == 8 && ints_get(s, 8602, 0) == 4) ? 1 : 0);

fn wt_chk_tamper(s:ints) -> ints =
  ws_rec_pair(s, 24, 10246, ints_get(s, 4992, 0) == 0 ? 1 : 0);

fn wt_open_sealed(s:ints) -> ints =
  let rlen = ints_get(s, 4994, 0) in
  tls13_record_open(s, 8952, 8984, 0, 5700, rlen, 5900, 4992);

fn wt_tamper_open(s:ints) -> ints =
  let rlen = ints_get(s, 4994, 0) in
  let s0 = ws_w(s, 5708, ws_u(s, 5708) ^ 1) in
  tls13_record_open(s0, 8952, 8984, 0, 5700, rlen, 5900, 4992);

fn test_wss_tls13(s:ints) -> ints =
  // #21: Full TLS 1.3 X25519 1-RTT client handshake
  let s0 = tls13_x25519_base(wt_build_hs_msgs(wt_load_alice_bob(ws_zero(s, 5008, 32))), 4832, 4928, 4992) in
  let s1 = tls13_sm_send_client_hello(tls13_sm_init(s0), 5008, 4800, 4864, 5040) in
  let s2 = tls13_sm_recv_server_hello(wt_build_sh_exact(s1, 4928, 4867, 29), 5160, 90, 4800) in
  let s3 = tls13_sm_recv_encrypted_extensions(s2, 5264, 6) in
  let s4 = tls13_sm_recv_cert_or_cr(s3, 5344, 12) in
  let s5 = tls13_sm_recv_cert_verify(s4, 5384, 12) in
  let s6 = wt_chk_hs(tls13_sm_recv_server_finished(wt_build_valid_sfin(s5), 5424, 36, 5472)) in
  // #22: Seal masked WS "Hello" frame (11B) in TLS 1.3 record (type=23), open & decode
  let s7 = ws_load_mask(ws_load_hello(s6, 2800), 2816) in
  let s8 = ws_encode_frame(s7, 1, 1, 1, 2816, 2800, 5, 0, 5600, 3560) in
  let s9 = tls13_record_seal(s8, 8952, 8984, 0, 23, 5600, 11, 0, 5700, 4992) in
  let s10 = wt_chk_wss_rt(wt_open_sealed(s9)) in
  // #24: Neg AEAD tamper (1-bit flip in ciphertext byte inside sealed record)
  let s11 = wt_chk_tamper(wt_tamper_open(s10)) in
  // #23: Neg TLS 1.3 downgrade sentinel DOWNGRD\x01
  let s12 = ws_w8(wt_build_sh_exact(tls13_sm_send_client_hello(tls13_sm_init(s11), 5008, 4800, 4864, 5040), 4928, 4867, 29), 5166 + 24, 68, 79, 87, 78, 71, 82, 68, 1) in
  wt_chk_downgrade(tls13_sm_recv_server_hello(s12, 5160, 90, 4800));

fn finalize(s:ints) -> ints =
  let ok = (ints_get(s, 10241, 0) == 24 && ints_get(s, 10242, 0) == 24 && ints_get(s, 10243, 0) == 0) ? 1 : 0 in
  ints_set(s, 10240, ok);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    10240, 0), 10241, 0), 10242, 0), 10243, 0),
    10244, 1), 10245, 1), 10246, 1), 10247, 72) in
  finalize(test_wss_tls13(test_frames_neg(test_frames_ctrl_frag(test_frames_pos(test_handshake(test_seccomp(s0)))))));
