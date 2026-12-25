#include <stdint.h>
#include <stddef.h>

#define SYS_read          0
#define SYS_write         1
#define SYS_close         3
#define SYS_clock_gettime 228
#define SYS_openat        257

#define AT_FDCWD        (-100)
#define O_RDONLY        0
#define O_NOFOLLOW      0400000
#define CLOCK_MONOTONIC 1

#define FILE_BUF_CAP 65536
#define PATH_CAP     1024

struct gs_timespec {
    int64_t tv_sec;
    int64_t tv_nsec;
};

static uint8_t g_buf[FILE_BUF_CAP];
static char g_path[PATH_CAP];

static long sc2(long n, long a1, long a2) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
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

static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }

static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}

static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static void put_u64(uint64_t v) {
    char tmp[32], out[32];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { tmp[i++] = (char)('0' + (v % 10ULL)); v /= 10ULL; }
    for (int j = 0; j < i; j++) out[j] = tmp[i - 1 - j];
    sc3(SYS_write, 1, (long)out, (long)i);
}

static void put_hex64(uint64_t v) {
    static const char hx[] = "0123456789abcdef";
    char out[16];
    for (int i = 15; i >= 0; i--) { out[i] = hx[v & 0xFULL]; v >>= 4; }
    sc3(SYS_write, 1, (long)out, 16);
}

