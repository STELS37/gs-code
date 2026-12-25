// Unified Pure-GS Zero-Libc AMQPS Client Gate (AMQP 0-9-1 + TLS 1.3 1-RTT + X.509 v3 DER)
// Subsystem: selfhost-pure-gs/integrations/amqps-unified-client-pure-gs/
//
// Read-only reuse (untouched):
//   - selfhost-pure-gs/integrations/tls13-x509-full-client/x509_der_verifier_lib.gs (d0018d35)
//   - selfhost-pure-gs/integrations/tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs
//   - selfhost-pure-gs/integrations/tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs
//   - selfhost-pure-gs/gates/effect-seccomp/effect_seccomp_plan.gs (7ec15ad / 4f712df7)
//   - std/{binary,sha256,hmac,hkdf,chacha20,poly1305}
//
// Compiler flags:
//   gs_driver_p3.elf --det-compile \
//     amqps_unified_client_gate.gs amqps_unified_client_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
//
// Strict single-use linear `ints` discipline: every `ints`-returning `let` binding
// is used exactly once. Zero recursion (all loops use `iterate`).
// Seccomp-BPF contract: EF_NET_TCP | EF_TIME = 64 | 8 = 72 (77 BPF insns).

import std/binary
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
import "../../gates/effect-seccomp/effect_seccomp_plan.gs"
import "../tls13-x509-full-client/x509_der_verifier_lib.gs"

// --- Memory Map (geo = 16384) ---
// 0..99         : X.509 verifier state/output
// 1024..4095    : X.509 3-cert DER chain (leaf=1024, inter=2048, root=3072)
// 4096..4799    : hostname string buffer
// 4800..5799    : TLS 1.3 keys, handshake msgs, scratch
// 8600..9200    : TLS 1.3 1-RTT SM state & derived keys
// 11000..11063  : AMQP 0-9-1 state & metadata
//   11000 conn_state, 11001 ch_state, 11002 active_ch, 11003 frame_max,
//   11004 amqp_ok, 11005 amqp_err, 11006 dec_ft, 11007 dec_ch,
//   11008 dec_plen, 11009 dec_poff, 11010 dec_cid, 11011 dec_mid,
//   11012 enc_len, 11013 pub_count, 11014 ack_count, 11015 dec_fend,
//   11016 dec_total, 11017 dec_body_size, 11018 x_err_saved, 11019 x_ok_saved,
//   11020 tls_can_send, 11021 tls_seq
// 11200..11455  : AMQP payload staging buffer (256 B)
// 11500..11755  : AMQP encoded wire frame buffer (256 B)
// 11800..12055  : TLS-sealed ciphertext buffer (256 B)
// 12100..12355  : TLS-opened plaintext AMQP frame buffer (256 B)
// 12800..12815  : Gate summary (ok, passed, total=32, first_fail, marks 1..5, mask=72, magic, ver=1, bpf=77, fmax=4096)
// 12901..12932  : Per-check PASS(1)/FAIL(0) slots

