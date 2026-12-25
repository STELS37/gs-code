#include <stdint.h>

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Hard safety ceiling for stdin frame buffer (2 MiB). */
#define MAX_FRAME_BYTES (2u * 1024u * 1024u)
static uint8_t g_buf[MAX_FRAME_BYTES];

static void write_cstr(int fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static int64_t read_stdin_all(uint8_t *buf, uint64_t cap, uint64_t *out_len) {
    uint64_t total = 0;
    for (;;) {
        if (total >= cap) {
            uint8_t extra;
            int64_t n = gs_sys_read(0, &extra, 1u);
            if (n == -4) {
                continue;
            }
            if (n > 0) {
                return -2; /* oversized input */
            }
            break;
        }
        int64_t n = gs_sys_read(0, buf + total, cap - total);
        if (n == -4) {
            continue;
        }
        if (n < 0) {
            return -1;
        }
        if (n == 0) {
            break;
        }
        total += (uint64_t)n;
    }
    *out_len = total;
    return 0;
}

static int32_t load_i32_le(const uint8_t *p) {
    uint32_t u = ((uint32_t)p[0]) |
                 ((uint32_t)p[1] << 8) |
                 ((uint32_t)p[2] << 16) |
                 ((uint32_t)p[3] << 24);
    return (int32_t)u;
}

static uint64_t load_u64_le(const uint8_t *p) {
    return ((uint64_t)p[0]) |
           ((uint64_t)p[1] << 8) |
           ((uint64_t)p[2] << 16) |
           ((uint64_t)p[3] << 24) |
           ((uint64_t)p[4] << 32) |
           ((uint64_t)p[5] << 40) |
           ((uint64_t)p[6] << 48) |
           ((uint64_t)p[7] << 56);
}

static int bounded(int32_t v, int32_t lo, int32_t hi) {
    return (v >= lo && v <= hi);
}

static char *fmt_u64(char *p, uint64_t v) {
    char tmp[24];
    int i = 0;
    if (v == 0) {
        *p++ = '0';
        return p;
    }
    while (v > 0) {
        tmp[i++] = (char)('0' + (v % 10u));
        v /= 10u;
    }
    while (i > 0) {
        *p++ = tmp[--i];
    }
    return p;
}

static char *fmt_str(char *p, const char *s) {
    while (*s) {
        *p++ = *s++;
    }
    return p;
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) {
        return 0;
    }
    return gs_mem_eq(a, b, la);
}

/* Exit codes match distinct adversarial rejection classes from wire.mjs:
 *  0 = OK
 *  2 = bad args / oversized stdin
 * 10 = short frame (< 48 bytes or not multiple of 4)
 * 11 = header bounds / reserved / root / cell budget
 * 12 = exact frame length mismatch
 * 13 = node padding != 0
 * 14 = edge interval out of bounds or non-contiguous
 * 15 = forward edge (id < 0 || id >= i)
 * 16 = leaf padding (length != 0)
 * 17 = invalid bool literal (a != 0 && a != 1)
 * 18 = invalid boolean variable ID
 * 19 = invalid atom ID
 * 20 = coefficient out of [-2147483647, 2147483647]
 * 21 = invalid negation ID (a < 0 || a >= i)
 * 22 = unknown node kind
 * 23 = unconsumed node data (edgeCursor/atomCursor/boolCursor)
 * 24 = invalid branch descriptor
 * 25 = invalid trace encoding
 * 26 = unconsumed trace data
 * 30 = truncated response header
 * 31 = truncated response payload
 */
