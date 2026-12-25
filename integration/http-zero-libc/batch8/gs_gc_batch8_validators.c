/* Standalone zero-libc ELF64 GreenChat Batch 8 validator bundle.
 * Contracts:
 *   1. susp-verdict  (integration/greenchat/account-suspension.gs)
 *   2. susp-reason   (integration/greenchat/account-suspension.gs)
 *   3. conf-url      (integration/greenchat/conference-auth.gs)
 *   4. conf-ttl      (integration/greenchat/conference-auth.gs)
 *   5. device-label  (integration/greenchat/device-label.gs)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s.
 */

typedef signed long i64;
typedef unsigned long u64;
typedef unsigned int u32;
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

/* 1-2. account-suspension.gs */
static int is_ascii_ws(u8 c) {
    return (c >= 9 && c <= 13) || c == 32;
}

static void cmd_susp_verdict(int argc, char **argv) {
    if (argc != 7) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 hs = 0, sa = 0, hu = 0, uv = 0, now = 0;
    if (!parse_i64(argv[2], &hs) || !parse_i64(argv[3], &sa) ||
        !parse_i64(argv[4], &hu) || !parse_i64(argv[5], &uv) ||
        !parse_i64(argv[6], &now)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (hs == 0) {
        write_str(1, "0\n");
        sys_exit(0);
    }
    int temp = (hu != 0 && uv > sa) ? 1 : 0;
    if (temp && uv <= now) {
        write_str(1, "0\n");
    } else {
        write_str(1, temp ? "1\n" : "2\n");
    }
    sys_exit(0);
}

static void cmd_susp_reason(int argc, char **argv) {
    if (argc != 5) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 max_len = 0, trunc_mode = 0;
    if (!parse_i64(argv[2], &max_len) || !parse_i64(argv[3], &trunc_mode)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    const u8 *s = (const u8 *)argv[4];
    u64 n = c_strlen(argv[4]);
    u64 start = 0;
    while (start < n && is_ascii_ws(s[start])) start++;
    u64 end = n;
    while (end > start && is_ascii_ws(s[end - 1])) end--;
    if (start >= end) {
        write_str(1, "0\n");
        sys_exit(0);
    }
    if (start > 1048575UL || end > 1048575UL) {
        write_str(1, "-1\n");
        sys_exit(0);
    }
    i64 tlen = (i64)(end - start);
    if (trunc_mode == 0) {
        if (tlen > max_len) {
            write_str(1, "-1\n");
        } else {
            write_u64(1, start * 1048576UL + end);
            write_str(1, "\n");
        }
    } else {
        u64 eff_end = (tlen > max_len) ? (start + (u64)(max_len < 0 ? 0 : max_len)) : end;
        write_u64(1, start * 1048576UL + eff_end);
        write_str(1, "\n");
    }
    sys_exit(0);
}

/* 3-4. conference-auth.gs */
static int match_ci(const u8 *s, u64 off, const char *lit) {
    u64 i = 0;
    while (lit[i]) {
        if (ascii_lower(s[off + i]) != (u8)lit[i]) return 0;
        i++;
    }
    return 1;
}

static int is_127_loopback(const u8 *s, u64 len) {
    if (len < 9 || len > 15) return 0;
    if (s[0] != '1' || s[1] != '2' || s[2] != '7' || s[3] != '.') return 0;
    int st = 0;
    for (u64 i = 4; i < len; i++) {
        u8 c = s[i];
        if (c == '.') {
            if (st == 1 || st == 2 || st == 3) st = 16;
            else if (st == 17 || st == 18 || st == 19) st = 32;
            else return 0;
        } else if (is_digit(c)) {
            if (st == 0) st = 1;
            else if (st == 1) st = 2;
            else if (st == 2) st = 3;
            else if (st == 16) st = 17;
            else if (st == 17) st = 18;
            else if (st == 18) st = 19;
            else if (st == 32) st = 33;
            else if (st == 33) st = 34;
            else if (st == 34) st = 35;
            else return 0;
        } else {
            return 0;
        }
    }
    return (st == 33 || st == 34 || st == 35);
}

static int is_loopback_host(const u8 *s, u64 len) {
    if (len == 9 && match_ci(s, 0, "localhost")) return 1;
    if (len >= 10 && s[len - 10] == '.' && match_ci(s, len - 9, "localhost")) return 1;
    if (len == 5 && s[0] == '[' && s[1] == ':' && s[2] == ':' && s[3] == '1' && s[4] == ']') return 1;
    return is_127_loopback(s, len);
}

static void cmd_conf_url(int argc, char **argv) {
    if (argc != 7) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 valid = 0, kind = 0, proto = 0, creds = 0;
    if (!parse_i64(argv[2], &valid) || !parse_i64(argv[3], &kind) ||
        !parse_i64(argv[4], &proto) || !parse_i64(argv[5], &creds)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    const u8 *host = (const u8 *)argv[6];
    u64 hlen = c_strlen(argv[6]);
    int loop = is_loopback_host(host, hlen);
    int allowed = 0;
    if (valid == 1 && creds == 0) {
        if (kind == 0) {
            allowed = (proto == 1 || (proto == 2 && loop)) ? 1 : 0;
        } else {
            allowed = (proto == 3 || (proto == 4 && loop)) ? 1 : 0;
        }
    }
    write_i64(1, allowed);
    write_str(1, " ");
    write_i64(1, loop);
    write_str(1, "\n");
    sys_exit(0);
}

static void cmd_conf_ttl(int argc, char **argv) {
    if (argc != 7) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 f_ok = 0, n_ok = 0, t_ok = 0, now_sec = 0, raw_ttl = 0;
    if (!parse_i64(argv[2], &f_ok) || !parse_i64(argv[3], &n_ok) ||
        !parse_i64(argv[4], &t_ok) || !parse_i64(argv[5], &now_sec) ||
        !parse_i64(argv[6], &raw_ttl)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    i64 ttl = (raw_ttl < 30) ? 30 : raw_ttl;
    if (f_ok != 1) { write_str(1, "0 1\n"); sys_exit(0); }
    if (n_ok != 1) { write_str(1, "0 2\n"); sys_exit(0); }
    if (t_ok != 1) { write_str(1, "0 3\n"); sys_exit(0); }
    if (ttl > 900) { write_str(1, "0 4\n"); sys_exit(0); }
    write_str(1, "1 0 ");
    write_i64(1, ttl);
    write_str(1, " ");
    write_i64(1, now_sec - 5);
    write_str(1, " ");
    write_i64(1, now_sec + ttl);
    write_str(1, "\n");
    sys_exit(0);
}

/* 5. device-label.gs */
static int dl_contains(const u8 *buf, u64 len, const char *lit) {
    u64 llen = c_strlen(lit);
    if (len < llen) return 0;
    for (u64 i = 0; i + llen <= len; i++) {
        int ok = 1;
        for (u64 j = 0; j < llen; j++) {
            if (ascii_lower(buf[i + j]) != (u8)lit[j]) { ok = 0; break; }
        }
        if (ok) return 1;
    }
    return 0;
}

static int dl_detect_platform(const u8 *s, u64 len) {
    if (dl_contains(s, len, "iphone") || dl_contains(s, len, "ipad") || dl_contains(s, len, "ios")) return 1;
    if (dl_contains(s, len, "android")) return 2;
    if (dl_contains(s, len, "windows") || dl_contains(s, len, "win32") || dl_contains(s, len, "win64")) return 3;
    if (dl_contains(s, len, "macos") || dl_contains(s, len, "mac os") ||
        dl_contains(s, len, "macintosh") || dl_contains(s, len, "darwin")) return 4;
    if (dl_contains(s, len, "linux") || dl_contains(s, len, "x11")) return 5;
    return 0;
}

static int dl_detect_client(const u8 *s, u64 len) {
    if (dl_contains(s, len, "greenchat") || dl_contains(s, len, "green chat")) return 1;
    if (dl_contains(s, len, "edg/")) return 2;
    if (dl_contains(s, len, "chrome") || dl_contains(s, len, "crios")) return 3;
    if (dl_contains(s, len, "firefox") || dl_contains(s, len, "fxios")) return 4;
    if (dl_contains(s, len, "safari")) return 5;
    return 0;
}

static const char *plat_name(int p) {
    if (p == 1) return "iOS";
    if (p == 2) return "Android";
    if (p == 3) return "Windows";
    if (p == 4) return "macOS";
    if (p == 5) return "Linux";
    return "";
}

static const char *cli_name(int c) {
    if (c == 1) return "Green Chat";
    if (c == 2) return "Edge";
    if (c == 3) return "Chrome";
    if (c == 4) return "Firefox";
    if (c == 5) return "Safari";
    return "";
}

static void cmd_device_label(int argc, char **argv) {
    if (argc != 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    const u8 *in = (const u8 *)argv[2];
    u64 n = c_strlen(argv[2]);
    u8 clean[256];
    u64 clen = 0;
    int pend = 0;
    for (u64 i = 0; i < n && clen < 250; i++) {
        u8 c = in[i];
        if (c <= 31 || c == 127 || c == 32) {
            if (clen > 0) pend = 1;
        } else {
            if (pend && clen < 250) clean[clen++] = ' ';
            pend = 0;
            clean[clen++] = c;
        }
    }
    clean[clen] = 0;
    if (clen == 0 || (clen == 7 && match_ci(clean, 0, "unknown"))) {
        write_str(1, "Unknown device\n");
        sys_exit(0);
    }
    int plat = dl_detect_platform(clean, clen);
    int cli = dl_detect_client(clean, clen);
    if (cli && plat) {
        write_str(1, cli_name(cli));
        write_str(1, " on ");
        write_str(1, plat_name(plat));
        write_str(1, "\n");
    } else if (plat) {
        write_str(1, plat_name(plat));
        write_str(1, "\n");
    } else if (cli) {
        write_str(1, cli_name(cli));
        write_str(1, "\n");
    } else {
        u64 out_len = clen <= 64 ? clen : 64;
        (void)sys_write(1, (const char *)clean, out_len);
        write_str(1, "\n");
    }
    sys_exit(0);
}

void c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
    const char *cmd = argv[1];
    if (c_streq(cmd, "susp-verdict")) cmd_susp_verdict(argc, argv);
    else if (c_streq(cmd, "susp-reason")) cmd_susp_reason(argc, argv);
    else if (c_streq(cmd, "conf-url")) cmd_conf_url(argc, argv);
    else if (c_streq(cmd, "conf-ttl")) cmd_conf_ttl(argc, argv);
    else if (c_streq(cmd, "device-label")) cmd_device_label(argc, argv);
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
