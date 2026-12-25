/*
 * Standalone zero-libc ELF64 SSRF network guard for integration/greenchat/netguard.gs
 * Target: x86_64 Linux freestanding (-ffreestanding -nostdlib -nostartfiles)
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_write 1

static long sys_write(int fd, const void *buf, size_t len) {
    long ret;
    __asm__ volatile (
        "syscall"
        : "=a"(ret)
        : "a"(SYS_write), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static size_t my_strlen(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int my_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    sys_write(fd, s, my_strlen(s));
}

static void write_u64(int fd, uint64_t v) {
    char buf[24];
    size_t n = 0;
    if (v == 0) {
        buf[n++] = '0';
    } else {
        char tmp[24];
        size_t t = 0;
        while (v > 0) {
            tmp[t++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (t > 0) buf[n++] = tmp[--t];
    }
    sys_write(fd, buf, n);
}

static int ng_is_digit(unsigned char c) {
    return c >= '0' && c <= '9';
}

static int ng_hex_val(unsigned char c) {
    if (c >= '0' && c <= '9') return (int)(c - '0');
    if (c >= 'A' && c <= 'F') return (int)(c - 'A' + 10);
    if (c >= 'a' && c <= 'f') return (int)(c - 'a' + 10);
    return -1;
}

/* Matches all V4_FORBIDDEN CIDRs in integration/greenchat/netguard.gs */
static int ng_v4_forbidden(uint32_t b0, uint32_t b1, uint32_t b2, uint32_t b3) {
    (void)b3;
    return
        b0 == 0 ||
        b0 == 10 ||
        (b0 == 100 && b1 >= 64 && b1 <= 127) ||
        b0 == 127 ||
        (b0 == 169 && b1 == 254) ||
        (b0 == 172 && b1 >= 16 && b1 <= 31) ||
        (b0 == 192 && b1 == 0 && b2 == 0) ||
        (b0 == 192 && b1 == 0 && b2 == 2) ||
        (b0 == 192 && b1 == 168) ||
        (b0 == 198 && (b1 == 18 || b1 == 19)) ||
        (b0 == 198 && b1 == 51 && b2 == 100) ||
        (b0 == 203 && b1 == 0 && b2 == 113) ||
        b0 >= 224;
}

static int ng_v4_acc_forbidden(uint32_t acc) {
    return ng_v4_forbidden(
        (acc >> 24) & 0xFFu,
        (acc >> 16) & 0xFFu,
        (acc >> 8) & 0xFFu,
        acc & 0xFFu
    );
}

/* Strict IPv4 parser matching net.isIP(s) === 4 */
static int ng_parse_v4(const unsigned char *s, size_t len, uint32_t *out_acc) {
    if (len < 7 || len > 15) return 0;
    uint32_t octets_done = 0;
    uint32_t cur_val = 0;
    uint32_t cur_digits = 0;
    int had_lz = 0;
    uint32_t acc = 0;

    for (size_t i = 0; i < len; i++) {
        unsigned char c = s[i];
        if (c == '.') {
            if (cur_digits == 0 || octets_done >= 3 || cur_val > 255) return 0;
            acc = (acc << 8) | cur_val;
            octets_done++;
            cur_val = 0;
            cur_digits = 0;
            had_lz = 0;
        } else if (ng_is_digit(c)) {
            if (cur_digits >= 3 || (cur_digits > 0 && had_lz)) return 0;
            uint32_t d = (uint32_t)(c - '0');
            uint32_t nval = cur_val * 10u + d;
            if (nval > 255) return 0;
            if (cur_digits == 0 && d == 0) had_lz = 1;
            cur_val = nval;
            cur_digits++;
        } else {
            return 0;
        }
    }
    if (octets_done != 3 || cur_digits == 0 || cur_val > 255) return 0;
    acc = (acc << 8) | cur_val;
    *out_acc = acc;
    return 1;
}

static int ng_v6_push(uint16_t head[8], uint16_t tail[8], int comp, int *hc, int *tc, uint16_t val) {
    if (!comp) {
        if (*hc >= 8) return 0;
        head[(*hc)++] = val;
    } else {
        if (*tc >= 8) return 0;
        tail[(*tc)++] = val;
    }
    return 1;
}

