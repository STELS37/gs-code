/*
 * Zero-libc CLI & self-test driver for GS PikeVM regex engine.
 * Build: gcc -O2 -nostdlib -fno-builtin -ffreestanding -static -fno-stack-protector
 *        -fno-pie -no-pie -Wl,-e,_start -o gs_regex_cli.elf gs_regex_cli.c
 */
#include "gs_regex_engine.h"

/* Minimal Linux x86-64 syscall helper (zero libc) */
static long gs_sys3(long n, long a1, long a2, long a3) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
  return r;
}

static int32_t gs_strlen(const char *s) {
  int32_t n = 0;
  while (s[n]) n++;
  return n;
}

static int gs_streq(const char *a, const char *b) {
  while (*a && *b) {
    if (*a != *b) return 0;
    a++; b++;
  }
  return *a == *b;
}

static void gs_write_all(int fd, const char *s, size_t len) {
  size_t off = 0;
  while (off < len) {
    long w = gs_sys3(1, fd, (long)(s + off), (long)(len - off));
    if (w <= 0) break;
    off += (size_t)w;
  }
}

static void gs_print(const char *s) {
  gs_write_all(1, s, (size_t)gs_strlen(s));
}

static void gs_eprint(const char *s) {
  gs_write_all(2, s, (size_t)gs_strlen(s));
}

static void gs_print_u64(uint64_t v) {
  char buf[24];
  int i = 0;
  if (v == 0) {
    buf[i++] = '0';
  } else {
    while (v > 0) {
      buf[i++] = (char)('0' + (v % 10));
      v /= 10;
    }
  }
  for (int l = 0, r = i - 1; l < r; l++, r--) {
    char t = buf[l]; buf[l] = buf[r]; buf[r] = t;
  }
  gs_write_all(1, buf, (size_t)i);
}

static void gs_print_i32(int32_t v) {
  if (v < 0) {
    gs_write_all(1, "-", 1);
    gs_print_u64((uint64_t)(-(int64_t)v));
  } else {
    gs_print_u64((uint64_t)v);
  }
}

static GsRxProg g_prog;
static GsRxVM   g_vm;

static int g_passed = 0;
static int g_failed = 0;

static void check_case(const char *name, int ok) {
  if (ok) {
    g_passed++;
  } else {
    g_failed++;
    gs_print("FAIL: ");
    gs_print(name);
    gs_print("\n");
  }
}

static void check_match(const char *name, const char *pat, const char *txt, int fullmatch, int expected) {
  int rc = gs_regex_compile(&g_prog, pat);
  if (rc != GS_RX_OK) {
    g_failed++;
    gs_print("FAIL(compile ");
    gs_print_i32(rc);
    gs_print("): ");
    gs_print(name);
    gs_print("\n");
    return;
  }
  uint64_t steps = 0;
  int32_t caps[GS_RX_MAX_SLOTS];
  int m = gs_regex_exec(&g_prog, &g_vm, txt, gs_strlen(txt), fullmatch, caps, GS_RX_MAX_GROUPS, &steps);
  if (m == expected) {
    g_passed++;
  } else {
    g_failed++;
    gs_print("FAIL(match got=");
    gs_print_i32(m);
    gs_print(" exp=");
    gs_print_i32(expected);
    gs_print("): ");
    gs_print(name);
    gs_print("\n");
  }
}

