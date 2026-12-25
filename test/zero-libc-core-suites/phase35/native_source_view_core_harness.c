#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN      4096U
#define MAX_SCOPES  4U
#define MAX_SYMS    8U

/* Command opcodes: 40 bytes each (cmd, a0, a1, a2, a3) LE u64 */
#define CMD_RESET         1U
#define CMD_LOCALE_PICK   2U /* a0=manual, a1=preferred, a2=system -> o0=chosen */
#define CMD_IDENT_CLASS   3U /* a0=codepoint, a1=is_start(0|1) -> o0=class(1=start,2=cont) */
#define CMD_ALLOC_ID      4U /* a0=base_hash, a1=occupied_mask_bit -> o0=final_hash, o1=suffix_count */
#define CMD_BIND_ALIAS    5U /* a0=scope(0..3), a1=sym_id(0..7), a2=alias_hash -> o0=scope, o1=alias_hash */
#define CMD_PROJECT_RT    6U /* a0=locale_id(0..7), a1=sem_hash -> o0=projected_tag, o1=roundtrip_sem_hash */
#define CMD_VALIDATE_SPAN 7U /* a0=in_start, a1=in_end, a2=out_start, a3=(out_end<<32)|len -> o0=ok */

/* Result codes */
#define RC_OK                    0U
#define RC_INVALID_IDENT         1U
#define RC_UNEXPECTED_CHAR       2U
#define RC_INVALID_TEXT_LITERAL  3U
#define RC_ALIAS_CONFLICT        4U
#define RC_AMBIGUOUS_ALIAS       5U
#define RC_BAD_SPAN              6U
#define RC_BAD_ARG               7U
#define RC_BAD_OP                8U

static uint8_t  g_in[MAX_IN];
static uint64_t g_alias_set[MAX_SCOPES][MAX_SYMS];
static uint64_t g_alias_val[MAX_SCOPES][MAX_SYMS];
static uint64_t g_occupied[MAX_SYMS];
static uint64_t g_occupied_cnt;

static void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static uint64_t read_all_stdin(void) {
    uint64_t total = 0;
    for (;;) {
        if (total >= MAX_IN) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, g_in + total, MAX_IN - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static uint64_t load_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return v;
}

static void store_u64_le(uint8_t *p, uint64_t v) {
    for (int i = 0; i < 8; i++) p[i] = (uint8_t)((v >> (8 * i)) & 0xffU);
}

static uint64_t mix64(uint64_t x) {
    x ^= (x >> 30);
    x *= 0xbf58476d1ce4e5b9ULL;
    x ^= (x >> 27);
    x *= 0x94d049bb133111ebULL;
    x ^= (x >> 31);
    return x;
}

static void state_reset(void) {
    g_occupied_cnt = 0;
    for (uint64_t s = 0; s < MAX_SCOPES; s++) {
        for (uint64_t i = 0; i < MAX_SYMS; i++) {
            g_alias_set[s][i] = 0;
            g_alias_val[s][i] = 0;
        }
    }
    for (uint64_t i = 0; i < MAX_SYMS; i++) g_occupied[i] = 0;
}

static void exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2, uint64_t a3,
                     uint64_t *rc, uint64_t *o0, uint64_t *o1) {
    *rc = RC_OK;
    *o0 = 0;
    *o1 = 0;

    switch (cmd) {
        case CMD_RESET:
            state_reset();
            return;

        case CMD_LOCALE_PICK:
            /* 0 = auto/unset */
            if (a0 != 0) *o0 = a0;
            else if (a1 != 0) *o0 = a1;
            else if (a2 != 0) *o0 = a2;
            else *o0 = 1; /* default "en" */
            return;

        case CMD_IDENT_CLASS: {
            uint64_t cp = a0;
            uint64_t is_start = a1;
            /* Reject bidi controls / overrides */
            if (cp == 0x202AU || cp == 0x202BU || cp == 0x202CU ||
                cp == 0x202DU || cp == 0x202EU ||
                (cp >= 0x2066U && cp <= 0x2069U)) {
                *rc = RC_UNEXPECTED_CHAR;
                return;
            }
            /* Reject lone surrogates */
            if (cp >= 0xD800U && cp <= 0xDFFFU) {
                *rc = RC_INVALID_TEXT_LITERAL;
                return;
            }
            /* Combining mark U+0300..U+036F */
            if (cp >= 0x0300U && cp <= 0x036FU) {
                if (is_start) { *rc = RC_INVALID_IDENT; return; }
                *o0 = 2;
                return;
            }
            /* Valid start scripts: ASCII alpha/_, Greek, Cyrillic, CJK, Deseret */
            int ok_start =
                (cp >= 'a' && cp <= 'z') || (cp >= 'A' && cp <= 'Z') || (cp == '_') ||
                (cp >= 0x0370U && cp <= 0x03FFU) ||
                (cp >= 0x0400U && cp <= 0x04FFU) ||
                (cp >= 0x4E00U && cp <= 0x9FFFU) ||
                (cp >= 0x10400U && cp <= 0x1044FU);
            if (ok_start) { *o0 = 1; return; }
            if (!is_start && cp >= '0' && cp <= '9') { *o0 = 2; return; }
            *rc = RC_INVALID_IDENT;
            return;
        }

        case CMD_ALLOC_ID: {
            uint64_t h = a0;
            uint64_t suffixes = 0;
            if (a1 != 0 && g_occupied_cnt < MAX_SYMS) {
                g_occupied[g_occupied_cnt++] = a1;
            }
            for (;;) {
                int hit = 0;
                for (uint64_t i = 0; i < g_occupied_cnt; i++) {
                    if (g_occupied[i] == h) { hit = 1; break; }
                }
                if (!hit) break;
                h = mix64(h ^ 0x5fULL); /* append '_' */
                suffixes++;
                if (suffixes > 16U) { *rc = RC_ALIAS_CONFLICT; return; }
            }
            if (g_occupied_cnt < MAX_SYMS) g_occupied[g_occupied_cnt++] = h;
            *o0 = h;
            *o1 = suffixes;
            return;
        }

        case CMD_BIND_ALIAS: {
            uint64_t scope = a0, sym_id = a1, alias_h = a2;
            if (scope >= MAX_SCOPES || sym_id >= MAX_SYMS) { *rc = RC_BAD_ARG; return; }
            /* Reject ambiguous alias: same alias already bound to a different symbol in same scope */
            for (uint64_t i = 0; i < MAX_SYMS; i++) {
                if (i != sym_id && g_alias_set[scope][i] && g_alias_val[scope][i] == alias_h) {
                    *rc = RC_AMBIGUOUS_ALIAS;
                    return;
                }
            }
            g_alias_set[scope][sym_id] = 1;
            g_alias_val[scope][sym_id] = alias_h;
            *o0 = scope;
            *o1 = alias_h;
            return;
        }

        case CMD_PROJECT_RT: {
            if (a0 >= 8U) { *rc = RC_BAD_ARG; return; }
            *o0 = mix64(a1 ^ (a0 + 1U)); /* locale-projected view tag */
            *o1 = a1;                    /* canonical semantic hash preserved */
            return;
        }

        case CMD_VALIDATE_SPAN: {
            uint64_t in_s = a0, in_e = a1, out_s = a2;
            uint64_t out_e = (a3 >> 32) & 0xffffffffULL;
            uint64_t max_len = a3 & 0xffffffffULL;
            if (in_s > in_e || out_s > out_e || in_e > max_len || out_e > max_len) {
                *rc = RC_BAD_SPAN;
                return;
            }
            *o0 = 1;
            return;
        }

        default:
            *rc = RC_BAD_OP;
            return;
    }
}