static int ng_v6_pack(const uint16_t head[8], const uint16_t tail[8], int comp, int hc, int tc, uint32_t w[4]) {
    int total = hc + tc;
    if ((!comp && total != 8) || (comp && total >= 8)) return 0;
    uint16_t g[8];
    for (int i = 0; i < 8; i++) {
        if (i < hc) g[i] = head[i];
        else if (i >= 8 - tc) g[i] = tail[i - (8 - tc)];
        else g[i] = 0;
    }
    w[0] = ((uint32_t)g[0] << 16) | g[1];
    w[1] = ((uint32_t)g[2] << 16) | g[3];
    w[2] = ((uint32_t)g[4] << 16) | g[5];
    w[3] = ((uint32_t)g[6] << 16) | g[7];
    return 1;
}

static int ng_parse_v6(const unsigned char *s, size_t len, uint32_t w[4]) {
    if (len < 2 || len > 45) return 0;
    uint16_t head[8] = {0};
    uint16_t tail[8] = {0};
    int comp = 0, hc = 0, tc = 0;
    uint32_t cur_val = 0;
    int cur_digits = 0;
    int prev_colon = 0;
    size_t group_start = 0;
    int has_v4 = 0;
    size_t v4_start = 0;

    for (size_t i = 0; i < len; i++) {
        unsigned char c = s[i];
        if (c == ':') {
            if (i == 0) {
                prev_colon = 1;
                group_start = 1;
            } else if (prev_colon) {
                if (comp) return 0;
                comp = 1;
                prev_colon = 0;
                group_start = i + 1;
            } else {
                if (cur_digits == 0) return 0;
                if (!ng_v6_push(head, tail, comp, &hc, &tc, (uint16_t)cur_val)) return 0;
                cur_val = 0;
                cur_digits = 0;
                prev_colon = 1;
                group_start = i + 1;
            }
        } else if (c == '.') {
            has_v4 = 1;
            v4_start = group_start;
            break;
        } else {
            int hv = ng_hex_val(c);
            if (hv < 0) return 0;
            if (cur_digits >= 4) return 0;
            if (i == 1 && prev_colon && !comp) return 0;
            cur_val = (cur_val << 4) | (uint32_t)hv;
            cur_digits++;
            prev_colon = 0;
        }
    }

    if (has_v4) {
        if (v4_start > len) return 0;
        uint32_t acc = 0;
        if (!ng_parse_v4(s + v4_start, len - v4_start, &acc)) return 0;
        if (!ng_v6_push(head, tail, comp, &hc, &tc, (uint16_t)((acc >> 16) & 0xFFFFu))) return 0;
        if (!ng_v6_push(head, tail, comp, &hc, &tc, (uint16_t)(acc & 0xFFFFu))) return 0;
        return ng_v6_pack(head, tail, comp, hc, tc, w);
    }

    if (prev_colon) return 0;
    if (cur_digits > 0) {
        if (!ng_v6_push(head, tail, comp, &hc, &tc, (uint16_t)cur_val)) return 0;
    } else {
        if (!comp) return 0;
    }
    return ng_v6_pack(head, tail, comp, hc, tc, w);
}

