/* Zero-libc freestanding IMAP4rev1 client protocol core layered over TLS 1.3 / STARTTLS.
 * State machine: GREETING(* OK) -> [STARTTLS(OK) -> TLS1.3] -> LOGIN(OK)
 *                -> SELECT(OK, parses EXISTS/UIDVALIDITY) -> FETCH(literal {N}, OK) -> LOGOUT(* BYE + OK).
 * Strict CRLF, control/quote/length, tagged-status, literal-bounds, and
 * fail-closed auth/TLS validation. Zero libc, zero OpenSSL, zero Python/Node.
 */
#include "gs_mail_tls13_core.h"

#define IMAP_MAX_TOKEN     128u
#define IMAP_MAX_UNTAGGED   64u
#define IMAP_MAX_LITERAL  4096u

struct imap_client {
  struct gs_mail_conn *conn;
  uint32_t next_tag;
  uint32_t exists;
  uint32_t uidvalidity;
  uint8_t fetched[IMAP_MAX_LITERAL + 1u];
  size_t fetched_len;
};

static void imap_format_tag(uint32_t seq, char out[8]) {
  out[0] = 'A';
  out[1] = (char)('0' + ((seq / 1000u) % 10u));
  out[2] = (char)('0' + ((seq / 100u) % 10u));
  out[3] = (char)('0' + ((seq / 10u) % 10u));
  out[4] = (char)('0' + (seq % 10u));
  out[5] = '\0';
}

static int imap_send_line(struct gs_mail_conn *c, const char *line) {
  size_t len = gs_strlen(line);
  if (len + 2u > GS_MAIL_MAX_LINE) return 0;
  char buf[GS_MAIL_MAX_LINE];
  gs_memcpy(buf, line, len);
  buf[len] = '\r';
  buf[len + 1] = '\n';
  return gs_conn_send(c, buf, len + 2u, 0);
}

static int imap_parse_uint_prefix(const char *s, uint32_t *out) {
  uint32_t v = 0, d = 0;
  while (s[d] >= '0' && s[d] <= '9') {
    if (v > 400000000u) return 0;
    v = v * 10u + (uint32_t)(s[d] - '0');
    d++;
  }
  if (d == 0) return 0;
  *out = v;
  return 1;
}

/* Parse trailing "{N}" literal marker on an untagged IMAP line */
static int imap_parse_trailing_literal(const char *line, size_t *out_n) {
  size_t len = gs_strlen(line);
  if (len < 3u || line[len - 1u] != '}') return 0;
  size_t i = len - 1u;
  while (i > 0 && line[i - 1u] != '{') i--;
  if (i == 0) return 0;
  size_t v = 0, d = 0;
  for (size_t j = i; j < len - 1u; j++) {
    if (line[j] < '0' || line[j] > '9') return 0;
    if (v > IMAP_MAX_LITERAL) return -1; /* explicit overflow fail-closed */
    v = v * 10u + (size_t)(line[j] - '0');
    d++;
  }
  if (d == 0) return 0;
  if (v > IMAP_MAX_LITERAL) return -1;
  *out_n = v;
  return 1;
}

/* Parse tagged status: "<tag> OK|NO|BAD ..." -> 1=OK, 2=NO, 3=BAD, 0=malformed/tag-mismatch */
static int imap_parse_tagged(const char *line, const char *tag) {
  if (!gs_starts_with(line, tag)) return 0;
  size_t tl = gs_strlen(tag);
  if (line[tl] != ' ') return 0;
  const char *st = line + tl + 1u;
  if (gs_starts_with(st, "OK") && (st[2] == ' ' || st[2] == '\0')) return 1;
  if (gs_starts_with(st, "NO") && (st[2] == ' ' || st[2] == '\0')) return 2;
  if (gs_starts_with(st, "BAD") && (st[3] == ' ' || st[3] == '\0')) return 3;
  return 0;
}