static int run_selftest(void) {
  /* 1. Core NFA/PikeVM primitives */
  check_match("lit_exact", "^hello$", "hello", 1, 1);
  check_match("lit_mismatch", "^hello$", "hell", 1, 0);
  check_match("alt_a", "^(foo|bar)$", "foo", 1, 1);
  check_match("alt_b", "^(foo|bar)$", "bar", 1, 1);
  check_match("alt_no", "^(foo|bar)$", "baz", 1, 0);
  check_match("quant_star", "^ab*c$", "ac", 1, 1);
  check_match("quant_star_many", "^ab*c$", "abbbbc", 1, 1);
  check_match("quant_plus_no", "^ab+c$", "ac", 1, 0);
  check_match("quant_plus_ok", "^ab+c$", "abbc", 1, 1);
  check_match("quant_opt_0", "^ab?c$", "ac", 1, 1);
  check_match("quant_opt_1", "^ab?c$", "abc", 1, 1);
  check_match("quant_opt_2", "^ab?c$", "abbc", 1, 0);
  check_match("dot_any", "^a.c$", "axc", 1, 1);
  check_match("dot_no_nl", "^a.c$", "a\nc", 1, 0);
  check_match("class_neg", "^[^0-9]+$", "abcXYZ", 1, 1);
  check_match("class_neg_no", "^[^0-9]+$", "abc3", 1, 0);
  check_match("shorthand_d", "^\\d{4}-\\d{2}-\\d{2}$", "2026-12-25", 1, 1);
  check_match("shorthand_d_no", "^\\d{4}-\\d{2}-\\d{2}$", "2026-12-2a", 1, 0);
  check_match("shorthand_w_s", "^\\w+\\s+\\W+$", "gs_code   ::!", 1, 1);
  check_match("noncap_group", "^(?:ab)+$", "ababab", 1, 1);
  check_match("brace_unbounded_ok", "^a{3,}$", "aaaa", 1, 1);
  check_match("brace_unbounded_no", "^a{3,}$", "aa", 1, 0);
  check_match("brace_range_ok", "^a{2,4}$", "aaa", 1, 1);
  check_match("brace_range_lo", "^a{2,4}$", "a", 1, 0);
  check_match("brace_range_hi", "^a{2,4}$", "aaaaa", 1, 0);
  check_match("anchor_search_bol", "^foo", "foobar", 0, 1);
  check_match("anchor_search_bol_no", "^foo", "barfoo", 0, 0);
  check_match("anchor_search_eol", "bar$", "foobar", 0, 1);
  check_match("anchor_search_eol_no", "bar$", "barfoo", 0, 0);
  check_match("word_bound_ok", "\\bINV-\\d{4}\\b", "order INV-2026 ready", 0, 1);
  check_match("word_bound_no", "\\bINV-\\d{4}\\b", "XINV-2026Y", 0, 0);
  check_match("nword_bound_ok", "\\Bcat\\B", "scatter", 0, 1);
  check_match("nword_bound_no", "\\Bcat\\B", "cat", 0, 0);

  /* 2. Real office-mail patterns */
  const char *re_email = "^[a-z0-9!#$%&'*+/=?^_{|}~.-]+@[a-z0-9.-]+$";
  check_match("om_email_ok", re_email, "ops+alerts@globalsystem.ru", 1, 1);
  check_match("om_email_bad_at", re_email, "ops.globalsystem.ru", 1, 0);
  check_match("om_email_bad_sp", re_email, "ops alerts@globalsystem.ru", 1, 0);

  /* Native {0,251} RFC 5321 logistics email pattern */
  {
    const char *re_log_email = "^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$";
    check_match("log_email_rfc_ok", re_log_email, "Ops.Alerts@GlobalSystem.ru", 1, 1);
    check_match("log_email_rfc_bad_hyph", re_log_email, "dispatch@-bad", 1, 0);
    static char d253[256];
    static char d254[257];
    d253[0] = 'a'; d253[1] = '@';
    d254[0] = 'a'; d254[1] = '@';
    for (int i = 0; i < 253; i++) d253[2 + i] = 'b';
    d253[255] = '\0';
    for (int i = 0; i < 254; i++) d254[2 + i] = 'b';
    d254[256] = '\0';
    check_match("log_email_rfc_253_ok", re_log_email, d253, 1, 1);
    check_match("log_email_rfc_254_no", re_log_email, d254, 1, 0);
  }

  const char *re_dns_label = "^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$";
  check_match("om_dns_label_ok", re_dns_label, "mx2-de3", 1, 1);
  check_match("om_dns_label_1", re_dns_label, "a", 1, 1);
  check_match("om_dns_label_bad_hyph", re_dns_label, "-mx2", 1, 0);

  const char *re_domain = "^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$";
  check_match("om_domain_ok", re_domain, "mx2.globalsystem.ru", 1, 1);
  check_match("om_domain_bad_tld", re_domain, "localhost", 1, 0);

  const char *re_hex64 = "^[0-9a-f]{64}$";
  check_match("om_sha256_ok", re_hex64, "75147e1da20efee5be752a4cc8d5cf4489e9050760717992399a4ce185091fa7", 1, 1);
  check_match("om_sha256_short", re_hex64, "75147e1da20efee5be752a4cc8d5cf4489e90507", 1, 0);

  const char *re_hex40 = "^[0-9a-f]{40}$";
  check_match("om_commit40_ok", re_hex40, "752f4fa7dccd8c3ed23aa43ec844f01e57f84eaf", 1, 1);
  check_match("om_commit40_bad_g", re_hex40, "752f4fa7dccd8c3ed23aa43ec844f01e57f84eag", 1, 0);

  const char *re_safe_id = "^[A-Za-z0-9_.-]{1,100}$";
  check_match("om_safe_id_ok", re_safe_id, "om-queue_2026.12", 1, 1);
  check_match("om_safe_id_bad", re_safe_id, "om/../bad", 1, 0);

  const char *re_selector = "^[A-Za-z0-9_-]{1,63}$";
  check_match("om_selector_ok", re_selector, "dkim_2026-12", 1, 1);
  check_match("om_selector_bad", re_selector, "dkim.bad", 1, 0);

  const char *re_ptr_v4 = "^(?:[0-9]{1,3}\\.){4}in-addr\\.arpa$";
  check_match("om_ptr_v4_ok", re_ptr_v4, "208.50.53.152.in-addr.arpa", 1, 1);
  check_match("om_ptr_v4_bad", re_ptr_v4, "50.53.152.in-addr.arpa", 1, 0);

  const char *re_ptr_v6 = "^(?:[0-9a-f]\\.){32}ip6\\.arpa$";
  check_match("om_ptr_v6_ok", re_ptr_v6, "0.1.2.3.4.5.6.7.8.9.a.b.c.d.e.f.0.1.2.3.4.5.6.7.8.9.a.b.c.d.e.f.ip6.arpa", 1, 1);
  check_match("om_ptr_v6_bad", re_ptr_v6, "0.1.2.3.ip6.arpa", 1, 0);

  const char *re_repo = "^STELS37/de2-mailbox-restic-vault-[0-9]{2}$";
  check_match("om_repo_ok", re_repo, "STELS37/de2-mailbox-restic-vault-04", 1, 1);
  check_match("om_repo_bad", re_repo, "STELS37/de2-mailbox-restic-vault-4", 1, 0);

  /* 3. Real logistics patterns: UUID, phone, waybill, captures */
  const char *re_uuid = "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$";
  check_match("log_uuid_ok", re_uuid, "550e8400-e29b-41d4-a716-446655440000", 1, 1);
  check_match("log_uuid_upper", re_uuid, "550E8400-E29B-41D4-A716-446655440000", 1, 1);
  check_match("log_uuid_bad", re_uuid, "550e8400-e29b-41d4-a716-44665544000", 1, 0);

  const char *re_e164 = "^\\+[1-9][0-9]{6,14}$";
  check_match("log_phone_e164_ok", re_e164, "+79991234567", 1, 1);
  check_match("log_phone_e164_de", re_e164, "+4915123456789", 1, 1);
  check_match("log_phone_e164_bad0", re_e164, "+09991234567", 1, 0);
  check_match("log_phone_e164_short", re_e164, "+7123", 1, 0);

  const char *re_ru_phone = "^(?:\\+7|8)[0-9]{10}$";
  check_match("log_phone_ru_p7", re_ru_phone, "+79215550199", 1, 1);
  check_match("log_phone_ru_8", re_ru_phone, "89215550199", 1, 1);
  check_match("log_phone_ru_bad", re_ru_phone, "79215550199", 1, 0);

  const char *re_awb = "\\b[0-9]{3}-[0-9]{8}\\b";
  check_match("log_awb_search_ok", re_awb, "AWB 555-12345678 dispatched", 0, 1);
  check_match("log_awb_search_bad", re_awb, "AWB 555-1234567 dispatched", 0, 0);

  /* 4. PikeVM capture group extraction */
  {
    int rc = gs_regex_compile(&g_prog, "^([0-9]{4})-([0-9]{2})-([0-9]{2})$");
    check_case("cap_compile", rc == GS_RX_OK);
    int32_t caps[GS_RX_MAX_SLOTS];
    uint64_t steps = 0;
    int m = gs_regex_exec(&g_prog, &g_vm, "2026-12-25", 10, 1, caps, 4, &steps);
    check_case("cap_match", m == 1);
    check_case("cap_g0", caps[0] == 0 && caps[1] == 10);
    check_case("cap_g1", caps[2] == 0 && caps[3] == 4);
    check_case("cap_g2", caps[4] == 5 && caps[5] == 7);
    check_case("cap_g3", caps[6] == 8 && caps[7] == 10);
  }
  {
    int rc = gs_regex_compile(&g_prog, "id=([0-9]+)");
    check_case("cap_search_compile", rc == GS_RX_OK);
    int32_t caps[GS_RX_MAX_SLOTS];
    uint64_t steps = 0;
    const char *s = "row id=4291 ok";
    int m = gs_regex_exec(&g_prog, &g_vm, s, gs_strlen(s), 0, caps, 2, &steps);
    check_case("cap_search_match", m == 1);
    check_case("cap_search_g0", caps[0] == 4 && caps[1] == 11);
    check_case("cap_search_g1", caps[2] == 7 && caps[3] == 11);
  }

  /* 5. ReDoS immunity proofs (strictly linear step count) */
  {
    static const char a40[] = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!";
    int rc = gs_regex_compile(&g_prog, "(a+)+$");
    check_case("redos1_compile", rc == GS_RX_OK);
    uint64_t steps = 0;
    int m = gs_regex_exec(&g_prog, &g_vm, a40, gs_strlen(a40), 1, NULL, 0, &steps);
    check_case("redos1_nomatch", m == 0);
    check_case("redos1_linear_steps", steps > 0 && steps < 1024);

    rc = gs_regex_compile(&g_prog, "(a|a?)+$");
    check_case("redos2_compile", rc == GS_RX_OK);
    steps = 0;
    m = gs_regex_exec(&g_prog, &g_vm, a40, gs_strlen(a40), 1, NULL, 0, &steps);
    check_case("redos2_nomatch", m == 0);
    check_case("redos2_linear_steps", steps > 0 && steps < 1024);

    static const char b60[] = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
    rc = gs_regex_compile(&g_prog, "(.*a){20}");
    check_case("redos3_compile", rc == GS_RX_OK);
    steps = 0;
    m = gs_regex_exec(&g_prog, &g_vm, b60, gs_strlen(b60), 0, NULL, 0, &steps);
    check_case("redos3_nomatch", m == 0);
    check_case("redos3_linear_steps", steps > 0 && steps < (uint64_t)g_prog.n_insts * 65);
  }

  /* 6. Syntax / fail-closed error handling */
  check_case("err_unclosed_paren", gs_regex_compile(&g_prog, "(abc") == GS_RX_ERR_SYNTAX);
  check_case("err_unclosed_class", gs_regex_compile(&g_prog, "[abc") == GS_RX_ERR_SYNTAX);
  check_case("err_leading_star", gs_regex_compile(&g_prog, "*abc") == GS_RX_ERR_SYNTAX);
  check_case("err_stray_rparen", gs_regex_compile(&g_prog, "abc)") == GS_RX_ERR_SYNTAX);
  check_case("err_bad_repeat_order", gs_regex_compile(&g_prog, "a{5,2}") == GS_RX_ERR_REPEAT);
  check_case("err_bad_repeat_cap", gs_regex_compile(&g_prog, "a{999}") == GS_RX_ERR_REPEAT);
  check_case("err_bad_class_range", gs_regex_compile(&g_prog, "[z-a]") == GS_RX_ERR_SYNTAX);

  gs_print("REGEX_SELFTEST=");
  gs_print(g_failed == 0 ? "PASS" : "FAIL");
  gs_print(" passed=");
  gs_print_i32(g_passed);
  gs_print(" failed=");
  gs_print_i32(g_failed);
  gs_print("\n");
  return g_failed == 0 ? 0 : 1;
}

