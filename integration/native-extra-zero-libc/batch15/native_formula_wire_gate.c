typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef int i32;
typedef long i64;

/* Minimal x86-64 raw Linux syscalls (zero libc) */
static inline i64 sys1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sys3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sys4(i64 n, i64 a1, i64 a2, i64 a3, i64 a4) {
    i64 r;
    register i64 r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

#define SYS_READ   0
#define SYS_WRITE  1
#define SYS_CLOSE  3
#define SYS_EXIT   60
#define SYS_OPENAT 257
#define AT_FDCWD   (-100)
#define O_RDONLY   0

static u64 str_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_all(int fd, const char *buf, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 w = sys3(SYS_WRITE, fd, (i64)(buf + off), (i64)(len - off));
        if (w <= 0) break;
        off += (u64)w;
    }
}

static void print_str(int fd, const char *s) {
    write_all(fd, s, str_len(s));
}

static void print_u64(int fd, u64 v) {
    char buf[24];
    int i = 0;
    if (v == 0) {
        write_all(fd, "0", 1);
        return;
    }
    while (v > 0) {
        buf[i++] = (char)('0' + (v % 10));
        v /= 10;
    }
    char out[24];
    for (int j = 0; j < i; j++) out[j] = buf[i - 1 - j];
    write_all(fd, out, (u64)i);
}

static void exit_code(int c) {
    sys1(SYS_EXIT, c);
    for (;;) {}
}

/* Error codes matching wire.mjs checks */
enum {
    ERR_OK = 0,
    ERR_SHORT_FRAME = 1,
    ERR_HEADER = 2,
    ERR_LENGTH = 3,
    ERR_PADDING = 4,
    ERR_EDGE_INTERVAL = 5,
    ERR_FORWARD_EDGE = 6,
    ERR_LEAF_PADDING = 7,
    ERR_LITERAL = 8,
    ERR_BOOL_ID = 9,
    ERR_ATOM_ID = 10,
    ERR_COEFF_RANGE = 11,
    ERR_NEGATION_ID = 12,
    ERR_NODE_KIND = 13,
    ERR_UNCONSUMED_NODE = 14,
    ERR_BRANCH_DESC = 15,
    ERR_TRACE_ENC = 16,
    ERR_UNCONSUMED_TRACE = 17,
    ERR_TRUNC_RESP_HDR = 18,
    ERR_TRUNC_RESP_PAYLOAD = 19,
    ERR_BAD_ALIGN = 20,
    ERR_IO = 21
};

static const char *err_name(int code) {
    switch (code) {
        case ERR_OK: return "ok";
        case ERR_SHORT_FRAME: return "short frame";
        case ERR_HEADER: return "header";
        case ERR_LENGTH: return "length";
        case ERR_PADDING: return "padding";
        case ERR_EDGE_INTERVAL: return "edge interval";
        case ERR_FORWARD_EDGE: return "forward edge";
        case ERR_LEAF_PADDING: return "leaf padding";
        case ERR_LITERAL: return "literal";
        case ERR_BOOL_ID: return "Boolean ID";
        case ERR_ATOM_ID: return "atom ID";
        case ERR_COEFF_RANGE: return "coefficient range";
        case ERR_NEGATION_ID: return "negation ID";
        case ERR_NODE_KIND: return "node kind";
        case ERR_UNCONSUMED_NODE: return "unconsumed node data";
        case ERR_BRANCH_DESC: return "branch descriptor";
        case ERR_TRACE_ENC: return "trace encoding";
        case ERR_UNCONSUMED_TRACE: return "unconsumed trace data";
        case ERR_TRUNC_RESP_HDR: return "truncated response header";
        case ERR_TRUNC_RESP_PAYLOAD: return "truncated response payload";
        case ERR_BAD_ALIGN: return "frame alignment";
        case ERR_IO: return "io error";
        default: return "unknown";
    }
}

typedef struct {
    i32 width;
    i32 n;
    i32 e;
    i32 b;
    i32 k;
    i32 c;
    i32 t;
    i32 max_rows;
    i32 budget;
} FrameSummary;