static int validate_formula_frame(const uint8_t *buf, uint64_t byte_len) {
    if (byte_len < 48u || (byte_len & 3u) != 0u) {
        write_cstr(2, "ERR:short_frame\n");
        return 10;
    }
    int64_t input_len = (int64_t)(byte_len >> 2);

    int32_t version  = load_i32_le(buf + 0);
    int32_t width    = load_i32_le(buf + 4);
    int32_t n        = load_i32_le(buf + 8);
    int32_t e        = load_i32_le(buf + 12);
    int32_t b        = load_i32_le(buf + 16);
    int32_t root     = load_i32_le(buf + 20);
    int32_t k        = load_i32_le(buf + 24);
    int32_t c        = load_i32_le(buf + 28);
    int32_t t        = load_i32_le(buf + 32);
    int32_t max_rows = load_i32_le(buf + 36);
    int32_t budget   = load_i32_le(buf + 40);
    int32_t reserved = load_i32_le(buf + 44);

    if (version != 1 || reserved != 0 ||
        !bounded(n, 1, 4096) || !bounded(width, 0, 1024) || !bounded(e, 0, 32768) ||
        !bounded(b, 0, n) || !bounded(k, 0, n) ||
        !bounded(c, 0, 65536) || !bounded(t, 0, 65536) ||
        !bounded(max_rows, 0, 65536) || !bounded(budget, 0, 2000000) ||
        root != n - 1 ||
        (int64_t)k * ((int64_t)width + 1) > 262144 ||
        (int64_t)max_rows * ((int64_t)width + 1) > 262144) {
        write_cstr(2, "ERR:header\n");
        return 11;
    }

    int64_t edge_base   = 12 + 4 * (int64_t)n;
    int64_t atom_base   = edge_base + (int64_t)e;
    int64_t branch_base = atom_base + (int64_t)k * ((int64_t)width + 1);
    int64_t trace_base  = branch_base + 4 * (int64_t)c;
    int64_t total_words = trace_base + 4 * (int64_t)t;

    if (input_len != total_words) {
        write_cstr(2, "ERR:length\n");
        return 12;
    }

    int32_t edge_cursor = 0;
    int32_t atom_cursor = 0;
    int32_t bool_cursor = 0;

    for (int32_t i = 0; i < n; i++) {
        int64_t off = (12 + 4 * (int64_t)i) * 4;
        int32_t kind = load_i32_le(buf + off + 0);
        int32_t a    = load_i32_le(buf + off + 4);
        int32_t len  = load_i32_le(buf + off + 8);
        int32_t pad  = load_i32_le(buf + off + 12);

        if (pad != 0) {
            write_cstr(2, "ERR:padding\n");
            return 13;
        }

        if (kind == 3 || kind == 4) {
            if (a != edge_cursor || len < 0 || a + len > e) {
                write_cstr(2, "ERR:edge_interval\n");
                return 14;
            }
            for (int32_t j = 0; j < len; j++) {
                int32_t id = load_i32_le(buf + (edge_base + a + j) * 4);
                if (id < 0 || id >= i) {
                    write_cstr(2, "ERR:forward_edge\n");
                    return 15;
                }
            }
            edge_cursor += len;
        } else {
            if (len != 0) {
                write_cstr(2, "ERR:leaf_padding\n");
                return 16;
            }
            if (kind == 0) {
                if (a != 0 && a != 1) {
                    write_cstr(2, "ERR:literal\n");
                    return 17;
                }
            } else if (kind == 1) {
                if (a < 0 || a >= b || a > bool_cursor) {
                    write_cstr(2, "ERR:boolean_id\n");
                    return 18;
                }
                if (a == bool_cursor) {
                    bool_cursor++;
                }
            } else if (kind == 2) {
                if (a != atom_cursor || a >= k) {
                    write_cstr(2, "ERR:atom_id\n");
                    return 19;
                }
                int64_t ab = (atom_base + (int64_t)a * ((int64_t)width + 1)) * 4;
                for (int32_t j = 0; j < width + 1; j++) {
                    int32_t coeff = load_i32_le(buf + ab + (int64_t)j * 4);
                    if (coeff < -2147483647 || coeff > 2147483647) {
                        write_cstr(2, "ERR:coefficient_range\n");
                        return 20;
                    }
                }
                atom_cursor++;
            } else if (kind == 5) {
                if (a < 0 || a >= i) {
                    write_cstr(2, "ERR:negation_id\n");
                    return 21;
                }
            } else {
                write_cstr(2, "ERR:node_kind\n");
                return 22;
            }
        }
    }

    if (edge_cursor != e || atom_cursor != k || bool_cursor != b) {
        write_cstr(2, "ERR:unconsumed_node_data\n");
        return 23;
    }

    int32_t step_cursor = 0;
    for (int32_t i = 0; i < c; i++) {
        int64_t bo = (branch_base + 4 * (int64_t)i) * 4;
        int32_t start  = load_i32_le(buf + bo + 0);
        int32_t count  = load_i32_le(buf + bo + 4);
        int32_t contra = load_i32_le(buf + bo + 8);
        int32_t pad    = load_i32_le(buf + bo + 12);

        if (start != step_cursor || count < 0 || start + count > t ||
            contra < 0 || contra >= 65536 || pad != 0) {
            write_cstr(2, "ERR:branch_descriptor\n");
            return 24;
        }
        for (int32_t j = 0; j < count; j++) {
            int64_t to = (trace_base + 4 * (int64_t)(start + j)) * 4;
            int32_t tk = load_i32_le(buf + to + 0);
            int32_t q  = load_i32_le(buf + to + 8);
            int32_t pv = load_i32_le(buf + to + 12);
            if (tk == 0 && q == 0 && pv == 0) {
                continue;
            } else if (tk == 1) {
                continue;
            } else {
                write_cstr(2, "ERR:trace_encoding\n");
                return 25;
            }
        }
        step_cursor += count;
    }

    if (step_cursor != t) {
        write_cstr(2, "ERR:unconsumed_trace_data\n");
        return 26;
    }

    char out[256];
    char *p = out;
    p = fmt_str(p, "{\"ok\":true,\"width\":");
    p = fmt_u64(p, (uint64_t)width);
    p = fmt_str(p, ",\"nodes\":");
    p = fmt_u64(p, (uint64_t)n);
    p = fmt_str(p, ",\"edges\":");
    p = fmt_u64(p, (uint64_t)e);
    p = fmt_str(p, ",\"bools\":");
    p = fmt_u64(p, (uint64_t)b);
    p = fmt_str(p, ",\"atoms\":");
    p = fmt_u64(p, (uint64_t)k);
    p = fmt_str(p, ",\"branches\":");
    p = fmt_u64(p, (uint64_t)c);
    p = fmt_str(p, ",\"steps\":");
    p = fmt_u64(p, (uint64_t)t);
    p = fmt_str(p, ",\"words\":");
    p = fmt_u64(p, (uint64_t)total_words);
    p = fmt_str(p, "}\n");
    (void)gs_sys_write_all(1, out, (uint64_t)(p - out));
    return 0;
}

