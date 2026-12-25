/* Zero-libc freestanding SMTP client protocol core layered over TLS 1.3 / STARTTLS.
 * State machine: GREETING(220) -> EHLO(250) -> [STARTTLS(220) -> TLS1.3 -> EHLO(250)]
 *                -> AUTH PLAIN|LOGIN(235) -> MAIL FROM(250) -> RCPT TO(250|251)
 *                -> DATA(354) -> dot-stuffed body + CRLF.CRLF(250) -> QUIT(221).
 * Strict CRLF, control-character, length, reply-code, multiline-consistency, and
 * fail-closed auth/TLS validation. Zero libc, zero OpenSSL, zero Python/Node.
 */
#include "gs_mail_tls13_core.h"

#define SMTP_MAX_TOKEN    128u
#define SMTP_MAX_ADDR     254u
#define SMTP_MAX_MULTILINE 32u
#define SMTP_MAX_BODY    4096u

enum smtp_auth_mode {
  SMTP_AUTH_NONE  = 0,
  SMTP_AUTH_PLAIN = 1,
  SMTP_AUTH_LOGIN = 2
};

struct smtp_reply {
  uint32_t code;
  char last_line[GS_MAIL_MAX_LINE];
  uint32_t lines;
};

static int smtp_parse_reply_line(const char *line, uint32_t *out_code, int *out_more) {
  if (!line) return 0;
  size_t len = gs_strlen(line);
  if (len < 3u) return 0;
  if (line[0] < '0' || line[0] > '9' ||
      line[1] < '0' || line[1] > '9' ||
      line[2] < '0' || line[2] > '9') return 0;
  uint32_t code = (uint32_t)(line[0] - '0') * 100u +
                  (uint32_t)(line[1] - '0') * 10u +
                  (uint32_t)(line[2] - '0');
  if (code < 200u || code > 599u) return 0;
  if (len == 3u) { *out_code = code; *out_more = 0; return 1; }
  if (line[3] == '-') { *out_code = code; *out_more = 1; return 1; }
  if (line[3] == ' ') { *out_code = code; *out_more = 0; return 1; }
  return 0; /* invalid separator */
}

static int smtp_read_reply(struct gs_mail_conn *c, struct smtp_reply *rep) {
  gs_memset(rep, 0, sizeof(*rep));
  uint32_t first_code = 0;
  for (uint32_t n = 0; n < SMTP_MAX_MULTILINE; n++) {
    char line[GS_MAIL_MAX_LINE];
    if (!gs_conn_read_crlf_line(c, line, sizeof(line), 0)) return 0;
    uint32_t code = 0;
    int more = 0;
    if (!smtp_parse_reply_line(line, &code, &more)) return 0;
    if (n == 0) first_code = code;
    else if (code != first_code) return 0; /* mismatched multiline code */
    rep->code = code;
    rep->lines = n + 1u;
    gs_memcpy(rep->last_line, line, gs_strlen(line) + 1u);
    if (!more) return 1;
  }
  return 0; /* exceeded multiline cap */
}

static int smtp_send_line(struct gs_mail_conn *c, const char *line) {
  size_t len = gs_strlen(line);
  if (len + 2u > GS_MAIL_MAX_LINE) return 0;
  char buf[GS_MAIL_MAX_LINE];
  gs_memcpy(buf, line, len);
  buf[len] = '\r';
  buf[len + 1] = '\n';
  return gs_conn_send(c, buf, len + 2u, 0);
}

static int smtp_send_data_dot_stuffed(struct gs_mail_conn *c, const char *body, size_t blen) {
  if (blen > SMTP_MAX_BODY) return 0;
  char out[SMTP_MAX_BODY * 2u + 16u];
  size_t o = 0;
  size_t i = 0;
  int at_bol = 1;
  while (i < blen) {
    char ch = body[i];
    if (ch == '\0') return 0;
    if (ch == '\r') {
      if (i + 1u >= blen || body[i + 1u] != '\n') return 0; /* bare CR */
      if (o + 2u >= sizeof(out)) return 0;
      out[o++] = '\r'; out[o++] = '\n';
      i += 2u;
      at_bol = 1;
      continue;
    }
    if (ch == '\n') return 0; /* bare LF rejected */
    if (at_bol && ch == '.') {
      if (o + 1u >= sizeof(out)) return 0;
      out[o++] = '.';
    }
    if (o + 1u >= sizeof(out)) return 0;
    out[o++] = ch;
    at_bol = 0;
    i++;
  }
  if (!at_bol) {
    if (o + 2u >= sizeof(out)) return 0;
    out[o++] = '\r'; out[o++] = '\n';
  }
  if (o + 3u >= sizeof(out)) return 0;
  out[o++] = '.'; out[o++] = '\r'; out[o++] = '\n';
  return gs_conn_send(c, out, o, 0);
}

