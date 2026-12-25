// Unified Pure-GS Zero-Libc Mail (SMTP STARTTLS / IMAP4rev1) + TLS 1.3 1-RTT Client Gate
// Reuses without modifying source directories:
//   - std/hdr_status
//   - std/smtp_line_parse        (RFC 5321 line/reply validation + CRLF defense)
//   - std/imap_tag_parse         (RFC 9051 tag/literal validation)
//   - std/{binary,sha256,hmac,hkdf,chacha20,poly1305}
//   - ../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs
//   - ../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs
//   - ../../gates/effect-seccomp/effect_seccomp_plan.gs
//
// Strict single-use linear `ints` passing (docs/PURE_GS_LINEAR_INTS_GUIDE.md)
// and `iterate` loops without recursion.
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
//   s[10242] = checks_total (28)
//   s[10243] = first_fail_id (0 = none)
//   s[10244] = smtp_ok
//   s[10245] = imap_ok
//   s[10246] = security_ok
//   s[10247] = seccomp_mask (72)

import std/smtp_line_parse
import std/imap_tag_parse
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
fn mg_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn mg_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn mg_ws(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn mg_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  mg_w(mg_w(mg_w(mg_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn mg_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  mg_w4(mg_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn mg_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  mg_w(s, dst + i, mg_u(s, src + i));
fn mg_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(mg_copy_step, n, s, src, dst);

fn mg_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (mg_u(s, a + i) ^ mg_u(s, b + i));
fn mg_eq_n(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(mg_eq_step, n, 0, s, a, b) == 0 ? 1 : 0);

fn mg_scan_crlf_step(acc:int, i:int, s:ints, off:int, len:int) -> int =
  (i + 1 < len && mg_u(s, off + i) == 13 && mg_u(s, off + i + 1) == 10) ?
    ((i + 2 < len) ? 1 : acc) : acc;
fn mg_has_embedded_crlf(s:ints, off:int, len:int) -> int =
  len < 2 ? 0 : (iterate(mg_scan_crlf_step, len, 0, s, off, len) != 0 ? 1 : 0);

fn mg_imap_bad_tag_step(acc:int, i:int, s:ints, off:int) -> int =
  imap_valid_tag_char(mg_u(s, off + i)) ? acc : 1;
fn mg_imap_has_bad_tag(s:ints, off:int, len:int) -> int =
  len <= 0 ? 1 : (iterate(mg_imap_bad_tag_step, len, 0, s, off) != 0 ? 1 : 0);

fn mg_rec(s:ints, id:int, pass:int) -> ints =
  let tot = ints_get(s, 10242, 0) + 1 in
  let pas = ints_get(s, 10241, 0) + (pass == 1 ? 1 : 0) in
  let ff = ints_get(s, 10243, 0) in
  let nff = (ff == 0 && pass != 1) ? id : ff in
  mg_ws(mg_ws(mg_ws(s, 10242, tot), 10241, pas), 10243, nff);

fn mg_rec_cat(s:ints, id:int, cat_off:int, pass:int) -> ints =
  let prev = ints_get(s, cat_off, 1) in
  mg_ws(mg_rec(s, id, pass), cat_off, prev & pass);

// ---- Seed deterministic RFC 7748 §6.1 keys & randoms at s[10300..10491] ----
fn mg_seed_cpriv(s:ints) -> ints =
  mg_w8(mg_w8(mg_w8(mg_w8(s,
    10300, 119, 7, 109, 10, 134, 152, 23, 189),
    10308, 128, 238, 187, 148, 236, 40, 224, 17),
    10316, 15, 229, 250, 171, 240, 95, 166, 18),
    10324, 198, 232, 163, 74, 154, 106, 200, 133);

fn mg_seed_spriv(s:ints) -> ints =
  mg_w8(mg_w8(mg_w8(mg_w8(s,
    10396, 93, 171, 8, 126, 98, 74, 138, 107),
    10404, 121, 144, 11, 221, 222, 153, 211, 194),
    10412, 139, 194, 59, 64, 115, 62, 140, 91),
    10420, 23, 10, 119, 98, 139, 124, 199, 24);

fn mg_seed_rand_step(s:ints, i:int, dst:int, base:int) -> ints =
  mg_w(s, dst + i, (base + i * 13) & 255);

fn mg_seed_all_keys(s:ints) -> ints =
  iterate(mg_seed_rand_step, 32,
    iterate(mg_seed_rand_step, 32,
      mg_seed_spriv(mg_seed_cpriv(s)),
      10332, 17),
    10460, 81);

// ---- Synthetic TLS 1.3 handshake builders ----
fn mg_maybe_downgrade(s:ints, out:int, downgrade_byte:int) -> ints =
  downgrade_byte >= 0 ?
    mg_w8(s, out + 30, 68, 79, 87, 78, 71, 82, 68, downgrade_byte) : s;

fn mg_build_sh_tail(s:ints, out:int, pub_off:int) -> ints =
  mg_copy(
    mg_w8(
      mg_w8(
        mg_w(
          mg_w4(
            mg_w(s, out + 38, 0),
            out + 39, 19, 3, 0, 0),
          out + 43, 46),
        out + 44, 0, 43, 0, 2, 3, 4, 0, 51),
      out + 52, 0, 36, 0, 29, 0, 32, 0, 0),
    pub_off, out + 58, 32);

fn mg_build_sh(s:ints, out:int, pub_off:int, downgrade_byte:int) -> ints =
  mg_build_sh_tail(
    mg_maybe_downgrade(
      mg_copy(
        mg_w(mg_w(mg_w4(s, out, 2, 0, 0, 86), out + 4, 3), out + 5, 3),
        10460, out + 6, 32),
      out, downgrade_byte),
    out, pub_off);

fn mg_build_ee(s:ints, out:int) -> ints =
  mg_w8(s, out, 8, 0, 0, 2, 0, 0, 0, 0);

fn mg_build_cert(s:ints, out:int) -> ints =
  mg_w8(mg_w4(s, out, 11, 0, 0, 7), out + 4, 0, 0, 0, 3, 0, 0, 0, 0);

fn mg_build_cv(s:ints, out:int) -> ints =
  mg_w8(s, out, 15, 0, 0, 4, 8, 4, 0, 0);

fn mg_build_sfin_emit(s:ints, out:int) -> ints =
  mg_copy(mg_w4(s, out, 20, 0, 0, 32), 9136, out + 4, 32);

fn mg_build_sfin(s:ints, out:int) -> ints =
  mg_build_sfin_emit(
    tls13_finished_verify_data(
      tls13_finished_key(
        mg_copy(std_sha256_digest_bytes_run(s, 9200, ints_get(s, 8603, 0)), 96, 9072, 32),
        8768, 9104),
      9104, 9072, 9136),
    out);

// ---- TLS 1.3 1-RTT record round-trip verifier ----
fn mg_check_rt_open(s:ints, id:int, cat_off:int, pt_off:int, pt_len:int) -> ints =
  mg_rec_cat(s, id, cat_off,
    (ints_get(s, 9184, 0) == 1 && ints_get(s, 9186, 0) == pt_len && ints_get(s, 9187, 0) == 23) ?
      mg_eq_n(s, pt_off, 12548, pt_len) : 0);

fn mg_check_rt(s:ints, id:int, cat_off:int, seq:int, pt_off:int, pt_len:int) -> ints =
  (ints_get(s, 9184, 0) == 1 && ints_get(s, 9186, 0) == pt_len + 22) ?
    mg_check_rt_open(tls13_record_open(s, 8952, 8984, seq, 10500, ints_get(s, 9186, 0), 12548, 9184), id, cat_off, pt_off, pt_len) :
    mg_rec_cat(s, id, cat_off, 0);

fn mg_tls_roundtrip(s:ints, id:int, cat_off:int, seq:int, pt_off:int, pt_len:int) -> ints =
  mg_check_rt(
    tls13_record_seal(s, 8952, 8984, seq, 23, pt_off, pt_len, 0, 10500, 9184),
    id, cat_off, seq, pt_off, pt_len);

// ---- 1. Seccomp-BPF contract tests (EF_NET_TCP | EF_TIME = 72) ----
fn mg_test_seccomp(s:ints) -> ints =
  let insns = eff_bpf_insns_4f712df7(72) in
  let p1 = effect_seccomp_plan(72, 41, 1) == insns ? 1 : 0 in
  let p2 = effect_seccomp_plan(72, 228, 0) == insns ? 1 : 0 in
  let p3 = effect_seccomp_plan(72, 59, 0) == -101 ? 1 : 0 in
  let p4 = effect_seccomp_plan(72, 257, 131072) == -101 ? 1 : 0 in
  let p5 = effect_seccomp_plan(72, 41, 2) == -105 ? 1 : 0 in
  let p6 = effect_seccomp_plan(512, 41, 1) == -103 ? 1 : 0 in
  mg_ws(
    mg_rec_cat(
      mg_rec_cat(
        mg_rec_cat(
          mg_rec_cat(
            mg_rec_cat(
              mg_rec_cat(s, 1, 10246, p1),
              2, 10246, p2),
            3, 10246, p3),
          4, 10246, p4),
        5, 10246, p5),
      6, 10246, p6),
    10247, (p1 == 1 && p2 == 1 && p3 == 1 && p4 == 1 && p5 == 1 && p6 == 1) ? 72 : 0);

// ---- 2. TLS 1.3 1-RTT Handshake ----
fn mg_chk_ch(s:ints) -> ints =
  mg_rec(s, 7, (ints_get(s, 8600, 0) == 1 && ints_get(s, 8603, 0) == 110) ? 1 : 0);

fn mg_chk_sh(s:ints) -> ints =
  mg_rec(s, 8, (ints_get(s, 8600, 0) == 2 && ints_get(s, 8604, 0) == 1) ? 1 : 0);

fn mg_chk_cert_cv(s:ints) -> ints =
  mg_rec(s, 9, ints_get(s, 8600, 0) == 6 ? 1 : 0);

fn mg_chk_connected(s:ints) -> ints =
  mg_rec(s, 10, (ints_get(s, 8600, 0) == 7 && ints_get(s, 8604, 0) == 2) ? 1 : 0);

fn mg_hs_step1(s:ints) -> ints =
  mg_chk_sh(
    tls13_sm_recv_server_hello(
      mg_build_sh(
        mg_chk_ch(
          tls13_sm_send_client_hello(
            tls13_sm_init(
              tls13_x25519_base(mg_seed_all_keys(s), 10396, 10428, 9184)),
            10332, 10300, 10364, 11524)),
        12548, 10428, -1),
      12548, 90, 10300));

fn mg_hs_step2(s:ints) -> ints =
  mg_chk_cert_cv(
    tls13_sm_recv_cert_verify(
      mg_build_cv(
        tls13_sm_recv_cert_or_cr(
          mg_build_cert(
            tls13_sm_recv_encrypted_extensions(
              mg_build_ee(s, 12548),
              12548, 6),
            12548),
          12548, 11),
        12548),
      12548, 8));

fn mg_test_tls_handshake(s:ints) -> ints =
  mg_chk_connected(
    tls13_sm_recv_server_finished(
      mg_build_sfin(mg_hs_step2(mg_hs_step1(s)), 12548),
      12548, 36, 12600));

// ---- 3. SMTP STARTTLS / Submission protocol builders & tests ----
fn mg_put_ehlo(s:ints, o:int) -> ints =
  mg_w8(mg_w8(s, o, 69, 72, 76, 79, 32, 109, 97, 105),
    o + 8, 108, 46, 116, 101, 115, 116, 13, 10);

fn mg_put_starttls(s:ints, o:int) -> ints =
  mg_w(mg_w(mg_w8(s, o, 83, 84, 65, 82, 84, 84, 76, 83), o + 8, 13), o + 9, 10);

fn mg_put_auth_plain(s:ints, o:int) -> ints =
  mg_w(mg_w4(mg_w8(mg_w8(s, o, 65, 85, 84, 72, 32, 80, 76, 65),
    o + 8, 73, 78, 32, 65, 72, 82, 108, 99),
    o + 16, 51, 81, 61, 13), o + 20, 10);

fn mg_put_mail_from(s:ints, o:int) -> ints =
  mg_w(mg_w8(mg_w8(s, o, 77, 65, 73, 76, 32, 70, 82, 79),
    o + 8, 77, 58, 60, 97, 64, 98, 62, 13), o + 16, 10);

fn mg_put_rcpt_to(s:ints, o:int) -> ints =
  mg_w(mg_w4(mg_w(mg_w(mg_w8(s, o, 82, 67, 80, 84, 32, 84, 79, 58),
    o + 8, 60), o + 9, 99), o + 10, 64, 100, 62, 13), o + 14, 10);

fn mg_put_data(s:ints, o:int) -> ints =
  mg_w(mg_w(mg_w4(s, o, 68, 65, 84, 65), o + 4, 13), o + 5, 10);

fn mg_put_quit(s:ints, o:int) -> ints =
  mg_w(mg_w(mg_w4(s, o, 81, 85, 73, 84), o + 4, 13), o + 5, 10);

fn mg_chk_smtp_line(s:ints, id:int, len:int, code:int, sep:int, rlen:int) -> ints =
  mg_rec_cat(s, id, 10244,
    (smtp_validate_line(len, mg_has_embedded_crlf(s, 4800, len) != 0) == 0 &&
     smtp_validate_reply(code, sep, rlen) == 0) ? 1 : 0);

fn mg_chk_smtp_data(s:ints) -> ints =
  (smtp_validate_reply(354, 32, 14) == 0 && smtp_validate_reply(250, 32, 12) == 0) ?
    mg_tls_roundtrip(s, 16, 10244, 3, 4800, 6) : mg_rec_cat(s, 16, 10244, 0);

fn mg_chk_smtp_quit(s:ints) -> ints =
  smtp_validate_reply(221, 32, 9) == 0 ?
    mg_tls_roundtrip(s, 17, 10244, 4, 4800, 6) : mg_rec_cat(s, 17, 10244, 0);

fn mg_test_smtp(s:ints) -> ints =
  mg_chk_smtp_quit(
    mg_put_quit(
      mg_chk_smtp_data(
        mg_put_data(
          mg_tls_roundtrip(
            mg_put_rcpt_to(
              mg_tls_roundtrip(
                mg_put_mail_from(
                  mg_tls_roundtrip(
                    mg_put_auth_plain(
                      mg_chk_smtp_line(
                        mg_put_starttls(
                          mg_chk_smtp_line(
                            mg_put_ehlo(s, 4800),
                            11, 16, 250, 45, 14),
                          4800),
                        12, 10, 220, 32, 11),
                      4800),
                    13, 10244, 0, 4800, 21),
                  4800),
                14, 10244, 1, 4800, 17),
              4800),
            15, 10244, 2, 4800, 15),
          4800)),
      4800));

// ---- 4. IMAP4rev1 over TLS 1.3 1-RTT builders & tests ----
fn mg_put_imap_cap(s:ints, o:int) -> ints =
  mg_w(mg_w8(mg_w8(s, o, 65, 48, 48, 49, 32, 67, 65, 80),
    o + 8, 65, 66, 73, 76, 73, 84, 89, 13), o + 16, 10);

fn mg_put_imap_login(s:ints, o:int) -> ints =
  mg_w8(mg_w8(s, o, 65, 48, 48, 50, 32, 76, 79, 71),
    o + 8, 73, 78, 32, 117, 32, 112, 13, 10);

fn mg_put_imap_select(s:ints, o:int) -> ints =
  mg_w(mg_w(mg_w(mg_w8(mg_w8(s, o, 65, 48, 48, 51, 32, 83, 69, 76),
    o + 8, 69, 67, 84, 32, 73, 78, 66, 79),
    o + 16, 88), o + 17, 13), o + 18, 10);

fn mg_put_imap_fetch(s:ints, o:int) -> ints =
  mg_w(mg_w4(mg_w8(mg_w8(s, o, 65, 48, 48, 52, 32, 70, 69, 84),
    o + 8, 67, 72, 32, 49, 32, 66, 79, 68),
    o + 16, 89, 91, 93, 13), o + 20, 10);

fn mg_put_imap_logout(s:ints, o:int) -> ints =
  mg_w(mg_w4(mg_w8(s, o, 65, 48, 48, 53, 32, 76, 79, 71),
    o + 8, 79, 85, 84, 13), o + 12, 10);

fn mg_chk_imap_cap(s:ints) -> ints =
  imap_validate_tag(4, mg_imap_has_bad_tag(s, 4800, 4) != 0) == 0 ?
    mg_tls_roundtrip(s, 18, 10245, 5, 4800, 17) : mg_rec_cat(s, 18, 10245, 0);

fn mg_chk_imap_fetch(s:ints) -> ints =
  imap_validate_literal(1024) == 0 ?
    mg_tls_roundtrip(s, 21, 10245, 8, 4800, 21) : mg_rec_cat(s, 21, 10245, 0);

fn mg_imap_step1(s:ints) -> ints =
  mg_tls_roundtrip(
    mg_put_imap_login(
      mg_chk_imap_cap(mg_put_imap_cap(s, 4800)),
      4800),
    19, 10245, 6, 4800, 16);

fn mg_imap_step2(s:ints) -> ints =
  mg_chk_imap_fetch(
    mg_put_imap_fetch(
      mg_tls_roundtrip(
        mg_put_imap_select(s, 4800),
        20, 10245, 7, 4800, 19),
      4800));

fn mg_test_imap(s:ints) -> ints =
  tls13_sm_close(
    mg_tls_roundtrip(
      mg_put_imap_logout(mg_imap_step2(mg_imap_step1(s)), 4800),
      22, 10245, 9, 4800, 13));

// ---- 5. Security / Fail-Closed Negative Tests ----
fn mg_tamper_chk(s:ints) -> ints =
  mg_rec_cat(s, 27, 10246, ints_get(s, 9184, 0) != 1 ? 1 : 0);

fn mg_tamper_and_open(s:ints) -> ints =
  mg_tamper_chk(
    tls13_record_open(
      mg_w(s, 10506, mg_u(s, 10506) ^ 1),
      8952, 8984, 10, 10500, ints_get(s, 9186, 0), 12548, 9184));

fn mg_chk_downgrade(s:ints) -> ints =
  mg_rec_cat(s, 28, 10246,
    (ints_get(s, 8600, 0) == 8 && ints_get(s, 8602, 0) == 4) ? 1 : 0);

fn mg_test_security_neg(s:ints) -> ints =
  let p23 = smtp_validate_line(12, true) == -3 ? 1 : 0 in
  let p24 = (smtp_validate_reply(199, 32, 10) == -2 && smtp_validate_reply(250, 58, 10) == -2) ? 1 : 0 in
  let p25 = (imap_validate_tag(65, false) == -1 && imap_validate_tag(4, true) == -2) ? 1 : 0 in
  let p26 = imap_validate_literal(67108865) == -3 ? 1 : 0 in
  mg_rec_cat(
    mg_rec_cat(
      mg_rec_cat(
        mg_rec_cat(s, 23, 10246, p23),
        24, 10246, p24),
      25, 10246, p25),
    26, 10246, p26);

fn mg_test_security(s:ints) -> ints =
  mg_chk_downgrade(
    tls13_sm_recv_server_hello(
      mg_build_sh(
        tls13_sm_send_client_hello(
          tls13_sm_init(
            mg_tamper_and_open(
              tls13_record_seal(
                mg_put_quit(mg_test_security_neg(s), 4800),
                8952, 8984, 10, 23, 4800, 6, 0, 10500, 9184))),
          10332, 10300, 10364, 11524),
        12548, 10428, 1),
      12548, 90, 10300));

fn mg_finish(s:ints) -> ints =
  let pas = ints_get(s, 10241, 0) in
  let tot = ints_get(s, 10242, 0) in
  let ok = (pas == tot && tot == 28 && ints_get(s, 10247, 0) == 72) ? 1 : 0 in
  mg_ws(s, 10240, ok);

fn mg_init_summary(s:ints) -> ints =
  mg_ws(mg_ws(mg_ws(mg_ws(mg_ws(mg_ws(mg_ws(mg_ws(s,
    10240, 0), 10241, 0), 10242, 0), 10243, 0),
    10244, 1), 10245, 1), 10246, 1), 10247, 0);

fn main(s:ints) -> ints =
  mg_finish(
    mg_test_security(
      mg_test_imap(
        mg_test_smtp(
          mg_test_tls_handshake(
            mg_test_seccomp(
              mg_init_summary(s)))))));
