/* Standalone zero-libc ELF64 GreenChat Batch 9 validator bundle.
 * Contracts:
 *   1. qr-login        (integration/greenchat/qr-login-link.gs)
 *   2. bot-scope-bit   (integration/greenchat/bot-scopes.gs)
 *   3. bot-scopes-eval (integration/greenchat/bot-scopes.gs)
 *   4. ea-check-int    (integration/greenchat/exact-amount.gs)
 *   5. ea-parse-dec    (integration/greenchat/exact-amount.gs)
 *   6. ea-i64          (integration/greenchat/exact-amount.gs)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s.
 */

typedef signed long i64;
typedef unsigned long u64;
typedef unsigned char u8;

static inline i64 sys_write(int fd, const char *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1UL), "D"((u64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile(
        "syscall"
        :
        : "a"(60UL), "D"((u64)code)
        : "rcx", "r11", "memory"
    );
    __builtin_unreachable();
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)sys_write(fd, s, c_strlen(s));
}

static void write_u64(int fd, u64 v) {
    char buf[32];
    int i = 31;
    buf[i] = 0;
    if (v == 0) {
        buf[--i] = '0';
    } else {
        while (v > 0) {
            buf[--i] = (char)('0' + (v % 10UL));
            v /= 10UL;
        }
    }
    (void)sys_write(fd, buf + i, (u64)(31 - i));
}

