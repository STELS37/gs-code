/*
 * GreenChat Batch 16: Standalone Zero-Libc ELF64 Geo-Region Engine
 * Mirrors integration/greenchat/geo-region.gs:
 *   - Whitespace trimming & %zone stripping
 *   - Case-insensitive ::ffff:<ipv4> unwrapping
 *   - Strict IPv4 parser (no leading zeros, 0..255, exactly 4 octets)
 *   - Strict IPv6 parser (up to 8 16-bit hex groups, single :: compression)
 *   - CIDR prefix masking (v4 /0..32, v6 /0..128 in 4x u32 big-endian words)
 *   - First-match operator-order region lookup
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef unsigned char  u8;

static i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile ("syscall" : "=a"(ret) : "a"(1), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

static u64 str_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_all(int fd, const char *s, u64 n) {
    u64 off = 0;
    while (off < n) {
        i64 r = sys_write(fd, s + off, n - off);
        if (r <= 0) break;
        off += (u64)r;
    }
}

static void print_str(int fd, const char *s) {
    write_all(fd, s, str_len(s));
}

static void print_u32(int fd, u32 v) {
    char buf[16], out[16];
    int i = 0;
    if (v == 0) {
        write_all(fd, "0", 1);
        return;
    }
    while (v > 0) {
        buf[i++] = (char)('0' + (v % 10));
        v /= 10;
    }
    for (int j = 0; j < i; j++) out[j] = buf[i - 1 - j];
    write_all(fd, out, (u64)i);
}

static int is_ws(char c) {
    return c == ' ' || (c >= 9 && c <= 13);
}

static int is_digit(char c) {
    return c >= '0' && c <= '9';
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    return -1;
}

static char lower_c(char c) {
    return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c;
}

static u32 mask_word(u32 bits, int widx) {
    int rem = (int)bits - 32 * widx;
    if (rem <= 0) return 0u;
    if (rem >= 32) return 0xFFFFFFFFu;
    return 0xFFFFFFFFu << (32 - rem);
}

typedef struct {
    int status; /* 0=ok, 1=invalid */
    u32 version;
    u32 bits;
    u32 w[4];
} GeoAddr;

static GeoAddr make_invalid(void) {
    GeoAddr a;
    a.status = 1; a.version = 0; a.bits = 0;
    a.w[0] = a.w[1] = a.w[2] = a.w[3] = 0;
    return a;
}

static int parse_v4_slice(const char *s, u64 start, u64 end, u32 *out_w0) {
    u64 len = end - start;
    if (len < 7 || len > 15) return 0;
    int oidx = 0, digs = 0, lz = 0;
    u32 oval = 0, acc = 0;
    for (u64 i = start; i < end; i++) {
        char c = s[i];
        if (c == '.') {
            if (digs == 0 || oidx >= 3 || oval > 255) return 0;
            acc = (acc << 8) | oval;
            oidx++; digs = 0; oval = 0; lz = 0;
        } else if (is_digit(c)) {
            u32 d = (u32)(c - '0');
            if (digs >= 3 || (digs > 0 && lz) || oval * 10 + d > 255) return 0;
            if (digs == 0 && d == 0) lz = 1;
            oval = oval * 10 + d;
            digs++;
        } else {
            return 0;
        }
    }
    if (oidx != 3 || digs == 0 || oval > 255) return 0;
    *out_w0 = (acc << 8) | oval;
    return 1;
}

static int parse_v6_slice(const char *s, u64 start, u64 end, u32 w_out[4]) {
    u64 len = end - start;
    if (len < 2 || len > 39) return 0;
    u32 left[8], right[8];
    int lcnt = 0, rcnt = 0;
    int seen_dbl = 0;
    u64 i = start;

    if (s[i] == ':') {
        if (i + 1 >= end || s[i + 1] != ':') return 0;
        seen_dbl = 1;
        i += 2;
        if (i == end) {
            w_out[0] = w_out[1] = w_out[2] = w_out[3] = 0;
            return 1;
        }
    }

    while (i < end) {
        u32 val = 0;
        int digs = 0;
        while (i < end && s[i] != ':') {
            int hv = hex_val(s[i]);
            if (hv < 0 || digs >= 4) return 0;
            val = (val << 4) | (u32)hv;
            digs++;
            i++;
        }
        if (digs == 0) return 0;
        if (!seen_dbl) {
            if (lcnt >= 8) return 0;
            left[lcnt++] = val;
        } else {
            if (rcnt >= 8) return 0;
            right[rcnt++] = val;
        }
        if (i == end) break;
        /* s[i] == ':' */
        i++;
        if (i == end) return 0; /* trailing single ':' */
        if (s[i] == ':') {
            if (seen_dbl) return 0; /* multiple '::' */
            seen_dbl = 1;
            i++;
            if (i == end) break;
        }
    }

    u32 g[8];
    for (int k = 0; k < 8; k++) g[k] = 0;
    if (!seen_dbl) {
        if (lcnt != 8) return 0;
        for (int k = 0; k < 8; k++) g[k] = left[k];
    } else {
        if (lcnt + rcnt >= 8) return 0;
        for (int k = 0; k < lcnt; k++) g[k] = left[k];
        for (int k = 0; k < rcnt; k++) g[8 - rcnt + k] = right[k];
    }

    for (int k = 0; k < 4; k++) {
        w_out[k] = (g[2 * k] << 16) | g[2 * k + 1];
    }
    return 1;
}