/* Return codes: 0=OK, non-zero=fail-closed step error */
struct smtp_req {
  const char *ehlo_host;
  int use_starttls;
  const char *x25519_elf;
  const uint8_t *c_priv;
  const uint8_t *c_rand;
  enum smtp_auth_mode auth_mode;
  const char *user;
  const char *pass;
  const char *mail_from;
  const char *rcpt_to;
  const char *body;
  size_t body_len;
};

static int smtp_validate_req(const struct smtp_req *r) {
  if (!gs_mail_token_ok(r->ehlo_host, SMTP_MAX_TOKEN)) return 2;
  if (!gs_mail_token_ok(r->mail_from, SMTP_MAX_ADDR)) return 3;
  if (!gs_mail_token_ok(r->rcpt_to, SMTP_MAX_ADDR)) return 4;
  if (r->auth_mode != SMTP_AUTH_NONE) {
    if (gs_has_crlf_or_ctl(r->user, SMTP_MAX_TOKEN) || !r->user[0]) return 5;
    if (gs_has_crlf_or_ctl(r->pass, SMTP_MAX_TOKEN) || !r->pass[0]) return 6;
  }
  if (r->body_len > SMTP_MAX_BODY) return 7;
  return 0;
}

static int smtp_client_run(struct gs_mail_conn *c, const struct smtp_req *r) {
  int vr = smtp_validate_req(r);
  if (vr != 0) return vr;

  struct smtp_reply rep;
  char cmd[GS_MAIL_MAX_LINE];
  size_t p;

  if (!smtp_read_reply(c, &rep) || rep.code != 220u) return 10;

  /* EHLO */
  p = gs_append_str(cmd, sizeof(cmd), 0, "EHLO ");
  p = gs_append_str(cmd, sizeof(cmd), p, r->ehlo_host);
  if (!p || !smtp_send_line(c, cmd)) return 11;
  if (!smtp_read_reply(c, &rep) || rep.code != 250u) return 12;

  /* Optional STARTTLS upgrade to TLS 1.3 */
  if (r->use_starttls) {
    if (!smtp_send_line(c, "STARTTLS")) return 13;
    if (!smtp_read_reply(c, &rep) || rep.code != 220u) return 14;
    if (!gs_conn_tls13_client_handshake(c, r->ehlo_host, r->x25519_elf, r->c_priv, r->c_rand)) return 15;
    p = gs_append_str(cmd, sizeof(cmd), 0, "EHLO ");
    p = gs_append_str(cmd, sizeof(cmd), p, r->ehlo_host);
    if (!p || !smtp_send_line(c, cmd)) return 16;
    if (!smtp_read_reply(c, &rep) || rep.code != 250u) return 17;
  }

  /* AUTH (fail-closed) */
  if (r->auth_mode == SMTP_AUTH_PLAIN) {
    uint8_t raw[300];
    size_t rl = 0;
    size_t ul = gs_strlen(r->user), pl = gs_strlen(r->pass);
    if (1u + ul + 1u + pl > sizeof(raw)) return 20;
    raw[rl++] = 0;
    gs_memcpy(raw + rl, r->user, ul); rl += ul;
    raw[rl++] = 0;
    gs_memcpy(raw + rl, r->pass, pl); rl += pl;
    char b64[512];
    if (!gs_b64_enc(raw, rl, b64, sizeof(b64))) return 21;
    p = gs_append_str(cmd, sizeof(cmd), 0, "AUTH PLAIN ");
    p = gs_append_str(cmd, sizeof(cmd), p, b64);
    if (!p || !smtp_send_line(c, cmd)) return 22;
    if (!smtp_read_reply(c, &rep) || rep.code != 235u) return 23;
  } else if (r->auth_mode == SMTP_AUTH_LOGIN) {
    char b64[512];
    if (!smtp_send_line(c, "AUTH LOGIN")) return 24;
    if (!smtp_read_reply(c, &rep) || rep.code != 334u) return 25;
    if (!gs_b64_enc((const uint8_t *)r->user, gs_strlen(r->user), b64, sizeof(b64))) return 26;
    if (!smtp_send_line(c, b64)) return 27;
    if (!smtp_read_reply(c, &rep) || rep.code != 334u) return 28;
    if (!gs_b64_enc((const uint8_t *)r->pass, gs_strlen(r->pass), b64, sizeof(b64))) return 29;
    if (!smtp_send_line(c, b64)) return 30;
    if (!smtp_read_reply(c, &rep) || rep.code != 235u) return 31;
  }

  /* MAIL FROM */
  p = gs_append_str(cmd, sizeof(cmd), 0, "MAIL FROM:<");
  p = gs_append_str(cmd, sizeof(cmd), p, r->mail_from);
  p = gs_append_str(cmd, sizeof(cmd), p, ">");
  if (!p || !smtp_send_line(c, cmd)) return 40;
  if (!smtp_read_reply(c, &rep) || rep.code != 250u) return 41;

  /* RCPT TO */
  p = gs_append_str(cmd, sizeof(cmd), 0, "RCPT TO:<");
  p = gs_append_str(cmd, sizeof(cmd), p, r->rcpt_to);
  p = gs_append_str(cmd, sizeof(cmd), p, ">");
  if (!p || !smtp_send_line(c, cmd)) return 42;
  if (!smtp_read_reply(c, &rep) || (rep.code != 250u && rep.code != 251u)) return 43;

  /* DATA */
  if (!smtp_send_line(c, "DATA")) return 44;
  if (!smtp_read_reply(c, &rep) || rep.code != 354u) return 45;
  if (!smtp_send_data_dot_stuffed(c, r->body, r->body_len)) return 46;
  if (!smtp_read_reply(c, &rep) || rep.code != 250u) return 47;

  /* QUIT */
  if (!smtp_send_line(c, "QUIT")) return 48;
  if (!smtp_read_reply(c, &rep) || rep.code != 221u) return 49;
  return 0;
}

