// mail_unified_client_gate.gs — Unified Pure-GS Zero-Libc Mail Client Gate
// Combines without modifying source directories:
//   - ../mail-proto-pure-gs/mail_proto_smtp.gs        (RFC 5321 SMTP SM + dot-stuffing)
//   - ../mail-proto-pure-gs/mail_proto_imap.gs        (RFC 9051 IMAP4rev2 SM)
//   - ../mail-proto-pure-gs/mail_proto_mime.gs        (RFC 2045/2046 MIME + Base64/QP)
//   - ../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs
//   - ../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs
//   - ../../gates/effect-seccomp/effect_seccomp_plan.gs (EF_NET_TCP | EF_TIME = 72)
//
// Zero-libc, zero-heap, strict single-use linear ints (direct call chaining, no multi-use let sN),
// iterate-only (no recursion).
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
//
// Memory layout (disjoint from std/sha256 scratch s[0..511]):
//   s[512..1023]   = MIME 2-part multipart built payload
//   s[1024..1535]  = dot-stuffed SMTP DATA payload
//   s[1536..2047]  = dot-destuffed SMTP DATA payload
//   s[2048..2067]  = metadata (mime len, parse meta, dot meta, rt flag at 2064)
//   s[4000..4399]  = mail scratch (boundary, parts, b64, replies, CRLF neg inputs)
//   s[4800..5500]  = SMTP/IMAP command plaintext buffers for TLS 1.3 seal/open
//   s[8600..9200+] = TLS 1.3 handshake state & key schedule
//   s[10240..10247]= summary [ok, passed, total, first_fail, smtp_ok, imap_ok, sec_ok, mask]
//   s[10300..10499]= X25519 / random key material
//   s[10500..11523]= TLS 1.3 ciphertext record buffer
//   s[11524..12547]= TLS 1.3 ClientHello buffer
//   s[12548..]     = TLS 1.3 decrypted plaintext / HS message buffer

import "../mail-proto-pure-gs/mail_proto_smtp.gs"
import "../mail-proto-pure-gs/mail_proto_imap.gs"
import "../mail-proto-pure-gs/mail_proto_mime.gs"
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