static GeoAddr parse_ip_slice(const char *s, u64 len) {
    if (len == 0) return make_invalid();
    u64 start = 0;
    while (start < len && is_ws(s[start])) start++;
    if (start == len) return make_invalid();
    u64 end0 = len;
    while (end0 > start && is_ws(s[end0 - 1])) end0--;
    /* Strip %zone */
    u64 end1 = end0;
    for (u64 i = start; i < end0; i++) {
        if (s[i] == '%') { end1 = i; break; }
    }
    if (start >= end1) return make_invalid();

    /* Check ::ffff: prefix (case-insensitive) */
    if (end1 - start >= 7 &&
        s[start] == ':' && s[start + 1] == ':' &&
        lower_c(s[start + 2]) == 'f' && lower_c(s[start + 3]) == 'f' &&
        lower_c(s[start + 4]) == 'f' && lower_c(s[start + 5]) == 'f' &&
        s[start + 6] == ':') {
        u32 mw0 = 0;
        if (parse_v4_slice(s, start + 7, end1, &mw0)) {
            GeoAddr a;
            a.status = 0; a.version = 4; a.bits = 32;
            a.w[0] = mw0; a.w[1] = a.w[2] = a.w[3] = 0;
            return a;
        }
    }

    u32 w0 = 0;
    if (parse_v4_slice(s, start, end1, &w0)) {
        GeoAddr a;
        a.status = 0; a.version = 4; a.bits = 32;
        a.w[0] = w0; a.w[1] = a.w[2] = a.w[3] = 0;
        return a;
    }

    u32 vw[4];
    if (parse_v6_slice(s, start, end1, vw)) {
        GeoAddr a;
        a.status = 0; a.version = 6; a.bits = 128;
        a.w[0] = vw[0]; a.w[1] = vw[1]; a.w[2] = vw[2]; a.w[3] = vw[3];
        return a;
    }

    return make_invalid();
}

static GeoAddr parse_cidr_slice(const char *s, u64 len) {
    u64 slash = len;
    for (u64 i = 0; i < len; i++) {
        if (s[i] == '/') { slash = i; break; }
    }
    if (slash == len) {
        return parse_ip_slice(s, len);
    }
    /* Reject multiple slashes in bits part */
    GeoAddr ip = parse_ip_slice(s, slash);
    if (ip.status != 0) return make_invalid();

    u32 total = (ip.version == 4) ? 32u : 128u;
    u64 bs = slash + 1;
    u64 be = len;
    while (bs < be && is_ws(s[bs])) bs++;
    while (be > bs && is_ws(s[be - 1])) be--;

    u32 bits = 0;
    if (bs == be) {
        bits = 0; /* matches JS Number("") === 0 */
    } else {
        for (u64 i = bs; i < be; i++) {
            if (!is_digit(s[i])) return make_invalid();
            bits = bits * 10u + (u32)(s[i] - '0');
            if (bits > total) return make_invalid();
        }
    }

    GeoAddr r;
    r.status = 0;
    r.version = ip.version;
    r.bits = bits;
    r.w[0] = ip.w[0] & mask_word(bits, 0);
    r.w[1] = (ip.version == 6) ? (ip.w[1] & mask_word(bits, 1)) : 0u;
    r.w[2] = (ip.version == 6) ? (ip.w[2] & mask_word(bits, 2)) : 0u;
    r.w[3] = (ip.version == 6) ? (ip.w[3] & mask_word(bits, 3)) : 0u;
    return r;
}

static int cidr_matches(const GeoAddr *ip, const GeoAddr *cidr) {
    if (ip->status != 0 || cidr->status != 0) return 0;
    if (ip->version != cidr->version) return 0;
    int words = (ip->version == 4) ? 1 : 4;
    for (int k = 0; k < words; k++) {
        u32 m = mask_word(cidr->bits, k);
        if ((ip->w[k] & m) != cidr->w[k]) return 0;
    }
    return 1;
}

static void print_addr(int fd, const GeoAddr *a) {
    print_str(fd, "{\"status\":");
    print_u32(fd, (u32)a->status);
    print_str(fd, ",\"version\":");
    print_u32(fd, a->version);
    print_str(fd, ",\"bits\":");
    print_u32(fd, a->bits);
    print_str(fd, ",\"w0\":");
    print_u32(fd, a->w[0]);
    print_str(fd, ",\"w1\":");
    print_u32(fd, a->w[1]);
    print_str(fd, ",\"w2\":");
    print_u32(fd, a->w[2]);
    print_str(fd, ",\"w3\":");
    print_u32(fd, a->w[3]);
    print_str(fd, "}\n");
}

