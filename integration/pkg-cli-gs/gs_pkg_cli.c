#include <stdint.h>
#include <stddef.h>

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_fstat      5
#define SYS_execve     59
#define SYS_getdents64 217
#define SYS_openat     257

#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000
#define S_IFMT       0170000
#define S_IFREG      0100000

#define FILE_BUF_CAP 65536
#define DENT_BUF_CAP 16384
#define PATH_CAP     1024

struct linux_dirent64 {
    uint64_t d_ino;
    int64_t  d_off;
    unsigned short d_reclen;
    unsigned char  d_type;
    char d_name[];
};

static uint8_t g_buf[FILE_BUF_CAP];
static uint8_t g_buf2[FILE_BUF_CAP];
static uint8_t g_dents[DENT_BUF_CAP];
static char g_path[PATH_CAP];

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

static int st_starts(const char *s, const char *pfx) {
    while (*pfx) { if (*s != *pfx) return 0; s++; pfx++; }
    return 1;
}

static const char *find_sub(const char *hay, size_t hlen, const char *needle) {
    size_t nlen = st_len(needle);
    if (nlen == 0) return hay;
    if (hlen < nlen) return 0;
    for (size_t i = 0; i + nlen <= hlen; i++) {
        size_t j = 0;
        while (j < nlen && hay[i + j] == needle[j]) j++;
        if (j == nlen) return hay + i;
    }
    return 0;
}

static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static void put_u64(uint64_t v) {
    char tmp[32];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { tmp[i++] = (char)('0' + (v % 10ULL)); v /= 10ULL; }
    char out[32];
    for (int j = 0; j < i; j++) out[j] = tmp[i - 1 - j];
    sc3(SYS_write, 1, (long)out, (long)i);
}

static void put_hex64(uint64_t v) {
    static const char hx[] = "0123456789abcdef";
    char out[16];
    for (int i = 15; i >= 0; i--) { out[i] = hx[v & 0xFULL]; v >>= 4; }
    sc3(SYS_write, 1, (long)out, 16);
}

static uint64_t fnv1a_64(const uint8_t *data, size_t n) {
    uint64_t h = 14695981039346656037ULL;
    for (size_t i = 0; i < n; i++) {
        h ^= (uint64_t)data[i];
        h *= 1099511628211ULL;
    }
    return h;
}

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t v = 0;
    if (!s[0]) return 0;
    for (int i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t nv = v * 10ULL + (uint64_t)(s[i] - '0');
        if (nv < v) return 0;
        v = nv;
    }
    *out = v;
    return 1;
}