static i32 read_i32_le(const u8 *p) {
    u32 u = (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
    return (i32)u;
}

static u64 read_u64_le(const u8 *p) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) v |= ((u64)p[i]) << (8 * i);
    return v;
}

static int bounded(i32 v, i32 lo, i32 hi) {
    return v >= lo && v <= hi;
}

static int decode_formula_frame(const i32 *input, u64 len, FrameSummary *out) {
    if (len < 12) return ERR_SHORT_FRAME;
    i32 version  = input[0];
    i32 width    = input[1];
    i32 n        = input[2];
    i32 e        = input[3];
    i32 b        = input[4];
    i32 root     = input[5];
    i32 k        = input[6];
    i32 c        = input[7];
    i32 t        = input[8];
    i32 max_rows = input[9];
    i32 budget   = input[10];
    i32 reserved = input[11];

    if (version != 1 || reserved != 0 ||
        !bounded(n, 1, 4096) || !bounded(width, 0, 1024) ||
        !bounded(e, 0, 32768) || !bounded(b, 0, n) ||
        !bounded(k, 0, n) || !bounded(c, 0, 65536) ||
        !bounded(t, 0, 65536) || !bounded(max_rows, 0, 65536) ||
        !bounded(budget, 0, 2000000) || root != n - 1 ||
        (i64)k * (i64)(width + 1) > 262144 ||
        (i64)max_rows * (i64)(width + 1) > 262144) {
        return ERR_HEADER;
    }

    u64 edge_base   = 12ULL + 4ULL * (u64)n;
    u64 atom_base   = edge_base + (u64)e;
    u64 branch_base = atom_base + (u64)k * (u64)(width + 1);
    u64 trace_base  = branch_base + 4ULL * (u64)c;
    u64 expect_len  = trace_base + 4ULL * (u64)t;
    if (len != expect_len) return ERR_LENGTH;

    i32 edge_cursor = 0;
    i32 atom_cursor = 0;
    i32 bool_cursor = 0;
    for (i32 i = 0; i < n; i++) {
        u64 off = 12ULL + 4ULL * (u64)i;
        i32 kind    = input[off + 0];
        i32 a       = input[off + 1];
        i32 nlen    = input[off + 2];
        i32 padding = input[off + 3];
        if (padding != 0) return ERR_PADDING;

        if (kind == 3 || kind == 4) {
            if (a != edge_cursor || nlen < 0 || a + nlen > e) return ERR_EDGE_INTERVAL;
            for (i32 j = 0; j < nlen; j++) {
                i32 id = input[edge_base + (u64)(a + j)];
                if (id < 0 || id >= i) return ERR_FORWARD_EDGE;
            }
            edge_cursor += nlen;
        } else {
            if (nlen != 0) return ERR_LEAF_PADDING;
            if (kind == 0) {
                if (a != 0 && a != 1) return ERR_LITERAL;
            } else if (kind == 1) {
                if (a < 0 || a >= b || a > bool_cursor) return ERR_BOOL_ID;
                if (a == bool_cursor) bool_cursor++;
            } else if (kind == 2) {
                if (a != atom_cursor || a >= k) return ERR_ATOM_ID;
                atom_cursor++;
                u64 base = atom_base + (u64)a * (u64)(width + 1);
                for (i32 j = 0; j < width + 1; j++) {
                    i32 val = input[base + (u64)j];
                    if (val < -2147483647) return ERR_COEFF_RANGE;
                }
            } else if (kind == 5) {
                if (a < 0 || a >= i) return ERR_NEGATION_ID;
            } else {
                return ERR_NODE_KIND;
            }
        }
    }
    if (edge_cursor != e || atom_cursor != k || bool_cursor != b) return ERR_UNCONSUMED_NODE;

    i32 step_cursor = 0;
    for (i32 i = 0; i < c; i++) {
        u64 boff = branch_base + 4ULL * (u64)i;
        i32 start         = input[boff + 0];
        i32 count         = input[boff + 1];
        i32 contradiction = input[boff + 2];
        i32 pad           = input[boff + 3];
        if (start != step_cursor || count < 0 || start + count > t ||
            contradiction < 0 || contradiction >= 65536 || pad != 0) {
            return ERR_BRANCH_DESC;
        }
        for (i32 j = 0; j < count; j++) {
            u64 toff = trace_base + 4ULL * (u64)(start + j);
            i32 tkind = input[toff + 0];
            i32 q     = input[toff + 2];
            i32 pivot = input[toff + 3];
            if (tkind == 0 && q == 0 && pivot == 0) {
                /* ok: ["d", p] */
            } else if (tkind == 1) {
                /* ok: ["e", p, q, pivot] */
            } else {
                return ERR_TRACE_ENC;
            }
        }
        step_cursor += count;
    }
    if (step_cursor != t) return ERR_UNCONSUMED_TRACE;

    if (out) {
        out->width = width;
        out->n = n;
        out->e = e;
        out->b = b;
        out->k = k;
        out->c = c;
        out->t = t;
        out->max_rows = max_rows;
        out->budget = budget;
    }
    return ERR_OK;
}