static int parse_u32_slice(const char *s, u64 start, u64 end, u32 *out) {
    if (start >= end) return 0;
    u64 v = 0;
    for (u64 i = start; i < end; i++) {
        if (!is_digit(s[i])) return 0;
        v = v * 10u + (u64)(s[i] - '0');
        if (v > 0xFFFFFFFFULL) return 0;
    }
    *out = (u32)v;
    return 1;
}

static int run_selftest(void) {
    /* 1. IPv4 */
    GeoAddr a1 = parse_ip_slice("192.168.1.5", 11);
    if (a1.status != 0 || a1.version != 4 || a1.w[0] != 0xC0A80105u) return 0;
    /* 2. ::ffff: mapped unwrap */
    GeoAddr a2 = parse_ip_slice("::FFFF:10.0.0.1", 15);
    if (a2.status != 0 || a2.version != 4 || a2.w[0] != 0x0A000001u) return 0;
    /* 3. %zone strip + whitespace trim */
    GeoAddr a3 = parse_ip_slice("  fe80::1%eth0  ", 16);
    if (a3.status != 0 || a3.version != 6 || a3.w[0] != 0xFE800000u || a3.w[3] != 1u) return 0;
    /* 4. IPv4 CIDR masking */
    GeoAddr c1 = parse_cidr_slice("192.168.1.200/24", 16);
    if (c1.status != 0 || c1.bits != 24 || c1.w[0] != 0xC0A80100u) return 0;
    if (!cidr_matches(&a1, &c1)) return 0;
    /* 5. IPv6 CIDR masking */
    GeoAddr c2 = parse_cidr_slice("2001:db8:abcd::1/32", 19);
    GeoAddr a4 = parse_ip_slice("2001:db8:9999::2", 16);
    if (c2.status != 0 || c2.bits != 32 || c2.w[0] != 0x20010DB8u || c2.w[1] != 0) return 0;
    if (!cidr_matches(&a4, &c2)) return 0;
    /* 6. Trailing slash => /0 */
    GeoAddr c3 = parse_cidr_slice("1.2.3.4/", 8);
    if (c3.status != 0 || c3.bits != 0 || c3.w[0] != 0) return 0;
    /* 7. Leading zero reject */
    if (parse_ip_slice("01.2.3.4", 8).status == 0) return 0;
    /* 8. Double :: reject + >32 v4 bits reject */
    if (parse_ip_slice("1::2::3", 7).status == 0) return 0;
    if (parse_cidr_slice("10.0.0.0/33", 11).status == 0) return 0;
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        GeoAddr inv = make_invalid();
        print_addr(1, &inv);
        return 1;
    }
    if (str_eq(argv[1], "--selftest")) {
        if (run_selftest()) {
            print_str(1, "{\"ok\":true,\"selftest\":8}\n");
            return 0;
        }
        print_str(1, "{\"ok\":false}\n");
        return 1;
    }
    if (str_eq(argv[1], "--parse-ip") && argc == 3) {
        GeoAddr a = parse_ip_slice(argv[2], str_len(argv[2]));
        print_addr(1, &a);
        return a.status == 0 ? 0 : 1;
    }
    if (str_eq(argv[1], "--parse-cidr") && argc == 3) {
        GeoAddr a = parse_cidr_slice(argv[2], str_len(argv[2]));
        print_addr(1, &a);
        return a.status == 0 ? 0 : 1;
    }
    if (str_eq(argv[1], "--lookup") && argc >= 4) {
        GeoAddr ip = parse_ip_slice(argv[2], str_len(argv[2]));
        if (ip.status != 0) {
            print_str(1, "{\"status\":1,\"region\":0,\"matched\":false}\n");
            return 1;
        }
        for (int i = 3; i < argc; i++) {
            const char *ent = argv[i];
            u64 elen = str_len(ent);
            u64 eq = elen;
            for (u64 k = 0; k < elen; k++) {
                if (ent[k] == '=') { eq = k; break; }
            }
            if (eq == 0 || eq == elen) {
                print_str(1, "{\"status\":1,\"region\":0,\"matched\":false}\n");
                return 1;
            }
            u32 region = 0;
            if (!parse_u32_slice(ent, eq + 1, elen, &region)) {
                print_str(1, "{\"status\":1,\"region\":0,\"matched\":false}\n");
                return 1;
            }
            GeoAddr cidr = parse_cidr_slice(ent, eq);
            if (cidr.status != 0) {
                print_str(1, "{\"status\":1,\"region\":0,\"matched\":false}\n");
                return 1;
            }
            if (cidr_matches(&ip, &cidr)) {
                print_str(1, "{\"status\":0,\"region\":");
                print_u32(1, region);
                print_str(1, ",\"matched\":true}\n");
                return 0;
            }
        }
        print_str(1, "{\"status\":0,\"region\":0,\"matched\":false}\n");
        return 0;
    }
    GeoAddr inv = make_invalid();
    print_addr(1, &inv);
    return 1;
}

void _start(void) __attribute__((naked));
void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %rax, %rdi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
