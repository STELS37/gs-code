/*
 * Standalone zero-libc ELF64 adversarial wire decoder & validator for
 * integration/native-formula-checker/wire.mjs
 *
 * Implements exact decodeFormulaFrame() and parseFormulaResponses() validation rules.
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

#define MAX_FRAME_BYTES (4 * 1024 * 1024)

static uint8_t g_buf[MAX_FRAME_BYTES];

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

static void write_str(int fd, const char *s) {
    sc3(SYS_write, fd, (long)s, (long)my_strlen(s));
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
    sc3(SYS_write, fd, (long)buf, (long)n);
}

static int32_t read_i32_le(const uint8_t *p) {
    uint32_t u = (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
    return (int32_t)u;
}

static uint64_t read_u64_le(const uint8_t *p) {
    uint64_t lo = (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
    uint64_t hi = (uint32_t)p[4] | ((uint32_t)p[5] << 8) | ((uint32_t)p[6] << 16) | ((uint32_t)p[7] << 24);
    return lo | (hi << 32);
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

struct FrameSummary {
    int32_t nodes;
    int32_t edges;
    int32_t atoms;
    int32_t bools;
    int32_t branches;
    int32_t steps;
};

static int bounded(int32_t v, int32_t lo, int32_t hi) {
    return v >= lo && v <= hi;
}

static const char *validate_formula_frame(const uint8_t *bytes, size_t byte_len, struct FrameSummary *out) {
    if ((byte_len & 3u) != 0) return "unaligned_frame";
    size_t len = byte_len / 4u;
    if (len < 12) return "short_frame";

    int32_t version  = read_i32_le(bytes + 0);
    int32_t width    = read_i32_le(bytes + 4);
    int32_t n        = read_i32_le(bytes + 8);
    int32_t e        = read_i32_le(bytes + 12);
    int32_t b        = read_i32_le(bytes + 16);
    int32_t root     = read_i32_le(bytes + 20);
    int32_t k        = read_i32_le(bytes + 24);
    int32_t c        = read_i32_le(bytes + 28);
    int32_t t        = read_i32_le(bytes + 32);
    int32_t max_rows = read_i32_le(bytes + 36);
    int32_t budget   = read_i32_le(bytes + 40);
    int32_t reserved = read_i32_le(bytes + 44);

    if (version != 1 || reserved != 0 ||
        !bounded(n, 1, 4096) || !bounded(width, 0, 1024) || !bounded(e, 0, 32768) ||
        !bounded(b, 0, n) || !bounded(k, 0, n) || !bounded(c, 0, 65536) || !bounded(t, 0, 65536) ||
        !bounded(max_rows, 0, 65536) || !bounded(budget, 0, 2000000) ||
        root != n - 1 ||
        (int64_t)k * ((int64_t)width + 1) > 262144 ||
        (int64_t)max_rows * ((int64_t)width + 1) > 262144) {
        return "header";
    }

    int64_t edge_base   = 12 + 4 * (int64_t)n;
    int64_t atom_base   = edge_base + (int64_t)e;
    int64_t branch_base = atom_base + (int64_t)k * ((int64_t)width + 1);
    int64_t trace_base  = branch_base + 4 * (int64_t)c;
    if ((int64_t)len != trace_base + 4 * (int64_t)t) {
        return "length";
    }

    int32_t edge_cursor = 0;
    int32_t atom_cursor = 0;
    int32_t bool_cursor = 0;

    for (int32_t i = 0; i < n; i++) {
        size_t off = (size_t)(12 + 4 * i) * 4u;
        int32_t kind    = read_i32_le(bytes + off);
        int32_t a       = read_i32_le(bytes + off + 4);
        int32_t nlen    = read_i32_le(bytes + off + 8);
        int32_t padding = read_i32_le(bytes + off + 12);
        if (padding != 0) return "padding";

        if (kind == 3 || kind == 4) {
            if (a != edge_cursor || nlen < 0 || a + nlen > e) return "edge_interval";
            for (int32_t j = 0; j < nlen; j++) {
                int32_t id = read_i32_le(bytes + (size_t)(edge_base + a + j) * 4u);
                if (id < 0 || id >= i) return "forward_edge";
            }
            edge_cursor += nlen;
        } else {
            if (nlen != 0) return "leaf_padding";
            if (kind == 0) {
                if (a != 0 && a != 1) return "literal";
            } else if (kind == 1) {
                if (a < 0 || a >= b || a > bool_cursor) return "boolean_id";
                if (a == bool_cursor) bool_cursor++;
            } else if (kind == 2) {
                if (a != atom_cursor || a >= k) return "atom_id";
                atom_cursor++;
                int64_t base_idx = atom_base + (int64_t)a * ((int64_t)width + 1);
                for (int32_t j = 0; j < width + 1; j++) {
                    int32_t val = read_i32_le(bytes + (size_t)(base_idx + j) * 4u);
                    if (val == (-2147483647 - 1)) return "coefficient_range";
                }
            } else if (kind == 5) {
                if (a < 0 || a >= i) return "negation_id";
            } else {
                return "node_kind";
            }
        }
    }

    if (edge_cursor != e || atom_cursor != k || bool_cursor != b) {
        return "unconsumed_node_data";
    }

    int32_t step_cursor = 0;
    for (int32_t i = 0; i < c; i++) {
        size_t boff = (size_t)(branch_base + 4 * i) * 4u;
        int32_t start         = read_i32_le(bytes + boff);
        int32_t count         = read_i32_le(bytes + boff + 4);
        int32_t contradiction = read_i32_le(bytes + boff + 8);
        int32_t pad           = read_i32_le(bytes + boff + 12);
        if (start != step_cursor || count < 0 || start + count > t ||
            contradiction < 0 || contradiction >= 65536 || pad != 0) {
            return "branch_descriptor";
        }
        for (int32_t j = 0; j < count; j++) {
            size_t toff = (size_t)(trace_base + 4 * (start + j)) * 4u;
            int32_t tkind = read_i32_le(bytes + toff);
            int32_t q     = read_i32_le(bytes + toff + 8);
            int32_t pivot = read_i32_le(bytes + toff + 12);
            if ((tkind == 0 && q == 0 && pivot == 0) || tkind == 1) {
                /* ok */
            } else {
                return "trace_encoding";
            }
        }
        step_cursor += count;
    }

    if (step_cursor != t) return "unconsumed_trace_data";

    if (out) {
        out->nodes = n;
        out->edges = e;
        out->atoms = k;
        out->bools = b;
        out->branches = c;
        out->steps = t;
    }
    return NULL;
}

