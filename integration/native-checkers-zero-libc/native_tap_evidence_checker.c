/*
 * Standalone zero-libc ELF64 TAP evidence & verification summary checker for
 * integration/native-program-object-reuse/assemble-verification.mjs
 *
 * Implements exact tap() summary parsing, single-footer enforcement,
 * failure-line count parity, optional SIGTERM interruption verification,
 * strict expectation assertions, and SHA-256 digest computation.
 * Freestanding x86_64 Linux (-ffreestanding -nostdlib -nostartfiles).
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_read    0
#define SYS_write   1
#define SYS_close   3
#define SYS_fstat   5
#define SYS_openat  257

#define AT_FDCWD    (-100)
#define O_RDONLY    0
#define O_NOFOLLOW  0400000
#define O_CLOEXEC   02000000
#define S_IFMT      0170000
#define S_IFREG     0100000

static int has_dotdot_seg(const char *p) {
    if (!p || !p[0]) return 1;
    for (size_t i = 0; p[i]; i++) {
        if ((i == 0 || p[i - 1] == '/') && p[i] == '.' && p[i + 1] == '.' &&
            (p[i + 2] == '/' || p[i + 2] == '\0')) {
            return 1;
        }
    }
    return 0;
}

#define MAX_TAP_BYTES (4 * 1024 * 1024)

static uint8_t g_buf[MAX_TAP_BYTES];

static long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t my_strlen(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int my_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static int my_memeq(const void *a, const void *b, size_t n) {
    const uint8_t *pa = (const uint8_t *)a;
    const uint8_t *pb = (const uint8_t *)b;
    for (size_t i = 0; i < n; i++) {
        if (pa[i] != pb[i]) return 0;
    }
    return 1;
}

static void my_memcpy(void *dst, const void *src, size_t n) {
    uint8_t *d = (uint8_t *)dst;
    const uint8_t *s = (const uint8_t *)src;
    for (size_t i = 0; i < n; i++) d[i] = s[i];
}

static void my_memset(void *dst, uint8_t v, size_t n) {
    uint8_t *d = (uint8_t *)dst;
    for (size_t i = 0; i < n; i++) d[i] = v;
}

static void write_bytes(int fd, const char *s, size_t n) {
    if (n > 0) sc3(SYS_write, fd, (long)s, (long)n);
}

static void write_str(int fd, const char *s) {
    write_bytes(fd, s, my_strlen(s));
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
    write_bytes(fd, buf, n);
}

static int parse_u64_str(const char *s, uint64_t *out) {
    if (!s[0]) return 0;
    uint64_t v = 0;
    for (size_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t d = (uint64_t)(s[i] - '0');
        if (v > (UINT64_MAX - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v;
    return 1;
}

static int read_all(const char *path, uint8_t *buf, size_t cap, size_t *out_len) {
    long fd;
    int close_it = 0;
    if (my_streq(path, "-")) {
        fd = 0;
    } else {
        if (has_dotdot_seg(path)) return 0;
        fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (fd < 0) return 0;
        uint8_t stbuf[144];
        for (int i = 0; i < 144; i++) stbuf[i] = 0;
        if (sc3(SYS_fstat, fd, (long)stbuf, 0) < 0) { sc1(SYS_close, fd); return 0; }
        uint32_t st_mode = (uint32_t)stbuf[24] | ((uint32_t)stbuf[25] << 8) | ((uint32_t)stbuf[26] << 16) | ((uint32_t)stbuf[27] << 24);
        if ((st_mode & S_IFMT) != S_IFREG) { sc1(SYS_close, fd); return 0; }
        close_it = 1;
    }
    size_t total = 0;
    for (;;) {
        if (total >= cap) {
            if (close_it) sc1(SYS_close, fd);
            return 0;
        }
        long n = sc3(SYS_read, fd, (long)(buf + total), (long)(cap - total));
        if (n < 0) {
            if (close_it) sc1(SYS_close, fd);
            return 0;
        }
        if (n == 0) break;
        total += (size_t)n;
    }
    if (close_it) sc1(SYS_close, fd);
    *out_len = total;
    return 1;
}

/* Self-contained SHA-256 */
static const uint32_t K256[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static uint32_t ror32(uint32_t x, uint32_t n) {
    return (x >> n) | (x << (32u - n));
}

struct Sha256 {
    uint32_t h[8];
    uint8_t  block[64];
    size_t   blen;
    uint64_t total_bits;
};

static void sha256_compress(struct Sha256 *s, const uint8_t *p) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)p[i*4] << 24) | ((uint32_t)p[i*4+1] << 16) |
               ((uint32_t)p[i*4+2] << 8) | (uint32_t)p[i*4+3];
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = ror32(w[i-15], 7) ^ ror32(w[i-15], 18) ^ (w[i-15] >> 3);
        uint32_t s1 = ror32(w[i-2], 17) ^ ror32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    uint32_t a=s->h[0], b=s->h[1], c=s->h[2], d=s->h[3];
    uint32_t e=s->h[4], f=s->h[5], g=s->h[6], h=s->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = h + S1 + ch + K256[i] + w[i];
        uint32_t S0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        uint32_t t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = c; c = b; b = a; a = t1 + t2;
    }
    s->h[0]+=a; s->h[1]+=b; s->h[2]+=c; s->h[3]+=d;
    s->h[4]+=e; s->h[5]+=f; s->h[6]+=g; s->h[7]+=h;
}

