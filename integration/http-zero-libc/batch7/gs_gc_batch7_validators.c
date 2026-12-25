/* Standalone zero-libc ELF64 GreenChat Batch 7 validator bundle.
 * Contracts:
 *   1. og-key-id   (integration/greenchat/offgrid-keys.gs)
 *   2. og-b64      (integration/greenchat/offgrid-keys.gs)
 *   3. og-binding  (integration/greenchat/offgrid-keys.gs)
 *   4. ut-san      (integration/greenchat/util-text.gs)
 *   5. ut-surr     (integration/greenchat/util-text.gs)
 *   6. ut-trunc    (integration/greenchat/util-text.gs)
 *   7. sc-media    (integration/greenchat/social-content.gs)
 *   8. sc-aud      (integration/greenchat/social-content.gs)
 *   9. sc-story    (integration/greenchat/social-content.gs)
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

/* 1-3. offgrid-keys.gs */
static int is_b64url(u8 c) {
    return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
           (c >= '0' && c <= '9') || c == '-' || c == '_';
}

static int is_b64_body(u8 c) {
    return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
           (c >= '0' && c <= '9') || c == '+' || c == '/';
}

static void cmd_og_key_id(int argc, char **argv) {
    if (argc != 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    const u8 *s = (const u8 *)argv[2];
    u64 n = c_strlen(argv[2]);
    int ok = (n == 43);
    for (u64 i = 0; ok && i < 43; i++) {
        if (!is_b64url(s[i])) ok = 0;
    }
    write_str(1, ok ? "1 0\n" : "0 0\n");
    sys_exit(0);
}

static void cmd_og_b64(int argc, char **argv) {
    if (argc != 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    const u8 *s = (const u8 *)argv[2];
    u64 n = c_strlen(argv[2]);
    int state = -1;
    if (n > 0 && n <= 512 && (n & 3UL) == 0) {
        state = 0;
        for (u64 i = 0; i < n && state >= 0; i++) {
            u8 c = s[i];
            if (state == 0) {
                state = is_b64_body(c) ? 1 : -1;
            } else if (state == 1) {
                state = is_b64_body(c) ? 1 : (c == '=' ? 2 : -1);
            } else if (state == 2) {
                state = (c == '=') ? 3 : -1;
            } else {
                state = -1;
            }
        }
    }
    write_str(1, state >= 1 ? "1 0\n" : "0 1\n");
    sys_exit(0);
}

static void cmd_og_binding(int argc, char **argv) {
    if (argc != 11) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 r[9];
    for (int i = 0; i < 9; i++) {
        if (!parse_i64(argv[i + 2], &r[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
    }
    if (r[0] != 1) { write_str(1, "0 1\n"); sys_exit(0); }
    if (r[1] != 1 || r[2] != 1) { write_str(1, "0 2\n"); sys_exit(0); }
    if (r[3] == 1 || r[4] == 1) { write_str(1, "0 3\n"); sys_exit(0); }
    if (r[5] != 1 || r[8] <= r[6]) { write_str(1, "0 4\n"); sys_exit(0); }
    if (r[7] > r[8]) { write_str(1, "0 5\n"); sys_exit(0); }
    write_str(1, "1 0\n");
    sys_exit(0);
}

/* 4-6. util-text.gs */
static int ut_is_stripped(u32 u) {
    return (u <= 8) || u == 11 || u == 12 || (u >= 14 && u <= 31) || u == 127 ||
           (u >= 8234 && u <= 8238) || (u >= 8294 && u <= 8297);
}

static int ut_is_hi(u32 u) { return u >= 55296 && u <= 56319; }
static int ut_is_lo(u32 u) { return u >= 56320 && u <= 57343; }

static void cmd_ut_san(int argc, char **argv) {
    if (argc != 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    const u8 *s = (const u8 *)argv[2];
    u64 n = c_strlen(argv[2]);
    u8 out[1024];
    u64 w = 0;
    u64 i = 0;
    while (i < n && w < 1020) {
        u8 b = s[i];
        u32 cp = 0;
        u64 step = 1;
        if (b < 0x80) {
            cp = b;
            step = 1;
        } else if ((b & 0xE0) == 0xC0 && i + 1 < n) {
            cp = ((u32)(b & 0x1F) << 6) | (u32)(s[i + 1] & 0x3F);
            step = 2;
        } else if ((b & 0xF0) == 0xE0 && i + 2 < n) {
            cp = ((u32)(b & 0x0F) << 12) | ((u32)(s[i + 1] & 0x3F) << 6) | (u32)(s[i + 2] & 0x3F);
            step = 3;
        } else if ((b & 0xF8) == 0xF0 && i + 3 < n) {
            cp = ((u32)(b & 0x07) << 18) | ((u32)(s[i + 1] & 0x3F) << 12) |
                 ((u32)(s[i + 2] & 0x3F) << 6) | (u32)(s[i + 3] & 0x3F);
            step = 4;
        } else {
            write_str(2, "ERR_UTF8\n");
            sys_exit(1);
        }
        if (!ut_is_stripped(cp)) {
            for (u64 k = 0; k < step; k++) out[w++] = s[i + k];
        }
        i += step;
    }
    out[w++] = '\n';
    (void)sys_write(1, (const char *)out, w);
    sys_exit(0);
}

static void cmd_ut_surr(int argc, char **argv) {
    int st = 0;
    for (int i = 2; i < argc; i++) {
        i64 u = 0;
        if (!parse_i64(argv[i], &u) || u < 0 || u > 65535) {
            write_str(2, "ERR_UNIT\n");
            sys_exit(1);
        }
        if (st == 2) continue;
        if (st == 1) {
            st = ut_is_lo((u32)u) ? 0 : 2;
        } else if (ut_is_hi((u32)u)) {
            st = 1;
        } else if (ut_is_lo((u32)u)) {
            st = 2;
        }
    }
    write_str(1, st == 0 ? "0\n" : "1\n");
    sys_exit(0);
}

static void cmd_ut_trunc(int argc, char **argv) {
    if (argc < 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 max_cp = 0;
    if (!parse_i64(argv[2], &max_cp) || max_cp < 0) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    int len = argc - 3;
    if (max_cp == 0 || len == 0) {
        write_str(1, "0\n");
        sys_exit(0);
    }
    if (len <= max_cp) {
        write_i64(1, len);
        write_str(1, "\n");
        sys_exit(0);
    }
    i64 end_u = 0, cnt = 0, prev_hi = 0;
    for (int i = 0; i < len; i++) {
        i64 u = 0;
        if (!parse_i64(argv[3 + i], &u) || u < 0 || u > 65535) {
            write_str(2, "ERR_UNIT\n");
            sys_exit(1);
        }
        if (prev_hi) {
            if (ut_is_lo((u32)u)) {
                end_u++;
                prev_hi = 0;
            } else if (cnt >= max_cp) {
                prev_hi = 0;
            } else {
                end_u++;
                cnt++;
                prev_hi = ut_is_hi((u32)u) ? 1 : 0;
            }
        } else {
            if (cnt >= max_cp) {
                continue;
            }
            end_u++;
            cnt++;
            prev_hi = ut_is_hi((u32)u) ? 1 : 0;
        }
    }
    write_i64(1, end_u);
    write_str(1, "\n");
    sys_exit(0);
}

/* 7-9. social-content.gs */
static i64 sc_clamp_dim(i64 x) {
    return x < 0 ? 0 : (x > 100000L ? 100000L : x);
}

static void cmd_sc_media(int argc, char **argv) {
    if (argc != 15) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 r[13];
    for (int i = 0; i < 13; i++) {
        if (!parse_i64(argv[i + 2], &r[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
    }
    i64 sub = r[0], alen = r[1], kind = r[2], fid_ok = r[3];
    i64 w_ok = r[4], w = sc_clamp_dim(r[5]), h_ok = r[6], h = sc_clamp_dim(r[7]);
    i64 d_pres = r[8], d_ok = r[9], dur = r[10], p_pres = r[11], p_ok = r[12];
    int err = 0;
    if (sub == 1 && alen != 1) err = 1;
    else if (sub == 2 && alen != 1) err = 2;
    else if (kind != 1 && kind != 2) err = 3;
    else if (fid_ok != 1) err = 4;
    else if (w_ok != 1 || w <= 0) err = 5;
    else if (w > 16384) err = 6;
    else if (h_ok != 1 || h <= 0) err = 7;
    else if (h > 16384) err = 8;
    else if (20L * w < h || w > 20L * h) err = 9;
    else if (kind == 2 && (d_pres != 1 || d_ok != 1 || dur <= 0)) err = 10;
    else if (kind == 1 && d_pres == 1) err = 11;
    else if (p_pres == 1 && p_ok != 1) err = 12;
    else if (kind == 1 && p_pres == 1) err = 13;
    else if (sub == 1 && kind != 2) err = 14;
    else if (sub == 1 && dur > 180000L) err = 15;
    else if (sub == 1 && p_pres != 1) err = 16;
    else if (sub == 2 && kind == 2 && dur > 60000L) err = 17;

    if (err == 0) {
        write_str(1, "1 0\n");
    } else {
        write_str(1, "0 ");
        write_i64(1, err);
        write_str(1, "\n");
    }
    sys_exit(0);
}

static void cmd_sc_aud(int argc, char **argv) {
    if (argc != 10) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 r[8];
    for (int i = 0; i < 8; i++) {
        if (!parse_i64(argv[i + 2], &r[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
    }
    i64 aud = r[0], o_ok = r[1], oid = r[2], v_ok = r[3], vid = r[4], f_ok = r[5], fol = r[6], not_blk = r[7];
    int ok = (o_ok == 1 && oid > 0 && v_ok == 1 && vid > 0 && (aud == 1 || aud == 2) &&
              f_ok == 1 && not_blk == 1 && (oid == vid || aud == 1 || fol == 1)) ? 1 : 0;
    write_str(1, ok ? "1\n" : "0\n");
    sys_exit(0);
}

static void cmd_sc_story(int argc, char **argv) {
    if (argc != 6) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 c_ok = 0, c_at = 0, n_ok = 0, now = 0;
    if (!parse_i64(argv[2], &c_ok) || !parse_i64(argv[3], &c_at) ||
        !parse_i64(argv[4], &n_ok) || !parse_i64(argv[5], &now)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    int valid = (c_ok == 1 && c_at >= 0 && c_at <= 9007199254654591L) ? 1 : 0;
    i64 exp = valid ? (c_at + 86400L) : 0L;
    int act = (valid && n_ok == 1 && exp > now) ? 1 : 0;
    write_i64(1, valid); write_str(1, " ");
    write_i64(1, exp);   write_str(1, " ");
    write_i64(1, act);   write_str(1, "\n");
    sys_exit(0);
}

void c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
    const char *cmd = argv[1];
    if (c_streq(cmd, "og-key-id")) cmd_og_key_id(argc, argv);
    else if (c_streq(cmd, "og-b64")) cmd_og_b64(argc, argv);
    else if (c_streq(cmd, "og-binding")) cmd_og_binding(argc, argv);
    else if (c_streq(cmd, "ut-san")) cmd_ut_san(argc, argv);
    else if (c_streq(cmd, "ut-surr")) cmd_ut_surr(argc, argv);
    else if (c_streq(cmd, "ut-trunc")) cmd_ut_trunc(argc, argv);
    else if (c_streq(cmd, "sc-media")) cmd_sc_media(argc, argv);
    else if (c_streq(cmd, "sc-aud")) cmd_sc_aud(argc, argv);
    else if (c_streq(cmd, "sc-story")) cmd_sc_story(argc, argv);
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