static int validate_responses(const uint8_t *buf, uint64_t byte_len) {
    uint64_t at = 0;
    uint64_t count = 0;
    uint64_t payload_total = 0;
    while (at < byte_len) {
        if (byte_len - at < 16u) {
            write_cstr(2, "ERR:truncated_response_header\n");
            return 30;
        }
        uint64_t status = load_u64_le(buf + at);
        uint64_t length = load_u64_le(buf + at + 8u);
        (void)status;
        at += 16u;
        if (length > byte_len - at) {
            write_cstr(2, "ERR:truncated_response_payload\n");
            return 31;
        }
        at += length;
        payload_total += length;
        count++;
    }
    char out[128];
    char *p = out;
    p = fmt_str(p, "{\"ok\":true,\"responses\":");
    p = fmt_u64(p, count);
    p = fmt_str(p, ",\"payload_bytes\":");
    p = fmt_u64(p, payload_total);
    p = fmt_str(p, "}\n");
    (void)gs_sys_write_all(1, out, (uint64_t)(p - out));
    return 0;
}

int gs_main(int argc, char **argv) {
    int mode_responses = 0;
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        static const uint8_t bad_short[4] = { 0, 1, 2, 3 };
        static const uint8_t bad_hdr[16] = { 'X','X','X','X', 0,0,0,0, 0,0,0,0, 0,0,0,0 };
        if (validate_formula_frame(bad_short, sizeof(bad_short)) == 0) return 1;
        if (validate_formula_frame(bad_hdr, sizeof(bad_hdr)) == 0) return 1;
        if (validate_responses(bad_short, sizeof(bad_short)) == 0) return 1;
        write_cstr(1, "NATIVE_FORMULA_WIRE_SELFTEST=PASS neg=3/3\n");
        return 0;
    }
    if (argc == 1) {
        mode_responses = 0;
    } else if (argc == 2 && cstr_eq(argv[1], "--parse-responses")) {
        mode_responses = 1;
    } else {
        write_cstr(2, "ERR:usage\n");
        return 2;
    }

    uint64_t len = 0;
    if (read_stdin_all(g_buf, MAX_FRAME_BYTES, &len) != 0) {
        write_cstr(2, "ERR:stdin_limit\n");
        return 2;
    }

    if (mode_responses) {
        return validate_responses(g_buf, len);
    }
    return validate_formula_frame(g_buf, len);
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