static int ng_v6_words_forbidden(uint32_t w0, uint32_t w1, uint32_t w2, uint32_t w3) {
    uint32_t b0 = (w0 >> 24) & 0xFFu;
    uint32_t b1 = (w0 >> 16) & 0xFFu;
    uint32_t b2 = (w0 >> 8) & 0xFFu;
    uint32_t b3 = w0 & 0xFFu;
    uint32_t b4 = (w1 >> 24) & 0xFFu;
    uint32_t b5 = (w1 >> 16) & 0xFFu;

    if (w0 == 0 && w1 == 0 && w2 == 0 && w3 == 0) return 1;        /* :: */
    if (w0 == 0 && w1 == 0 && w2 == 0 && w3 == 1) return 1;        /* ::1 */
    if (b0 == 254 && (b1 & 192u) == 128u) return 1;                /* fe80::/10 */
    if ((b0 & 254u) == 252u) return 1;                             /* fc00::/7 */
    if (b0 == 255u) return 1;                                      /* ff00::/8 */
    if (w0 == 0x01000000u && w1 == 0) return 1;                    /* 100::/64 */
    if (w0 == 0x0064FF9Bu && b4 == 0 && b5 == 1) return 1;         /* 64:ff9b:1::/48 */
    if (w0 == 0x20010002u && b4 == 0 && b5 == 0) return 1;         /* 2001:2::/48 */
    if (w0 == 0x20010DB8u) return 1;                               /* 2001:db8::/32 */
    if (b0 == 32 && b1 == 1 && b2 == 0 && (b3 & 240u) == 32u) return 1; /* 2001:20::/28 */
    if (b0 == 254 && (b1 & 192u) == 192u) return 1;                /* fec0::/10 */
    if (b0 == 32 && b1 == 2) return ng_v4_forbidden(b2, b3, b4, b5); /* 2002::/16 6to4 */
    if (w0 == 0 && w1 == 0 && w2 == 65535u) return ng_v4_acc_forbidden(w3); /* ::ffff:a.b.c.d */
    if (w0 == 0x0064FF9Bu && w1 == 0 && w2 == 0) return ng_v4_acc_forbidden(w3); /* 64:ff9b::/96 */
    if (w0 == 0 && w1 == 0 && w2 == 0) return ng_v4_acc_forbidden(w3); /* ::a.b.c.d */
    return 0;
}

/* Returns 1 if forbidden (or invalid/fail-closed), 0 if allowed */
static int ng_eval_one(const char *raw) {
    if (!raw) return 1;
    size_t len = my_strlen(raw);
    if (len == 0 || len > 64) return 1;

    size_t eff_len = len;
    for (size_t i = 0; i < len; i++) {
        if (raw[i] == '%') {
            eff_len = i;
            break;
        }
    }
    if (eff_len == 0 || eff_len > 45) return 1;

    const unsigned char *s = (const unsigned char *)raw;
    int has_colon = 0;
    for (size_t i = 0; i < eff_len; i++) {
        if (s[i] == ':') {
            has_colon = 1;
            break;
        }
    }

    if (has_colon) {
        uint32_t w[4] = {0};
        if (!ng_parse_v6(s, eff_len, w)) return 1;
        return ng_v6_words_forbidden(w[0], w[1], w[2], w[3]);
    } else {
        uint32_t acc = 0;
        if (!ng_parse_v4(s, eff_len, &acc)) return 1;
        return ng_v4_acc_forbidden(acc);
    }
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;

    if (ng_eval_one("8.8.8.8") == 0) passed++;
    if (ng_eval_one("127.0.0.1") == 1) passed++;
    if (ng_eval_one("169.254.169.254") == 1) passed++;
    if (ng_eval_one("010.0.0.1") == 1) passed++;
    if (ng_eval_one("::1") == 1) passed++;
    if (ng_eval_one("::ffff:127.0.0.1") == 1) passed++;
    if (ng_eval_one("2606:4700:4700::1111") == 0) passed++;
    if (ng_eval_one("fe80::1%eth0") == 1) passed++;

    write_str(1, "{\"selftest_pass\":");
    write_u64(1, (uint64_t)passed);
    write_str(1, ",\"selftest_total\":");
    write_u64(1, (uint64_t)total);
    write_str(1, "}\n");
    return (passed == total) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --check <ip> | --batch <ip1> [ip2 ...]\n");
        return 2;
    }

    if (my_streq(argv[1], "--selftest")) {
        return run_selftest();
    }

    if (my_streq(argv[1], "--check") && argc == 3) {
        int forb = ng_eval_one(argv[2]);
        write_str(1, "{\"status\":1,\"forbidden\":");
        write_u64(1, (uint64_t)forb);
        write_str(1, "}\n");
        return 0;
    }

    if (my_streq(argv[1], "--batch") && argc >= 3) {
        write_str(1, "{\"status\":1,\"results\":[");
        for (int i = 2; i < argc; i++) {
            if (i > 2) write_str(1, ",");
            write_u64(1, (uint64_t)ng_eval_one(argv[i]));
        }
        write_str(1, "]}\n");
        return 0;
    }

    write_str(2, "invalid arguments\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