/* ---------- Loopback Mock SMTP Server for Zero-Libc Selftests ---------- */
static int smtp_srv_send(struct gs_mail_conn *c, const char *s) {
  return gs_conn_send(c, s, gs_strlen(s), 1);
}

static void smtp_run_mock_server(int lfd, int mode, const char *x25519_elf) {
  /* mode: 0=implicit TLS1.3 OK (PLAIN), 1=STARTTLS OK (LOGIN),
   *       2=AUTH fail (535), 3=malformed multiline mismatch, 4=GCM tag tamper */
  static const uint8_t s_priv[32] = { 0x31,0x32,0x33,0x34,0x35,0x36,0x37,0x38, 0x39,0x3a,0x3b,0x3c,0x3d,0x3e,0x3f,0x40,
                                      0x41,0x42,0x43,0x44,0x45,0x46,0x47,0x48, 0x49,0x4a,0x4b,0x4c,0x4d,0x4e,0x4f,0x50 };
  static const uint8_t s_rand[32] = { 0xa1,0xa2,0xa3,0xa4,0xa5,0xa6,0xa7,0xa8, 0xa9,0xaa,0xab,0xac,0xad,0xae,0xaf,0xb0,
                                      0xb1,0xb2,0xb3,0xb4,0xb5,0xb6,0xb7,0xb8, 0xb9,0xba,0xbb,0xbc,0xbd,0xbe,0xbf,0xc0 };
  int cfd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
  if (cfd < 0) sys1(SYS_EXIT, 1);
  struct gs_mail_conn conn;
  gs_conn_init(&conn, cfd);
  char line[GS_MAIL_MAX_LINE];

  if (mode == 0 || mode == 2 || mode == 3 || mode == 4) {
    if (!gs_conn_tls13_server_handshake(&conn, x25519_elf, s_priv, s_rand)) sys1(SYS_EXIT, 2);
  }
  if (!smtp_srv_send(&conn, "220 mail.gs.local ESMTP ready\r\n")) sys1(SYS_EXIT, 3);
  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_starts_with(line, "EHLO ")) sys1(SYS_EXIT, 4);

  if (mode == 3) {
    /* Mismatched multiline reply code: 250- followed by 251 */
    smtp_srv_send(&conn, "250-mail.gs.local\r\n251 SIZE 10240000\r\n");
    sys1(SYS_CLOSE, cfd); sys1(SYS_EXIT, 0);
  }
  if (mode == 4) {
    /* Tamper GCM tag on EHLO reply */
    conn.tamper_tx = 1;
    smtp_srv_send(&conn, "250 mail.gs.local OK\r\n");
    sys1(SYS_CLOSE, cfd); sys1(SYS_EXIT, 0);
  }

  if (mode == 1) {
    if (!smtp_srv_send(&conn, "250-mail.gs.local\r\n250 STARTTLS\r\n")) sys1(SYS_EXIT, 5);
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "STARTTLS")) sys1(SYS_EXIT, 6);
    if (!smtp_srv_send(&conn, "220 2.0.0 Ready to start TLS\r\n")) sys1(SYS_EXIT, 7);
    if (!gs_conn_tls13_server_handshake(&conn, x25519_elf, s_priv, s_rand)) sys1(SYS_EXIT, 8);
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_starts_with(line, "EHLO ")) sys1(SYS_EXIT, 9);
  }

  if (!smtp_srv_send(&conn, "250-mail.gs.local\r\n250 AUTH PLAIN LOGIN\r\n")) sys1(SYS_EXIT, 10);

  if (mode == 2) {
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_starts_with(line, "AUTH PLAIN ")) sys1(SYS_EXIT, 11);
    smtp_srv_send(&conn, "535 5.7.8 Authentication failed\r\n");
    sys1(SYS_CLOSE, cfd); sys1(SYS_EXIT, 0);
  } else if (mode == 0) {
    /* Expect base64("\0user\0secret") = "AHVzZXIAc2VjcmV0" */
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "AUTH PLAIN AHVzZXIAc2VjcmV0")) sys1(SYS_EXIT, 12);
    if (!smtp_srv_send(&conn, "235 2.7.0 Auth OK\r\n")) sys1(SYS_EXIT, 13);
  } else if (mode == 1) {
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "AUTH LOGIN")) sys1(SYS_EXIT, 14);
    if (!smtp_srv_send(&conn, "334 VXNlcm5hbWU6\r\n")) sys1(SYS_EXIT, 15);
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "dXNlcg==")) sys1(SYS_EXIT, 16);
    if (!smtp_srv_send(&conn, "334 UGFzc3dvcmQ6\r\n")) sys1(SYS_EXIT, 17);
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "c2VjcmV0")) sys1(SYS_EXIT, 18);
    if (!smtp_srv_send(&conn, "235 2.7.0 Auth OK\r\n")) sys1(SYS_EXIT, 19);
  }

  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "MAIL FROM:<a@gs.local>")) sys1(SYS_EXIT, 20);
  if (!smtp_srv_send(&conn, "250 2.1.0 OK\r\n")) sys1(SYS_EXIT, 21);
  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "RCPT TO:<b@gs.local>")) sys1(SYS_EXIT, 22);
  if (!smtp_srv_send(&conn, "250 2.1.5 OK\r\n")) sys1(SYS_EXIT, 23);
  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "DATA")) sys1(SYS_EXIT, 24);
  if (!smtp_srv_send(&conn, "354 End data with <CR><LF>.<CR><LF>\r\n")) sys1(SYS_EXIT, 25);

  /* Read DATA lines until single "." and verify dot-stuffing preserved "..dotline" */
  int saw_dot_stuffed = 0;
  for (int i = 0; i < 16; i++) {
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1)) sys1(SYS_EXIT, 26);
    if (gs_eq_str(line, ".")) break;
    if (gs_eq_str(line, "..dotline")) saw_dot_stuffed = 1;
  }
  if (!saw_dot_stuffed) sys1(SYS_EXIT, 27);
  if (!smtp_srv_send(&conn, "250 2.0.0 Queued\r\n")) sys1(SYS_EXIT, 28);
  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "QUIT")) sys1(SYS_EXIT, 29);
  if (!smtp_srv_send(&conn, "221 2.0.0 Bye\r\n")) sys1(SYS_EXIT, 30);
  sys1(SYS_CLOSE, cfd);
  sys1(SYS_EXIT, 0);
}