// ---- Low-level byte & gate helpers ----
fn ug_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn ug_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn ug_ws(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn ug_w2(s:ints, o:int, a:int, b:int) -> ints =
  ug_w(ug_w(s, o, a), o + 1, b);

fn ug_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  ug_w2(ug_w2(s, o, a, b), o + 2, c, d);

fn ug_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  ug_w4(ug_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn ug_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ug_w(s, dst + i, ug_u(s, src + i));

fn ug_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(ug_copy_step, n, s, src, dst);

fn ug_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (ug_u(s, a + i) ^ ug_u(s, b + i));

fn ug_eq_n(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(ug_eq_step, n, 0, s, a, b) == 0 ? 1 : 0);

fn ug_rec(s:ints, id:int, pass:int) -> ints =
  let tot = ints_get(s, 10242, 0) + 1 in
  let pas = ints_get(s, 10241, 0) + (pass == 1 ? 1 : 0) in
  let ff = ints_get(s, 10243, 0) in
  let nff = (ff == 0 && pass != 1) ? id : ff in
  ug_ws(ug_ws(ug_ws(s, 10242, tot), 10241, pas), 10243, nff);

fn ug_rec_cat(s:ints, id:int, cat_off:int, pass:int) -> ints =
  let prev = ints_get(s, cat_off, 1) in
  ug_ws(ug_rec(s, id, pass), cat_off, prev & (pass == 1 ? 1 : 0));

// Strict SMTP AUTH guard: refuse AUTH PLAIN unless TLS 1.3 is CONNECTED (state == 7)
fn ug_smtp_auth_tls_guard(tls_state:int, smtp_state:int, cmd:int, code:int) -> int =
  (cmd == smtp_cmd_auth_plain() && tls_state != 7) ? smtp_st_err() :
  mp_smtp_step(smtp_state, cmd, code);

// ---- Deterministic key material & synthetic TLS 1.3 handshake ----
fn ug_seed_cpriv(s:ints) -> ints =
  ug_w8(ug_w8(ug_w8(ug_w8(s,
    10300, 119, 7, 109, 10, 134, 152, 23, 189),
    10308, 128, 238, 187, 148, 236, 40, 224, 17),
    10316, 15, 229, 250, 171, 240, 95, 166, 18),
    10324, 198, 232, 163, 74, 154, 106, 200, 133);

fn ug_seed_spriv(s:ints) -> ints =
  ug_w8(ug_w8(ug_w8(ug_w8(s,
    10396, 93, 171, 8, 126, 98, 74, 138, 107),
    10404, 121, 144, 11, 221, 222, 153, 211, 194),
    10412, 139, 194, 59, 64, 115, 62, 140, 91),
    10420, 23, 10, 119, 98, 139, 124, 199, 24);

fn ug_seed_rand_step(s:ints, i:int, dst:int, base:int) -> ints =
  ug_w(s, dst + i, (base + i * 13) & 255);

fn ug_seed_all_keys(s:ints) -> ints =
  iterate(ug_seed_rand_step, 32,
    iterate(ug_seed_rand_step, 32,
      ug_seed_spriv(ug_seed_cpriv(s)),
      10332, 17),
    10460, 81);

fn ug_maybe_downgrade(s:ints, out:int, downgrade_byte:int) -> ints =
  downgrade_byte >= 0 ?
    ug_w8(s, out + 30, 68, 79, 87, 78, 71, 82, 68, downgrade_byte) : s;

fn ug_build_sh_tail(s:ints, out:int, pub_off:int) -> ints =
  ug_copy(
    ug_w8(
      ug_w8(
        ug_w(
          ug_w4(
            ug_w(s, out + 38, 0),
            out + 39, 19, 3, 0, 0),
          out + 43, 46),
        out + 44, 0, 43, 0, 2, 3, 4, 0, 51),
      out + 52, 0, 36, 0, 29, 0, 32, 0, 0),
    pub_off, out + 58, 32);

fn ug_build_sh(s:ints, out:int, pub_off:int, downgrade_byte:int) -> ints =
  ug_build_sh_tail(
    ug_maybe_downgrade(
      ug_copy(
        ug_w(ug_w(ug_w4(s, out, 2, 0, 0, 86), out + 4, 3), out + 5, 3),
        10460, out + 6, 32),
      out, downgrade_byte),
    out, pub_off);

fn ug_build_ee(s:ints, out:int) -> ints =
  ug_w8(s, out, 8, 0, 0, 2, 0, 0, 0, 0);

fn ug_build_cert(s:ints, out:int) -> ints =
  ug_w8(ug_w4(s, out, 11, 0, 0, 7), out + 4, 0, 0, 0, 3, 0, 0, 0, 0);

fn ug_build_cv(s:ints, out:int) -> ints =
  ug_w8(s, out, 15, 0, 0, 4, 8, 4, 0, 0);

fn ug_build_sfin_emit(s:ints, out:int) -> ints =
  ug_copy(ug_w4(s, out, 20, 0, 0, 32), 9136, out + 4, 32);

fn ug_build_sfin(s:ints, out:int) -> ints =
  ug_build_sfin_emit(
    tls13_finished_verify_data(
      tls13_finished_key(
        ug_copy(std_sha256_digest_bytes_run(s, 9200, ints_get(s, 8603, 0)), 96, 9072, 32),
        8768, 9104),
      9104, 9072, 9136),
    out);

// ---- TLS 1.3 1-RTT record seal/open verifier (single-use linear chain) ----
fn ug_check_rt_open(s:ints, id:int, cat_off:int, pt_off:int, pt_len:int, proto_ok:int) -> ints =
  ug_rec_cat(s, id, cat_off,
    (proto_ok == 1 && ints_get(s, 9184, 0) == 1 && ints_get(s, 9186, 0) == pt_len && ints_get(s, 9187, 0) == 23) ?
      ug_eq_n(s, pt_off, 12548, pt_len) : 0);

fn ug_check_rt(s:ints, id:int, cat_off:int, seq:int, pt_off:int, pt_len:int, proto_ok:int) -> ints =
  (ints_get(s, 9184, 0) == 1 && ints_get(s, 9186, 0) == pt_len + 22) ?
    ug_check_rt_open(
      tls13_record_open(s, 8952, 8984, seq, 10500, ints_get(s, 9186, 0), 12548, 9184),
      id, cat_off, pt_off, pt_len, proto_ok) :
    ug_rec_cat(s, id, cat_off, 0);

fn ug_tls_rt(s:ints, id:int, cat_off:int, seq:int, pt_off:int, pt_len:int, proto_ok:int) -> ints =
  ug_check_rt(
    tls13_record_seal(s, 8952, 8984, seq, 23, pt_off, pt_len, 0, 10500, 9184),
    id, cat_off, seq, pt_off, pt_len, proto_ok);

// ---- 1. Seccomp-BPF contract tests (EF_NET_TCP | EF_TIME = 72) ----
fn ug_test_seccomp(s:ints) -> ints =
  let insns = eff_bpf_insns_4f712df7(72) in
  let p1 = effect_seccomp_plan(72, 41, 1) == insns ? 1 : 0 in
  let p2 = effect_seccomp_plan(72, 228, 0) == insns ? 1 : 0 in
  let p3 = effect_seccomp_plan(72, 59, 0) == -101 ? 1 : 0 in
  let p4 = effect_seccomp_plan(72, 257, 131072) == -101 ? 1 : 0 in
  let p5 = effect_seccomp_plan(72, 41, 2) == -105 ? 1 : 0 in
  let p6 = effect_seccomp_plan(512, 41, 1) == -103 ? 1 : 0 in
  ug_ws(
    ug_rec_cat(
      ug_rec_cat(
        ug_rec_cat(
          ug_rec_cat(
            ug_rec_cat(
              ug_rec_cat(s, 1, 10246, p1),
              2, 10246, p2),
            3, 10246, p3),
          4, 10246, p4),
        5, 10246, p5),
      6, 10246, p6),
    10247, (p1 == 1 && p2 == 1 && p3 == 1 && p4 == 1 && p5 == 1 && p6 == 1) ? 72 : 0);

// ---- 2. TLS 1.3 1-RTT Handshake (Checks 7..10) ----
fn ug_chk_ch(s:ints) -> ints =
  ug_rec(s, 7, (ints_get(s, 8600, 0) == 1 && ints_get(s, 8603, 0) == 110) ? 1 : 0);

fn ug_chk_sh(s:ints) -> ints =
  ug_rec(s, 8, (ints_get(s, 8600, 0) == 2 && ints_get(s, 8604, 0) == 1) ? 1 : 0);

fn ug_chk_cert_cv(s:ints) -> ints =
  ug_rec(s, 9, ints_get(s, 8600, 0) == 6 ? 1 : 0);

fn ug_chk_connected(s:ints) -> ints =
  ug_rec(s, 10, (ints_get(s, 8600, 0) == 7 && ints_get(s, 8604, 0) == 2) ? 1 : 0);

fn ug_hs_step1(s:ints) -> ints =
  ug_chk_sh(
    tls13_sm_recv_server_hello(
      ug_build_sh(
        ug_chk_ch(
          tls13_sm_send_client_hello(
            tls13_sm_init(
              tls13_x25519_base(ug_seed_all_keys(s), 10396, 10428, 9184)),
            10332, 10300, 10364, 11524)),
        12548, 10428, -1),
      12548, 90, 10300));

fn ug_hs_step2(s:ints) -> ints =
  ug_chk_cert_cv(
    tls13_sm_recv_cert_verify(
      ug_build_cv(
        tls13_sm_recv_cert_or_cr(
          ug_build_cert(
            tls13_sm_recv_encrypted_extensions(
              ug_build_ee(s, 12548),
              12548, 6),
            12548),
          12548, 11),
        12548),
      12548, 8));

fn ug_test_tls_handshake(s:ints) -> ints =
  ug_chk_connected(
    tls13_sm_recv_server_finished(
      ug_build_sfin(ug_hs_step2(ug_hs_step1(s)), 12548),
      12548, 36, 12600));

// ---- 3. E2E SMTP + MIME over TLS 1.3 1-RTT (Checks 11..20) ----
fn ug_put_ehlo(s:ints, o:int) -> ints =
  ug_w8(ug_w4(s, o, 69, 72, 76, 79), o + 4, 32, 109, 97, 105, 108, 46, 13, 10);

fn ug_put_starttls(s:ints, o:int) -> ints =
  ug_w2(ug_w8(s, o, 83, 84, 65, 82, 84, 84, 76, 83), o + 8, 13, 10);

fn ug_put_auth_plain(s:ints, o:int) -> ints =
  ug_w4(ug_w8(s, o, 65, 85, 84, 72, 32, 80, 76, 65), o + 8, 73, 78, 13, 10);

fn ug_put_auth_creds(s:ints, o:int) -> ints =
  ug_w2(ug_w8(s, o, 83, 71, 86, 115, 98, 71, 56, 61), o + 8, 13, 10);

fn ug_put_mail_from(s:ints, o:int) -> ints =
  ug_w8(ug_w8(s, o, 77, 65, 73, 76, 32, 70, 82, 79), o + 8, 77, 58, 60, 97, 64, 98, 13, 10);

fn ug_put_rcpt_to(s:ints, o:int) -> ints =
  ug_w4(ug_w8(s, o, 82, 67, 80, 84, 32, 84, 79, 58), o + 8, 98, 64, 13, 10);

fn ug_put_data(s:ints, o:int) -> ints =
  ug_w2(ug_w4(s, o, 68, 65, 84, 65), o + 4, 13, 10);

fn ug_put_quit(s:ints, o:int) -> ints =
  ug_w2(ug_w4(s, o, 81, 85, 73, 84), o + 4, 13, 10);

fn ug_seed_mail(s:ints) -> ints =
  ug_w8(
    ug_w8(
      ug_w8(
        ug_w4(
          ug_w(ug_w4(
            ug_w4(s, 4000, 103, 115, 98, 49),
            4020, 72, 101, 108, 108), 4024, 111),
          4040, 46, 100, 111, 116),
        4060, 83, 71, 86, 115, 98, 71, 56, 61),
      4100, 50, 53, 48, 45, 79, 75, 13, 10),
    4110, 50, 53, 48, 32, 79, 75, 13, 10);

fn ug_chk_ehlo(s:ints) -> ints =
  let c1 = mp_smtp_parse_reply_line(s, 4100, 8, 0) in
  let c2 = mp_smtp_parse_reply_line(s, 4110, 8, 250) in
  let st1 = mp_smtp_step(smtp_st_init(), smtp_cmd_ehlo(), c2) in
  ug_tls_rt(s, 11, 10244, 0, 4800, 12,
    (c1 == 250 && mp_smtp_reply_is_more(s, 4100, 8) == 1 && c2 == 250 &&
     mp_smtp_reply_is_more(s, 4110, 8) == 0 && st1 == smtp_st_greeted()) ? 1 : 0);

fn ug_chk_starttls(s:ints) -> ints =
  ug_rec_cat(s, 12, 10244,
    (mp_smtp_check_line(s, 4800, 10) == 0 && ints_get(s, 8600, 0) == 7) ? 1 : 0);

fn ug_chk_auth_plain(s:ints) -> ints =
  ug_tls_rt(s, 13, 10244, 1, 4800, 12,
    ug_smtp_auth_tls_guard(ints_get(s, 8600, 0), smtp_st_greeted(), smtp_cmd_auth_plain(), 334) == smtp_st_auth_wait() ? 1 : 0);

fn ug_chk_auth_creds(s:ints) -> ints =
  ug_tls_rt(s, 14, 10244, 2, 4800, 10,
    mp_smtp_step(smtp_st_auth_wait(), smtp_cmd_auth_creds(), 235) == smtp_st_ready() ? 1 : 0);

fn ug_chk_mail_from(s:ints) -> ints =
  ug_tls_rt(s, 15, 10244, 3, 4800, 16,
    mp_smtp_step(smtp_st_ready(), smtp_cmd_mail_from(), 250) == smtp_st_mail_sent() ? 1 : 0);

fn ug_chk_rcpt_to(s:ints) -> ints =
  ug_tls_rt(s, 16, 10244, 4, 4800, 12,
    mp_smtp_step(smtp_st_mail_sent(), smtp_cmd_rcpt_to(), 250) == smtp_st_rcpt_sent() ? 1 : 0);

fn ug_chk_data(s:ints) -> ints =
  ug_tls_rt(s, 17, 10244, 5, 4800, 6,
    mp_smtp_step(smtp_st_rcpt_sent(), smtp_cmd_data(), 354) == smtp_st_data_body() ? 1 : 0);

fn ug_chk_mime(s:ints) -> ints =
  ug_rec_cat(s, 18, 10244,
    (mp_mime_validate_boundary(s, 4000, 4) == 0 &&
     ints_get(s, 2052, 0) == 2 && ints_get(s, 2053, 0) == 1 &&
     mp_mime_validate_base64(s, 4060, 8) == 0) ? 1 : 0);

fn ug_chk_dot_destuff(s:ints) -> ints =
  let mlen = ints_get(s, 2048, 0) in
  let slen = ints_get(s, 2056, 0) in
  let dlen = ints_get(s, 2060, 0) in
  ug_rec_cat(s, 19, 10244,
    (slen == mlen + 1 && dlen == mlen &&
     ug_eq_n(s, 512, 1536, mlen) == 1 &&
     mp_smtp_has_eod(s, 1536, dlen + 3) == 1 &&
     mp_smtp_step(smtp_st_data_body(), smtp_cmd_data_end(), 250) == smtp_st_ready()) ? 1 : 0);

fn ug_dot_eod(s:ints) -> ints =
  ug_w4(s, 1536 + ints_get(s, 2060, 0), 46, 13, 10, 0);

fn ug_dot_open_destuff(s:ints) -> ints =
  (ints_get(s, 9184, 0) == 1 && ints_get(s, 9186, 0) == ints_get(s, 2056, 0)) ?
    ug_chk_dot_destuff(ug_dot_eod(mp_smtp_dot_destuff(s, 12548, ints_get(s, 2056, 0), 1536, 2060))) :
    ug_rec_cat(s, 19, 10244, 0);

fn ug_dot_seal_open(s:ints) -> ints =
  (ints_get(s, 9184, 0) == 1 && ints_get(s, 9186, 0) == ints_get(s, 2056, 0) + 22) ?
    ug_dot_open_destuff(tls13_record_open(s, 8952, 8984, 6, 10500, ints_get(s, 9186, 0), 12548, 9184)) :
    ug_rec_cat(s, 19, 10244, 0);

fn ug_dot_seal(s:ints) -> ints =
  tls13_record_seal(s, 8952, 8984, 6, 23, 1024, ints_get(s, 2056, 0), 0, 10500, 9184);

fn ug_dot_stuff_run(s:ints) -> ints =
  mp_smtp_dot_stuff(s, 512, ints_get(s, 2048, 0), 1024, 2056);

fn ug_chk_mime_and_dot(s:ints) -> ints =
  ug_tls_rt(
    ug_put_quit(
      ug_dot_seal_open(ug_dot_seal(ug_dot_stuff_run(ug_chk_mime(s)))),
      4800),
    20, 10244, 7, 4800, 6,
    mp_smtp_step(smtp_st_ready(), smtp_cmd_quit(), 221) == smtp_st_closed() ? 1 : 0);

fn ug_mime_parse_run(s:ints) -> ints =
  mp_mime_parse_multipart(s, 512, ints_get(s, 2048, 0), 4000, 4, 2052);

fn ug_test_smtp(s:ints) -> ints =
  ug_chk_mime_and_dot(
    ug_mime_parse_run(
      mp_mime_build_2part(
        ug_chk_data(ug_put_data(
          ug_chk_rcpt_to(ug_put_rcpt_to(
            ug_chk_mail_from(ug_put_mail_from(
              ug_chk_auth_creds(ug_put_auth_creds(
                ug_chk_auth_plain(ug_put_auth_plain(
                  ug_chk_starttls(ug_put_starttls(
                    ug_chk_ehlo(ug_put_ehlo(ug_seed_mail(s), 4800)),
                  4800)),
                4800)),
              4800)),
            4800)),
          4800)),
        4800)),
        4000, 4, 4020, 5, 4040, 4, 512, 2048)));

// ---- 4. E2E IMAP4rev2 over TLS 1.3 1-RTT (Checks 21..26) ----
fn ug_put_imap_cap(s:ints, o:int) -> ints =
  ug_w8(ug_w8(s, o, 97, 48, 48, 49, 32, 67, 65, 80), o + 8, 65, 66, 73, 76, 73, 84, 13, 10);

fn ug_put_imap_login(s:ints, o:int) -> ints =
  ug_w8(ug_w8(s, o, 97, 48, 48, 50, 32, 76, 79, 71), o + 8, 73, 78, 32, 117, 32, 112, 13, 10);

fn ug_put_imap_select(s:ints, o:int) -> ints =
  ug_w8(ug_w8(ug_w4(s, o, 97, 48, 48, 51), o + 4, 32, 83, 69, 76, 69, 67, 84, 32), o + 12, 73, 78, 66, 79, 88, 32, 13, 10);

fn ug_put_imap_fetch(s:ints, o:int) -> ints =
  ug_w4(ug_w8(ug_w8(s, o, 97, 48, 48, 52, 32, 70, 69, 84), o + 8, 67, 72, 32, 49, 32, 65, 76, 76), o + 16, 32, 13, 10, 0);

fn ug_put_imap_logout(s:ints, o:int) -> ints =
  ug_w8(ug_w8(s, o, 97, 48, 48, 53, 32, 76, 79, 71), o + 8, 79, 85, 84, 32, 32, 32, 13, 10);

fn ug_chk_imap_cap(s:ints) -> ints =
  ug_tls_rt(s, 21, 10245, 8, 4800, 16,
    mp_imap_classify_rsp(s, 4200, 8) == imap_rsp_untagged() ? 1 : 0);

fn ug_chk_imap_login(s:ints) -> ints =
  ug_tls_rt(s, 22, 10245, 9, 4800, 16,
    (mp_imap_check_cmd(s, 4800, 16) == 0 &&
     mp_imap_step(imap_st_not_auth(), imap_cmd_login(), imap_status_ok()) == imap_st_auth()) ? 1 : 0);

fn ug_chk_imap_select(s:ints) -> ints =
  ug_tls_rt(s, 23, 10245, 10, 4800, 20,
    (mp_imap_check_cmd(s, 4800, 20) == 0 &&
     mp_imap_step(imap_st_auth(), imap_cmd_select(), imap_status_ok()) == imap_st_selected()) ? 1 : 0);

fn ug_chk_imap_fetch(s:ints) -> ints =
  ug_tls_rt(s, 24, 10245, 11, 4800, 19,
    (mp_imap_check_cmd(s, 4800, 19) == 0 &&
     mp_imap_check_literal(2048) == 0 &&
     mp_imap_step(imap_st_selected(), imap_cmd_fetch(), imap_status_ok()) == imap_st_selected()) ? 1 : 0);

fn ug_chk_imap_store(s:ints) -> ints =
  ug_rec_cat(s, 25, 10245,
    (mp_imap_classify_rsp(s, 4220, 8) == imap_rsp_tagged() &&
     mp_imap_step(imap_st_selected(), imap_cmd_store(), imap_status_ok()) == imap_st_selected()) ? 1 : 0);

fn ug_chk_imap_logout(s:ints) -> ints =
  ug_tls_rt(s, 26, 10245, 12, 4800, 16,
    (mp_imap_check_cmd(s, 4800, 16) == 0 &&
     mp_imap_step(imap_st_selected(), imap_cmd_logout(), imap_status_ok()) == imap_st_closed()) ? 1 : 0);

fn ug_test_imap(s:ints) -> ints =
  tls13_sm_close(
    ug_chk_imap_logout(ug_put_imap_logout(
      ug_chk_imap_store(ug_w8(
        ug_chk_imap_fetch(ug_put_imap_fetch(
          ug_chk_imap_select(ug_put_imap_select(
            ug_chk_imap_login(ug_put_imap_login(
              ug_chk_imap_cap(ug_put_imap_cap(
                ug_w8(s, 4200, 42, 32, 67, 65, 80, 32, 13, 10),
              4800)),
            4800)),
          4800)),
        4800)),
      4220, 97, 48, 48, 52, 32, 79, 13, 10)),
    4800)));

// ---- 5. Fail-Closed Negative Security Scenarios (Checks 27..34) ----
fn ug_chk_neg_auth(s:ints) -> ints =
  ug_rec_cat(s, 27, 10246,
    ug_smtp_auth_tls_guard(1, smtp_st_greeted(), smtp_cmd_auth_plain(), 334) == smtp_st_err() ? 1 : 0);

fn ug_tamper_chk(s:ints) -> ints =
  ug_rec_cat(s, 28, 10246, ints_get(s, 9184, 0) != 1 ? 1 : 0);

fn ug_tamper_and_open(s:ints) -> ints =
  ug_tamper_chk(
    tls13_record_open(
      ug_w(s, 10506, ug_u(s, 10506) ^ 1),
      8952, 8984, 13, 10500, ints_get(s, 9186, 0), 12548, 9184));

fn ug_chk_downgrade(s:ints) -> ints =
  ug_rec_cat(s, 29, 10246,
    (ints_get(s, 8600, 0) == 8 && ints_get(s, 8602, 0) == 4) ? 1 : 0);

fn ug_chk_smtp_crlf(s:ints) -> ints =
  ug_rec_cat(s, 30, 10246, mp_smtp_check_line(s, 4260, 8) == -3 ? 1 : 0);

fn ug_chk_imap_crlf(s:ints) -> ints =
  ug_rec_cat(s, 31, 10246, mp_imap_check_cmd(s, 4280, 8) == -3 ? 1 : 0);

fn ug_chk_mime_trunc(s:ints) -> ints =
  ug_rec_cat(s, 32, 10246, ints_get(s, 2053, 0) == 0 ? 1 : 0);

fn ug_chk_bad_proto(s:ints) -> ints =
  ug_rec_cat(s, 33, 10246,
    (smtp_validate_reply(199, 32, 10) == -2 &&
     smtp_validate_reply(250, 58, 10) == -2 &&
     imap_validate_tag(65, false) == -1 &&
     imap_validate_tag(4, true) == -2 &&
     imap_validate_literal(67108865) == -3) ? 1 : 0);

fn ug_chk_seccomp_neg(s:ints) -> ints =
  ug_rec_cat(s, 34, 10246,
    (effect_seccomp_plan(72, 59, 0) == -101 &&
     effect_seccomp_plan(72, 257, 131072) == -101 &&
     effect_seccomp_plan(72, 41, 2) == -105 &&
     effect_seccomp_plan(72, 293, 0) == -101) ? 1 : 0);

fn ug_test_neg_static(s:ints) -> ints =
  ug_chk_seccomp_neg(
    ug_chk_bad_proto(
      ug_chk_mime_trunc(
        mp_mime_parse_multipart(
          ug_chk_imap_crlf(
            ug_w8(
              ug_chk_smtp_crlf(
                ug_w8(ug_chk_neg_auth(s), 4260, 69, 72, 13, 10, 76, 79, 13, 10)),
              4280, 97, 49, 13, 10, 78, 79, 13, 10)),
          512, 10, 4000, 4, 2052))));

fn ug_test_security(s:ints) -> ints =
  ug_chk_downgrade(
    tls13_sm_recv_server_hello(
      ug_build_sh(
        tls13_sm_send_client_hello(
          tls13_sm_init(
            ug_tamper_and_open(
              tls13_record_seal(
                ug_put_quit(ug_test_neg_static(s), 4800),
                8952, 8984, 13, 23, 4800, 6, 0, 10500, 9184))),
          10332, 10300, 10364, 11524),
        12548, 10428, 1),
      12548, 90, 10300));

fn ug_init_summary(s:ints) -> ints =
  ug_ws(ug_ws(ug_ws(ug_ws(ug_ws(ug_ws(ug_ws(ug_ws(s,
    10240, 0), 10241, 0), 10242, 0), 10243, 0),
    10244, 1), 10245, 1), 10246, 1), 10247, 0);

fn ug_finish(s:ints) -> ints =
  let pas = ints_get(s, 10241, 0) in
  let tot = ints_get(s, 10242, 0) in
  let ok = (pas == tot && tot == 34 &&
            ints_get(s, 10244, 0) == 1 &&
            ints_get(s, 10245, 0) == 1 &&
            ints_get(s, 10246, 0) == 1 &&
            ints_get(s, 10247, 0) == 72) ? 1 : 0 in
  ug_ws(s, 10240, ok);

fn main(s:ints) -> ints =
  ug_finish(
    ug_test_security(
      ug_test_imap(
        ug_test_smtp(
          ug_test_tls_handshake(
            ug_test_seccomp(
              ug_init_summary(s)))))));