// --- Low-level helpers ---
fn u_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn u_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn u_i(s:ints, o:int) -> int = ints_get(s, o, 0);
fn u_si(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn u_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  u_w(u_w(u_w(u_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn u_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  u_w4(u_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn u_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  u_w(s, dst + i, u_u(s, src + i));
fn u_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(u_copy_step, n, s, src, dst);

fn u_zero_step(s:ints, i:int, dst:int) -> ints = u_w(s, dst + i, 0);
fn u_zero(s:ints, dst:int, n:int) -> ints =
  iterate(u_zero_step, n, s, dst);

fn u_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (u_u(s, a + i) ^ u_u(s, b + i));
fn u_eq_n(s:ints, a:int, b:int, n:int) -> int =
  iterate(u_eq_step, n, 0, s, a, b) == 0 ? 1 : 0;

fn u_flip(s:ints, off:int) -> ints = u_w(s, off, u_u(s, off) ^ 1);

fn u_rd_u16_be(s:ints, off:int) -> int =
  (u_u(s, off) * 256) + u_u(s, off + 1);

fn u_rd_u32_be(s:ints, off:int) -> int =
  (((u_u(s, off) * 256 + u_u(s, off + 1)) * 256 + u_u(s, off + 2)) * 256) + u_u(s, off + 3);

fn u_wr_u16_be(s:ints, off:int, v:int) -> ints =
  u_w(u_w(s, off, (v >> 8) & 255), off + 1, v & 255);

fn u_wr_u32_be(s:ints, off:int, v:int) -> ints =
  u_w4(s, off, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn u_rec(s:ints, id:int, pass:int) -> ints =
  u_si(s, 12900 + id, pass == 1 ? 1 : 0);

// --- AMQP 0-9-1 constants & error codes ---
fn a_frame_end() -> int = 206;
fn a_default_fmax() -> int = 4096;
fn a_max_out() -> int = 256;

fn e_trunc() -> int = -1;
fn e_frame_end() -> int = -2;
fn e_frame_type() -> int = -3;
fn e_frame_max() -> int = -4;
fn e_heartbeat() -> int = -5;
fn e_proto_hdr() -> int = -6;
fn e_class_method() -> int = -7;
fn e_sm_order() -> int = -8;
fn e_out_ovf() -> int = -10;
fn e_hdr_mismatch() -> int = -11;
fn e_trailing() -> int = -12;
fn e_tls_not_ready() -> int = -13;
fn e_tls_aead() -> int = -14;

fn a_ok(s:ints) -> ints = u_si(u_si(s, 11004, 1), 11005, 0);
fn a_err(s:ints, code:int) -> ints = u_si(u_si(s, 11004, 0), 11005, code);

fn tls_is_conn(s:ints) -> int =
  (u_i(s, 8600) == 7 && u_i(s, 8601) == 1 && u_i(s, 8604) == 2) ? 1 : 0;

// --- AMQP 0-9-1 Protocol Header & Wire Frame Codec ---
fn a_enc_proto_hdr(s:ints, out_off:int) -> ints =
  a_ok(u_si(u_w8(s, out_off, 65, 77, 81, 80, 0, 0, 9, 1), 11012, 8));

fn a_dec_proto_hdr(s:ints, off:int, avail:int) -> ints =
  avail < 8 ? a_err(s, e_trunc()) :
  (avail > 8 ? a_err(s, e_trailing()) :
  ((u_u(s, off) == 65 && u_u(s, off + 1) == 77 && u_u(s, off + 2) == 81 && u_u(s, off + 3) == 80 &&
    u_u(s, off + 4) == 0 && u_u(s, off + 5) == 0 && u_u(s, off + 6) == 9 && u_u(s, off + 7) == 1)
    ? a_ok(s) : a_err(s, e_proto_hdr())));

fn a_valid_ft(ft:int) -> int =
  (ft == 1 || ft == 2 || ft == 3 || ft == 8) ? 1 : 0;

fn a_enc_frame(s:ints, out_off:int, ft:int, ch:int, pay_off:int, pay_len:int) -> ints =
  let fmax = u_i(s, 11003) in
  let total = pay_len + 8 in
  a_valid_ft(ft) == 0 ? a_err(s, e_frame_type()) :
  ((ft == 8 && (ch != 0 || pay_len != 0)) ? a_err(s, e_heartbeat()) :
  ((pay_len < 0 || total > fmax) ? a_err(s, e_frame_max()) :
  (total > a_max_out() ? a_err(s, e_out_ovf()) :
  let s1 = u_w(s, out_off, ft) in
  let s2 = u_wr_u16_be(s1, out_off + 1, ch) in
  let s3 = u_wr_u32_be(s2, out_off + 3, pay_len) in
  let s4 = u_copy(s3, pay_off, out_off + 7, pay_len) in
  let s5 = u_w(s4, out_off + 7 + pay_len, a_frame_end()) in
  a_ok(u_si(u_si(s5, 11012, total), 11016, total)))));

fn a_dec_frame(s:ints, off:int, avail:int) -> ints =
  avail < 8 ? a_err(s, e_trunc()) :
  let ft = u_u(s, off) in
  let ch = u_rd_u16_be(s, off + 1) in
  let plen = u_rd_u32_be(s, off + 3) in
  let fmax = u_i(s, 11003) in
  let total = plen + 8 in
  a_valid_ft(ft) == 0 ? a_err(s, e_frame_type()) :
  ((plen < 0 || total > fmax) ? a_err(s, e_frame_max()) :
  ((ft == 8 && (ch != 0 || plen != 0)) ? a_err(s, e_heartbeat()) :
  (avail < total ? a_err(s, e_trunc()) :
  (avail > total ? a_err(s, e_trailing()) :
  let fend = u_u(s, off + 7 + plen) in
  fend != a_frame_end() ? a_err(u_si(s, 11015, fend), e_frame_end()) :
  a_ok(u_si(u_si(u_si(u_si(u_si(u_si(s,
    11006, ft), 11007, ch), 11008, plen),
    11009, off + 7), 11015, fend), 11016, total))))));

fn a_valid_cm(cid:int, mid:int) -> int =
  (cid == 10 && (mid == 10 || mid == 11 || mid == 30 || mid == 31 || mid == 40 || mid == 41 || mid == 50 || mid == 51)) ? 1 :
  ((cid == 20 && (mid == 10 || mid == 11 || mid == 40 || mid == 41)) ? 1 :
  ((cid == 50 && (mid == 10 || mid == 11)) ? 1 :
  ((cid == 60 && (mid == 20 || mid == 21 || mid == 40 || mid == 80 || mid == 90)) ? 1 : 0)));

fn a_enc_method(s:ints, out_off:int, ch:int, cid:int, mid:int) -> ints =
  a_valid_cm(cid, mid) == 0 ? a_err(s, e_class_method()) :
  a_enc_frame(u_wr_u16_be(u_wr_u16_be(s, 11200, cid), 11202, mid), out_off, 1, ch, 11200, 4);

fn a_dec_method(s:ints) -> ints =
  let ft = u_i(s, 11006) in
  let plen = u_i(s, 11008) in
  let poff = u_i(s, 11009) in
  ft != 1 ? a_err(s, e_frame_type()) :
  (plen < 4 ? a_err(s, e_trunc()) :
  let cid = u_rd_u16_be(s, poff) in
  let mid = u_rd_u16_be(s, poff + 2) in
  a_valid_cm(cid, mid) == 0 ? a_err(s, e_class_method()) :
  a_ok(u_si(u_si(s, 11010, cid), 11011, mid)));

fn a_enc_chdr(s:ints, out_off:int, ch:int, cid:int, body_size:int) -> ints =
  let s1 = u_wr_u16_be(s, 11200, cid) in
  let s2 = u_wr_u16_be(s1, 11202, 0) in
  let s3 = u_wr_u32_be(s2, 11204, 0) in
  let s4 = u_wr_u32_be(s3, 11208, body_size) in
  let s5 = u_wr_u16_be(s4, 11212, 0) in
  a_enc_frame(s5, out_off, 2, ch, 11200, 14);

fn a_dec_chdr(s:ints) -> ints =
  let ft = u_i(s, 11006) in
  let plen = u_i(s, 11008) in
  let poff = u_i(s, 11009) in
  ft != 2 ? a_err(s, e_frame_type()) :
  (plen < 14 ? a_err(s, e_trunc()) :
  let cid = u_rd_u16_be(s, poff) in
  let wt = u_rd_u16_be(s, poff + 2) in
  let bsz_hi = u_rd_u32_be(s, poff + 4) in
  let bsz_lo = u_rd_u32_be(s, poff + 8) in
  (cid != 60 || wt != 0 || bsz_hi != 0 || bsz_lo < 0) ? a_err(s, e_hdr_mismatch()) :
  a_ok(u_si(u_si(s, 11010, cid), 11017, bsz_lo)));

// --- AMQP 0-9-1 Connection & Channel SM ---
fn a_conn_step(s:ints, cid:int, mid:int, ch:int) -> ints =
  let cs = u_i(s, 11000) in
  ch != 0 ? a_err(s, e_sm_order()) :
  a_valid_cm(cid, mid) == 0 ? a_err(s, e_class_method()) :
  ((cid == 10 && mid == 10 && cs == 1) ? a_ok(u_si(s, 11000, 2)) :
  ((cid == 10 && mid == 11 && cs == 2) ? a_ok(u_si(s, 11000, 3)) :
  ((cid == 10 && mid == 30 && cs == 3) ? a_ok(u_si(s, 11000, 4)) :
  ((cid == 10 && mid == 31 && cs == 4) ? a_ok(u_si(s, 11000, 5)) :
  ((cid == 10 && mid == 40 && cs == 5) ? a_ok(u_si(s, 11000, 6)) :
  ((cid == 10 && mid == 41 && cs == 6) ? a_ok(u_si(s, 11000, 7)) :
  ((cid == 10 && mid == 50 && cs == 7) ? a_ok(u_si(s, 11000, 8)) :
  ((cid == 10 && mid == 51 && cs == 8) ? a_ok(u_si(s, 11000, 9)) :
  a_err(s, e_sm_order())))))))));

fn a_ch_open_p(chs:int) -> int = (chs == 2 || chs == 4 || chs == 5 || chs == 6) ? 1 : 0;

fn a_ch_step(s:ints, cid:int, mid:int, ch:int) -> ints =
  let cs = u_i(s, 11000) in
  let chs = u_i(s, 11001) in
  cs != 7 ? a_err(s, e_sm_order()) :
  (ch <= 0 ? a_err(s, e_sm_order()) :
  a_valid_cm(cid, mid) == 0 ? a_err(s, e_class_method()) :
  ((cid == 20 && mid == 10 && chs == 0) ? a_ok(u_si(u_si(s, 11001, 1), 11002, ch)) :
  ((cid == 20 && mid == 11 && chs == 1) ? a_ok(u_si(s, 11001, 2)) :
  ((cid == 50 && mid == 10 && chs == 2) ? a_ok(u_si(s, 11001, 3)) :
  ((cid == 50 && mid == 11 && chs == 3) ? a_ok(u_si(s, 11001, 4)) :
  ((cid == 60 && mid == 20 && (chs == 2 || chs == 4)) ? a_ok(u_si(s, 11001, 5)) :
  ((cid == 60 && mid == 21 && chs == 5) ? a_ok(u_si(s, 11001, 6)) :
  ((cid == 60 && mid == 40 && a_ch_open_p(chs) == 1) ? a_ok(u_si(s, 11013, u_i(s, 11013) + 1)) :
  ((cid == 60 && mid == 80 && a_ch_open_p(chs) == 1) ? a_ok(u_si(s, 11014, u_i(s, 11014) + 1)) :
  ((cid == 20 && mid == 40 && a_ch_open_p(chs) == 1) ? a_ok(u_si(s, 11001, 7)) :
  ((cid == 20 && mid == 41 && chs == 7) ? a_ok(u_si(s, 11001, 0)) :
  a_err(s, e_sm_order()))))))))))));

// --- TLS 1.3 record transport bridge for AMQP frames (strict linear ints) ---
fn tls_open_amqp(s:ints) -> ints =
  tls13_record_open(s, 8952, 8984, u_i(s, 11021), 11800, u_i(s, 4994), 12100, 4992);

fn tls_chk_opened(s:ints) -> ints =
  (u_i(s, 4992) == 1 && u_i(s, 4995) == 23 && u_i(s, 4994) == u_i(s, 11012)) ?
    a_ok(u_si(s, 11021, u_i(s, 11021) + 1)) : a_err(s, e_tls_aead());

fn tls_seal_open_amqp(s:ints) -> ints =
  tls_is_conn(s) == 0 ? a_err(s, e_tls_not_ready()) :
  tls_chk_opened(tls_open_amqp(tls13_record_seal(s, 8952, 8984, u_i(s, 11021), 23, 11500, u_i(s, 11012), 0, 11800, 4992)));

fn tls_after_proto_dec(s:ints) -> ints =
  u_i(s, 11004) == 1 ? u_si(s, 11000, 1) : s;

fn tls_after_proto_open(s:ints) -> ints =
  u_i(s, 11004) != 1 ? s : tls_after_proto_dec(a_dec_proto_hdr(s, 12100, u_i(s, 4994)));

fn tls_send_proto_hdr(s:ints) -> ints =
  tls_is_conn(s) == 0 ? a_err(s, e_tls_not_ready()) :
  tls_after_proto_open(tls_seal_open_amqp(a_enc_proto_hdr(s, 11500)));

fn tls_after_conn_dec(s:ints) -> ints =
  u_i(s, 11004) != 1 ? s : a_conn_step(s, u_i(s, 11010), u_i(s, 11011), u_i(s, 11007));

fn tls_after_conn_open(s:ints) -> ints =
  u_i(s, 11004) != 1 ? s : tls_after_conn_dec(a_dec_method(a_dec_frame(s, 12100, u_i(s, 4994))));

fn tls_send_conn_method(s:ints, cid:int, mid:int) -> ints =
  tls_is_conn(s) == 0 ? a_err(s, e_tls_not_ready()) :
  tls_after_conn_open(tls_seal_open_amqp(a_enc_method(s, 11500, 0, cid, mid)));

fn tls_after_ch_dec(s:ints) -> ints =
  u_i(s, 11004) != 1 ? s : a_ch_step(s, u_i(s, 11010), u_i(s, 11011), u_i(s, 11007));

fn tls_after_ch_open(s:ints) -> ints =
  u_i(s, 11004) != 1 ? s : tls_after_ch_dec(a_dec_method(a_dec_frame(s, 12100, u_i(s, 4994))));

fn tls_send_ch_method(s:ints, ch:int, cid:int, mid:int) -> ints =
  tls_is_conn(s) == 0 ? a_err(s, e_tls_not_ready()) :
  tls_after_ch_open(tls_seal_open_amqp(a_enc_method(s, 11500, ch, cid, mid)));

fn tls_pub_chk_body(s:ints) -> ints =
  (u_i(s, 11004) == 1 && u_i(s, 11006) == 3 && u_i(s, 11008) == 12 && u_eq_n(s, 11200, 12107, 12) == 1)
    ? a_ok(s) : a_err(s, e_hdr_mismatch());

fn tls_pub_after_body_open(s:ints) -> ints =
  u_i(s, 11004) != 1 ? s : tls_pub_chk_body(a_dec_frame(s, 12100, u_i(s, 4994)));

fn tls_pub_send_body(s:ints, ch:int) -> ints =
  (u_i(s, 11004) != 1 || u_i(s, 11017) != 12) ? a_err(s, e_hdr_mismatch()) :
  tls_pub_after_body_open(tls_seal_open_amqp(a_enc_frame(u_w4(u_w8(s, 11200, 104, 101, 108, 108, 111, 32, 97, 109), 11208, 113, 112, 115, 33), 11500, 3, ch, 11200, 12)));

fn tls_pub_after_chdr_open(s:ints, ch:int) -> ints =
  u_i(s, 11004) != 1 ? s : tls_pub_send_body(a_dec_chdr(a_dec_frame(s, 12100, u_i(s, 4994))), ch);

fn tls_pub_send_chdr(s:ints, ch:int) -> ints =
  u_i(s, 11004) != 1 ? s : tls_pub_after_chdr_open(tls_seal_open_amqp(a_enc_chdr(s, 11500, ch, 60, 12)), ch);

fn tls_send_publish_payload(s:ints, ch:int) -> ints =
  tls_pub_send_chdr(tls_send_ch_method(s, ch, 60, 40), ch);

// --- RFC 7748 keys & TLS 1.3 message builders (mirrors tls13_x509_full_gate.gs) ---
fn f_load_alice_bob(s:ints) -> ints =
  let s0 = u_w8(s, 4800, 119, 7, 109, 10, 115, 24, 165, 125) in
  let s1 = u_w8(s0, 4808, 60, 22, 193, 114, 81, 178, 102, 69) in
  let s2 = u_w8(s1, 4816, 223, 76, 47, 135, 235, 192, 153, 42) in
  let s3 = u_w8(s2, 4824, 177, 119, 251, 165, 29, 185, 44, 42) in
  let s4 = u_w8(s3, 4832, 93, 171, 8, 126, 98, 74, 138, 75) in
  let s5 = u_w8(s4, 4840, 121, 225, 127, 139, 131, 128, 14, 230) in
  let s6 = u_w8(s5, 4848, 111, 59, 177, 41, 38, 24, 182, 253) in
  u_w8(s6, 4856, 28, 47, 139, 39, 255, 136, 224, 235);

fn f_build_sh_exact(s:ints, pub_off:int, cipher:int, grp:int) -> ints =
  let s0 = u_w4(s, 5160, 2, 0, 0, 86) in
  let s1 = u_w4(s0, 5164, 3, 3, 0, 0) in
  let s2 = u_zero(s1, 5166, 32) in
  let s3 = u_w(s2, 5198, 0) in
  let s4 = u_w4(s3, 5199, (cipher >> 8) & 255, cipher & 255, 0, 0) in
  let s5 = u_w4(s4, 5202, 0, 46, 0, 43) in
  let s6 = u_w4(s5, 5206, 0, 2, 3, 4) in
  let s7 = u_w4(s6, 5210, 0, 51, 0, 36) in
  let s8 = u_w4(s7, 5214, (grp >> 8) & 255, grp & 255, 0, 32) in
  u_copy(s8, pub_off, 5218, 32);

fn f_build_hs_msgs(s:ints) -> ints =
  let s0 = u_w4(s, 5264, 8, 0, 0, 2) in
  let s1 = u_w4(s0, 5268, 0, 0, 0, 0) in
  let s2 = u_w8(s1, 5304, 13, 0, 0, 4, 0, 0, 0, 0) in
  let s3 = u_w8(s2, 5344, 11, 0, 0, 8, 0, 0, 0, 0) in
  let s4 = u_w4(s3, 5352, 0, 0, 0, 0) in
  let s5 = u_w8(s4, 5384, 15, 0, 0, 8, 4, 3, 0, 4) in
  u_w4(s5, 5392, 1, 2, 3, 4);

fn f_build_valid_sfin(s:ints) -> ints =
  let s0 = sm_tx_hash(s) in
  let s1 = tls13_finished_key(s0, 8768, 9104) in
  let s2 = tls13_finished_verify_data(s1, 9104, 9072, 9136) in
  u_copy(u_w4(s2, 5424, 20, 0, 0, 32), 9136, 5428, 32);

fn f_chk_x_ok_gate(s:ints, ve:int, vok:int) -> ints =
  let sv = u_si(u_si(s, 11018, ve), 11019, vok) in
  (ve == 0 && vok == 1) ? sv : sm_fail(sv, 7);

fn f_save_x_and_gate(s:ints) -> ints =
  f_chk_x_ok_gate(s, x_i(s, 16), x_i(s, 75));

fn f_after_x509_continue(s:ints) -> ints =
  (u_i(s, 11019) == 1 && u_i(s, 11018) == 0 && u_i(s, 8600) == 5) ?
    tls13_sm_recv_server_finished(f_build_valid_sfin(tls13_sm_recv_cert_verify(s, 5384, 12)), 5424, 36, 5472) :
    s;

fn f_build_chain_and_verify(s:ints, now_ymd:int, now_hms:int, san_mode:int, bc_inter:int, tamper_leaf:int, max_depth:int) -> ints =
  let s0 = x_si(x_si(x_si(x_si(s, 52, now_ymd), 53, now_hms), 54, 4096), 55, 15) in
  let bl = x_build_cert(s0, 1024, 73, 76, 0, 128, 1, san_mode) in
  let ll = x_i(bl, 80) in
  let bi = x_build_cert(bl, 2048, 82, 73, bc_inter, 6, 0, 0) in
  let li = x_i(bi, 80) in
  let br = x_build_cert(bi, 3072, 82, 82, 3, 6, 0, 0) in
  let lr = x_i(br, 80) in
  let bs = x_si(x_si(x_si(br, 82, ll), 83, li), 84, lr) in
  let bt = tamper_leaf == 1 ? u_w(bs, 1024, 0) : bs in
  f_save_x_and_gate(x_verify_3chain(bt, ll, li, lr, max_depth));

fn f_hs_with_x509(s:ints, now_ymd:int, now_hms:int, san_mode:int, bc_inter:int, tamper_leaf:int, max_depth:int) -> ints =
  let s0 = tls13_sm_send_client_hello(tls13_sm_init(s), 5008, 4800, 4864, 5040) in
  let s1 = tls13_sm_recv_server_hello(s0, 5160, 90, 4800) in
  let s2 = tls13_sm_recv_encrypted_extensions(s1, 5264, 6) in
  let s3 = tls13_sm_recv_cert_or_cr(s2, 5344, 12) in
  f_after_x509_continue(f_build_chain_and_verify(s3, now_ymd, now_hms, san_mode, bc_inter, tamper_leaf, max_depth));

fn f_hs_x509_fail_path(s:ints, now_ymd:int, now_hms:int, san_mode:int, bc_inter:int, tamper_leaf:int, max_depth:int) -> ints =
  let s0 = u_si(u_si(u_si(s, 8600, 5), 8601, 1), 8602, 0) in
  f_after_x509_continue(f_build_chain_and_verify(s0, now_ymd, now_hms, san_mode, bc_inter, tamper_leaf, max_depth));

// --- Check helpers ---
fn c_aok(s:ints, id:int, cond:int) -> ints =
  u_rec(s, id, (u_i(s, 11004) == 1 && cond == 1) ? 1 : 0);

fn c_aerr(s:ints, id:int, want:int) -> ints =
  u_rec(s, id, (u_i(s, 11004) == 0 && u_i(s, 11005) == want) ? 1 : 0);

fn c_x509_fail(s:ints, id:int, want_xerr:int) -> ints =
  u_rec(s, id, (u_i(s, 11018) == want_xerr && u_i(s, 8600) == 8 && u_i(s, 8601) == 0 && u_i(s, 8602) == 7) ? 1 : 0);

fn c_tls_pos(s:ints) -> ints =
  let sx = (u_i(s, 11018) == 0 && u_i(s, 11019) == 1) ? 1 : 0 in
  let st = tls_is_conn(s) in
  let s1 = u_si(s, 11020, st) in
  u_rec(u_rec(u_rec(s1, 7, sx), 8, st), 9, st);

// --- Group 1: Seccomp-BPF contract (checks 1..6) ---
fn g_seccomp(s:ints) -> ints =
  let r1 = effect_seccomp_plan(72, 41, 1) in
  let r2 = effect_seccomp_plan(72, 228, 0) in
  let r3 = effect_seccomp_plan(72, 59, 0) in
  let r4 = effect_seccomp_plan(72, 257, 131072) in
  let r5 = effect_seccomp_plan(72, 41, 2) in
  let r6 = effect_seccomp_plan(512, 60, 0) in
  let s1 = u_rec(s, 1, r1 == 77 ? 1 : 0) in
  let s2 = u_rec(s1, 2, r2 == 77 ? 1 : 0) in
  let s3 = u_rec(s2, 3, r3 == -101 ? 1 : 0) in
  let s4 = u_rec(s3, 4, r4 == -101 ? 1 : 0) in
  let s5 = u_rec(s4, 5, r5 == -105 ? 1 : 0) in
  u_rec(s5, 6, r6 == -103 ? 1 : 0);

// --- Group 2 + 3: Positive TLS 1.3 1-RTT + X.509 -> Full E2E AMQPS Flow (checks 7..20) ---
fn c_aok_slot(s:ints, id:int, slot:int, want:int) -> ints =
  u_rec(s, id, (u_i(s, 11004) == 1 && u_i(s, slot) == want) ? 1 : 0);

fn c_aok_close_both(s:ints, id:int) -> ints =
  u_rec(s, id, (u_i(s, 11004) == 1 && u_i(s, 11001) == 0 && u_i(s, 11000) == 9) ? 1 : 0);

fn c_tls_closed(s:ints, id:int) -> ints =
  u_rec(s, id, u_i(s, 8600) == 8 ? 1 : 0);

fn g_e2e_amqps(s:ints) -> ints =
  let s0 = u_si(u_si(u_si(u_si(u_si(u_si(s, 11000, 0), 11001, 0), 11003, a_default_fmax()), 11013, 0), 11014, 0), 11021, 0) in
  let s1 = tls13_x25519_base(f_build_hs_msgs(f_load_alice_bob(u_zero(s0, 5008, 32))), 4832, 4928, 4992) in
  let s2 = f_build_sh_exact(s1, 4928, 4867, 29) in
  // Checks 7..9: X.509 v3 DER chain + TLS 1.3 1-RTT CONNECTED
  let s3 = c_tls_pos(f_hs_with_x509(x_write_str_api(s2, 4096), 20261225, 120000, 1, 2, 0, 4)) in
  // Check 10: AMQP 0-9-1 protocol header
  let s4 = c_aok(tls_send_proto_hdr(s3), 10, 1) in
  // Check 11: Connection.Start / StartOk
  let s5 = c_aok(tls_send_conn_method(tls_send_conn_method(s4, 10, 10), 10, 11), 11, 1) in
  // Check 12: Connection.Tune / TuneOk
  let s6 = c_aok(tls_send_conn_method(tls_send_conn_method(s5, 10, 30), 10, 31), 12, 1) in
  // Check 13: Connection.Open / OpenOk -> conn_state=7
  let s7 = c_aok_slot(tls_send_conn_method(tls_send_conn_method(s6, 10, 40), 10, 41), 13, 11000, 7) in
  // Check 14: Channel.Open / OpenOk -> ch_state=2
  let s8 = c_aok_slot(tls_send_ch_method(tls_send_ch_method(s7, 1, 20, 10), 1, 20, 11), 14, 11001, 2) in
  // Check 15: Queue.Declare / DeclareOk -> ch_state=4
  let s9 = c_aok_slot(tls_send_ch_method(tls_send_ch_method(s8, 1, 50, 10), 1, 50, 11), 15, 11001, 4) in
  // Check 16: Basic.Publish + ContentHeader + ContentBody ("hello amqps!") -> pub_count=1
  let s10 = c_aok_slot(tls_send_publish_payload(s9, 1), 16, 11013, 1) in
  // Check 17: Basic.Consume / ConsumeOk -> ch_state=6
  let s11 = c_aok_slot(tls_send_ch_method(tls_send_ch_method(s10, 1, 60, 20), 1, 60, 21), 17, 11001, 6) in
  // Check 18: Basic.Ack -> ack_count=1
  let s12 = c_aok_slot(tls_send_ch_method(s11, 1, 60, 80), 18, 11014, 1) in
  // Check 19: Channel.Close / CloseOk + Connection.Close / CloseOk
  let s13 = tls_send_ch_method(tls_send_ch_method(s12, 1, 20, 40), 1, 20, 41) in
  let s14 = c_aok_close_both(tls_send_conn_method(tls_send_conn_method(s13, 10, 50), 10, 51), 19) in
  // Check 20: TLS close
  c_tls_closed(tls13_sm_close(s14), 20);

// --- Group 4: Negative TLS 1.3 & X.509 fail-closed checks (21..25) ---
fn g_neg_tls_x509(s:ints) -> ints =
  // 21: AMQP protocol header before TLS CONNECTED (TLS is now CLOSED=8)
  let s1 = c_aerr(tls_send_proto_hdr(s), 21, e_tls_not_ready()) in
  // 22: Connection.Start before TLS CONNECTED
  let s2 = c_aerr(tls_send_conn_method(s1, 10, 10), 22, e_tls_not_ready()) in
  // 23: Expired X.509 cert (20290101) -> x_err=8, TLS aborted err=7
  let s3 = c_x509_fail(f_hs_x509_fail_path(x_write_str_api(s2, 4096), 20290101, 120000, 1, 2, 0, 4), 23, 8) in
  // 24: SAN mismatch (sub.api.example.com vs *.example.com) -> x_err=15, TLS aborted err=7
  let s4 = c_x509_fail(f_hs_x509_fail_path(x_write_str_sub(s3, 4096), 20261225, 120000, 2, 2, 0, 4), 24, 15) in
  // 25: Tampered AEAD tag on sealed AMQP frame -> tls13_record_open ok=0
  let s5 = tls13_record_seal(a_enc_proto_hdr(s4, 11500), 8952, 8984, 0, 23, 11500, 8, 0, 11800, 4992) in
  let rlen = u_i(s5, 4994) in
  let s6 = tls13_record_open(u_flip(s5, 11800 + rlen - 1), 8952, 8984, 0, 11800, rlen, 12100, 4992) in
  u_rec(s6, 25, u_i(s6, 4992) == 0 ? 1 : 0);

// --- Group 5: Negative AMQP wire/protocol fail-closed guards (26..32) ---
fn g_neg_amqp(s:ints) -> ints =
  // 26: Bad 0xCE frame-end octet (0xCF=207) -> e_frame_end (-2)
  let s0 = a_enc_frame(s, 11500, 8, 0, 11200, 0) in
  let s1 = c_aerr(a_dec_frame(u_w(u_copy(s0, 11500, 12100, 8), 12107, 207), 12100, 8), 26, e_frame_end()) in
  // 27: Heartbeat on non-zero channel (ch=1) -> e_heartbeat (-5)
  let s2 = c_aerr(a_dec_frame(u_w(u_w(u_copy(s1, 11500, 12100, 8), 12101, 0), 12102, 1), 12100, 8), 27, e_heartbeat()) in
  // 28: Heartbeat with non-zero payload length (len=1) -> e_heartbeat (-5)
  let s3 = c_aerr(a_dec_frame(u_w(u_w8(s2, 12100, 8, 0, 0, 0, 0, 0, 1, 0), 12108, 206), 12100, 9), 28, e_heartbeat()) in
  // 29: frame_max overflow -> e_frame_max (-4)
  let s4 = u_si(c_aerr(a_enc_frame(u_si(s3, 11003, 16), 11500, 3, 1, 11200, 10), 29, e_frame_max()), 11003, a_default_fmax()) in
  // 30: Invalid frame type (type=7) -> e_frame_type (-3)
  let s5 = c_aerr(a_dec_frame(u_w(u_copy(s4, 11500, 12100, 8), 12100, 7), 12100, 8), 30, e_frame_type()) in
  // 31: Out-of-order Channel.Open on closed connection -> e_sm_order (-8)
  let s6 = c_aerr(a_ch_step(u_si(s5, 11000, 0), 20, 10, 1), 31, e_sm_order()) in
  // 32: Trailing garbage after valid AMQP heartbeat frame -> e_trailing (-12)
  c_aerr(a_dec_frame(u_w(u_copy(s6, 11500, 12100, 8), 12108, 0), 12100, 9), 32, e_trailing());

// --- Finalize summary ---
fn f_sum_step(acc:int, i:int, s:ints) -> int =
  acc + (u_i(s, 12901 + i) == 1 ? 1 : 0);

fn f_cat_step(acc:int, i:int, s:ints, base:int) -> int =
  acc & (u_i(s, base + i) == 1 ? 1 : 0);

fn f_ff_step(acc:int, i:int, s:ints) -> int =
  (acc == 0 && u_i(s, 12901 + i) != 1) ? (i + 1) : acc;

fn f_finalize(s:ints) -> ints =
  let passed = iterate(f_sum_step, 32, 0, s) in
  let ff = iterate(f_ff_step, 32, 0, s) in
  let c1 = iterate(f_cat_step, 6, 1, s, 12901) in
  let c2 = iterate(f_cat_step, 3, 1, s, 12907) in
  let c3 = iterate(f_cat_step, 11, 1, s, 12910) in
  let c4 = iterate(f_cat_step, 5, 1, s, 12921) in
  let c5 = iterate(f_cat_step, 7, 1, s, 12926) in
  let ok = (passed == 32 && ff == 0) ? 1 : 0 in
  u_si(u_si(u_si(u_si(u_si(u_si(u_si(u_si(u_si(u_si(u_si(u_si(u_si(u_si(s,
    12800, ok), 12801, passed), 12802, 32), 12803, ff),
    12804, c1), 12805, c2), 12806, c3), 12807, c4), 12808, c5),
    12809, 72), 12810, 1095586131), 12811, 1),
    12812, 77), 12813, a_default_fmax());

fn main(s:ints) -> ints =
  f_finalize(g_neg_amqp(g_neg_tls_x509(g_e2e_amqps(g_seccomp(s)))));