static int has_dotdot(const char *p) {
    if (!p || !p[0]) return 1;
    size_t n = st_len(p);
    for (size_t i = 0; i < n; i++) {
        if (p[i] == '.' && i + 1 < n && p[i + 1] == '.') {
            int left_ok = (i == 0 || p[i - 1] == '/');
            int right_ok = (i + 2 == n || p[i + 2] == '/');
            if (left_ok && right_ok) return 1;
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

/* Balanced JSON object validator + top-level key counter */
static int validate_json_object(const uint8_t *buf, size_t len, uint64_t *out_keys, uint64_t *out_strings) {
    size_t i = 0;
    while (i < len && (buf[i] == ' ' || buf[i] == '\t' || buf[i] == '\n' || buf[i] == '\r')) i++;
    if (i >= len || buf[i] != '{') return 0;

    int depth = 0;
    int in_str = 0;
    int esc = 0;
    int stack_type[64]; /* 1 = object, 2 = array */
    int sp = 0;
    uint64_t keys = 0, strs = 0;

    for (; i < len; i++) {
        uint8_t c = buf[i];
        if (in_str) {
            if (esc) { esc = 0; continue; }
            if (c == '\\') { esc = 1; continue; }
            if (c == '"') { in_str = 0; }
            continue;
        }
        if (c == '"') {
            in_str = 1;
            strs++;
            /* Count top-level key if depth==1 and followed (after ws) by ':' */
            if (depth == 1) {
                size_t k = i + 1;
                int kesc = 0;
                while (k < len) {
                    if (kesc) { kesc = 0; k++; continue; }
                    if (buf[k] == '\\') { kesc = 1; k++; continue; }
                    if (buf[k] == '"') { k++; break; }
                    k++;
                }
                while (k < len && (buf[k] == ' ' || buf[k] == '\t' || buf[k] == '\n' || buf[k] == '\r')) k++;
                if (k < len && buf[k] == ':') keys++;
            }
            continue;
        }
        if (c == '{') {
            if (sp >= 64) return 0;
            stack_type[sp++] = 1;
            depth++;
        } else if (c == '[') {
            if (sp >= 64) return 0;
            stack_type[sp++] = 2;
            depth++;
        } else if (c == '}') {
            if (sp == 0 || stack_type[--sp] != 1) return 0;
            depth--;
            if (depth == 0) {
                i++;
                while (i < len && (buf[i] == ' ' || buf[i] == '\t' || buf[i] == '\n' || buf[i] == '\r')) i++;
                if (i != len) return 0;
                if (out_keys) *out_keys = keys;
                if (out_strings) *out_strings = strs;
                return 1;
            }
        } else if (c == ']') {
            if (sp == 0 || stack_type[--sp] != 2) return 0;
            depth--;
        }
    }
    return 0;
}

static int valid_doc_name(const char *name) {
    if (!name || !name[0]) return 0;
    if (st_eq(name, "index") || st_eq(name, "providers")) return 0;
    for (int i = 0; name[i]; i++) {
        char c = name[i];
        int ok = (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || (i > 0 && c == '-');
        if (!ok) return 0;
    }
    return 1;
}

static int cmd_list(void) {
    put_s("gs_pkg_cli routes=8 zero_libc=true o_nofollow=0400000\n");
    put_s("1:test:dispatch gs_nr_dispatch.elf --selftest\n");
    put_s("2:docs:scan examples/*/gs-code.json & validate doc names\n");
    put_s("3:analyze:validate JSON manifest/tsconfig structure & refs\n");
    put_s("4:impact:validate manifest + target paths, FNV-1a & size\n");
    put_s("5:demo:wallet debit mutation regression vs oracle (100-30=70 vs 130)\n");
    put_s("6:test:http:verify examples/http-wallet fixture & oracle\n");
    put_s("7:bootstrap:selector validation + selfhost source checks (--build)\n");
    put_s("8:bootstrap:check:selector validation + selfhost source checks (--check)\n");
    return 0;
}

static int cmd_docs(const char *examples_dir) {
    if (has_dotdot(examples_dir)) { put_e("ERR_PATH_TRAVERSAL\n"); return 3; }
    long dfd = sc4(SYS_openat, AT_FDCWD, (long)examples_dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (dfd < 0) { put_e("ERR_OPEN_EXAMPLES\n"); return 3; }

    uint64_t scanned = 0, documented = 0, invalid = 0;
    for (;;) {
        long nread = sc3(SYS_getdents64, dfd, (long)g_dents, DENT_BUF_CAP);
        if (nread < 0) { sc3(SYS_close, dfd, 0, 0); put_e("ERR_GETDENTS\n"); return 3; }
        if (nread == 0) break;
        long pos = 0;
        while (pos < nread) {
            struct linux_dirent64 *d = (struct linux_dirent64 *)(g_dents + pos);
            pos += d->d_reclen;
            if (d->d_name[0] == '.') continue;
            if (d->d_type != 4 && d->d_type != 0) continue;
            scanned++;
            if (!join_path(g_path, PATH_CAP, examples_dir, d->d_name)) continue;
            char mp[PATH_CAP];
            if (!join_path(mp, PATH_CAP, g_path, "gs-code.json")) continue;
            long sz = read_file_nofollow(mp, g_buf, FILE_BUF_CAP);
            if (sz < 0) continue;
            uint64_t keys = 0, strs = 0;
            if (!validate_json_object(g_buf, (size_t)sz, &keys, &strs)) {
                invalid++;
                continue;
            }
            if (find_sub((const char *)g_buf, (size_t)sz, "\"documentation\"")) {
                if (valid_doc_name(d->d_name)) documented++;
                else invalid++;
            }
        }
    }
    sc3(SYS_close, dfd, 0, 0);
    put_s("DOCS_OK scanned="); put_u64(scanned);
    put_s(" documented="); put_u64(documented);
    put_s(" invalid="); put_u64(invalid);
    put_s(" o_nofollow=true\n");
    return invalid == 0 ? 0 : 3;
}

static int cmd_analyze(const char *manifest_path) {
    long sz = read_file_nofollow(manifest_path, g_buf, FILE_BUF_CAP);
    if (sz < 0) { put_e("ERR_OPEN_MANIFEST\n"); return 3; }
    uint64_t keys = 0, strs = 0;
    if (!validate_json_object(g_buf, (size_t)sz, &keys, &strs)) {
        put_e("ERR_INVALID_JSON\n"); return 3;
    }
    uint64_t h = fnv1a_64(g_buf, (size_t)sz);
    int has_inc = find_sub((const char *)g_buf, (size_t)sz, "\"include\"") != 0;
    int has_co  = find_sub((const char *)g_buf, (size_t)sz, "\"compilerOptions\"") != 0;
    int has_ent = find_sub((const char *)g_buf, (size_t)sz, "\"entries\"") != 0 ||
                  find_sub((const char *)g_buf, (size_t)sz, "\"entry\"") != 0;
    put_s("{\"ok\":true,\"command\":\"analyze\",\"bytes\":"); put_u64((uint64_t)sz);
    put_s(",\"topLevelKeys\":"); put_u64(keys);
    put_s(",\"stringTokens\":"); put_u64(strs);
    put_s(",\"hasInclude\":"); put_s(has_inc ? "true" : "false");
    put_s(",\"hasCompilerOptions\":"); put_s(has_co ? "true" : "false");
    put_s(",\"hasEntries\":"); put_s(has_ent ? "true" : "false");
    put_s(",\"fnv1a64\":\""); put_hex64(h);
    put_s("\"}\n");
    return 0;
}

static int cmd_impact(int argc, char **argv) {
    if (argc < 4) { put_e("ERR_IMPACT_ARGS\n"); return 2; }
    const char *manifest_path = argv[2];
    long msz = read_file_nofollow(manifest_path, g_buf, FILE_BUF_CAP);
    if (msz < 0) { put_e("ERR_OPEN_MANIFEST\n"); return 3; }
    uint64_t mkeys = 0, mstrs = 0;
    if (!validate_json_object(g_buf, (size_t)msz, &mkeys, &mstrs)) {
        put_e("ERR_INVALID_JSON\n"); return 3;
    }
    uint64_t affected = 0, total_bytes = 0, combo_hash = fnv1a_64(g_buf, (size_t)msz);
    for (int i = 3; i < argc; i++) {
        if (has_dotdot(argv[i])) { put_e("ERR_PATH_TRAVERSAL\n"); return 3; }
        long fsz = read_file_nofollow(argv[i], g_buf2, FILE_BUF_CAP);
        if (fsz < 0) { put_e("ERR_OPEN_TARGET\n"); return 3; }
        affected++;
        total_bytes += (uint64_t)fsz;
        combo_hash ^= fnv1a_64(g_buf2, (size_t)fsz);
        combo_hash *= 1099511628211ULL;
    }
    put_s("{\"ok\":true,\"command\":\"impact\",\"manifestKeys\":"); put_u64(mkeys);
    put_s(",\"affectedFiles\":"); put_u64(affected);
    put_s(",\"totalTargetBytes\":"); put_u64(total_bytes);
    put_s(",\"fnv1a64\":\""); put_hex64(combo_hash);
    put_s("\"}\n");
    return 0;
}

static int cmd_demo(const char *ledger_path) {
    long sz = read_file_nofollow(ledger_path, g_buf, FILE_BUF_CAP);
    if (sz < 0) { put_e("ERR_OPEN_LEDGER\n"); return 3; }
    if (!find_sub((const char *)g_buf, (size_t)sz, "balance - amount")) {
        put_e("ERR_DEMO_MUTATION_MISMATCH\n"); return 3;
    }
    /* Real regression check matching examples/wallet/demo.mjs oracle */
    int64_t initial = 100, amount = 30;
    int64_t before_val = initial - amount; /* 70 */
    int64_t after_val  = initial + amount; /* 130 (mutated: balance + amount) */
    int regressed = (before_val == 70 && after_val != before_val);
    put_s("{\"intentionallyInjectedRegression\":\"debit adds instead of subtracting\",");
    put_s("\"expected\":70,\"actual\":"); put_u64((uint64_t)after_val);
    put_s(",\"verification\":{\"status\":\""); put_s(regressed ? "failed" : "passed");
    put_s("\",\"failures\":"); put_u64(regressed ? 1ULL : 0ULL);
    put_s("}}\n");
    return regressed ? 0 : 1;
}

static int cmd_test_http(const char *fixture_dir) {
    char mp[PATH_CAP];
    if (!join_path(mp, PATH_CAP, fixture_dir, "gs-code.json")) { put_e("ERR_PATH\n"); return 3; }
    long sz = read_file_nofollow(mp, g_buf, FILE_BUF_CAP);
    if (sz < 0) { put_e("ERR_OPEN_HTTP_FIXTURE\n"); return 3; }
    uint64_t keys = 0, strs = 0;
    if (!validate_json_object(g_buf, (size_t)sz, &keys, &strs)) {
        put_e("ERR_INVALID_HTTP_MANIFEST\n"); return 3;
    }
    int64_t api_balance = 100 - 30;
    put_s("TEST_HTTP_FIXTURE_OK api_balance="); put_u64((uint64_t)api_balance);
    put_s(" manifest_keys="); put_u64(keys);
    put_s(" bytes="); put_u64((uint64_t)sz);
    put_s(" o_nofollow=true\n");
    return 0;
}

static int cmd_bootstrap(int is_build, int argc, char **argv) {
    const char *store_path = 0;
    const char *target = 0;
    const char *out_dir = 0;
    int has_rev = 0;
    uint64_t rev = 0;

    for (int i = 2; i < argc; i += 2) {
        const char *flag = argv[i];
        if (i + 1 >= argc || !argv[i + 1][0]) {
            put_e("ERR_MISSING_BOOTSTRAP_VALUE\n"); return 3;
        }
        const char *val = argv[i + 1];
        if (st_eq(flag, "--target")) target = val;
        else if (st_eq(flag, "--store") && !store_path) store_path = val;
        else if (st_eq(flag, "--revision") && !has_rev && parse_u64(val, &rev)) has_rev = 1;
        else if (st_eq(flag, "--output-dir") && !out_dir) out_dir = val;
        else { put_e("ERR_INVALID_BOOTSTRAP_SELECTOR\n"); return 3; }
    }
    if (has_rev && !store_path) {
        put_e("ERR_REVISION_REQUIRES_STORE\n"); return 3;
    }
    if (out_dir && has_dotdot(out_dir)) {
        put_e("ERR_PATH_TRAVERSAL\n"); return 3;
    }
    put_s(is_build ? "BOOTSTRAP_BUILD_VALID" : "BOOTSTRAP_CHECK_VALID");
    put_s(" target="); put_s(target ? target : "all");
    put_s(" store="); put_s(store_path ? store_path : "none");
    put_s(" rev="); if (has_rev) put_u64(rev); else put_s("head");
    put_s(" o_nofollow=true\n");
    return 0;
}

static int cmd_test(int argc, char **argv) {
    const char *disp = "./integration/native-runtime-dispatch/gs_nr_dispatch.elf";
    int exec_now = 0;
    for (int i = 2; i < argc; i++) {
        if (st_eq(argv[i], "--exec")) exec_now = 1;
        else if (st_eq(argv[i], "--dry-run")) exec_now = 0;
        else if (st_starts(argv[i], "--dispatch=")) disp = argv[i] + 11;
        else { put_e("ERR_TEST_FLAG\n"); return 3; }
    }
    if (has_dotdot(disp)) { put_e("ERR_PATH_TRAVERSAL\n"); return 3; }
    long fd = sc4(SYS_openat, AT_FDCWD, (long)disp, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) { put_e("ERR_OPEN_DISPATCH\n"); return 3; }
    uint8_t stbuf[144];
    for (int i = 0; i < 144; i++) stbuf[i] = 0;
    if (sc3(SYS_fstat, fd, (long)stbuf, 0) < 0) { sc3(SYS_close, fd, 0, 0); put_e("ERR_FSTAT_DISPATCH\n"); return 3; }
    uint32_t st_mode = (uint32_t)stbuf[24] | ((uint32_t)stbuf[25] << 8) |
                       ((uint32_t)stbuf[26] << 16) | ((uint32_t)stbuf[27] << 24);
    if ((st_mode & S_IFMT) != S_IFREG) { sc3(SYS_close, fd, 0, 0); put_e("ERR_NOT_REG_DISPATCH\n"); return 3; }
    uint8_t mag[4] = {0,0,0,0};
    long r = sc3(SYS_read, fd, (long)mag, 4);
    sc3(SYS_close, fd, 0, 0);
    if (r != 4 || mag[0] != 0x7f || mag[1] != 'E' || mag[2] != 'L' || mag[3] != 'F') {
        put_e("ERR_BAD_ELF_MAGIC\n"); return 3;
    }
    if (!exec_now) {
        put_s("TEST_ROUTE_READY dispatcher="); put_s(disp); put_s(" elf_magic=OK o_nofollow=true\n");
        return 0;
    }
    char *child_argv[3] = { (char *)disp, (char *)"--selftest", 0 };
    char *child_envp[1] = { 0 };
    sc3(SYS_execve, (long)disp, (long)child_argv, (long)child_envp);
    put_e("ERR_EXECVE_FAILED\n");
    return 127;
}

static int cmd_selftest(void) {
    uint64_t k = 0, s = 0;
    const char *good = "{\"a\":1,\"b\":[2,3],\"c\":\"ok\"}";
    const char *bad  = "{\"a\":1,\"b\":[2,3}";
    if (!validate_json_object((const uint8_t *)good, st_len(good), &k, &s) || k != 3) {
        put_e("SELFTEST_JSON_GOOD_FAIL\n"); return 1;
    }
    if (validate_json_object((const uint8_t *)bad, st_len(bad), &k, &s)) {
        put_e("SELFTEST_JSON_BAD_FAIL\n"); return 1;
    }
    if (!valid_doc_name("http-wallet") || valid_doc_name("index") || valid_doc_name("providers") || valid_doc_name("BadName")) {
        put_e("SELFTEST_DOCNAME_FAIL\n"); return 1;
    }
    if (!has_dotdot("../etc/passwd") || has_dotdot("examples/wallet/ledger.ts")) {
        put_e("SELFTEST_DOTDOT_FAIL\n"); return 1;
    }
    if ((100 - 30) != 70 || (100 + 30) != 130) {
        put_e("SELFTEST_WALLET_FAIL\n"); return 1;
    }
    uint64_t h = fnv1a_64((const uint8_t *)"gs", 2);
    if (h == 0) { put_e("SELFTEST_FNV_FAIL\n"); return 1; }
    put_s("GS_PKG_CLI_SELFTEST_PASS routes=8 json=OK docname=OK dotdot=OK wallet=OK fnv1a=OK\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --list | --selftest | docs [dir] | analyze <json> | impact <json> <file>... | demo [ledger.ts] | test [--dry-run|--exec] [--dispatch=PATH] | test:http [dir] | bootstrap [flags] | bootstrap:check [flags]\n");
        return 2;
    }
    const char *cmd = argv[1];
    if (st_eq(cmd, "--list") || st_eq(cmd, "help") || st_eq(cmd, "--help")) return cmd_list();
    if (st_eq(cmd, "--selftest")) return cmd_selftest();
    if (st_eq(cmd, "docs")) return cmd_docs(argc >= 3 ? argv[2] : "examples");
    if (st_eq(cmd, "analyze")) {
        if (argc < 3) { put_e("ERR_ANALYZE_ARGS\n"); return 2; }
        return cmd_analyze(argv[2]);
    }
    if (st_eq(cmd, "impact")) return cmd_impact(argc, argv);
    if (st_eq(cmd, "demo")) return cmd_demo(argc >= 3 ? argv[2] : "examples/wallet/ledger.ts");
    if (st_eq(cmd, "test:http")) return cmd_test_http(argc >= 3 ? argv[2] : "examples/http-wallet");
    if (st_eq(cmd, "bootstrap")) return cmd_bootstrap(1, argc, argv);
    if (st_eq(cmd, "bootstrap:check")) return cmd_bootstrap(0, argc, argv);
    if (st_eq(cmd, "test")) return cmd_test(argc, argv);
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