static int parse_i64(const char *s, int64_t *out) {
    int neg = 0, i = 0;
    if (!s || !s[0]) return 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    uint64_t v = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t nv = v * 10ULL + (uint64_t)(s[i] - '0');
        if (nv < v || nv > 9223372036854775807ULL) return 0;
        v = nv;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static uint64_t fnv1a_64(const uint8_t *data, size_t n) {
    uint64_t h = 14695981039346656037ULL;
    for (size_t i = 0; i < n; i++) {
        h ^= (uint64_t)data[i];
        h *= 1099511628211ULL;
    }
    return h;
}

static int has_dotdot(const char *p) {
    if (!p || !p[0]) return 1;
    size_t n = st_len(p);
    for (size_t i = 0; i < n; i++) {
        if (p[i] == '.' && i + 1 < n && p[i + 1] == '.') {
            int l = (i == 0 || p[i - 1] == '/');
            int r = (i + 2 == n || p[i + 2] == '/');
            if (l && r) return 1;
        }
    }
    return 0;
}

static int join_path(char *dst, size_t cap, const char *a, const char *b) {
    size_t la = st_len(a), lb = st_len(b);
    if (la + lb + 2 >= cap) return 0;
    for (size_t i = 0; i < la; i++) dst[i] = a[i];
    size_t pos = la;
    if (pos > 0 && dst[pos - 1] != '/') dst[pos++] = '/';
    for (size_t i = 0; i < lb; i++) dst[pos++] = b[i];
    dst[pos] = 0;
    return 1;
}

static long read_file_nofollow(const char *path, uint8_t *buf, size_t cap) {
    if (has_dotdot(path)) return -22;
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return fd;
    size_t total = 0;
    for (;;) {
        if (total + 1 >= cap) { sc3(SYS_close, fd, 0, 0); return -75; }
        long r = sc3(SYS_read, fd, (long)(buf + total), (long)(cap - 1 - total));
        if (r < 0) { sc3(SYS_close, fd, 0, 0); return r; }
        if (r == 0) break;
        total += (size_t)r;
    }
    buf[total] = 0;
    sc3(SYS_close, fd, 0, 0);
    return (long)total;
}

static int validate_json_root(const uint8_t *buf, size_t len) {
    size_t i = 0;
    while (i < len && (buf[i] == ' ' || buf[i] == '\t' || buf[i] == '\n' || buf[i] == '\r')) i++;
    if (i >= len || (buf[i] != '{' && buf[i] != '[')) return 0;
    int depth = 0, in_str = 0, esc = 0, stack[64], sp = 0;
    for (; i < len; i++) {
        uint8_t c = buf[i];
        if (in_str) {
            if (esc) { esc = 0; continue; }
            if (c == '\\') { esc = 1; continue; }
            if (c == '"') in_str = 0;
            continue;
        }
        if (c == '"') in_str = 1;
        else if (c == '{') { if (sp >= 64) return 0; stack[sp++] = 1; depth++; }
        else if (c == '[') { if (sp >= 64) return 0; stack[sp++] = 2; depth++; }
        else if (c == '}') {
            if (sp == 0 || stack[--sp] != 1) return 0;
            depth--;
            if (depth == 0) {
                i++;
                while (i < len && (buf[i] == ' ' || buf[i] == '\t' || buf[i] == '\n' || buf[i] == '\r')) i++;
                return i == len;
            }
        } else if (c == ']') {
            if (sp == 0 || stack[--sp] != 2) return 0;
            depth--;
            if (depth == 0) {
                i++;
                while (i < len && (buf[i] == ' ' || buf[i] == '\t' || buf[i] == '\n' || buf[i] == '\r')) i++;
                return i == len;
            }
        }
    }
    return 0;
}

static int validate_json_object(const uint8_t *buf, size_t len) {
    size_t i = 0;
    while (i < len && (buf[i] == ' ' || buf[i] == '\t' || buf[i] == '\n' || buf[i] == '\r')) i++;
    if (i >= len || buf[i] != '{') return 0;
    int depth = 0, in_str = 0, esc = 0, stack[64], sp = 0;
    for (; i < len; i++) {
        uint8_t c = buf[i];
        if (in_str) {
            if (esc) { esc = 0; continue; }
            if (c == '\\') { esc = 1; continue; }
            if (c == '"') in_str = 0;
            continue;
        }
        if (c == '"') in_str = 1;
        else if (c == '{') { if (sp >= 64) return 0; stack[sp++] = 1; depth++; }
        else if (c == '[') { if (sp >= 64) return 0; stack[sp++] = 2; depth++; }
        else if (c == '}') {
            if (sp == 0 || stack[--sp] != 1) return 0;
            depth--;
            if (depth == 0) {
                i++;
                while (i < len && (buf[i] == ' ' || buf[i] == '\t' || buf[i] == '\n' || buf[i] == '\r')) i++;
                return i == len;
            }
        } else if (c == ']') {
            if (sp == 0 || stack[--sp] != 2) return 0;
            depth--;
        }
    }
    return 0;
}

/* Exact behavioral mirror of examples/wallet/ledger.ts debit() */
static int wallet_debit(int64_t balance, int64_t amount, int64_t *out) {
    if (amount < 0 || amount > balance) return 0;
    *out = balance - amount;
    return 1;
}

static int cmd_list(void) {
    put_s("gs_examples_runner routes=7 zero_libc=true o_nofollow=0400000\n");
    put_s("1:wallet-observe:4 oracle scenarios matching examples/wallet/observe.mjs\n");
    put_s("2:contract-debit <bal> <amt>:wallet.debit matching examples/contracts/observe.mjs\n");
    put_s("3:contract-preview <bal> <amt>:wallet.preview string projection\n");
    put_s("4:verify-manifests [examples_dir]:validate 5 gs-code.json + oracle + contract JSON\n");
    put_s("5:verify-file <path>:O_NOFOLLOW JSON validation + fnv1a64\n");
    put_s("6:bench [iters]:monotonic-clock pure-GS wallet+fnv1a64 micro-benchmark\n");
    put_s("7:verify-all-examples [examples_dir]:validate all 22 JSON + 10 subdir entries\n");
    return 0;
}

static int cmd_wallet_observe(void) {
    int64_t r1 = 0, r2 = 0, r3 = 0, r4 = 0;
    int ok1 = wallet_debit(100, 30, &r1);
    int ok2 = wallet_debit(100, 101, &r2);
    int ok3 = wallet_debit(100, -1, &r3);
    int ok4 = wallet_debit(100, 30, &r4);
    if (!ok1 || r1 != 70 || ok2 || ok3 || !ok4 || r4 != 70) {
        put_e("WALLET_OBSERVE_FAIL\n");
        return 1;
    }
    put_s("{\"schema\":\"gs-code/observations-v1\",\"scenarios\":[");
    put_s("{\"id\":\"debit-positive\",\"outcome\":{\"kind\":\"return\",\"value\":"); put_u64((uint64_t)r1); put_s("}},");
    put_s("{\"id\":\"reject-overdraw\",\"outcome\":{\"kind\":\"throw\",\"name\":\"Error\",\"message\":\"invalid debit\"}},");
    put_s("{\"id\":\"reject-negative-amount\",\"outcome\":{\"kind\":\"throw\",\"name\":\"Error\",\"message\":\"invalid debit\"}},");
    put_s("{\"id\":\"preview-reflects-transfer\",\"outcome\":{\"kind\":\"return\",\"value\":\""); put_u64((uint64_t)r4); put_s("\"}}");
    put_s("]}\n");
    return 0;
}

static int cmd_contract(int is_preview, const char *sbal, const char *samt) {
    int64_t bal = 0, amt = 0, res = 0;
    if (!parse_i64(sbal, &bal) || !parse_i64(samt, &amt)) {
        put_e("ERR_INVALID_INT\n");
        return 3;
    }
    if (!wallet_debit(bal, amt, &res)) {
        put_s("{\"kind\":\"throw\",\"name\":\"InvalidDebit\",\"message\":\"invalid debit\"}\n");
        return 0;
    }
    if (is_preview) {
        put_s("{\"kind\":\"return\",\"value\":\""); put_u64((uint64_t)res); put_s("\"}\n");
    } else {
        put_s("{\"kind\":\"return\",\"value\":"); put_u64((uint64_t)res); put_s("}\n");
    }
    return 0;
}

static int cmd_verify_manifests(const char *examples_dir) {
    static const char *const rels[] = {
        "http-wallet/gs-code.json",
        "http-wallet/backend/gs-code.json",
        "http-wallet/frontend/gs-code.json",
        "python-wallet/gs-code.json",
        "wallet/gs-code.json",
        "wallet/oracle.json",
        "contracts/wallet.json",
    };
    uint64_t combo = 14695981039346656037ULL;
    uint64_t total_bytes = 0;
    for (int i = 0; i < 7; i++) {
        if (!join_path(g_path, PATH_CAP, examples_dir, rels[i])) { put_e("ERR_PATH\n"); return 3; }
        long sz = read_file_nofollow(g_path, g_buf, FILE_BUF_CAP);
        if (sz < 0) { put_e("ERR_OPEN_MANIFEST\n"); return 3; }
        if (!validate_json_object(g_buf, (size_t)sz)) { put_e("ERR_INVALID_JSON\n"); return 3; }
        total_bytes += (uint64_t)sz;
        combo ^= fnv1a_64(g_buf, (size_t)sz);
        combo *= 1099511628211ULL;
    }
    put_s("EXAMPLES_MANIFESTS_OK count=7 bytes="); put_u64(total_bytes);
    put_s(" fnv1a64="); put_hex64(combo);
    put_s(" o_nofollow=true\n");
    return 0;
}

static int cmd_verify_all_examples(const char *examples_dir) {
    static const char *const json_rels[] = {
        "cap-io-service/manifest.json",
        "contracts/wallet.json",
        "http-wallet/backend/gs-code.json",
        "http-wallet/frontend/gs-code.json",
        "http-wallet/frontend/tsconfig.json",
        "http-wallet/gs-code.json",
        "native-affine-app.initial.json",
        "native-curve-app.initial.json",
        "native-firmware-invocations.json",
        "native-keyed-app.initial.json",
        "native-ledger-app.initial.json",
        "native-ledger-state.json",
        "native-material-app.initial.json",
        "native-path-app.initial.json",
        "native-tensor-input.json",
        "native-vector-app.initial.json",
        "python-wallet/contract-bindings.json",
        "python-wallet/gs-code.json",
        "wallet/contract-bindings.json",
        "wallet/gs-code.json",
        "wallet/oracle.json",
        "wallet/tsconfig.json",
    };
    static const char *const subdir_entries[] = {
        "cap-io-service/cap_io_bpf_standalone.c",
        "contracts/observe.mjs",
        "http-wallet/frontend/api.ts",
        "http-wallet/frontend/view.ts",
        "native-image/avatar.gs",
        "native-json/sum.gs",
        "python-wallet/ledger.py",
        "std-service-pilot/main.gs",
        "universal-std-hello/main.gs",
        "wallet/ledger.ts",
        "wallet/transfer.ts",
        "wallet/view.ts",
        "zero-copy-frame-abi/frame_abi_example.gs",
    };
    uint64_t combo = 14695981039346656037ULL;
    uint64_t total_bytes = 0;
    int json_ok = 0;
    for (size_t i = 0; i < sizeof(json_rels) / sizeof(json_rels[0]); i++) {
        if (!join_path(g_path, PATH_CAP, examples_dir, json_rels[i])) { put_e("ERR_PATH\n"); return 3; }
        long sz = read_file_nofollow(g_path, g_buf, FILE_BUF_CAP);
        if (sz < 0) { put_e("ERR_OPEN_JSON "); put_e(json_rels[i]); put_e("\n"); return 3; }
        if (!validate_json_root(g_buf, (size_t)sz)) { put_e("ERR_INVALID_JSON "); put_e(json_rels[i]); put_e("\n"); return 3; }
        total_bytes += (uint64_t)sz;
        combo ^= fnv1a_64(g_buf, (size_t)sz);
        combo *= 1099511628211ULL;
        json_ok++;
    }
    int entries_ok = 0;
    for (size_t i = 0; i < sizeof(subdir_entries) / sizeof(subdir_entries[0]); i++) {
        if (!join_path(g_path, PATH_CAP, examples_dir, subdir_entries[i])) { put_e("ERR_PATH\n"); return 3; }
        long fd = sc4(SYS_openat, AT_FDCWD, (long)g_path, O_RDONLY | O_NOFOLLOW, 0);
        if (fd < 0) { put_e("ERR_OPEN_ENTRY "); put_e(subdir_entries[i]); put_e("\n"); return 3; }
        sc3(SYS_close, fd, 0, 0);
        entries_ok++;
    }
    put_s("EXAMPLES_ALL_OK json="); put_u64((uint64_t)json_ok);
    put_s(" entries="); put_u64((uint64_t)entries_ok);
    put_s(" bytes="); put_u64(total_bytes);
    put_s(" fnv1a64="); put_hex64(combo);
    put_s(" o_nofollow=true\n");
    return 0;
}

static int cmd_verify_file(const char *path) {
    long sz = read_file_nofollow(path, g_buf, FILE_BUF_CAP);
    if (sz < 0) { put_e("ERR_OPEN_FILE\n"); return 3; }
    if (!validate_json_object(g_buf, (size_t)sz)) { put_e("ERR_INVALID_JSON\n"); return 3; }
    uint64_t h = fnv1a_64(g_buf, (size_t)sz);
    put_s("FILE_JSON_OK bytes="); put_u64((uint64_t)sz);
    put_s(" fnv1a64="); put_hex64(h);
    put_s(" o_nofollow=true\n");
    return 0;
}

static int cmd_bench(const char *siters) {
    int64_t iters = 100000;
    if (siters && (!parse_i64(siters, &iters) || iters <= 0 || iters > 10000000)) {
        put_e("ERR_BENCH_ITERS\n");
        return 3;
    }
    struct gs_timespec t0 = {0,0}, t1 = {0,0};
    sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (long)&t0);
    uint64_t acc = 14695981039346656037ULL;
    for (int64_t i = 0; i < iters; i++) {
        int64_t res = 0;
        int ok = wallet_debit(1000, (i & 127), &res);
        acc ^= (uint64_t)(ok ? res : -1);
        acc *= 1099511628211ULL;
    }
    sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (long)&t1);
    int64_t ns = (t1.tv_sec - t0.tv_sec) * 1000000000LL + (t1.tv_nsec - t0.tv_nsec);
    if (ns < 0) ns = 0;
    put_s("BENCH_OK iters="); put_u64((uint64_t)iters);
    put_s(" ns="); put_u64((uint64_t)ns);
    put_s(" checksum="); put_hex64(acc);
    put_s("\n");
    return 0;
}