typedef struct {
    u64 count;
    u64 last_status;
    u64 total_payload;
} RespSummary;

static int parse_formula_responses(const u8 *buf, u64 len, RespSummary *out) {
    u64 at = 0;
    u64 count = 0;
    u64 last_status = 0;
    u64 total_payload = 0;
    while (at < len) {
        if (len - at < 16) return ERR_TRUNC_RESP_HDR;
        u64 status = read_u64_le(buf + at);
        u64 plen   = read_u64_le(buf + at + 8);
        at += 16;
        if (plen > len - at) return ERR_TRUNC_RESP_PAYLOAD;
        at += plen;
        count++;
        last_status = status;
        total_payload += plen;
    }
    if (out) {
        out->count = count;
        out->last_status = last_status;
        out->total_payload = total_payload;
    }
    return ERR_OK;
}

/* Static I/O buffer (no malloc, no libc) */
#define MAX_IO_BYTES (1024 * 1024)
static u8 g_io_buf[MAX_IO_BYTES];
static i32 g_frame_buf[MAX_IO_BYTES / 4];

static i64 read_file_all(const char *path, u8 *buf, u64 cap) {
    i64 fd = sys4(SYS_OPENAT, AT_FDCWD, (i64)path, O_RDONLY, 0);
    if (fd < 0) return -1;
    u64 off = 0;
    for (;;) {
        if (off == cap) {
            sys1(SYS_CLOSE, fd);
            return -1;
        }
        i64 r = sys3(SYS_READ, fd, (i64)(buf + off), (i64)(cap - off));
        if (r < 0) {
            sys1(SYS_CLOSE, fd);
            return -1;
        }
        if (r == 0) break;
        off += (u64)r;
    }
    sys1(SYS_CLOSE, fd);
    return (i64)off;
}

static int run_selftest(void) {
    /* Valid minimal frame: 1 bool literal, 0 edges, 0 atoms, 0 bools, 1 branch with 1 d-step */
    static const i32 ok_frame[] = {
        1, 2, 1, 0, 0, 0, 0, 1, 1, 4, 100, 0,
        0, 1, 0, 0,
        0, 1, 7, 0,
        0, 0, 0, 0
    };
    FrameSummary fs;
    if (decode_formula_frame(ok_frame, sizeof(ok_frame) / 4, &fs) != ERR_OK) return 1;

    /* Negative: INT32_MIN atom coefficient rejected */
    static const i32 bad_coeff[] = {
        1, 1, 1, 0, 0, 0, 1, 0, 0, 2, 10, 0,
        2, 0, 0, 0,
        -2147483647 - 1, 0
    };
    if (decode_formula_frame(bad_coeff, sizeof(bad_coeff) / 4, &fs) != ERR_COEFF_RANGE) return 2;

    /* Negative: short frame rejected */
    static const i32 short_f[] = { 1, 2, 3 };
    if (decode_formula_frame(short_f, 3, &fs) != ERR_SHORT_FRAME) return 3;

    /* Valid response stream: 2 frames */
    u8 resp[35];
    for (u64 i = 0; i < sizeof(resp); i++) resp[i] = 0;
    resp[0] = 0; resp[8] = 2; resp[16] = 'o'; resp[17] = 'k';
    resp[18] = 1; resp[26] = 1; resp[34] = '!';
    RespSummary rs;
    if (parse_formula_responses(resp, sizeof(resp), &rs) != ERR_OK) return 4;
    if (rs.count != 2 || rs.last_status != 1 || rs.total_payload != 3) return 5;

    /* Negative: truncated response payload rejected */
    if (parse_formula_responses(resp, sizeof(resp) - 1, &rs) != ERR_TRUNC_RESP_PAYLOAD) return 6;

    print_str(1, "{\"ok\":true,\"selftest\":\"5/5\",\"codec\":\"formula_wire_v1\"}\n");
    return 0;
}