static void sha256_hex(const uint8_t *data, size_t len, char out[65]) {
    struct Sha256 s;
    s.h[0]=0x6a09e667u; s.h[1]=0xbb67ae85u; s.h[2]=0x3c6ef372u; s.h[3]=0xa54ff53au;
    s.h[4]=0x510e527fu; s.h[5]=0x9b05688cu; s.h[6]=0x1f83d9abu; s.h[7]=0x5be0cd19u;
    s.blen = 0;
    s.total_bits = (uint64_t)len * 8u;
    size_t i = 0;
    while (i + 64 <= len) {
        sha256_compress(&s, data + i);
        i += 64;
    }
    size_t rem = len - i;
    my_memset(s.block, 0, 64);
    if (rem > 0) my_memcpy(s.block, data + i, rem);
    s.block[rem] = 0x80;
    if (rem >= 56) {
        sha256_compress(&s, s.block);
        my_memset(s.block, 0, 64);
    }
    for (int j = 0; j < 8; j++) {
        s.block[56 + j] = (uint8_t)(s.total_bits >> (56 - j * 8));
    }
    sha256_compress(&s, s.block);
    static const char HEX[] = "0123456789abcdef";
    for (int j = 0; j < 8; j++) {
        uint32_t v = s.h[j];
        out[j*8 + 0] = HEX[(v >> 28) & 0xf];
        out[j*8 + 1] = HEX[(v >> 24) & 0xf];
        out[j*8 + 2] = HEX[(v >> 20) & 0xf];
        out[j*8 + 3] = HEX[(v >> 16) & 0xf];
        out[j*8 + 4] = HEX[(v >> 12) & 0xf];
        out[j*8 + 5] = HEX[(v >> 8)  & 0xf];
        out[j*8 + 6] = HEX[(v >> 4)  & 0xf];
        out[j*8 + 7] = HEX[v & 0xf];
    }
    out[64] = '\0';
}