static int imap_read_until_tag(struct imap_client *ic, const char *tag, int parse_select, int allow_literal, int *out_saw_bye) {
  if (out_saw_bye) *out_saw_bye = 0;
  for (uint32_t i = 0; i < IMAP_MAX_UNTAGGED; i++) {
    char line[GS_MAIL_MAX_LINE];
    if (!gs_conn_read_crlf_line(ic->conn, line, sizeof(line), 0)) return 0;
    if (gs_starts_with(line, "* ")) {
      const char *body = line + 2u;
      if (gs_starts_with(body, "BYE") && (body[3] == ' ' || body[3] == '\0')) {
        if (out_saw_bye) *out_saw_bye = 1;
      }
      if (parse_select) {
        uint32_t num = 0;
        if (imap_parse_uint_prefix(body, &num)) {
          const char *sp = body;
          while (*sp >= '0' && *sp <= '9') sp++;
          if (gs_eq_str(sp, " EXISTS")) ic->exists = num;
        }
        if (gs_starts_with(body, "OK [UIDVALIDITY ")) {
          uint32_t uv = 0;
          if (imap_parse_uint_prefix(body + 16u, &uv)) ic->uidvalidity = uv;
        }
      }
      if (allow_literal) {
        size_t lit = 0;
        int lr = imap_parse_trailing_literal(line, &lit);
        if (lr < 0) return 0; /* oversized literal fail-closed */
        if (lr == 1) {
          if (!gs_conn_read_exact(ic->conn, ic->fetched, lit, 0)) return 0;
          ic->fetched[lit] = '\0';
          ic->fetched_len = lit;
          /* Read closing ")" CRLF line after literal */
          char tail[GS_MAIL_MAX_LINE];
          if (!gs_conn_read_crlf_line(ic->conn, tail, sizeof(tail), 0)) return 0;
        }
      }
      continue;
    }
    return imap_parse_tagged(line, tag);
  }
  return 0; /* exceeded untagged line cap */
}

struct imap_req {
  int use_starttls;
  const char *sni;
  const char *x25519_elf;
  const uint8_t *c_priv;
  const uint8_t *c_rand;
  const char *user;
  const char *pass;
  const char *mailbox;
  const char *seqset;
};

static int imap_validate_req(const struct imap_req *r) {
  if (!gs_imap_str_ok(r->user, IMAP_MAX_TOKEN)) return 2;
  if (!gs_imap_str_ok(r->pass, IMAP_MAX_TOKEN)) return 3;
  if (!gs_imap_str_ok(r->mailbox, IMAP_MAX_TOKEN)) return 4;
  if (!gs_mail_token_ok(r->seqset, 32u)) return 5;
  return 0;
}

