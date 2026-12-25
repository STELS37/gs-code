#include <stdint.h>

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t used;
} GsArena;

extern int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);
extern int64_t gs_json_validate_strict(const uint8_t *buf, uint64_t len, GsArena *scratch);

#define MAX_INPUT_BYTES (4u * 1024u * 1024u)
#define SCRATCH_BYTES   (256u * 1024u)

static uint8_t g_input[MAX_INPUT_BYTES];
static uint8_t g_scratch_mem[SCRATCH_BYTES];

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
                return -2;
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

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) {
        return 0;
    }
    return gs_mem_eq(a, b, la);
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

static const char *json_err_reason(int64_t code) {
    switch (code) {
        case -1: return "syntax_or_eof";
        case -2: return "duplicate_key";
        case -3: return "max_depth";
        case -4: return "bad_control_or_escape";
        case -5: return "trailing_garbage";
        case -6: return "arena_overflow";
        case -7: return "max_object_keys";
        default: return "unknown";
    }
}

static int emit_err(int64_t code, uint64_t line_no, uint64_t bytes, int is_ndjson) {
    char out[256];
    char *p = out;
    p = fmt_str(p, "{\"ok\":false,\"error_code\":-");
    p = fmt_u64(p, (uint64_t)(-code));
    p = fmt_str(p, ",\"reason\":\"");
    p = fmt_str(p, json_err_reason(code));
    p = fmt_str(p, "\"");
    if (is_ndjson) {
        p = fmt_str(p, ",\"line\":");
        p = fmt_u64(p, line_no);
    }
    p = fmt_str(p, ",\"bytes\":");
    p = fmt_u64(p, bytes);
    p = fmt_str(p, "}\n");
    (void)gs_sys_write_all(2, out, (uint64_t)(p - out));
    if (code < 0 && code >= -7) {
        return (int)(-code);
    }
    return 1;
}

static int is_ws(uint8_t c) {
    return (c == ' ' || c == '\t' || c == '\r' || c == '\n');
}

int gs_main(int argc, char **argv) {
    int ndjson = 0;
    if (argc == 1) {
        ndjson = 0;
    } else if (argc == 2 && cstr_eq(argv[1], "--ndjson")) {
        ndjson = 1;
    } else {
        const char *u = "ERR:usage\n";
        (void)gs_sys_write_all(2, u, gs_cstr_len(u));
        return 8;
    }

    uint64_t len = 0;
    if (read_stdin_all(g_input, MAX_INPUT_BYTES, &len) != 0) {
        const char *e = "ERR:stdin_limit\n";
        (void)gs_sys_write_all(2, e, gs_cstr_len(e));
        return 9;
    }

    GsArena scratch;
    scratch.base = g_scratch_mem;
    scratch.cap = SCRATCH_BYTES;
    scratch.used = 0;

    if (!ndjson) {
        int64_t rc = gs_json_validate_strict(g_input, len, &scratch);
        if (rc != 0) {
            return emit_err(rc, 1u, len, 0);
        }
        char out[128];
        char *p = out;
        p = fmt_str(p, "{\"ok\":true,\"bytes\":");
        p = fmt_u64(p, len);
        p = fmt_str(p, ",\"status\":0}\n");
        (void)gs_sys_write_all(1, out, (uint64_t)(p - out));
        return 0;
    }

    /* NDJSON streaming mode: validate each non-blank line strictly. */
    uint64_t pos = 0;
    uint64_t line_no = 0;
    uint64_t valid_lines = 0;
    while (pos < len) {
        uint64_t start = pos;
        while (pos < len && g_input[pos] != '\n') {
            pos++;
        }
        uint64_t end = pos;
        if (pos < len && g_input[pos] == '\n') {
            pos++;
        }
        line_no++;

        /* Skip blank/whitespace-only lines */
        uint64_t k = start;
        while (k < end && is_ws(g_input[k])) {
            k++;
        }
        if (k == end) {
            continue;
        }
        int64_t rc = gs_json_validate_strict(g_input + start, end - start, &scratch);
        if (rc != 0) {
            return emit_err(rc, line_no, len, 1);
        }
        valid_lines++;
    }

    if (valid_lines == 0) {
        return emit_err(-1, 1u, len, 1);
    }

    char out[128];
    char *p = out;
    p = fmt_str(p, "{\"ok\":true,\"lines\":");
    p = fmt_u64(p, valid_lines);
    p = fmt_str(p, ",\"bytes\":");
    p = fmt_u64(p, len);
    p = fmt_str(p, "}\n");
    (void)gs_sys_write_all(1, out, (uint64_t)(p - out));
    return 0;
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