static int parse_summary_line(const uint8_t *line, size_t len, const char *key, uint64_t *out) {
    /* Matches /^# <key> (\d+)$/ */
    size_t klen = my_strlen(key);
    if (len < 3 + klen + 1) return 0;
    if (line[0] != '#' || line[1] != ' ') return 0;
    if (!my_memeq(line + 2, key, klen)) return 0;
    if (line[2 + klen] != ' ') return 0;
    size_t pos = 3 + klen;
    if (pos >= len) return 0;
    uint64_t v = 0;
    for (size_t i = pos; i < len; i++) {
        if (line[i] < '0' || line[i] > '9') return 0;
        uint64_t d = (uint64_t)(line[i] - '0');
        if (v > (UINT64_MAX - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v;
    return 1;
}

static int parse_duration_line(const uint8_t *line, size_t len, const uint8_t **dstart, size_t *dlen) {
    /* Matches /^# duration_ms ([\d.]+)$/ */
    static const char PFX[] = "# duration_ms ";
    size_t plen = 14;
    if (len <= plen) return 0;
    if (!my_memeq(line, PFX, plen)) return 0;
    for (size_t i = plen; i < len; i++) {
        uint8_t c = line[i];
        if (!((c >= '0' && c <= '9') || c == '.')) return 0;
    }
    *dstart = line + plen;
    *dlen = len - plen;
    return 1;
}

static int is_not_ok_line(const uint8_t *line, size_t len) {
    /* Matches /^not ok \d+ - (.+)$/ */
    static const char PFX[] = "not ok ";
    if (len < 11) return 0;
    if (!my_memeq(line, PFX, 7)) return 0;
    size_t i = 7;
    if (i >= len || line[i] < '0' || line[i] > '9') return 0;
    while (i < len && line[i] >= '0' && line[i] <= '9') i++;
    if (i + 3 >= len) return 0;
    if (line[i] != ' ' || line[i+1] != '-' || line[i+2] != ' ') return 0;
    return (i + 3 < len);
}

static int contains_bytes(const uint8_t *hay, size_t hlen, const char *needle) {
    size_t nlen = my_strlen(needle);
    if (nlen == 0 || nlen > hlen) return 0;
    for (size_t i = 0; i + nlen <= hlen; i++) {
        if (my_memeq(hay + i, needle, nlen)) return 1;
    }
    return 0;
}

__attribute__((used)) static int c_main(int argc, char **argv) {
    const char *path = NULL;
    int has_exp_pass = 0, has_exp_fail = 0;
    uint64_t exp_pass = 0, exp_fail = 0;
    int zero_skip = 0, zero_cancel = 0, zero_todo = 0;
    int check_sigterm = 0;

    for (int i = 1; i < argc; i++) {
        if (my_streq(argv[i], "--expect-pass")) {
            if (++i >= argc || !parse_u64_str(argv[i], &exp_pass)) {
                write_str(2, "ERR bad --expect-pass\n");
                return 1;
            }
            has_exp_pass = 1;
        } else if (my_streq(argv[i], "--expect-fail")) {
            if (++i >= argc || !parse_u64_str(argv[i], &exp_fail)) {
                write_str(2, "ERR bad --expect-fail\n");
                return 1;
            }
            has_exp_fail = 1;
        } else if (my_streq(argv[i], "--expect-zero-skip")) {
            zero_skip = 1;
        } else if (my_streq(argv[i], "--expect-zero-cancel")) {
            zero_cancel = 1;
        } else if (my_streq(argv[i], "--expect-zero-todo")) {
            zero_todo = 1;
        } else if (my_streq(argv[i], "--check-sigterm")) {
            check_sigterm = 1;
        } else if (my_streq(argv[i], "--sha256")) {
            /* always emitted in JSON output */
        } else if (argv[i][0] == '-' && argv[i][1] != '\0') {
            write_str(2, "ERR unknown flag\n");
            return 1;
        } else {
            if (path != NULL) {
                write_str(2, "ERR multiple inputs\n");
                return 1;
            }
            path = argv[i];
        }
    }

    if (!path) {
        write_str(2, "ERR usage: native_tap_evidence_checker.elf <tap|-> [flags]\n");
        return 1;
    }

    size_t len = 0;
    if (!read_all(path, g_buf, MAX_TAP_BYTES, &len) || len == 0) {
        write_str(2, "ERR read failed or empty\n");
        return 1;
    }

    static const char *const KEYS[6] = {
        "tests", "pass", "fail", "cancelled", "skipped", "todo"
    };
    uint64_t counts[6] = {0,0,0,0,0,0};
    uint64_t seen[6]   = {0,0,0,0,0,0};

    const uint8_t *dur_start = NULL;
    size_t dur_len = 0;
    uint64_t fail_lines = 0;

    int in_fail_block = 0;
    int fail_block_has_sigterm = 0;
    int sigterm_missing = 0;

    size_t pos = 0;
    while (pos < len) {
        size_t eol = pos;
        while (eol < len && g_buf[eol] != '\n') eol++;
        size_t llen = eol - pos;
        const uint8_t *line = g_buf + pos;

        for (int k = 0; k < 6; k++) {
            uint64_t v = 0;
            if (parse_summary_line(line, llen, KEYS[k], &v)) {
                counts[k] = v;
                seen[k]++;
            }
        }
        if (!dur_start) {
            parse_duration_line(line, llen, &dur_start, &dur_len);
        }

        if (is_not_ok_line(line, llen)) {
            if (in_fail_block && !fail_block_has_sigterm) sigterm_missing = 1;
            fail_lines++;
            in_fail_block = 1;
            fail_block_has_sigterm = 0;
        } else if (in_fail_block) {
            if (contains_bytes(line, llen, "  ...")) {
                if (!fail_block_has_sigterm) sigterm_missing = 1;
                in_fail_block = 0;
            } else if (contains_bytes(line, llen, "signal: 'SIGTERM'")) {
                fail_block_has_sigterm = 1;
            }
        }

        pos = (eol < len) ? (eol + 1) : len;
    }
    if (in_fail_block && !fail_block_has_sigterm) sigterm_missing = 1;

    for (int k = 0; k < 6; k++) {
        if (seen[k] != 1) {
            write_str(2, "ERR summary count != 1 for ");
            write_str(2, KEYS[k]);
            write_str(2, "\n");
            return 2;
        }
    }
    if (!dur_start) {
        write_str(2, "ERR missing duration_ms footer\n");
        return 3;
    }
    if (fail_lines != counts[2]) {
        write_str(2, "ERR not_ok count mismatch\n");
        return 4;
    }
    if (has_exp_pass && counts[1] != exp_pass) {
        write_str(2, "ERR pass expectation mismatch\n");
        return 5;
    }
    if (has_exp_fail && counts[2] != exp_fail) {
        write_str(2, "ERR fail expectation mismatch\n");
        return 5;
    }
    if (zero_cancel && counts[3] != 0) {
        write_str(2, "ERR cancelled != 0\n");
        return 5;
    }
    if (zero_skip && counts[4] != 0) {
        write_str(2, "ERR skipped != 0\n");
        return 5;
    }
    if (zero_todo && counts[5] != 0) {
        write_str(2, "ERR todo != 0\n");
        return 5;
    }
    if (check_sigterm && sigterm_missing) {
        write_str(2, "ERR not_ok block missing signal: 'SIGTERM'\n");
        return 6;
    }

    char hex[65];
    sha256_hex(g_buf, len, hex);

    write_str(1, "{\"status\":\"PASS\",\"tests\":");
    write_u64(1, counts[0]);
    write_str(1, ",\"pass\":");
    write_u64(1, counts[1]);
    write_str(1, ",\"fail\":");
    write_u64(1, counts[2]);
    write_str(1, ",\"cancelled\":");
    write_u64(1, counts[3]);
    write_str(1, ",\"skipped\":");
    write_u64(1, counts[4]);
    write_str(1, ",\"todo\":");
    write_u64(1, counts[5]);
    write_str(1, ",\"duration_ms\":\"");
    write_bytes(1, (const char *)dur_start, dur_len);
    write_str(1, "\",\"failures\":");
    write_u64(1, fail_lines);
    write_str(1, ",\"sha256\":\"");
    write_str(1, hex);
    write_str(1, "\"}\n");
    return 0;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %eax, %edi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