static int imap_client_run(struct imap_client *ic, const struct imap_req *r) {
  int vr = imap_validate_req(r);
  if (vr != 0) return vr;
  ic->next_tag = 1u;
  ic->exists = 0;
  ic->uidvalidity = 0;
  ic->fetched_len = 0;

  char line[GS_MAIL_MAX_LINE], tag[8], cmd[GS_MAIL_MAX_LINE];
  size_t p;

  /* Greeting: must start with "* OK" */
  if (!gs_conn_read_crlf_line(ic->conn, line, sizeof(line), 0)) return 10;
  if (!gs_starts_with(line, "* OK")) return 11;

  /* Optional STARTTLS upgrade to TLS 1.3 */
  if (r->use_starttls) {
    imap_format_tag(ic->next_tag++, tag);
    p = gs_append_str(cmd, sizeof(cmd), 0, tag);
    p = gs_append_str(cmd, sizeof(cmd), p, " STARTTLS");
    if (!p || !imap_send_line(ic->conn, cmd)) return 12;
    if (imap_read_until_tag(ic, tag, 0, 0, NULL) != 1) return 13;
    if (!gs_conn_tls13_client_handshake(ic->conn, r->sni, r->x25519_elf, r->c_priv, r->c_rand)) return 14;
  }

  /* LOGIN (fail-closed) */
  imap_format_tag(ic->next_tag++, tag);
  p = gs_append_str(cmd, sizeof(cmd), 0, tag);
  p = gs_append_str(cmd, sizeof(cmd), p, " LOGIN \"");
  p = gs_append_str(cmd, sizeof(cmd), p, r->user);
  p = gs_append_str(cmd, sizeof(cmd), p, "\" \"");
  p = gs_append_str(cmd, sizeof(cmd), p, r->pass);
  p = gs_append_str(cmd, sizeof(cmd), p, "\"");
  if (!p || !imap_send_line(ic->conn, cmd)) return 20;
  if (imap_read_until_tag(ic, tag, 0, 0, NULL) != 1) return 21;

  /* SELECT */
  imap_format_tag(ic->next_tag++, tag);
  p = gs_append_str(cmd, sizeof(cmd), 0, tag);
  p = gs_append_str(cmd, sizeof(cmd), p, " SELECT \"");
  p = gs_append_str(cmd, sizeof(cmd), p, r->mailbox);
  p = gs_append_str(cmd, sizeof(cmd), p, "\"");
  if (!p || !imap_send_line(ic->conn, cmd)) return 30;
  if (imap_read_until_tag(ic, tag, 1, 0, NULL) != 1) return 31;

  /* FETCH */
  imap_format_tag(ic->next_tag++, tag);
  p = gs_append_str(cmd, sizeof(cmd), 0, tag);
  p = gs_append_str(cmd, sizeof(cmd), p, " FETCH ");
  p = gs_append_str(cmd, sizeof(cmd), p, r->seqset);
  p = gs_append_str(cmd, sizeof(cmd), p, " BODY[HEADER.FIELDS (SUBJECT)]");
  if (!p || !imap_send_line(ic->conn, cmd)) return 40;
  if (imap_read_until_tag(ic, tag, 0, 1, NULL) != 1) return 41;

  /* LOGOUT */
  int saw_bye = 0;
  imap_format_tag(ic->next_tag++, tag);
  p = gs_append_str(cmd, sizeof(cmd), 0, tag);
  p = gs_append_str(cmd, sizeof(cmd), p, " LOGOUT");
  if (!p || !imap_send_line(ic->conn, cmd)) return 50;
  if (imap_read_until_tag(ic, tag, 0, 0, &saw_bye) != 1 || !saw_bye) return 51;
  return 0;
}

/* ---------- Loopback Mock IMAP Server for Zero-Libc Selftests ---------- */
static int imap_srv_send(struct gs_mail_conn *c, const char *s) {
  return gs_conn_send(c, s, gs_strlen(s), 1);
}