static int run_selftest(void) {
    uint64_t rc, o0, o1;
    state_reset();
    exec_cmd(CMD_LOCALE_PICK, 2, 3, 4, 0, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 2) return 1;
    exec_cmd(CMD_LOCALE_PICK, 0, 3, 4, 0, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 3) return 2;
    exec_cmd(CMD_IDENT_CLASS, 0x0301, 1, 0, 0, &rc, &o0, &o1);
    if (rc != RC_INVALID_IDENT) return 3;
    exec_cmd(CMD_IDENT_CLASS, 0x202E, 0, 0, 0, &rc, &o0, &o1);
    if (rc != RC_UNEXPECTED_CHAR) return 4;
    exec_cmd(CMD_IDENT_CLASS, 0xD800, 1, 0, 0, &rc, &o0, &o1);
    if (rc != RC_INVALID_TEXT_LITERAL) return 5;
    exec_cmd(CMD_IDENT_CLASS, 0x10400, 1, 0, 0, &rc, &o0, &o1);
    if (rc != RC_OK || o0 != 1) return 6;
    exec_cmd(CMD_BIND_ALIAS, 0, 0, 0x555, 0, &rc, &o0, &o1);
    if (rc != RC_OK) return 7;
    exec_cmd(CMD_BIND_ALIAS, 0, 1, 0x555, 0, &rc, &o0, &o1);
    if (rc != RC_AMBIGUOUS_ALIAS) return 8;
    exec_cmd(CMD_BIND_ALIAS, 1, 0, 0x555, 0, &rc, &o0, &o1);
    if (rc != RC_OK) return 9;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        int sr = run_selftest();
        if (sr != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            gs_sys_exit_group(sr);
        }
        print_fd(1, "SELFTEST_PASS source_view=9/9\n");
        return 0;
    }

    uint64_t n = read_all_stdin();
    if (n % 40U != 0U) {
        print_fd(2, "BAD_INPUT_LEN\n");
        gs_sys_exit_group(4);
    }

    state_reset();
    uint8_t out[40];
    for (uint64_t off = 0; off < n; off += 40U) {
        uint64_t cmd = load_u64_le(g_in + off);
        uint64_t a0  = load_u64_le(g_in + off + 8U);
        uint64_t a1  = load_u64_le(g_in + off + 16U);
        uint64_t a2  = load_u64_le(g_in + off + 24U);
        uint64_t a3  = load_u64_le(g_in + off + 32U);
        uint64_t rc, o0, o1;
        exec_cmd(cmd, a0, a1, a2, a3, &rc, &o0, &o1);
        store_u64_le(out,       rc);
        store_u64_le(out + 8U,  o0);
        store_u64_le(out + 16U, o1);
        store_u64_le(out + 24U, 0ULL);
        store_u64_le(out + 32U, 0ULL);
        gs_sys_write_all(1, out, 40U);
    }
    return 0;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov %rax, %rdi\n"
    "    call gs_sys_exit_group\n"
);
