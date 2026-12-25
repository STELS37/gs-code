#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN        4096
#define MAX_BINDINGS  32U
#define MAX_LOCALES   3U  /* 1=ru, 2=zh, 3=ar */
#define MAX_SCOPES    7U

/* Command opcodes: 32 bytes each (cmd, a0, a1, a2) LE u64 */
#define CMD_RESET         1
#define CMD_DEFINE        2  /* a0=id_hash, a1=orig_hash, a2=scope(1..7) */
#define CMD_SET_ALIAS     3  /* a0=id_hash, a1=alias_hash, a2=locale(1..3) */
#define CMD_PROJECT       4  /* a0=id_hash, a1=locale(1..3) -> out0=label, out1=scope */
#define CMD_CANONICALIZE  5  /* a0=expected_id, a1=obs_alias, a2=locale -> out0=orig_hash */
#define CMD_SEMHASH       6  /* -> out0=fnv1a64, out1=count */
#define CMD_FILTER_LOCALE 7  /* a0=locale(1..3) -> out0=aliased_count */

/* Result codes */
#define RC_OK                0
#define RC_OOB               1
#define RC_DUP_ID            2
#define RC_NOT_FOUND         3
#define RC_BAD_SCOPE         4
#define RC_BAD_LOCALE        5
#define RC_ALIAS_COLLISION   6
#define RC_BINDING_MISMATCH  7
#define RC_BAD_OP            8

typedef struct {
    uint64_t id_hash;
    uint64_t orig_hash;
    uint64_t alias[MAX_LOCALES];
    uint8_t  has_alias[MAX_LOCALES];
    uint32_t scope;
} Binding;

static uint8_t  g_in[MAX_IN];
static Binding  g_bindings[MAX_BINDINGS];
static uint32_t g_count = 0;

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

static uint64_t fnv64_mix(uint64_t h, uint64_t v) {
    for (int i = 0; i < 8; i++) {
        h ^= (v >> (8 * i)) & 0xffULL;
        h *= 1099511628211ULL;
    }
    return h;
}

static void reset_state(void) {
    g_count = 0;
    for (uint32_t i = 0; i < MAX_BINDINGS; i++) {
        g_bindings[i].id_hash = 0;
        g_bindings[i].orig_hash = 0;
        g_bindings[i].scope = 0;
        for (uint32_t l = 0; l < MAX_LOCALES; l++) {
            g_bindings[i].alias[l] = 0;
            g_bindings[i].has_alias[l] = 0;
        }
    }
}

static int32_t find_binding(uint64_t id_hash) {
    for (uint32_t i = 0; i < g_count; i++) {
        if (g_bindings[i].id_hash == id_hash) return (int32_t)i;
    }
    return -1;
}

static int exec_cmd(uint64_t cmd, uint64_t a0, uint64_t a1, uint64_t a2,
                    uint64_t *out0, uint64_t *out1, uint64_t *out2) {
    *out0 = 0;
    *out1 = 0;
    *out2 = 0;

    if (cmd == CMD_RESET) {
        reset_state();
        return RC_OK;
    }

    if (cmd == CMD_DEFINE) {
        if (a2 < 1ULL || a2 > (uint64_t)MAX_SCOPES) return RC_BAD_SCOPE;
        if (find_binding(a0) >= 0) return RC_DUP_ID;
        if (g_count >= MAX_BINDINGS) return RC_OOB;
        Binding *b = &g_bindings[g_count];
        b->id_hash = a0;
        b->orig_hash = a1;
        b->scope = (uint32_t)a2;
        for (uint32_t l = 0; l < MAX_LOCALES; l++) {
            b->alias[l] = 0;
            b->has_alias[l] = 0;
        }
        *out0 = (uint64_t)g_count;
        g_count++;
        return RC_OK;
    }

    if (cmd == CMD_SET_ALIAS) {
        if (a2 < 1ULL || a2 > (uint64_t)MAX_LOCALES) return RC_BAD_LOCALE;
        int32_t idx = find_binding(a0);
        if (idx < 0) return RC_NOT_FOUND;
        uint32_t loc = (uint32_t)(a2 - 1ULL);
        for (uint32_t i = 0; i < g_count; i++) {
            if ((int32_t)i != idx && g_bindings[i].has_alias[loc] && g_bindings[i].alias[loc] == a1) {
                return RC_ALIAS_COLLISION;
            }
        }
        g_bindings[idx].alias[loc] = a1;
        g_bindings[idx].has_alias[loc] = 1;
        *out0 = a1;
        return RC_OK;
    }

    if (cmd == CMD_PROJECT) {
        if (a1 < 1ULL || a1 > (uint64_t)MAX_LOCALES) return RC_BAD_LOCALE;
        int32_t idx = find_binding(a0);
        if (idx < 0) return RC_NOT_FOUND;
        uint32_t loc = (uint32_t)(a1 - 1ULL);
        *out0 = g_bindings[idx].has_alias[loc] ? g_bindings[idx].alias[loc] : g_bindings[idx].orig_hash;
        *out1 = (uint64_t)g_bindings[idx].scope;
        return RC_OK;
    }

    if (cmd == CMD_CANONICALIZE) {
        if (a2 < 1ULL || a2 > (uint64_t)MAX_LOCALES) return RC_BAD_LOCALE;
        int32_t idx = find_binding(a0);
        if (idx < 0) return RC_NOT_FOUND;
        uint32_t loc = (uint32_t)(a2 - 1ULL);
        uint64_t expected_label = g_bindings[idx].has_alias[loc] ? g_bindings[idx].alias[loc] : g_bindings[idx].orig_hash;
        if (a1 != expected_label) return RC_BINDING_MISMATCH;
        *out0 = g_bindings[idx].orig_hash;
        return RC_OK;
    }

    if (cmd == CMD_SEMHASH) {
        uint64_t h = 14695981039346656037ULL;
        for (uint32_t i = 0; i < g_count; i++) {
            h = fnv64_mix(h, g_bindings[i].id_hash);
            h = fnv64_mix(h, g_bindings[i].orig_hash);
            h = fnv64_mix(h, (uint64_t)g_bindings[i].scope);
        }
        *out0 = h;
        *out1 = (uint64_t)g_count;
        return RC_OK;
    }

    if (cmd == CMD_FILTER_LOCALE) {
        if (a0 < 1ULL || a0 > (uint64_t)MAX_LOCALES) return RC_BAD_LOCALE;
        uint32_t loc = (uint32_t)(a0 - 1ULL);
        uint32_t n = 0;
        for (uint32_t i = 0; i < g_count; i++) {
            if (g_bindings[i].has_alias[loc]) n++;
        }
        *out0 = (uint64_t)n;
        return RC_OK;
    }

    return RC_BAD_OP;
}