static void imap_run_mock_server(int lfd, int mode, const char *x25519_elf) {
  /* mode: 0=implicit TLS1.3 OK, 1=STARTTLS OK, 2=LOGIN NO, 3=wrong tag,
   *       4=oversized literal, 5=GCM tag tamper */
  static const uint8_t s_priv[32] = { 0x51,0x52,0x53,0x54,0x55,0x56,0x57,0x58, 0x59,0x5a,0x5b,0x5c,0x5d,0x5e,0x5f,0x60,
                                      0x61,0x62,0x63,0x64,0x65,0x66,0x67,0x68, 0x69,0x6a,0x6b,0x6c,0x6d,0x6e,0x6f,0x70 };
  static const uint8_t s_rand[32] = { 0xc1,0xc2,0xc3,0xc4,0xc5,0xc6,0xc7,0xc8, 0xc9,0xca,0xcb,0xcc,0xcd,0xce,0xcf,0xd0,
                                      0xd1,0xd2,0xd3,0xd4,0xd5,0xd6,0xd7,0xd8, 0xd9,0xda,0xdb,0xdc,0xdd,0xde,0xdf,0xe0 };
  int cfd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
  if (cfd < 0) sys1(SYS_EXIT, 1);
  struct gs_mail_conn conn;
  gs_conn_init(&conn, cfd);
  char line[GS_MAIL_MAX_LINE];

  if (mode != 1) {
    if (!gs_conn_tls13_server_handshake(&conn, x25519_elf, s_priv, s_rand)) sys1(SYS_EXIT, 2);
  }
  if (!imap_srv_send(&conn, "* OK IMAP4rev1 GS mock ready\r\n")) sys1(SYS_EXIT, 3);

  if (mode == 1) {
    if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_eq_str(line, "A0001 STARTTLS")) sys1(SYS_EXIT, 4);
    if (!imap_srv_send(&conn, "A0001 OK Begin TLS negotiation now\r\n")) sys1(SYS_EXIT, 5);
    if (!gs_conn_tls13_server_handshake(&conn, x25519_elf, s_priv, s_rand)) sys1(SYS_EXIT, 6);
  }

  const char *login_tag = (mode == 1) ? "A0002" : "A0001";
  const char *sel_tag   = (mode == 1) ? "A0003" : "A0002";
  const char *fet_tag   = (mode == 1) ? "A0004" : "A0003";
  const char *out_tag   = (mode == 1) ? "A0005" : "A0004";

  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1)) sys1(SYS_EXIT, 7);
  if (!gs_starts_with(line, login_tag)) sys1(SYS_EXIT, 8);

  if (mode == 2) {
    imap_srv_send(&conn, "A0001 NO [AUTHENTICATIONFAILED] Invalid credentials\r\n");
    sys1(SYS_CLOSE, cfd); sys1(SYS_EXIT, 0);
  }
  if (mode == 3) {
    imap_srv_send(&conn, "A9999 OK wrong tag\r\n");
    sys1(SYS_CLOSE, cfd); sys1(SYS_EXIT, 0);
  }
  if (mode == 5) {
    conn.tamper_tx = 1;
    imap_srv_send(&conn, "A0001 OK LOGIN completed\r\n");
    sys1(SYS_CLOSE, cfd); sys1(SYS_EXIT, 0);
  }
  char resp[128];
  size_t rp = gs_append_str(resp, sizeof(resp), 0, login_tag);
  rp = gs_append_str(resp, sizeof(resp), rp, " OK LOGIN completed\r\n");
  if (!imap_srv_send(&conn, resp)) sys1(SYS_EXIT, 9);

  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_starts_with(line, sel_tag)) sys1(SYS_EXIT, 10);
  if (!imap_srv_send(&conn, "* 7 EXISTS\r\n* OK [UIDVALIDITY 4242] UIDs valid\r\n")) sys1(SYS_EXIT, 11);
  rp = gs_append_str(resp, sizeof(resp), 0, sel_tag);
  rp = gs_append_str(resp, sizeof(resp), rp, " OK [READ-WRITE] SELECT completed\r\n");
  if (!imap_srv_send(&conn, resp)) sys1(SYS_EXIT, 12);

  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_starts_with(line, fet_tag)) sys1(SYS_EXIT, 13);
  if (mode == 4) {
    imap_srv_send(&conn, "* 1 FETCH (BODY[HEADER.FIELDS (SUBJECT)] {999999}\r\n");
    sys1(SYS_CLOSE, cfd); sys1(SYS_EXIT, 0);
  }
  if (!imap_srv_send(&conn, "* 1 FETCH (BODY[HEADER.FIELDS (SUBJECT)] {16}\r\nSubject: GS-OK\r\n)\r\n")) sys1(SYS_EXIT, 14);
  rp = gs_append_str(resp, sizeof(resp), 0, fet_tag);
  rp = gs_append_str(resp, sizeof(resp), rp, " OK FETCH completed\r\n");
  if (!imap_srv_send(&conn, resp)) sys1(SYS_EXIT, 15);

  if (!gs_conn_read_crlf_line(&conn, line, sizeof(line), 1) || !gs_starts_with(line, out_tag)) sys1(SYS_EXIT, 16);
  if (!imap_srv_send(&conn, "* BYE IMAP4rev1 signing off\r\n")) sys1(SYS_EXIT, 17);
  rp = gs_append_str(resp, sizeof(resp), 0, out_tag);
  rp = gs_append_str(resp, sizeof(resp), rp, " OK LOGOUT completed\r\n");
  if (!imap_srv_send(&conn, resp)) sys1(SYS_EXIT, 18);
  sys1(SYS_CLOSE, cfd);
  sys1(SYS_EXIT, 0);
}