static int run_smtp_loopback_case(int mode, const char *x25519_elf, int expect_rc) {
  static const uint8_t c_priv[32] = { 0x11,0x12,0x13,0x14,0x15,0x16,0x17,0x18, 0x19,0x1a,0x1b,0x1c,0x1d,0x1e,0x1f,0x20,
                                      0x21,0x22,0x23,0x24,0x25,0x26,0x27,0x28, 0x29,0x2a,0x2b,0x2c,0x2d,0x2e,0x2f,0x30 };
  static const uint8_t c_rand[32] = { 0x01,0x02,0x03,0x04,0x05,0x06,0x07,0x08, 0x09,0x0a,0x0b,0x0c,0x0d,0x0e,0x0f,0x10,
                                      0x11,0x12,0x13,0x14,0x15,0x16,0x17,0x18, 0x19,0x1a,0x1b,0x1c,0x1d,0x1e,0x1f,0x20 };
  uint16_t port = 0;
  int lfd = gs_tcp_listen_loopback(&port);
  if (lfd < 0) return 0;
  long pid = sys1(SYS_FORK, 0);
  if (pid < 0) { sys1(SYS_CLOSE, lfd); return 0; }
  if (pid == 0) {
    smtp_run_mock_server(lfd, mode, x25519_elf);
    sys1(SYS_EXIT, 99);
  }
  int fd = gs_tcp_connect(0x0100007fu, port);
  if (fd < 0) { sys1(SYS_CLOSE, lfd); sys4(SYS_WAIT4, pid, 0, 0, 0); return 0; }
  struct gs_mail_conn conn;
  gs_conn_init(&conn, fd);
  int hs_ok = 1;
  if (mode != 1) {
    hs_ok = gs_conn_tls13_client_handshake(&conn, "mail.gs.local", x25519_elf, c_priv, c_rand);
  }
  int rc = 999;
  if (hs_ok) {
    const char *body = "Subject: test\r\n\r\nhello\r\n.dotline\r\n";
    struct smtp_req req;
    req.ehlo_host = "client.gs.local";
    req.use_starttls = (mode == 1) ? 1 : 0;
    req.x25519_elf = x25519_elf;
    req.c_priv = c_priv;
    req.c_rand = c_rand;
    req.auth_mode = (mode == 1) ? SMTP_AUTH_LOGIN : SMTP_AUTH_PLAIN;
    req.user = "user";
    req.pass = "secret";
    req.mail_from = "a@gs.local";
    req.rcpt_to = "b@gs.local";
    req.body = body;
    req.body_len = gs_strlen(body);
    rc = smtp_client_run(&conn, &req);
  }
  sys1(SYS_CLOSE, fd);
  sys1(SYS_CLOSE, lfd);
  int st = 0;
  sys4(SYS_WAIT4, pid, (long)&st, 0, 0);
  return (rc == expect_rc) && (st == 0);
}