static int run_selftest(void) {
    uint64_t o0, o1, o2, h1, h2;
    reset_state();
    /* Homonymous field "value" (id=10, scope=1) and param "value" (id=20, scope=2) */
    if (exec_cmd(CMD_DEFINE, 10, 0x111, 1, &o0, &o1, &o2) != RC_OK) return 1;
    if (exec_cmd(CMD_DEFINE, 20, 0x111, 2, &o0, &o1, &o2) != RC_OK) return 2;
    if (exec_cmd(CMD_DEFINE, 10, 0x111, 1, &o0, &o1, &o2) != RC_DUP_ID) return 3;
    if (exec_cmd(CMD_SEMHASH, 0, 0, 0, &h1, &o1, &o2) != RC_OK) return 4;

    if (exec_cmd(CMD_SET_ALIAS, 10, 0xA1, 1, &o0, &o1, &o2) != RC_OK) return 5;
    if (exec_cmd(CMD_SET_ALIAS, 20, 0xA1, 1, &o0, &o1, &o2) != RC_ALIAS_COLLISION) return 6;
    if (exec_cmd(CMD_SET_ALIAS, 20, 0xA2, 1, &o0, &o1, &o2) != RC_OK) return 7;
    if (exec_cmd(CMD_SEMHASH, 0, 0, 0, &h2, &o1, &o2) != RC_OK || h1 != h2) return 8;

    if (exec_cmd(CMD_PROJECT, 10, 1, 0, &o0, &o1, &o2) != RC_OK || o0 != 0xA1) return 9;
    if (exec_cmd(CMD_CANONICALIZE, 20, 0xA2, 1, &o0, &o1, &o2) != RC_OK || o0 != 0x111) return 10;
    if (exec_cmd(CMD_CANONICALIZE, 20, 0xA1, 1, &o0, &o1, &o2) != RC_BINDING_MISMATCH) return 11;
    if (exec_cmd(CMD_FILTER_LOCALE, 1, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 2ULL) return 12;
    if (exec_cmd(CMD_FILTER_LOCALE, 2, 0, 0, &o0, &o1, &o2) != RC_OK || o0 != 0ULL) return 13;
    if (exec_cmd(99, 0, 0, 0, &o0, &o1, &o2) != RC_BAD_OP) return 14;
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--selftest")) {
        int rc = run_selftest();
        if (rc != 0) {
            print_fd(2, "SELFTEST_FAIL\n");
            return rc;
        }
        print_fd(1, "SELFTEST_PASS\n");
        return 0;
    }
    if (argc != 1) {
        return 4;
    }

    uint64_t n = read_all_stdin();
    if (n == 0 || (n % 32ULL) != 0) {
        return 3;
    }

    reset_state();
    uint8_t out_buf[32];
    for (uint64_t off = 0; off < n; off += 32ULL) {
        uint64_t cmd = load_u64_le(g_in + off);
        uint64_t a0  = load_u64_le(g_in + off + 8);
        uint64_t a1  = load_u64_le(g_in + off + 16);
        uint64_t a2  = load_u64_le(g_in + off + 24);
        uint64_t o0 = 0, o1 = 0, o2 = 0;
        int rc = exec_cmd(cmd, a0, a1, a2, &o0, &o1, &o2);
        store_u64_le(out_buf,      (uint64_t)(uint32_t)rc);
        store_u64_le(out_buf + 8,  o0);
        store_u64_le(out_buf + 16, o1);
        store_u64_le(out_buf + 24, o2);
        if (gs_sys_write_all(1, out_buf, 32) < 0) return 2;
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