static int run_imap_loopback_case(int mode, const char *x25519_elf, int expect_rc, int verify_data) {
  static const uint8_t c_priv[32] = { 0x71,0x72,0x73,0x74,0x75,0x76,0x77,0x78, 0x79,0x7a,0x7b,0x7c,0x7d,0x7e,0x7f,0x80,
                                      0x81,0x82,0x83,0x84,0x85,0x86,0x87,0x88, 0x89,0x8a,0x8b,0x8c,0x8d,0x8e,0x8f,0x90 };
  static const uint8_t c_rand[32] = { 0xe1,0xe2,0xe3,0xe4,0xe5,0xe6,0xe7,0xe8, 0xe9,0xea,0xeb,0xec,0xed,0xee,0xef,0xf0,
                                      0xf1,0xf2,0xf3,0xf4,0xf5,0xf6,0xf7,0xf8, 0xf9,0xfa,0xfb,0xfc,0xfd,0xfe,0xff,0x00 };
  uint16_t port = 0;
  int lfd = gs_tcp_listen_loopback(&port);
  if (lfd < 0) return 0;
  long pid = sys1(SYS_FORK, 0);
  if (pid < 0) { sys1(SYS_CLOSE, lfd); return 0; }
  if (pid == 0) {
    imap_run_mock_server(lfd, mode, x25519_elf);
    sys1(SYS_EXIT, 99);
  }
  int fd = gs_tcp_connect(0x0100007fu, port);
  if (fd < 0) { sys1(SYS_CLOSE, lfd); sys4(SYS_WAIT4, pid, 0, 0, 0); return 0; }
  struct gs_mail_conn conn;
  gs_conn_init(&conn, fd);
  int hs_ok = 1;
  if (mode != 1) {
    hs_ok = gs_conn_tls13_client_handshake(&conn, "imap.gs.local", x25519_elf, c_priv, c_rand);
  }
  struct imap_client ic;
  gs_memset(&ic, 0, sizeof(ic));
  ic.conn = &conn;
  int rc = 999;
  if (hs_ok) {
    struct imap_req req;
    req.use_starttls = (mode == 1) ? 1 : 0;
    req.sni = "imap.gs.local";
    req.x25519_elf = x25519_elf;
    req.c_priv = c_priv;
    req.c_rand = c_rand;
    req.user = "user";
    req.pass = "secret";
    req.mailbox = "INBOX";
    req.seqset = "1";
    rc = imap_client_run(&ic, &req);
  }
  sys1(SYS_CLOSE, fd);
  sys1(SYS_CLOSE, lfd);
  int st = 0;
  sys4(SYS_WAIT4, pid, (long)&st, 0, 0);
  if (rc != expect_rc || st != 0) return 0;
  if (verify_data) {
    if (ic.exists != 7u || ic.uidvalidity != 4242u) return 0;
    if (ic.fetched_len != 16u || !gs_eq_str((const char *)ic.fetched, "Subject: GS-OK\r\n")) return 0;
  }
  return 1;
}