static int run_smtp_selftest(const char *x25519_elf) {
  uint32_t pass = 0, fail = 0;
  #define CHECK(cond) do { if (cond) pass++; else fail++; } while (0)

  /* 1. Pure parser & base64 checks */
  uint32_t code = 0; int more = 0;
  CHECK(smtp_parse_reply_line("250 OK", &code, &more) && code == 250u && more == 0);
  CHECK(smtp_parse_reply_line("250-STARTTLS", &code, &more) && code == 250u && more == 1);
  CHECK(smtp_parse_reply_line("535", &code, &more) && code == 535u && more == 0);
  CHECK(!smtp_parse_reply_line("2X0 bad", &code, &more));
  CHECK(!smtp_parse_reply_line("199 low", &code, &more));
  CHECK(!smtp_parse_reply_line("250:badsep", &code, &more));
  CHECK(!smtp_parse_reply_line("25", &code, &more));

  char b64[64];
  const uint8_t pl[12] = { 0,'u','s','e','r',0,'s','e','c','r','e','t' };
  CHECK(gs_b64_enc(pl, 12, b64, sizeof(b64)) == 16 && gs_eq_str(b64, "AHVzZXIAc2VjcmV0"));
  CHECK(gs_b64_enc((const uint8_t *)"user", 4, b64, sizeof(b64)) == 8 && gs_eq_str(b64, "dXNlcg=="));

  /* 2. CRLF & length injection rejection (fail-closed before socket I/O) */
  struct smtp_req bad;
  gs_memset(&bad, 0, sizeof(bad));
  bad.ehlo_host = "ok.local"; bad.mail_from = "a@gs.local"; bad.rcpt_to = "b@gs.local";
  bad.auth_mode = SMTP_AUTH_PLAIN; bad.user = "u"; bad.pass = "p";
  CHECK(smtp_validate_req(&bad) == 0);
  bad.ehlo_host = "evil\r\nMAIL FROM:<x>";
  CHECK(smtp_validate_req(&bad) == 2);
  bad.ehlo_host = "ok.local"; bad.mail_from = "a@b\nRCPT TO:<c@d>";
  CHECK(smtp_validate_req(&bad) == 3);
  bad.mail_from = "a@gs.local"; bad.rcpt_to = "b@gs.local\r";
  CHECK(smtp_validate_req(&bad) == 4);
  bad.rcpt_to = "b@gs.local"; bad.user = "u\r\nQUIT";
  CHECK(smtp_validate_req(&bad) == 5);
  bad.user = "u"; bad.pass = "p\nDATA";
  CHECK(smtp_validate_req(&bad) == 6);
  char long_tok[140]; gs_memset(long_tok, 'a', 139); long_tok[139] = 0;
  bad.pass = "p"; bad.ehlo_host = long_tok;
  CHECK(smtp_validate_req(&bad) == 2);

  /* 3. Live loopback TLS 1.3 & STARTTLS end-to-end tests with real x25519_protocol.elf */
  CHECK(run_smtp_loopback_case(0, x25519_elf, 0));   /* Implicit TLS 1.3 + AUTH PLAIN + dot-stuffing */
  CHECK(run_smtp_loopback_case(1, x25519_elf, 0));   /* Plain -> STARTTLS -> TLS 1.3 + AUTH LOGIN */
  CHECK(run_smtp_loopback_case(2, x25519_elf, 23));  /* Auth 535 fail-closed before MAIL FROM */
  CHECK(run_smtp_loopback_case(3, x25519_elf, 12));  /* Mismatched multiline 250-/251 rejected */
  CHECK(run_smtp_loopback_case(4, x25519_elf, 12));  /* GCM tag tamper rejected */

  /* 4. Real X.509 CA trust bundle + chain + SAN + expiry + AKI/SKI + Ed25519 CertificateVerify loopback tests */
  gs_mail_cert_selftest_matrix("SMTP", x25519_elf, "smtp.gs.local", &pass, &fail);

  /* 5. Negative connect-refused check */
  CHECK(gs_tcp_connect(0x0100007fu, 1) < 0);

  gs_puts(1, "GS_SMTP_PROTO_SELFTEST=");
  gs_puts(1, fail == 0 ? "PASS" : "FAIL");
  gs_puts(1, " pass="); gs_print_u32(1, pass);
  gs_puts(1, " fail="); gs_print_u32(1, fail);
  gs_puts(1, "\n");
  return fail == 0 ? 0 : 1;
}