__attribute__((used)) int gs_main(int argc, char **argv) {
  if (argc >= 2 && gs_streq(argv[1], "--selftest")) {
    return run_selftest();
  }
  if (argc == 4 && (gs_streq(argv[1], "match") || gs_streq(argv[1], "fullmatch") || gs_streq(argv[1], "search"))) {
    int fullmatch = gs_streq(argv[1], "fullmatch") ? 1 : 0;
    int rc = gs_regex_compile(&g_prog, argv[2]);
    if (rc != GS_RX_OK) {
      gs_eprint("REGEX_COMPILE_ERR\n");
      return 2;
    }
    int32_t caps[GS_RX_MAX_SLOTS];
    uint64_t steps = 0;
    int m = gs_regex_exec(&g_prog, &g_vm, argv[3], gs_strlen(argv[3]), fullmatch, caps, GS_RX_MAX_GROUPS, &steps);
    if (m == 1) {
      if (gs_streq(argv[1], "search")) {
        gs_print("MATCH start=");
        gs_print_i32(caps[0]);
        gs_print(" end=");
        gs_print_i32(caps[1]);
        gs_print(" steps=");
        gs_print_u64(steps);
        gs_print("\n");
      }
      return 0;
    }
    return (m == 0) ? 1 : 2;
  }
  gs_eprint("usage: gs_regex_cli.elf --selftest | (match|fullmatch|search) <pattern> <text>\n");
  return 2;
}

__attribute__((naked)) void _start(void) {
  __asm__ volatile(
    "mov (%rsp), %rdi\n"
    "lea 8(%rsp), %rsi\n"
    "and $-16, %rsp\n"
    "call gs_main\n"
    "mov %rax, %rdi\n"
    "mov $60, %rax\n"
    "syscall\n"
  );
}