static void write_i64(int fd, i64 v) {
    if (v < 0) {
        char m = '-';
        (void)sys_write(fd, &m, 1);
        write_u64(fd, (u64)(-(v + 1)) + 1UL);
    } else {
        write_u64(fd, (u64)v);
    }
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[i] == '-') {
        neg = 1;
        i++;
    }
    if (!s[i]) return 0;
    u64 acc = 0;
    u64 limit = neg ? (9223372036854775807UL + 1UL) : 9223372036854775807UL;
    while (s[i]) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (limit - d) / 10UL) return 0;
        acc = acc * 10UL + d;
        i++;
    }
    if (neg) {
        if (acc == (9223372036854775807UL + 1UL)) {
            *out = (i64)(-9223372036854775807L - 1L);
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static u8 ascii_lower(u8 c) { return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c; }
static int is_digit(u8 c) { return c >= '0' && c <= '9'; }
static int is_ws(u8 c) { return c == ' ' || (c >= 9 && c <= 13); }
static int is_hex(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'A' && c <= 'F') || (c >= 'a' && c <= 'f');
}

static int all_hex(const u8 *s, u64 off, u64 len) {
    for (u64 i = 0; i < len; i++) {
        if (!is_hex(s[off + i])) return 0;
    }
    return 1;
}

static int match_exact(const u8 *s, u64 off, const char *lit) {
    u64 i = 0;
    while (lit[i]) {
        if (s[off + i] != (u8)lit[i]) return 0;
        i++;
    }
    return 1;
}

static int match_ci(const u8 *s, u64 off, const char *lit) {
    u64 i = 0;
    while (lit[i]) {
        if (ascii_lower(s[off + i]) != (u8)lit[i]) return 0;
        i++;
    }
    return 1;
}

/* 1. qr-login-link.gs */
static void emit_qr_ok(int kind, const u8 *s, u64 start) {
    write_str(1, "1 ");
    write_i64(1, kind);
    write_str(1, " ");
    char tok[97];
    for (int i = 0; i < 96; i++) tok[i] = (char)ascii_lower(s[start + (u64)i]);
    tok[96] = '\n';
    (void)sys_write(1, tok, 97);
    sys_exit(0);
}

static void cmd_qr_login(int argc, char **argv) {
    if (argc != 4) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 mode = 0;
    if (!parse_i64(argv[2], &mode)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    const u8 *s = (const u8 *)argv[3];
    u64 n = c_strlen(argv[3]);
    u64 st = 0;
    while (st < n && is_ws(s[st])) st++;
    u64 en = n;
    while (en > st && is_ws(s[en - 1])) en--;
    u64 len = en - st;

    if (mode == 0 && len == 96 && all_hex(s, st, 96)) {
        emit_qr_ok(1, s, st);
    }
    if (len == 144 && match_exact(s, st, "https://greenchat.globalsystem.cc/auth/qr#token=") &&
        all_hex(s, st + 48, 96)) {
        emit_qr_ok(2, s, st + 48);
    }
    if (mode == 1) {
        write_str(1, "0 0 -\n");
        sys_exit(0);
    }
    if ((len == 116 || (len == 117 && s[st + 116] == '/')) &&
        match_ci(s, st, "greenchat://auth/qr/") && all_hex(s, st + 20, 96)) {
        emit_qr_ok(3, s, st + 20);
    }
    int is_http = (len >= 8 && match_ci(s, st, "http://")) ||
                  (len >= 9 && match_ci(s, st, "https://"));
    if (is_http) {
        u64 h = en;
        for (u64 i = st; i < en; i++) {
            if (s[i] == '#') { h = i; break; }
        }
        if (h < en && (en - h) >= 106 && match_ci(s, h, "#/auth/qr/") && all_hex(s, h + 10, 96)) {
            u64 rem = en - h;
            if (rem == 106 || (rem == 107 && s[h + 106] == '/') ||
                s[h + 106] == '?' || (rem >= 108 && s[h + 106] == '/' && s[h + 107] == '?')) {
                emit_qr_ok(4, s, h + 10);
            }
        }
    }
    write_str(1, "0 0 -\n");
    sys_exit(0);
}

/* 2-3. bot-scopes.gs */
static int bot_scope_bit(const char *s) {
    if (c_streq(s, "updates")) return 1;
    if (c_streq(s, "messages")) return 2;
    if (c_streq(s, "media")) return 4;
    if (c_streq(s, "polls")) return 8;
    if (c_streq(s, "reactions")) return 16;
    if (c_streq(s, "message_manage")) return 32;
    if (c_streq(s, "chat_read")) return 64;
    if (c_streq(s, "chat_manage")) return 128;
    if (c_streq(s, "files")) return 256;
    if (c_streq(s, "webhooks")) return 512;
    if (c_streq(s, "commands")) return 1024;
    if (c_streq(s, "payments")) return 2048;
    if (c_streq(s, "miniapps")) return 4096;
    return 0;
}

static void cmd_bot_scope_bit(int argc, char **argv) {
    if (argc != 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    write_i64(1, bot_scope_bit(argv[2]));
    write_str(1, "\n");
    sys_exit(0);
}

static void cmd_bot_scopes_eval(int argc, char **argv) {
    int mask = 0;
    for (int i = 2; i < argc; i++) {
        int bit = bot_scope_bit(argv[i]);
        if (bit == 0) {
            write_str(1, "0 0 5\n");
            sys_exit(0);
        }
        mask |= bit;
    }
    write_str(1, "1 ");
    write_i64(1, mask);
    write_str(1, " 2\n");
    sys_exit(0);
}

/* 4-6. exact-amount.gs */
static int check_int_code(const char *s) {
    u64 len = c_strlen(s);
    if (len == 0) return 11;
    u64 neg = (s[0] == '-') ? 1 : 0;
    u64 dlen = len - neg;
    if (dlen == 0) return 11;
    for (u64 i = neg; i < len; i++) {
        if (!is_digit((u8)s[i])) return 11;
    }
    if (neg && s[neg] == '0') return 11;
    if (dlen > 1 && s[neg] == '0') return 11;
    if (dlen > 4096) return 12;
    return 0;
}

static void cmd_ea_check_int(int argc, char **argv) {
    if (argc != 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    int rc = check_int_code(argv[2]);
    if (rc != 0) {
        write_str(1, "0 ");
        write_i64(1, rc);
        write_str(1, "\n");
    } else {
        write_str(1, "1 ");
        write_str(1, argv[2]);
        write_str(1, "\n");
    }
    sys_exit(0);
}

static void cmd_ea_parse_dec(int argc, char **argv) {
    if (argc != 4) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 scale = 0;
    if (!parse_i64(argv[2], &scale) || scale < 0 || scale > 255) {
        write_str(1, "0 10\n");
        sys_exit(0);
    }
    const char *s = argv[3];
    u64 len = c_strlen(s);
    if (len == 0) { write_str(1, "0 13\n"); sys_exit(0); }
    u64 neg = (s[0] == '-') ? 1 : 0;
    u64 bOff = neg;
    u64 bLen = len - neg;
    if (bLen == 0) { write_str(1, "0 13\n"); sys_exit(0); }
    u64 dot = bLen;
    for (u64 i = 0; i < bLen; i++) {
        if (s[bOff + i] == '.') { dot = i; break; }
    }
    u64 wLen = dot;
    u64 fOff = (dot == bLen) ? bOff : (bOff + dot + 1);
    u64 fLen = (dot == bLen) ? 0 : (bLen - dot - 1);
    if (wLen == 0) { write_str(1, "0 13\n"); sys_exit(0); }
    for (u64 i = 0; i < wLen; i++) {
        if (!is_digit((u8)s[bOff + i])) { write_str(1, "0 13\n"); sys_exit(0); }
    }
    for (u64 i = 0; i < fLen; i++) {
        if (!is_digit((u8)s[fOff + i])) { write_str(1, "0 13\n"); sys_exit(0); }
    }
    if (fLen > (u64)scale) {
        for (u64 i = (u64)scale; i < fLen; i++) {
            if (s[fOff + i] != '0') { write_str(1, "0 14\n"); sys_exit(0); }
        }
        fLen = (u64)scale;
    }
    u64 total_raw = wLen + fLen;
    u64 first_nz = total_raw;
    for (u64 i = 0; i < total_raw; i++) {
        char c = (i < wLen) ? s[bOff + i] : s[fOff + (i - wLen)];
        if (c != '0') { first_nz = i; break; }
    }
    if (first_nz == total_raw) {
        if (neg) { write_str(1, "0 15\n"); }
        else { write_str(1, "1 0\n"); }
        sys_exit(0);
    }
    u64 out_digits = (wLen + (u64)scale) - first_nz;
    if (out_digits > 4096) {
        write_str(1, "0 12\n");
        sys_exit(0);
    }
    write_str(1, "1 ");
    if (neg) write_str(1, "-");
    for (u64 i = 0; i < out_digits; i++) {
        u64 pos = first_nz + i;
        char c = (pos < wLen) ? s[bOff + pos] :
                 (pos < wLen + fLen) ? s[fOff + (pos - wLen)] : '0';
        (void)sys_write(1, &c, 1);
    }
    write_str(1, "\n");
    sys_exit(0);
}

static void cmd_ea_i64(int argc, char **argv) {
    if (argc != 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    if (check_int_code(argv[2]) != 0) {
        write_str(1, "0 17\n");
        sys_exit(0);
    }
    i64 val = 0;
    if (!parse_i64(argv[2], &val)) {
        write_str(1, "0 17\n");
        sys_exit(0);
    }
    write_str(1, "1 ");
    write_str(1, argv[2]);
    write_str(1, "\n");
    sys_exit(0);
}

void c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
    const char *cmd = argv[1];
    if (c_streq(cmd, "qr-login")) cmd_qr_login(argc, argv);
    else if (c_streq(cmd, "bot-scope-bit")) cmd_bot_scope_bit(argc, argv);
    else if (c_streq(cmd, "bot-scopes-eval")) cmd_bot_scopes_eval(argc, argv);
    else if (c_streq(cmd, "ea-check-int")) cmd_ea_check_int(argc, argv);
    else if (c_streq(cmd, "ea-parse-dec")) cmd_ea_parse_dec(argc, argv);
    else if (c_streq(cmd, "ea-i64")) cmd_ea_i64(argc, argv);
    else {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %edi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call c_main\n"
    "    mov %eax, %edi\n"
    "    mov $60, %eax\n"
    "    syscall\n"
);