static const char *validate_responses(const uint8_t *bytes, size_t byte_len, uint64_t *out_count) {
    size_t at = 0;
    uint64_t count = 0;
    while (at < byte_len) {
        if (byte_len - at < 16) return "truncated_response_header";
        uint64_t length = read_u64_le(bytes + at + 8);
        at += 16;
        if (length > (uint64_t)(byte_len - at)) return "truncated_response_payload";
        at += (size_t)length;
        count++;
    }
    *out_count = count;
    return NULL;
}

static void put_i32_le(uint8_t *buf, size_t idx, int32_t v) {
    uint32_t u = (uint32_t)v;
    buf[idx*4 + 0] = (uint8_t)(u & 0xffu);
    buf[idx*4 + 1] = (uint8_t)((u >> 8) & 0xffu);
    buf[idx*4 + 2] = (uint8_t)((u >> 16) & 0xffu);
    buf[idx*4 + 3] = (uint8_t)((u >> 24) & 0xffu);
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;
    uint8_t f[128];
    for (size_t i = 0; i < sizeof(f); i++) f[i] = 0;

    /* 1. Valid minimal 1-node bool frame (16 words = 64 bytes) */
    put_i32_le(f, 0, 1); put_i32_le(f, 2, 1); /* version=1, n=1, root=0 */
    put_i32_le(f, 12, 0); put_i32_le(f, 13, 1); /* kind=0, a=1 */
    struct FrameSummary s;
    if (validate_formula_frame(f, 64, &s) == NULL && s.nodes == 1) passed++;

    /* 2. Reject short frame */
    if (validate_formula_frame(f, 40, NULL) != NULL) passed++;

    /* 3. Reject bad version */
    put_i32_le(f, 0, 2);
    if (validate_formula_frame(f, 64, NULL) != NULL) passed++;
    put_i32_le(f, 0, 1);

    /* 4. Reject bad literal */
    put_i32_le(f, 13, 2);
    if (validate_formula_frame(f, 64, NULL) != NULL) passed++;
    put_i32_le(f, 13, 1);

    /* 5. Reject non-zero padding */
    put_i32_le(f, 15, 1);
    if (validate_formula_frame(f, 64, NULL) != NULL) passed++;
    put_i32_le(f, 15, 0);

    /* 6. Reject INT32_MIN coefficient in le atom */
    uint8_t fa[72];
    for (size_t i = 0; i < sizeof(fa); i++) fa[i] = 0;
    put_i32_le(fa, 0, 1); put_i32_le(fa, 1, 1); put_i32_le(fa, 2, 1); put_i32_le(fa, 6, 1); /* width=1, n=1, k=1 */
    put_i32_le(fa, 12, 2); /* kind=2 le atom */
    put_i32_le(fa, 16, (-2147483647 - 1)); /* INT32_MIN */
    if (validate_formula_frame(fa, 72, NULL) != NULL) passed++;

    /* 7. Valid response stream (2 responses: len=0, len=4) */
    uint8_t rs[36];
    for (size_t i = 0; i < sizeof(rs); i++) rs[i] = 0;
    rs[8] = 0; rs[24] = 4;
    uint64_t rcnt = 0;
    if (validate_responses(rs, 36, &rcnt) == NULL && rcnt == 2) passed++;

    /* 8. Reject truncated response stream */
    if (validate_responses(rs, 35, &rcnt) != NULL) passed++;

    write_str(1, "{\"selftest_pass\":");
    write_u64(1, (uint64_t)passed);
    write_str(1, ",\"selftest_total\":");
    write_u64(1, (uint64_t)total);
    write_str(1, "}\n");
    return passed == total ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --decode-frame <file|-> | --parse-responses <file|->\n");
        return 2;
    }

    if (my_streq(argv[1], "--selftest")) {
        return run_selftest();
    }

    if (my_streq(argv[1], "--decode-frame") && argc == 3) {
        size_t len = 0;
        if (!read_all(argv[2], g_buf, sizeof(g_buf), &len)) {
            write_str(1, "{\"status\":0,\"error\":\"read_fail\"}\n");
            return 1;
        }
        struct FrameSummary s;
        const char *err = validate_formula_frame(g_buf, len, &s);
        if (err) {
            write_str(1, "{\"status\":0,\"error\":\"");
            write_str(1, err);
            write_str(1, "\"}\n");
            return 1;
        }
        write_str(1, "{\"status\":1,\"nodes\":");
        write_u64(1, (uint64_t)s.nodes);
        write_str(1, ",\"edges\":");
        write_u64(1, (uint64_t)s.edges);
        write_str(1, ",\"atoms\":");
        write_u64(1, (uint64_t)s.atoms);
        write_str(1, ",\"bools\":");
        write_u64(1, (uint64_t)s.bools);
        write_str(1, ",\"branches\":");
        write_u64(1, (uint64_t)s.branches);
        write_str(1, ",\"steps\":");
        write_u64(1, (uint64_t)s.steps);
        write_str(1, "}\n");
        return 0;
    }

    if (my_streq(argv[1], "--parse-responses") && argc == 3) {
        size_t len = 0;
        if (!read_all(argv[2], g_buf, sizeof(g_buf), &len)) {
            write_str(1, "{\"status\":0,\"error\":\"read_fail\"}\n");
            return 1;
        }
        uint64_t count = 0;
        const char *err = validate_responses(g_buf, len, &count);
        if (err) {
            write_str(1, "{\"status\":0,\"error\":\"");
            write_str(1, err);
            write_str(1, "\"}\n");
            return 1;
        }
        write_str(1, "{\"status\":1,\"responses\":");
        write_u64(1, count);
        write_str(1, "}\n");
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
