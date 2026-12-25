// mail_proto_pure_gs_gate.gs — Deterministic Pure-GS Zero-Libc Gate for
// SMTP (RFC 5321), IMAP4rev2 (RFC 9051), and MIME (RFC 2045/2046) State Machines.
//
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
// Summary at s[10240..10247]:
//   s[10240] = ok (1 = ALL PASS, 0 = FAIL)
//   s[10241] = checks_passed
//   s[10242] = checks_total (36)
//   s[10243] = first_fail_id (0 = none)
//   s[10244] = smtp_ok
//   s[10245] = imap_ok
//   s[10246] = mime_ok
//   s[10247] = neg_ok

import "./mail_proto_smtp.gs"
import "./mail_proto_imap.gs"
import "./mail_proto_mime.gs"

fn g_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn g_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn g_ws(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn g_w2(s:ints, o:int, a:int, b:int) -> ints =
  g_w(g_w(s, o, a), o + 1, b);

fn g_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  g_w2(g_w2(s, o, a, b), o + 2, c, d);

fn g_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  g_w4(g_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn g_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (g_u(s, a + i) ^ g_u(s, b + i));

fn g_eq_n(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(g_eq_step, n, 0, s, a, b) == 0 ? 1 : 0);

fn g_fill_step(s:ints, i:int, off:int, val:int) -> ints =
  g_w(s, off + i, val);

fn g_fill(s:ints, off:int, n:int, val:int) -> ints =
  n <= 0 ? s : iterate(g_fill_step, n, s, off, val);

fn g_rec(s:ints, id:int, cat_off:int, pass:int) -> ints =
  let tot = ints_get(s, 10242, 0) + 1 in
  let pas = ints_get(s, 10241, 0) + (pass == 1 ? 1 : 0) in
  let ff = ints_get(s, 10243, 0) in
  let nff = (ff == 0 && pass != 1) ? id : ff in
  let prev = ints_get(s, cat_off, 1) in
  g_ws(g_ws(g_ws(g_ws(s, 10242, tot), 10241, pas), 10243, nff), cat_off, prev & pass);

// ============================================================
// 1. SMTP (RFC 5321) Checks 1..12
// ============================================================
fn g_smtp_pos(s:ints) -> ints =
  // s[4000..4007] = "250-OK\r\n" (8B)
  // s[4010..4017] = "250 OK\r\n" (8B)
  let s1 = g_w8(g_w8(s, 4000, 50, 53, 48, 45, 79, 75, 13, 10),
                       4010, 50, 53, 48, 32, 79, 75, 13, 10) in
  let c1_code = mp_smtp_parse_reply_line(s1, 4000, 8, 0) in
  let c1_more = mp_smtp_reply_is_more(s1, 4000, 8) in
  let c2_code = mp_smtp_parse_reply_line(s1, 4010, 8, 250) in
  let c2_more = mp_smtp_reply_is_more(s1, 4010, 8) in
  let st1 = mp_smtp_step(smtp_st_init(), smtp_cmd_ehlo(), c2_code) in
  let p1 = (c1_code == 250 && c1_more == 1 && c2_code == 250 && c2_more == 0 && st1 == smtp_st_greeted()) ? 1 : 0 in

  let st2a = mp_smtp_step(st1, smtp_cmd_auth_plain(), 334) in
  let st2b = mp_smtp_step(st2a, smtp_cmd_auth_creds(), 235) in
  let p2 = (st2a == smtp_st_auth_wait() && st2b == smtp_st_ready()) ? 1 : 0 in

  let st3 = mp_smtp_step(st2b, smtp_cmd_mail_from(), 250) in
  let p3 = (st3 == smtp_st_mail_sent()) ? 1 : 0 in

  let st4a = mp_smtp_step(st3, smtp_cmd_rcpt_to(), 250) in
  let st4b = mp_smtp_step(st4a, smtp_cmd_rcpt_to(), 251) in
  let p4 = (st4a == smtp_st_rcpt_sent() && st4b == smtp_st_rcpt_sent()) ? 1 : 0 in

  let st5 = mp_smtp_step(st4b, smtp_cmd_data(), 354) in
  let p5 = (st5 == smtp_st_data_body()) ? 1 : 0 in

  // Dot-stuffing: "a\r\n.b\r\n" (7B) at s[4020..4026] -> "a\r\n..b\r\n" (8B) at s[4040..4047]
  let s2 = g_w8(s1, 4020, 97, 13, 10, 46, 98, 13, 10, 0) in
  let s3 = mp_smtp_dot_stuff(s2, 4020, 7, 4040, 4080) in
  let stuff_len = ints_get(s3, 4080, 0) in
  let p6 = (stuff_len == 8 && g_u(s3, 4043) == 46 && g_u(s3, 4044) == 46 && g_u(s3, 4045) == 98) ? 1 : 0 in

  // Dot-destuffing: s[4040..4047] -> s[4060..4066] must match s[4020..4026]
  let s4 = mp_smtp_dot_destuff(s3, 4040, stuff_len, 4060, 4084) in
  let destuff_len = ints_get(s4, 4084, 0) in
  let p7 = (destuff_len == 7 && g_eq_n(s4, 4020, 4060, 7) == 1) ? 1 : 0 in

  // End-of-data "\r\n.\r\n" (5B) at s[4100..4104]
  let s5 = g_w8(s4, 4100, 97, 13, 10, 46, 13, 10, 0, 0) in
  let st8 = mp_smtp_step(st5, smtp_cmd_data_end(), 250) in
  let p8 = (mp_smtp_has_eod(s5, 4100, 6) == 1 && st8 == smtp_st_ready()) ? 1 : 0 in

  let st9 = mp_smtp_step(st8, smtp_cmd_quit(), 221) in
  let p9 = (st9 == smtp_st_closed()) ? 1 : 0 in

  g_rec(g_rec(g_rec(g_rec(g_rec(g_rec(g_rec(g_rec(g_rec(s5,
    1, 10244, p1),
    2, 10244, p2),
    3, 10244, p3),
    4, 10244, p4),
    5, 10244, p5),
    6, 10244, p6),
    7, 10244, p7),
    8, 10244, p8),
    9, 10244, p9);

fn g_smtp_neg(s:ints) -> ints =
  // 10: CRLF injection "EHLO a\r\nQUIT\r\n" (14B) at s[4120]
  let s1 = g_w8(g_w8(s, 4120, 69, 72, 76, 79, 32, 97, 13, 10),
                       4128, 81, 85, 73, 84, 13, 10, 0, 0) in
  let p10 = (mp_smtp_check_line(s1, 4120, 14) == -3) ? 1 : 0 in

  // 11: Invalid reply codes (199, 600) and bad separator ':' (58)
  let s2 = g_w8(g_w8(g_w8(s1, 4140, 49, 57, 57, 32, 69, 13, 10, 0),
                             4150, 54, 48, 48, 32, 69, 13, 10, 0),
                             4160, 50, 53, 48, 58, 79, 13, 10, 0) in
  let p11 = (mp_smtp_parse_reply_line(s2, 4140, 7, 0) == -2 &&
             mp_smtp_parse_reply_line(s2, 4150, 7, 0) == -2 &&
             mp_smtp_parse_reply_line(s2, 4160, 7, 0) == -2) ? 1 : 0 in

  // 12: Multiline code mismatch (250- then 251 ) & out-of-order DATA before RCPT TO
  let s3 = g_w8(s2, 4170, 50, 53, 49, 32, 79, 75, 13, 10) in
  let p12 = (mp_smtp_parse_reply_line(s3, 4170, 8, 250) == -2 &&
             mp_smtp_step(smtp_st_mail_sent(), smtp_cmd_data(), 354) == smtp_st_err() &&
             mp_smtp_step(smtp_st_init(), smtp_cmd_mail_from(), 250) == smtp_st_err()) ? 1 : 0 in

  g_rec(g_rec(g_rec(s3,
    10, 10247, p10),
    11, 10247, p11),
    12, 10247, p12);

// ============================================================
// 2. IMAP4rev2 (RFC 9051) Checks 13..24
// ============================================================
fn g_imap_pos(s:ints) -> ints =
  // 13: Classify TAGGED "A001 OK\r\n" (9B), UNTAGGED "* OK\r\n" (6B), CONTINUATION "+ ok\r\n" (6B)
  let s1 = g_w8(g_w8(g_w8(g_w8(s,
    4200, 65, 48, 48, 49, 32, 79, 75, 13),
    4208, 10, 0, 0, 0, 0, 0, 0, 0),
    4210, 42, 32, 79, 75, 13, 10, 0, 0),
    4220, 43, 32, 111, 107, 13, 10, 0, 0) in
  let p13 = (mp_imap_classify_rsp(s1, 4200, 9) == imap_rsp_tagged() &&
             mp_imap_classify_rsp(s1, 4210, 6) == imap_rsp_untagged() &&
             mp_imap_classify_rsp(s1, 4220, 6) == imap_rsp_continuation()) ? 1 : 0 in

  // 14..18: Full IMAP state machine
  let st14 = mp_imap_step(imap_st_not_auth(), imap_cmd_login(), imap_status_ok()) in
  let p14 = (st14 == imap_st_auth()) ? 1 : 0 in

  let st15 = mp_imap_step(st14, imap_cmd_select(), imap_status_ok()) in
  let p15 = (st15 == imap_st_selected()) ? 1 : 0 in

  let st16 = mp_imap_step(st15, imap_cmd_fetch(), imap_status_ok()) in
  let p16 = (st16 == imap_st_selected() && mp_imap_check_literal(12) == 0 && mp_imap_check_literal(67108864) == 0) ? 1 : 0 in

  let st17 = mp_imap_step(st16, imap_cmd_store(), imap_status_ok()) in
  let p17 = (st17 == imap_st_selected()) ? 1 : 0 in

  let st18 = mp_imap_step(st17, imap_cmd_logout(), imap_status_ok()) in
  let p18 = (st18 == imap_st_closed()) ? 1 : 0 in

  g_rec(g_rec(g_rec(g_rec(g_rec(g_rec(s1,
    13, 10245, p13),
    14, 10245, p14),
    15, 10245, p15),
    16, 10245, p16),
    17, 10245, p17),
    18, 10245, p18);

fn g_imap_neg(s:ints) -> ints =
  // 19: Invalid tag chars ('*', '(')
  let s1 = g_w4(g_w4(s, 4240, 65, 40, 49, 0), 4248, 65, 42, 49, 0) in
  let p19 = (mp_imap_check_tag(s1, 4240, 3) == -2 && mp_imap_check_tag(s1, 4248, 3) == -2) ? 1 : 0 in

  // 20: Oversized tag (65B) & empty tag (0B)
  let s2 = g_fill(s1, 4260, 65, 65) in
  let p20 = (mp_imap_check_tag(s2, 4260, 65) == -1 && mp_imap_check_tag(s2, 4260, 0) == -1) ? 1 : 0 in

  // 21: Literal overflow (>64 MiB) & negative literal
  let p21 = (mp_imap_check_literal(67108865) == -3 && mp_imap_check_literal(-1) == -3) ? 1 : 0 in

  // 22: Out-of-order SELECT before LOGIN
  let p22 = (mp_imap_step(imap_st_not_auth(), imap_cmd_select(), imap_status_ok()) == imap_st_err()) ? 1 : 0 in

  // 23: Out-of-order FETCH / STORE before SELECT
  let p23 = (mp_imap_step(imap_st_auth(), imap_cmd_fetch(), imap_status_ok()) == imap_st_err() &&
             mp_imap_step(imap_st_auth(), imap_cmd_store(), imap_status_ok()) == imap_st_err()) ? 1 : 0 in

  // 24: CRLF injection in IMAP command "A1 NOOP\r\nLOGOUT\r\n" (17B)
  let s3 = g_w8(g_w8(s2, 4340, 65, 49, 32, 78, 79, 79, 80, 13),
                        4348, 10, 76, 79, 71, 79, 85, 84, 13) in
  let s4 = g_w(s3, 4356, 10) in
  let p24 = (mp_imap_check_cmd(s4, 4340, 17) == -3) ? 1 : 0 in

  g_rec(g_rec(g_rec(g_rec(g_rec(g_rec(s4,
    19, 10247, p19),
    20, 10247, p20),
    21, 10247, p21),
    22, 10247, p22),
    23, 10247, p23),
    24, 10247, p24);

// ============================================================
// 3. MIME (RFC 2045/2046) Checks 25..36
// ============================================================
fn g_mime_pos(s:ints) -> ints =
  // 25: Valid boundary "b_123-XYZ" (9B) at s[4400..4408]
  let s1 = g_w8(s, 4400, 98, 95, 49, 50, 51, 45, 88, 89) in
  let s2 = g_w(s1, 4408, 90) in
  let p25 = (mp_mime_validate_boundary(s2, 4400, 9) == 0) ? 1 : 0 in

  // 26: Build 2-part multipart ("part1" / "part2") into s[4500..] length at s[4490]
  let s3 = g_w8(g_w8(s2, 4420, 112, 97, 114, 116, 49, 0, 0, 0),
                         4430, 112, 97, 114, 116, 50, 0, 0, 0) in
  let s4 = mp_mime_build_2part(s3, 4400, 9, 4420, 5, 4430, 5, 4500, 4490) in
  let mlen = ints_get(s4, 4490, 0) in
  let p26 = (mlen > 40 && g_u(s4, 4500) == 45 && g_u(s4, 4501) == 45) ? 1 : 0 in

  // 27: Parse built 2-part multipart -> parts=2, closed=1
  let s5 = mp_mime_parse_multipart(s4, 4500, mlen, 4400, 9, 4494) in
  let p27 = (ints_get(s5, 4494, 0) == 2 && ints_get(s5, 4495, 0) == 1) ? 1 : 0 in

  // 28: Base64 roundtrip via std/base64 using s[0..2047] ("Hello" -> "SGVsbG8=")
  let s6 = g_w8(s5, 0, 72, 101, 108, 108, 111, 0, 0, 0) in
  let s7 = std_base64_run(s6, 0, 5, 0) in
  let b64_ok = ints_get(s7, 2040, 0) in
  let b64_len = ints_get(s7, 2041, 0) in
  let s8 = g_w8(s7, 4600, 83, 71, 86, 115, 98, 71, 56, 61) in
  let p28 = (b64_ok == 1 && b64_len == 8 && g_eq_n(s8, 1024, 4600, 8) == 1) ? 1 : 0 in

  // 29: Strict Base64 validator on "QUJD" & "TQ=="
  let s9 = g_w4(g_w4(s8, 4620, 81, 85, 74, 68), 4630, 84, 81, 61, 61) in
  let p29 = (mp_mime_validate_base64(s9, 4620, 4) == 0 && mp_mime_validate_base64(s9, 4630, 4) == 0) ? 1 : 0 in

  // 30: Strict QP validator on "A=20B=\r\nC" (9B)
  let s10 = g_w8(s9, 4650, 65, 61, 50, 48, 66, 61, 13, 10) in
  let s11 = g_w(s10, 4658, 67) in
  let s12 = mp_mime_validate_qp(s11, 4650, 9, 4680) in
  let p30 = (ints_get(s12, 4680, 0) == 0) ? 1 : 0 in

  g_rec(g_rec(g_rec(g_rec(g_rec(g_rec(s12,
    25, 10246, p25),
    26, 10246, p26),
    27, 10246, p27),
    28, 10246, p28),
    29, 10246, p29),
    30, 10246, p30);

fn g_mime_neg(s:ints) -> ints =
  // 31: Empty boundary & oversized boundary (71B)
  let s1 = g_fill(s, 4700, 71, 65) in
  let p31 = (mp_mime_validate_boundary(s1, 4700, 0) == -1 &&
             mp_mime_validate_boundary(s1, 4700, 71) == -1) ? 1 : 0 in

  // 32: Boundary with forbidden space char
  let s2 = g_w4(s1, 4780, 97, 32, 98, 99) in
  let p32 = (mp_mime_validate_boundary(s2, 4780, 4) == -2) ? 1 : 0 in

  // 33: Truncated multipart (drop last 4 bytes so closing "--b--" is broken)
  let mlen = ints_get(s2, 4490, 0) in
  let s3 = mp_mime_parse_multipart(s2, 4500, mlen - 4, 4400, 9, 4790) in
  let p33 = (ints_get(s3, 4791, 0) == 0) ? 1 : 0 in

  // 34: Base64 bad byte "SGVs$G8=" & bad len "SGV"
  let s4 = g_w8(s3, 4800, 83, 71, 86, 115, 36, 71, 56, 61) in
  let p34 = (mp_mime_validate_base64(s4, 4800, 8) == -2 &&
             mp_mime_validate_base64(s4, 4800, 3) == -1) ? 1 : 0 in

  // 35: Base64 non-canonical trailing bits "TR==" & "ABB="
  let s5 = g_w4(g_w4(s4, 4820, 84, 82, 61, 61), 4830, 65, 66, 66, 61) in
  let p35 = (mp_mime_validate_base64(s5, 4820, 4) == -3 &&
             mp_mime_validate_base64(s5, 4830, 4) == -3) ? 1 : 0 in

  // 36: QP lowercase hex "=2a", truncated "=2", forbidden control byte 0x01
  let s6 = g_w4(g_w4(g_w4(s5, 4840, 61, 50, 97, 0),
                             4850, 61, 50, 0, 0),
                             4860, 65, 1, 66, 0) in
  let s7 = mp_mime_validate_qp(s6, 4840, 3, 4870) in
  let e1 = ints_get(s7, 4870, 0) in
  let s8 = mp_mime_validate_qp(s7, 4850, 2, 4874) in
  let e2 = ints_get(s8, 4874, 0) in
  let s9 = mp_mime_validate_qp(s8, 4860, 3, 4878) in
  let e3 = ints_get(s9, 4878, 0) in
  let p36 = (e1 == qp_err_hex() && e2 == qp_err_trunc() && e3 == qp_err_ctrl()) ? 1 : 0 in

  g_rec(g_rec(g_rec(g_rec(g_rec(g_rec(s9,
    31, 10247, p31),
    32, 10247, p32),
    33, 10247, p33),
    34, 10247, p34),
    35, 10247, p35),
    36, 10247, p36);

fn g_init(s:ints) -> ints =
  g_ws(g_ws(g_ws(g_ws(g_ws(g_ws(g_ws(g_ws(s,
    10240, 0), 10241, 0), 10242, 0), 10243, 0),
    10244, 1), 10245, 1), 10246, 1), 10247, 1);

fn g_finish(s:ints) -> ints =
  let pas = ints_get(s, 10241, 0) in
  let tot = ints_get(s, 10242, 0) in
  let ok = (pas == tot && tot == 36 &&
            ints_get(s, 10244, 0) == 1 &&
            ints_get(s, 10245, 0) == 1 &&
            ints_get(s, 10246, 0) == 1 &&
            ints_get(s, 10247, 0) == 1) ? 1 : 0 in
  g_ws(s, 10240, ok);

fn main(s:ints) -> ints =
  g_finish(
    g_mime_neg(
      g_mime_pos(
        g_imap_neg(
          g_imap_pos(
            g_smtp_neg(
              g_smtp_pos(
                g_init(s))))))));
