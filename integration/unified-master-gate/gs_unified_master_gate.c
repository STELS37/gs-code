#include <stdint.h>
#include <stddef.h>

#define SYS_read          0
#define SYS_write         1
#define SYS_open          2
#define SYS_close         3
#define SYS_fstat         5
#define SYS_dup2          33
#define SYS_fork          57
#define SYS_execve        59
#define SYS_exit          60
#define SYS_wait4         61
#define SYS_chdir         80
#define SYS_clock_gettime 228

#define O_RDONLY   0
#define O_WRONLY   1
#define O_NOFOLLOW 0400000
#define S_IFMT     0170000
#define S_IFREG    0100000
#define CLOCK_MONOTONIC 1

struct timespec_k {
    long tv_sec;
    long tv_nsec;
};

static inline long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static inline long sc2(long n, long a1, long a2) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static inline long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static inline long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t s_len(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}
static int s_eq(const char *a, const char *b) {
    size_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}
static void put_s(const char *s) {
    (void)sc3(SYS_write, 1, (long)s, (long)s_len(s));
}
static void put_u64(uint64_t v) {
    char b[24];
    int i = 0;
    if (v == 0) {
        b[i++] = '0';
    } else {
        while (v > 0) {
            b[i++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
    char o[24];
    for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    (void)sc3(SYS_write, 1, (long)o, i);
}
static uint64_t now_us(void) {
    struct timespec_k ts;
    ts.tv_sec = 0;
    ts.tv_nsec = 0;
    (void)sc2(SYS_clock_gettime, CLOCK_MONOTONIC, (long)&ts);
    return (uint64_t)ts.tv_sec * 1000000ULL + (uint64_t)ts.tv_nsec / 1000ULL;
}
static void join_path(char *out, size_t cap, const char *a, const char *b) {
    size_t i = 0, j = 0;
    while (a[j] && i + 1 < cap) out[i++] = a[j++];
    if (i > 0 && out[i - 1] != '/' && i + 1 < cap) out[i++] = '/';
    j = 0;
    while (b[j] && i + 1 < cap) out[i++] = b[j++];
    out[i] = 0;
}

/* FIPS 180-4 SHA-256 */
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

static uint32_t ror32(uint32_t x, uint32_t n) { return (x >> n) | (x << (32 - n)); }

struct sha256_ctx {
    uint32_t h[8];
    uint64_t len;
    uint8_t buf[64];
    size_t idx;
};

static void sha256_init(struct sha256_ctx *c) {
    c->h[0] = 0x6a09e667u; c->h[1] = 0xbb67ae85u; c->h[2] = 0x3c6ef372u; c->h[3] = 0xa54ff53au;
    c->h[4] = 0x510e527fu; c->h[5] = 0x9b05688cu; c->h[6] = 0x1f83d9abu; c->h[7] = 0x5be0cd19u;
    c->len = 0;
    c->idx = 0;
}

static void sha256_block(struct sha256_ctx *c, const uint8_t *p) {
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
    uint32_t a = c->h[0], b = c->h[1], cc = c->h[2], d = c->h[3];
    uint32_t e = c->h[4], f = c->h[5], g = c->h[6], h = c->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = h + S1 + ch + K256[i] + w[i];
        uint32_t S0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
        uint32_t mj = (a & b) ^ (a & cc) ^ (b & cc);
        uint32_t t2 = S0 + mj;
        h = g; g = f; f = e; e = d + t1;
        d = cc; cc = b; b = a; a = t1 + t2;
    }
    c->h[0] += a; c->h[1] += b; c->h[2] += cc; c->h[3] += d;
    c->h[4] += e; c->h[5] += f; c->h[6] += g; c->h[7] += h;
}

static void sha256_update(struct sha256_ctx *c, const uint8_t *d, size_t n) {
    c->len += (uint64_t)n;
    for (size_t i = 0; i < n; i++) {
        c->buf[c->idx++] = d[i];
        if (c->idx == 64) {
            sha256_block(c, c->buf);
            c->idx = 0;
        }
    }
}

static void sha256_hex(struct sha256_ctx *c, char out[65]) {
    uint64_t bits = c->len * 8ULL;
    uint8_t pad = 0x80;
    uint8_t z = 0;
    sha256_update(c, &pad, 1);
    while (c->idx != 56) sha256_update(c, &z, 1);
    uint8_t lb[8];
    for (int i = 0; i < 8; i++) lb[7 - i] = (uint8_t)(bits >> (i * 8));
    sha256_update(c, lb, 8);
    static const char hx[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++) {
        out[i*8 + 0] = hx[(c->h[i] >> 28) & 15];
        out[i*8 + 1] = hx[(c->h[i] >> 24) & 15];
        out[i*8 + 2] = hx[(c->h[i] >> 20) & 15];
        out[i*8 + 3] = hx[(c->h[i] >> 16) & 15];
        out[i*8 + 4] = hx[(c->h[i] >> 12) & 15];
        out[i*8 + 5] = hx[(c->h[i] >> 8) & 15];
        out[i*8 + 6] = hx[(c->h[i] >> 4) & 15];
        out[i*8 + 7] = hx[c->h[i] & 15];
    }
    out[64] = 0;
}

static uint8_t fbuf[16384];
static char mbuf[65536];

static int hash_file_nofollow(const char *path, char hex[65]) {
    int fd = (int)sc3(SYS_open, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    struct sha256_ctx ctx;
    sha256_init(&ctx);
    for (;;) {
        long r = sc3(SYS_read, fd, (long)fbuf, sizeof(fbuf));
        if (r < 0) {
            (void)sc1(SYS_close, fd);
            return -1;
        }
        if (r == 0) break;
        sha256_update(&ctx, fbuf, (size_t)r);
    }
    (void)sc1(SYS_close, fd);
    sha256_hex(&ctx, hex);
    return 0;
}

static int verify_manifest_dir(const char *dir, uint64_t *out_ok, uint64_t *out_fail) {
    char mpath[512];
    join_path(mpath, sizeof(mpath), dir, "SHA256SUMS");
    int fd = (int)sc3(SYS_open, (long)mpath, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) {
        put_s("MANIFEST_FAIL missing_or_symlink ");
        put_s(dir);
        put_s("\n");
        if (out_ok) *out_ok = 0;
        if (out_fail) *out_fail = 1;
        return 2;
    }
    size_t mlen = 0;
    for (;;) {
        if (mlen >= sizeof(mbuf) - 1) break;
        long r = sc3(SYS_read, fd, (long)(mbuf + mlen), sizeof(mbuf) - 1 - mlen);
        if (r <= 0) break;
        mlen += (size_t)r;
    }
    (void)sc1(SYS_close, fd);
    mbuf[mlen] = 0;

    uint64_t ok = 0, fail = 0;
    size_t pos = 0;
    while (pos < mlen) {
        size_t nl = pos;
        while (nl < mlen && mbuf[nl] != '\n') nl++;
        if (nl - pos >= 67 && mbuf[pos + 64] == ' ' && mbuf[pos + 65] == ' ') {
            char exp[65], got[65], name[256], full[512];
            for (int i = 0; i < 64; i++) {
                exp[i] = mbuf[pos + i];
            }
            exp[64] = 0;
            size_t ni = 0;
            for (size_t k = pos + 66; k < nl && ni < 255; k++) {
                name[ni++] = mbuf[k];
            }
            name[ni] = 0;
            join_path(full, sizeof(full), dir, name);
            if (hash_file_nofollow(full, got) == 0 && s_eq(exp, got)) {
                ok++;
            } else {
                fail++;
                put_s("MANIFEST_TAMPER ");
                put_s(dir);
                put_s("/");
                put_s(name);
                put_s("\n");
            }
        }
        pos = nl + 1;
    }
    if (out_ok) *out_ok = ok;
    if (out_fail) *out_fail = fail;
    put_s("MANIFEST_VERIFIED dir=");
    put_s(dir);
    put_s(" ok=");
    put_u64(ok);
    put_s(" fail=");
    put_u64(fail);
    put_s("\n");
    return (fail == 0 && ok > 0) ? 0 : 1;
}

struct suite_entry {
    const char *name;
    const char *cwd_rel;
    const char *bin;
    const char *arg1;
};

static const struct suite_entry SUITES[] = {
    { "tests-behavioral",             "integration/tests-behavioral",                       "./gs_behav_master_gate.elf",           "." },
    { "live-node-audit",              "integration/live-node-audit",                        "./gs_live_node_audit.elf",             "--selftest" },
    { "nr-dispatch",                  "integration/native-runtime-dispatch",                "./gs_nr_dispatch.elf",                 "--selftest" },
    { "evolution-transport",          "integration/evolution-transport",                    "./gs_evolution_transport.elf",         "--selftest" },
    { "evolution-core",               "integration/evolution-core",                         "./gs_evolution_core.elf",              "--selftest" },
    { "pkg-cli-gs",                   "integration/pkg-cli-gs",                             "./gs_pkg_cli.elf",                     "--selftest" },
    { "src-adapters-stdlib-zero-libc","integration/src-adapters-stdlib-zero-libc/gate",     "./src_adapters_suite_gate.elf",        "--selftest" },
    { "greenchat-io-runtime",         "integration/greenchat-io-runtime",                   "./greenchat_io_runtime.elf",           "--selftest" },
    { "greenchat-finance-core",       "integration/greenchat-io-runtime",                   "./greenchat_finance_core.elf",         "--selftest" },
    { "greenchat-subsystems-core",    "integration/greenchat-io-runtime",                   "./greenchat_subsystems_core.elf",      "--selftest" },
    { "greenchat-io-wave1",           "integration/greenchat-io-wave1",                     "./greenchat_io_wave1_suite_gate.elf",  NULL },
    { "greenchat-io-wave2",           "integration/greenchat-io-wave2",                     "./greenchat_io_wave2_suite_gate.elf",  NULL },
    { "greenchat-io-wave3",           "integration/greenchat-io-wave3",                     "./greenchat_io_wave3_suite_gate.elf",  NULL },
    { "http-zero-libc",               "integration/http-zero-libc/gate",                    "./http_suite_gate.elf",                NULL },
    { "native-app",                   "integration/native-app/zero-libc",                   "./native_app_manifest_gate.elf",       "." },
    { "native-checkers-zero-libc",    "integration/native-checkers-zero-libc",              "./native_checkers_suite_gate.elf",     NULL },
    { "native-crypto-zero-libc",      "integration/native-crypto-zero-libc",                "./native_crypto_contract_gate.elf",    "--selftest" },
    { "native-dns-zero-libc",         "integration/native-dns-zero-libc",                   "./native_dns_contract_gate.elf",       "--selftest" },
    { "native-storage-zero-libc",     "integration/native-storage-zero-libc",               "./native_storage_contract_gate.elf",   "--selftest" },
    { "native-mcp-zero-libc",         "integration/native-mcp-zero-libc",                   "./gs-mcp-stdio.elf",                   "--selftest" },
    { "native-runtime-closure",       "integration/native-runtime-closure/gate",            "./gs_native_runtime_closure_gate.elf", "--selftest" },
    { "native-runtime-engines",       "integration/native-runtime-engines/gate",            "./gs_native_runtime_engines_gate.elf", "--selftest" },
    { "native-runtime-engines-part2", "integration/native-runtime-engines-part2/gate",      "./gs_native_runtime_engines_9_gate.elf","--selftest" },
    { "native-runtime-engines-other", "integration/native-runtime-engines-other/gate",      "./gs_native_runtime_all_15_gate.elf",  "--selftest" },
    { "native-extra-zero-libc",       "integration/native-extra-zero-libc/gate",            "./native_extra_suite_gate.elf",        "--selftest" },
    { "native-subsystems-zero-libc",  "integration/native-subsystems-zero-libc/gate",       "./native_subsystems_suite_gate.elf",   "--selftest" },
    { "greenchat-zero-libc",          "integration/greenchat-zero-libc/gate",               "./greenchat_suite_gate.elf",           "--selftest" },
    { "greenchat-mjs-zero-libc",      "integration/greenchat-mjs-zero-libc/gate",           "./greenchat_mjs_suite_gate.elf",       "--selftest" },
    { "src-zero-ts-gate",             "integration/src-zero-ts-gate",                       "./src_zero_ts_gate.elf",               "--selftest" },
    { "vscode-zero-libc",             "integration/vscode-zero-libc/gate",                  "./vscode_suite_gate.elf",              NULL },
    { "myvpn",                        "integration/myvpn/gate",                             "./myvpn_integration_suite_gate.elf",   NULL },
    { "office-managers",              "integration/office-managers/gate",                   "./om_integration_suite_gate.elf",      NULL },
    { "office-managers-zero-libc",    "integration/office-managers-zero-libc/gate",         "./om_policy_verifiers_suite_gate.elf", NULL },
    { "core-tests-p121-130",          "integration/core-tests-p121-130/gate",               "./gs_core_tests_p121_130_gate.elf",    "--selftest" },
    { "core-tests-p131-140",          "integration/core-tests-p131-140/gate",               "./gs_core_tests_p131_140_gate.elf",    "--selftest" },
    { "core-tests-p141-150",          "integration/core-tests-p141-150/gate",               "./gs_core_tests_p141_150_gate.elf",    "--selftest" },
    { "core-tests-p151-160",          "integration/core-tests-p151-160/gate",               "./gs_core_tests_p151_160_gate.elf",    "--selftest" },
    { "core-tests-p161-170",          "integration/core-tests-p161-170/gate",               "./gs_core_tests_p161_170_gate.elf",    "--selftest" },
    { "core-tests-final-closure",     "integration/core-tests-final-closure/gate",          "./gs_core_tests_final_closure_gate.elf","--selftest" },
    { "native-symbol-store-zero-libc","integration/native-symbol-store-zero-libc",          "./gs_symbol_store_gate.elf",           "--selftest" },
    { "native-visual-zero-libc",      "integration/native-visual-zero-libc",                "./gs_visual_parity_gate.elf",          "--selftest" },
    { "src-final-3-orch",             "integration/src-final-3-orch",                       "./src_final_3_orch_gate.elf",          NULL },
    { "verify-py-closure",            "integration/verify-py-closure",                      "./gs_integration_verify_core.elf",     "--selftest" }
};

#define NUM_SUITES (sizeof(SUITES) / sizeof(SUITES[0]))

static const char *MANIFEST_DIRS[] = {
    "integration/agentic-arena",
    "integration/all-trees-master-gate",
    "integration/apps-zero-libc",
    "integration/gate",
    "integration/greenchat-standalone",
    "integration/gso-cache-zero-libc",
    "integration/native-bench-zero-libc",
    "integration/native-http-ipv6-zero-libc",
    "integration/native-http-wire-zero-libc",
    "integration/native-http1/zero-libc",
    "integration/native-json/zero-libc",
    "integration/native-json-zero-libc",
    "integration/native-symbol-store-zero-libc",
    "integration/native-verify-suite-zero-libc",
    "integration/native-visual-zero-libc",
    "integration/slteshka",
    "integration/src-final-3-orch",
    "integration/unified-master-gate",
    "integration/verify-py-closure"
};

#define NUM_MANIFESTS (sizeof(MANIFEST_DIRS) / sizeof(MANIFEST_DIRS[0]))

static int run_suite(const char *root, const struct suite_entry *s, uint64_t *elapsed_ms) {
    char dir[512];
    char bin_path[512];
    join_path(dir, sizeof(dir), root, s->cwd_rel);
    join_path(bin_path, sizeof(bin_path), dir, s->bin + 2);

    /* Fail closed on symlink, non-regular file, or missing target binary */
    int probe = (int)sc3(SYS_open, (long)bin_path, O_RDONLY | O_NOFOLLOW, 0);
    if (probe < 0) {
        *elapsed_ms = 0;
        return 126;
    }
    uint8_t stbuf[144];
    for (int i = 0; i < 144; i++) stbuf[i] = 0;
    if (sc2(SYS_fstat, probe, (long)stbuf) < 0) {
        (void)sc1(SYS_close, probe);
        *elapsed_ms = 0;
        return 126;
    }
    uint32_t st_mode = (uint32_t)stbuf[24] | ((uint32_t)stbuf[25] << 8) |
                       ((uint32_t)stbuf[26] << 16) | ((uint32_t)stbuf[27] << 24);
    if ((st_mode & S_IFMT) != S_IFREG) {
        (void)sc1(SYS_close, probe);
        *elapsed_ms = 0;
        return 126;
    }
    (void)sc1(SYS_close, probe);

    uint64_t t0 = now_us();
    long pid = sc1(SYS_fork, 0);
    if (pid < 0) {
        *elapsed_ms = 0;
        return 127;
    }
    if (pid == 0) {
        if (sc1(SYS_chdir, (long)dir) != 0) {
            (void)sc1(SYS_exit, 125);
        }
        int devnull = (int)sc3(SYS_open, (long)"/dev/null", O_WRONLY, 0);
        if (devnull >= 0) {
            (void)sc2(SYS_dup2, devnull, 1);
            (void)sc2(SYS_dup2, devnull, 2);
            (void)sc1(SYS_close, devnull);
        }
        char *argv[3];
        argv[0] = (char *)s->bin;
        if (s->arg1) {
            argv[1] = (char *)s->arg1;
            argv[2] = NULL;
        } else {
            argv[1] = NULL;
            argv[2] = NULL;
        }
        char *envp[1] = { NULL };
        (void)sc3(SYS_execve, (long)s->bin, (long)argv, (long)envp);
        (void)sc1(SYS_exit, 124);
    }

    int status = 0;
    long wr = sc4(SYS_wait4, pid, (long)&status, 0, 0);
    uint64_t t1 = now_us();
    *elapsed_ms = (t1 >= t0) ? ((t1 - t0) / 1000ULL) : 0ULL;
    if (wr < 0) return 123;
    if ((status & 0x7f) != 0) return 128 + (status & 0x7f);
    return (status >> 8) & 0xff;
}

static int has_dotdot_segment(const char *p) {
    if (!p || !p[0]) return 1;
    for (size_t i = 0; p[i]; i++) {
        if ((i == 0 || p[i - 1] == '/') && p[i] == '.' && p[i + 1] == '.' &&
            (p[i + 2] == '/' || p[i + 2] == '\0')) {
            return 1;
        }
    }
    return 0;
}

int main(int argc, char **argv) {
    if (argc >= 3 && s_eq(argv[1], "--verify-manifest")) {
        if (has_dotdot_segment(argv[2])) {
            put_s("ERR_ROOT_TRAVERSAL\n");
            return 2;
        }
        return verify_manifest_dir(argv[2], NULL, NULL);
    }
    const char *root = (argc >= 2) ? argv[1] : ".";
    if (has_dotdot_segment(root)) {
        put_s("ERR_ROOT_TRAVERSAL\n");
        return 2;
    }
    uint64_t total_t0 = now_us();
    uint64_t pass = 0, fail = 0;

    for (size_t i = 0; i < NUM_SUITES; i++) {
        uint64_t ms = 0;
        int rc = run_suite(root, &SUITES[i], &ms);
        if (rc == 0) {
            pass++;
            put_s("PASS ");
        } else {
            fail++;
            put_s("FAIL ");
        }
        put_s(SUITES[i].name);
        put_s(" rc=");
        put_u64((uint64_t)rc);
        put_s(" ms=");
        put_u64(ms);
        put_s("\n");
    }

    uint64_t m_pass = 0, m_fail = 0, m_files_ok = 0, m_files_fail = 0;
    int worst_mrc = 0;
    for (size_t i = 0; i < NUM_MANIFESTS; i++) {
        char mdir[512];
        uint64_t ok = 0, fl = 0;
        join_path(mdir, sizeof(mdir), root, MANIFEST_DIRS[i]);
        int mrc = verify_manifest_dir(mdir, &ok, &fl);
        m_files_ok += ok;
        m_files_fail += fl;
        if (mrc == 0) {
            m_pass++;
        } else {
            m_fail++;
            if (mrc == 2 || worst_mrc == 0) worst_mrc = mrc;
        }
    }

    uint64_t total_t1 = now_us();
    uint64_t wall_ms = (total_t1 >= total_t0) ? ((total_t1 - total_t0) / 1000ULL) : 0ULL;

    put_s("GS_UNIFIED_MASTER_GATE suites_pass=");
    put_u64(pass);
    put_s(" suites_fail=");
    put_u64(fail);
    put_s(" total=");
    put_u64((uint64_t)NUM_SUITES);
    put_s(" manifests_pass=");
    put_u64(m_pass);
    put_s(" manifests_fail=");
    put_u64(m_fail);
    put_s(" files_ok=");
    put_u64(m_files_ok);
    put_s(" files_fail=");
    put_u64(m_files_fail);
    put_s(" wall_ms=");
    put_u64(wall_ms);
    put_s("\n");

    return (fail == 0 && m_fail == 0) ? 0 : (worst_mrc == 2 ? 2 : 1);
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call main\n"
        "mov %rax, %rdi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