static int run_imap_selftest(const char *x25519_elf) {
  uint32_t pass = 0, fail = 0;
  #define CHECK(cond) do { if (cond) pass++; else fail++; } while (0)

  /* 1. Pure parser checks */
  CHECK(imap_parse_tagged("A0001 OK done", "A0001") == 1);
  CHECK(imap_parse_tagged("A0001 NO denied", "A0001") == 2);
  CHECK(imap_parse_tagged("A0001 BAD syntax", "A0001") == 3);
  CHECK(imap_parse_tagged("A9999 OK wrong", "A0001") == 0);
  CHECK(imap_parse_tagged("A0001 OKAY", "A0001") == 0);

  size_t lit = 0;
  CHECK(imap_parse_trailing_literal("* 1 FETCH (BODY[] {17}", &lit) == 1 && lit == 17u);
  CHECK(imap_parse_trailing_literal("* 1 FETCH (BODY[] {999999}", &lit) == -1);
  CHECK(imap_parse_trailing_literal("* 1 FETCH (FLAGS ())", &lit) == 0);

  /* 2. CRLF, quote, and length injection rejection */
  struct imap_req bad;
  gs_memset(&bad, 0, sizeof(bad));
  bad.user = "u"; bad.pass = "p"; bad.mailbox = "INBOX"; bad.seqset = "1:5";
  CHECK(imap_validate_req(&bad) == 0);
  bad.user = "u\" LOGIN x \"y";
  CHECK(imap_validate_req(&bad) == 2);
  bad.user = "u"; bad.pass = "p\r\nLOGOUT";
  CHECK(imap_validate_req(&bad) == 3);
  bad.pass = "p"; bad.mailbox = "INBOX\nDELETE x";
  CHECK(imap_validate_req(&bad) == 4);
  bad.mailbox = "INBOX"; bad.seqset = "1\r\n";
  CHECK(imap_validate_req(&bad) == 5);
  char long_mb[140]; gs_memset(long_mb, 'm', 139); long_mb[139] = 0;
  bad.seqset = "1"; bad.mailbox = long_mb;
  CHECK(imap_validate_req(&bad) == 4);

  /* 3. Live loopback TLS 1.3 & STARTTLS end-to-end tests with real x25519_protocol.elf */
  CHECK(run_imap_loopback_case(0, x25519_elf, 0, 1));   /* Implicit TLS 1.3 + LOGIN + SELECT + FETCH literal + LOGOUT */
  CHECK(run_imap_loopback_case(1, x25519_elf, 0, 1));   /* Plain -> STARTTLS -> TLS 1.3 full session */
  CHECK(run_imap_loopback_case(2, x25519_elf, 21, 0));  /* LOGIN NO fail-closed before SELECT */
  CHECK(run_imap_loopback_case(3, x25519_elf, 21, 0));  /* Wrong tag rejected */
  CHECK(run_imap_loopback_case(4, x25519_elf, 41, 0));  /* Oversized literal rejected */
  CHECK(run_imap_loopback_case(5, x25519_elf, 21, 0));  /* GCM tag tamper rejected */

  /* 4. Real X.509 CA trust bundle + chain + SAN + expiry + AKI/SKI + Ed25519 CertificateVerify loopback tests */
  gs_mail_cert_selftest_matrix("IMAP", x25519_elf, "imap.gs.local", &pass, &fail);

  /* 5. Negative connect-refused check */
  CHECK(gs_tcp_connect(0x0100007fu, 1) < 0);

  gs_puts(1, "GS_IMAP_PROTO_SELFTEST=");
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
    sys1(SYS_EXIT, run_imap_selftest(argv[2]));
  }
  if (argc == 5 && gs_eq_str(argv[1], "--verify-bundle")) {
    sys1(SYS_EXIT, gs_mail_verify_bundle_cli("GS_IMAP_CERT_VERIFY", argv[2], argv[3], argv[4]));
  }
  if (argc == 4 && gs_eq_str(argv[1], "--probe-tcp")) {
    uint32_t ip = 0; uint16_t port = 0;
    if (!gs_parse_ipv4_be(argv[2], &ip) || !gs_parse_u16_port(argv[3], &port)) sys1(SYS_EXIT, 2);
    int fd = gs_tcp_connect(ip, port);
    if (fd < 0) sys1(SYS_EXIT, 4);
    sys1(SYS_CLOSE, fd);
    sys1(SYS_EXIT, 0);
  }
  gs_puts(2, "usage: gs_imap_proto.elf --loopback-selftest <x25519_protocol.elf> | --verify-bundle <ca_pem> <host> <chain_pem> | --probe-tcp <ip> <port>\n");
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