void _start_c(long *sp) {
  int argc = (int)sp[0];
  char **argv = (char **)(sp + 1);
  if (argc == 3 && gs_eq_str(argv[1], "--loopback-selftest")) {
    sys1(SYS_EXIT, run_smtp_selftest(argv[2]));
  }
  if (argc == 5 && gs_eq_str(argv[1], "--verify-bundle")) {
    sys1(SYS_EXIT, gs_mail_verify_bundle_cli("GS_SMTP_CERT_VERIFY", argv[2], argv[3], argv[4]));
  }
  if (argc == 4 && gs_eq_str(argv[1], "--probe-tcp")) {
    uint32_t ip = 0; uint16_t port = 0;
    if (!gs_parse_ipv4_be(argv[2], &ip) || !gs_parse_u16_port(argv[3], &port)) sys1(SYS_EXIT, 2);
    int fd = gs_tcp_connect(ip, port);
    if (fd < 0) sys1(SYS_EXIT, 4);
    sys1(SYS_CLOSE, fd);
    sys1(SYS_EXIT, 0);
  }
  gs_puts(2, "usage: gs_smtp_proto.elf --loopback-selftest <x25519_protocol.elf> | --verify-bundle <ca_pem> <host> <chain_pem> | --probe-tcp <ip> <port>\n");
  sys1(SYS_EXIT, 2);
}

__asm__(
  ".text\n"
  ".global _start\n"
  "_start:\n"
  "  mov %rsp, %rdi\n"
  "  and $-16, %rsp\n"
  "  call _start_c\n"
);