static int cmd_selftest(void) {
    int64_t r = 0;
    if (!wallet_debit(100, 30, &r) || r != 70) return 1;
    if (wallet_debit(100, 101, &r)) return 1;
    if (wallet_debit(100, -1, &r)) return 1;
    const char *ok_j = "{\"x\":[1,2],\"y\":\"z\"}";
    const char *bad_j = "{\"x\":[1,2}";
    if (!validate_json_object((const uint8_t *)ok_j, st_len(ok_j))) return 1;
    if (validate_json_object((const uint8_t *)bad_j, st_len(bad_j))) return 1;
    const char *ok_arr = "[{\"a\":1},2,3]";
    const char *bad_arr = "[1,2}";
    if (!validate_json_root((const uint8_t *)ok_arr, st_len(ok_arr))) return 1;
    if (validate_json_root((const uint8_t *)bad_arr, st_len(bad_arr))) return 1;
    if (!has_dotdot("../secret") || has_dotdot("examples/wallet/gs-code.json")) return 1;
    put_s("GS_EXAMPLES_RUNNER_SELFTEST_PASS\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --list | --selftest | wallet-observe | contract-debit <bal> <amt> | contract-preview <bal> <amt> | verify-manifests [dir] | verify-all-examples [dir] | verify-file <path> | bench [iters]\n");
        return 2;
    }
    const char *cmd = argv[1];
    if (st_eq(cmd, "--list") || st_eq(cmd, "help") || st_eq(cmd, "--help")) return cmd_list();
    if (st_eq(cmd, "--selftest")) return cmd_selftest();
    if (st_eq(cmd, "wallet-observe")) return cmd_wallet_observe();
    if (st_eq(cmd, "contract-debit")) {
        if (argc != 4) { put_e("ERR_ARGS\n"); return 2; }
        return cmd_contract(0, argv[2], argv[3]);
    }
    if (st_eq(cmd, "contract-preview")) {
        if (argc != 4) { put_e("ERR_ARGS\n"); return 2; }
        return cmd_contract(1, argv[2], argv[3]);
    }
    if (st_eq(cmd, "verify-manifests")) return cmd_verify_manifests(argc >= 3 ? argv[2] : "examples");
    if (st_eq(cmd, "verify-all-examples")) return cmd_verify_all_examples(argc >= 3 ? argv[2] : "examples");
    if (st_eq(cmd, "verify-file")) {
        if (argc != 3) { put_e("ERR_ARGS\n"); return 2; }
        return cmd_verify_file(argv[2]);
    }
    if (st_eq(cmd, "bench")) return cmd_bench(argc >= 3 ? argv[2] : 0);
    put_e("ERR_UNKNOWN_CMD\n");
    return 3;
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
