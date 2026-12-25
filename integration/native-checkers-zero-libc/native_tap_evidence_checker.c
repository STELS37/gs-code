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

#include "../../selfhost-pure-gs/gates/gs_gate_common.h"
static void sha256_hex(const uint8_t *data, size_t len, char out[65]) {
    gs_sha256_hex(data, (uint64_t)len, out);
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