static int main_entry(int argc, char **argv) {
    if (argc < 2) {
        print_str(2, "{\"ok\":false,\"error\":\"usage\"}\n");
        return 2;
    }
    if (str_eq(argv[1], "--selftest") && argc == 2) {
        return run_selftest();
    }
    if (str_eq(argv[1], "--validate-frame") && argc == 3) {
        i64 nbytes = read_file_all(argv[2], g_io_buf, MAX_IO_BYTES);
        if (nbytes < 0) {
            print_str(1, "{\"ok\":false,\"error\":\"io error\"}\n");
            return 1;
        }
        if (((u64)nbytes & 3ULL) != 0) {
            print_str(1, "{\"ok\":false,\"error\":\"frame alignment\"}\n");
            return 1;
        }
        u64 words = (u64)nbytes / 4ULL;
        for (u64 i = 0; i < words; i++) {
            g_frame_buf[i] = read_i32_le(g_io_buf + 4ULL * i);
        }
        FrameSummary fs;
        int rc = decode_formula_frame(g_frame_buf, words, &fs);
        if (rc != ERR_OK) {
            print_str(1, "{\"ok\":false,\"error\":\"");
            print_str(1, err_name(rc));
            print_str(1, "\"}\n");
            return 1;
        }
        print_str(1, "{\"ok\":true,\"n\":");
        print_u64(1, (u64)fs.n);
        print_str(1, ",\"e\":");
        print_u64(1, (u64)fs.e);
        print_str(1, ",\"b\":");
        print_u64(1, (u64)fs.b);
        print_str(1, ",\"k\":");
        print_u64(1, (u64)fs.k);
        print_str(1, ",\"c\":");
        print_u64(1, (u64)fs.c);
        print_str(1, ",\"t\":");
        print_u64(1, (u64)fs.t);
        print_str(1, "}\n");
        return 0;
    }
    if (str_eq(argv[1], "--parse-resp") && argc == 3) {
        i64 nbytes = read_file_all(argv[2], g_io_buf, MAX_IO_BYTES);
        if (nbytes < 0) {
            print_str(1, "{\"ok\":false,\"error\":\"io error\"}\n");
            return 1;
        }
        RespSummary rs;
        int rc = parse_formula_responses(g_io_buf, (u64)nbytes, &rs);
        if (rc != ERR_OK) {
            print_str(1, "{\"ok\":false,\"error\":\"");
            print_str(1, err_name(rc));
            print_str(1, "\"}\n");
            return 1;
        }
        print_str(1, "{\"ok\":true,\"count\":");
        print_u64(1, rs.count);
        print_str(1, ",\"last_status\":");
        print_u64(1, rs.last_status);
        print_str(1, ",\"total_payload\":");
        print_u64(1, rs.total_payload);
        print_str(1, "}\n");
        return 0;
    }
    print_str(2, "{\"ok\":false,\"error\":\"unknown flag\"}\n");
    return 2;
}

/* Raw entry point: extracts argc/argv directly from initial Linux stack */
void _start_c(i64 *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    exit_code(main_entry(argc, argv));
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call _start_c\n"
);
