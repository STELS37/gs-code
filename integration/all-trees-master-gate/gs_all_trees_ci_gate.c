#include <stdint.h>
#include <stddef.h>

#define SYS_read          0
#define SYS_write         1
#define SYS_open          2
#define SYS_close         3
#define SYS_pipe          22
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

static size_t s_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int s_eq(const char *a, const char *b) {
    size_t i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static void put_s(const char *s) { (void)sc3(SYS_write, 1, (long)s, (long)s_len(s)); }
static void put_u64(uint64_t v) {
    char b[24], o[24];
    int i = 0;
    if (v == 0) b[i++] = '0';
    else while (v > 0) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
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

struct sha256_ctx { uint32_t h[8]; uint64_t len; uint8_t buf[64]; size_t idx; };
static void sha256_init(struct sha256_ctx *c) {
    c->h[0]=0x6a09e667u; c->h[1]=0xbb67ae85u; c->h[2]=0x3c6ef372u; c->h[3]=0xa54ff53au;
    c->h[4]=0x510e527fu; c->h[5]=0x9b05688cu; c->h[6]=0x1f83d9abu; c->h[7]=0x5be0cd19u;
    c->len=0; c->idx=0;
}
static void sha256_block(struct sha256_ctx *c, const uint8_t *p) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++)
        w[i] = ((uint32_t)p[i*4]<<24)|((uint32_t)p[i*4+1]<<16)|((uint32_t)p[i*4+2]<<8)|(uint32_t)p[i*4+3];
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = ror32(w[i-15],7)^ror32(w[i-15],18)^(w[i-15]>>3);
        uint32_t s1 = ror32(w[i-2],17)^ror32(w[i-2],19)^(w[i-2]>>10);
        w[i] = w[i-16]+s0+w[i-7]+s1;
    }
    uint32_t a=c->h[0],b=c->h[1],cc=c->h[2],d=c->h[3],e=c->h[4],f=c->h[5],g=c->h[6],h=c->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = ror32(e,6)^ror32(e,11)^ror32(e,25);
        uint32_t ch = (e&f)^((~e)&g);
        uint32_t t1 = h+S1+ch+K256[i]+w[i];
        uint32_t S0 = ror32(a,2)^ror32(a,13)^ror32(a,22);
        uint32_t mj = (a&b)^(a&cc)^(b&cc);
        uint32_t t2 = S0+mj;
        h=g; g=f; f=e; e=d+t1; d=cc; cc=b; b=a; a=t1+t2;
    }
    c->h[0]+=a; c->h[1]+=b; c->h[2]+=cc; c->h[3]+=d;
    c->h[4]+=e; c->h[5]+=f; c->h[6]+=g; c->h[7]+=h;
}
static void sha256_update(struct sha256_ctx *c, const uint8_t *d, size_t n) {
    c->len += (uint64_t)n;
    for (size_t i = 0; i < n; i++) {
        c->buf[c->idx++] = d[i];
        if (c->idx == 64) { sha256_block(c, c->buf); c->idx = 0; }
    }
}
static void sha256_hex(struct sha256_ctx *c, char out[65]) {
    uint64_t bits = c->len * 8ULL;
    uint8_t pad = 0x80, z = 0, lb[8];
    sha256_update(c, &pad, 1);
    while (c->idx != 56) sha256_update(c, &z, 1);
    for (int i = 0; i < 8; i++) lb[7-i] = (uint8_t)(bits >> (i*8));
    sha256_update(c, lb, 8);
    static const char hx[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++) {
        out[i*8+0]=hx[(c->h[i]>>28)&15]; out[i*8+1]=hx[(c->h[i]>>24)&15];
        out[i*8+2]=hx[(c->h[i]>>20)&15]; out[i*8+3]=hx[(c->h[i]>>16)&15];
        out[i*8+4]=hx[(c->h[i]>>12)&15]; out[i*8+5]=hx[(c->h[i]>>8)&15];
        out[i*8+6]=hx[(c->h[i]>>4)&15];  out[i*8+7]=hx[c->h[i]&15];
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
        if (r < 0) { (void)sc1(SYS_close, fd); return -1; }
        if (r == 0) break;
        sha256_update(&ctx, fbuf, (size_t)r);
    }
    (void)sc1(SYS_close, fd);
    sha256_hex(&ctx, hex);
    return 0;
}

static int verify_manifest_dir(const char *dir) {
    char mpath[512];
    join_path(mpath, sizeof(mpath), dir, "SHA256SUMS");
    int fd = (int)sc3(SYS_open, (long)mpath, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) { put_s("MANIFEST_FAIL missing_or_symlink SHA256SUMS\n"); return 2; }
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
        if (nl - pos >= 67 && mbuf[pos+64] == ' ' && mbuf[pos+65] == ' ') {
            char exp[65], got[65], name[256], full[512];
            for (int i = 0; i < 64; i++) { exp[i] = mbuf[pos+i]; }
            exp[64] = 0;
            size_t ni = 0;
            for (size_t k = pos+66; k < nl && ni < 255; k++) { name[ni++] = mbuf[k]; }
            name[ni] = 0;
            join_path(full, sizeof(full), dir, name);
            if (hash_file_nofollow(full, got) == 0 && s_eq(exp, got)) ok++;
            else { fail++; put_s("MANIFEST_TAMPER "); put_s(name); put_s("\n"); }
        }
        pos = nl + 1;
    }
    put_s("ALL_TREES_MANIFEST ok="); put_u64(ok); put_s(" fail="); put_u64(fail); put_s("\n");
    return (fail == 0 && ok > 0) ? 0 : 1;
}

struct stage {
    const char *name;
    const char *cwd_rel;   /* NULL means repo root */
    const char *bin_rel;   /* relative to cwd_rel (or repo root) */
    const char *arg1;
    const char *arg2;
};

static const struct stage STAGES[] = {
    { "unified-master-gate-42x18", NULL,                                "integration/unified-master-gate/gs_unified_master_gate.elf", ".", NULL },
    { "evolution-unified-gate-6x6", "integration/evolution-core",       "./gs_evolution_unified_gate.elf",                            NULL, NULL },
    { "agentic-arena-16",           "integration/final-zero-legacy",    "./gs_agentic_arena.elf",                                     "--selftest", NULL },
    { "toolchain-fuzz-repro",       "integration/toolchain-fuzz-repro", "./gs_toolchain_fuzz_repro.elf",                              "--selftest", NULL },
    { "src-final-3-orch-3x3",       "integration/src-final-3-orch",     "./src_final_3_orch_gate.elf",                                NULL, NULL },
    { "verify-py-closure-32",       NULL,                               "integration/verify-py-closure/gs_integration_verify_core.elf","verify-all", "." },
    { "zero-node-hermetic-proof-18",NULL,                               "integration/zero-node-hermetic-proof/gs_hermetic_proof.elf", "--run", NULL },
    { "gs-doctor-elf-6x3",          NULL,                               "selfhost-pure-gs/bin/gs_doctor.elf",                         NULL, NULL },
    { "agent-ecosystem-gate-8x6",   NULL,                               "integration/agent-ecosystem-gate/gs_agent_ecosystem_gate.elf", "--run", NULL },
    { "dev-js-tests-gs-352",        NULL,                               "integration/dev-js-tests-gs/gs_dev_test_runner.elf",         "--selftest", NULL },
    { "e2e-opcodes-28",             "integration/e2e-opcodes-28",       "./gs_e2e_opcodes_28_gate.elf",                               "./e2e_opcodes_28.elf", NULL },
    { "test-corpus-gate-111",       NULL,                               "integration/test-corpus-gate/gs_test_corpus_gate.elf",       "verify-all", "." },
    { "examples-all-22x13",         NULL,                               "integration/bench-examples-gs/gs_examples_runner.elf",       "verify-all-examples", "examples" },
    { "zero-node-doctor-4x4",       NULL,                               "integration/zero-node-doctor-gs/gs_zero_node_doctor.elf",  "--selftest", NULL },
    { "test-mjs-core-gate-47",      NULL,                               "integration/test-mjs-core-gate/gs_test_mjs_core_gate.elf",   "verify-all", "." },
    { "nofollow-audit-866",         NULL,                               "integration/nofollow-audit/gs_nofollow_audit.elf",         ".", NULL },
    { "docs-parity-gate-16",        NULL,                               "integration/docs-parity-gate/gs_docs_parity_gate.elf",       ".", NULL },
    { "runtime-selftest-gate-12",   NULL,                               "integration/runtime-selftest-gate/gs_runtime_selftest_gate.elf", ".", NULL },
    { "std-sem-index-selftest",     NULL,                               "integration/scripts-zero-py/gs_std_sem_index.elf",         "--selftest", NULL },
    { "bench-parity-gate-24",       "scripts/zero-libc-benchmarks",     "./gs_bench_parity_gate.elf",                               NULL, NULL },
    { "symbol-store-gate-24",       "integration/native-symbol-store-zero-libc", "./gs_symbol_store_gate.elf",                      "--selftest", NULL },
    { "tests-behavioral-11",        "integration/tests-behavioral",     "./gs_behav_master_gate.elf",                               NULL, NULL },
    { "native-checkers-7",          "integration/native-checkers-zero-libc", "./native_checkers_suite_gate.elf",                    NULL, NULL },
    { "native-crypto-18",           "integration/native-crypto-zero-libc", "./native_crypto_contract_gate.elf",                       "--selftest", NULL },
    { "native-dns-7",               "integration/native-dns-zero-libc", "./native_dns_contract_gate.elf",                           "--selftest", NULL },
    { "native-storage-7",           "integration/native-storage-zero-libc", "./native_storage_contract_gate.elf",                   "--selftest", NULL },
    { "native-linear-app-22",       "integration/native-subsystems-zero-libc", "./native_linear_app_gate.elf",                        "--selftest", NULL },
    { "native-visual-parity-19",    "integration/native-visual-zero-libc", "./gs_visual_parity_gate.elf",                           "--selftest", NULL },
    { "src-zero-ts-10",             "integration/src-zero-ts-gate",     "./src_zero_ts_gate.elf",                                   "--selftest", NULL },
    { "vscode-translation-10",      "integration/vscode-zero-libc",     "./gs_vscode_translation_gate.elf",                         "--selftest", NULL },
    { "adapters-pure-logic-14",     "integration/src-adapters-stdlib-zero-libc", "./adapters_pure_logic_gate.elf",                  "--selftest", NULL },
    { "stdlib-targets-29",          "integration/src-adapters-stdlib-zero-libc", "./stdlib_targets_gate.elf",                       "--selftest", NULL },
    { "native-formula-wire-3",      "integration/native-json-zero-libc", "./native_formula_wire_gate.elf",                          "--selftest", NULL },
    { "arena-dedup-selftest",       "integration/agentic-arena",         "./gs_arena_dedup_gate.elf",                               "--selftest", NULL },
    { "gso-cache-selftest",         "integration/gso-cache-zero-libc",   "./gs_gso_cache_gate.elf",                                 "--selftest", NULL },
    { "zero-libc-sec-gate-588",     NULL,                                "integration/security-audit-gate/gs_zero_libc_sec_gate.elf", ".", NULL },
    { "mjs-diff-13",                "integration/test-mjs-core-gate",    "./gs_test_mjs_diff_vectors.elf",                          NULL, NULL },
    { "om-integration-suite-13",    "integration/office-managers/gate",  "./om_integration_suite_gate.elf",                         NULL, NULL },
    { "om-policy-verifiers-57",     "integration/office-managers-zero-libc/gate", "./om_policy_verifiers_suite_gate.elf",           NULL, NULL },
    { "vscode-suite-4",             "integration/vscode-zero-libc/gate", "./vscode_suite_gate.elf",                                 "--root", ".." },
    { "om-eval-all-347",            "integration/office-managers-zero-libc", "./gs_om_eval_gate.elf",                               "--all", "." },
    { "nr-closure-selftest",        "integration/native-runtime-closure/gate", "./gs_native_runtime_closure_gate.elf",              "--selftest", NULL },
    { "nr-engines-selftest",        "integration/native-runtime-engines/gate", "./gs_native_runtime_engines_gate.elf",              "--selftest", NULL },
    { "nr-engines-15-selftest",     "integration/native-runtime-engines-other/gate", "./gs_native_runtime_all_15_gate.elf",         "--selftest", NULL },
    { "nr-engines-9-selftest",      "integration/native-runtime-engines-part2/gate", "./gs_native_runtime_engines_9_gate.elf",      "--selftest", NULL },
    { "native-extra-selftest",      "integration/native-extra-zero-libc/gate", "./native_extra_suite_gate.elf",                     "--selftest", NULL },
    { "native-subsystems-selftest", "integration/native-subsystems-zero-libc/gate", "./native_subsystems_suite_gate.elf",           "--selftest", NULL },
    { "src-adapters-selftest",      "integration/src-adapters-stdlib-zero-libc/gate", "./src_adapters_suite_gate.elf",              "--selftest", NULL }
};
#define NUM_STAGES (sizeof(STAGES) / sizeof(STAGES[0]))

static int run_stage(const char *root, const struct stage *s, uint64_t *elapsed_ms) {
    char chdir_path[512], bin_path[512];
    if (s->cwd_rel) {
        join_path(chdir_path, sizeof(chdir_path), root, s->cwd_rel);
        join_path(bin_path, sizeof(bin_path), chdir_path, s->bin_rel + 2);
    } else {
        size_t i = 0;
        while (root[i] && i + 1 < sizeof(chdir_path)) { chdir_path[i] = root[i]; i++; }
        chdir_path[i] = 0;
        join_path(bin_path, sizeof(bin_path), root, s->bin_rel);
    }

    int probe = (int)sc3(SYS_open, (long)bin_path, O_RDONLY | O_NOFOLLOW, 0);
    if (probe < 0) { *elapsed_ms = 0; return 126; }
    (void)sc1(SYS_close, probe);

    uint64_t t0 = now_us();
    long pid = sc1(SYS_fork, 0);
    if (pid < 0) { *elapsed_ms = 0; return 127; }
    if (pid == 0) {
        if (sc1(SYS_chdir, (long)chdir_path) != 0) (void)sc1(SYS_exit, 125);
        int devnull = (int)sc3(SYS_open, (long)"/dev/null", O_WRONLY, 0);
        if (devnull >= 0) {
            (void)sc2(SYS_dup2, devnull, 1);
            (void)sc2(SYS_dup2, devnull, 2);
            (void)sc1(SYS_close, devnull);
        }
        char *argv[4];
        argv[0] = (char *)s->bin_rel;
        if (s->arg1 && s->arg2) { argv[1] = (char *)s->arg1; argv[2] = (char *)s->arg2; argv[3] = NULL; }
        else if (s->arg1) { argv[1] = (char *)s->arg1; argv[2] = NULL; argv[3] = NULL; }
        else { argv[1] = NULL; argv[2] = NULL; argv[3] = NULL; }
        char *envp[1] = { NULL };
        (void)sc3(SYS_execve, (long)s->bin_rel, (long)argv, (long)envp);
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

static int run_scalar16_case(const char *bin_path, const int64_t args[16], int64_t *out_val) {
    int probe = (int)sc3(SYS_open, (long)bin_path, O_RDONLY | O_NOFOLLOW, 0);
    if (probe < 0) return -1;
    (void)sc1(SYS_close, probe);

    int in_p[2] = { -1, -1 };
    int out_p[2] = { -1, -1 };
    if (sc1(SYS_pipe, (long)in_p) != 0) return -2;
    if (sc1(SYS_pipe, (long)out_p) != 0) {
        (void)sc1(SYS_close, in_p[0]);
        (void)sc1(SYS_close, in_p[1]);
        return -2;
    }

    long pid = sc1(SYS_fork, 0);
    if (pid < 0) {
        (void)sc1(SYS_close, in_p[0]); (void)sc1(SYS_close, in_p[1]);
        (void)sc1(SYS_close, out_p[0]); (void)sc1(SYS_close, out_p[1]);
        return -3;
    }
    if (pid == 0) {
        (void)sc2(SYS_dup2, in_p[0], 0);
        (void)sc2(SYS_dup2, out_p[1], 1);
        int devnull = (int)sc3(SYS_open, (long)"/dev/null", O_WRONLY, 0);
        if (devnull >= 0) { (void)sc2(SYS_dup2, devnull, 2); (void)sc1(SYS_close, devnull); }
        (void)sc1(SYS_close, in_p[0]); (void)sc1(SYS_close, in_p[1]);
        (void)sc1(SYS_close, out_p[0]); (void)sc1(SYS_close, out_p[1]);
        char *av[2] = { (char *)bin_path, NULL };
        char *envp[1] = { NULL };
        (void)sc3(SYS_execve, (long)bin_path, (long)av, (long)envp);
        (void)sc1(SYS_exit, 124);
    }

    (void)sc1(SYS_close, in_p[0]);
    (void)sc1(SYS_close, out_p[1]);

    const uint8_t *wbuf = (const uint8_t *)args;
    size_t woff = 0, wlen = 16 * 8;
    while (woff < wlen) {
        long w = sc3(SYS_write, in_p[1], (long)(wbuf + woff), (long)(wlen - woff));
        if (w <= 0) break;
        woff += (size_t)w;
    }
    (void)sc1(SYS_close, in_p[1]);

    uint8_t rbuf[8];
    size_t roff = 0;
    while (roff < 8) {
        long r = sc3(SYS_read, out_p[0], (long)(rbuf + roff), (long)(8 - roff));
        if (r <= 0) break;
        roff += (size_t)r;
    }
    (void)sc1(SYS_close, out_p[0]);

    int status = 0;
    long wr = sc4(SYS_wait4, pid, (long)&status, 0, 0);
    if (wr < 0 || (status & 0x7f) != 0) return -4;
    int rc = (status >> 8) & 0xff;
    if (rc != 0 || roff != 8) return -5;

    uint64_t u = 0;
    for (int i = 0; i < 8; i++) u |= ((uint64_t)rbuf[i]) << (i * 8);
    *out_val = (int64_t)u;
    return 0;
}

static int run_argv_rc(const char *bin_path, char *const av[]) {
    int probe = (int)sc3(SYS_open, (long)bin_path, O_RDONLY | O_NOFOLLOW, 0);
    if (probe < 0) return 126;
    (void)sc1(SYS_close, probe);
    long pid = sc1(SYS_fork, 0);
    if (pid < 0) return 127;
    if (pid == 0) {
        int devnull = (int)sc3(SYS_open, (long)"/dev/null", O_WRONLY, 0);
        if (devnull >= 0) {
            (void)sc2(SYS_dup2, devnull, 1);
            (void)sc2(SYS_dup2, devnull, 2);
            (void)sc1(SYS_close, devnull);
        }
        char *envp[1] = { NULL };
        (void)sc3(SYS_execve, (long)bin_path, (long)av, (long)envp);
        (void)sc1(SYS_exit, 124);
    }
    int status = 0;
    long wr = sc4(SYS_wait4, pid, (long)&status, 0, 0);
    if (wr < 0) return 123;
    if ((status & 0x7f) != 0) return 128 + (status & 0x7f);
    return (status >> 8) & 0xff;
}

static int stage_http_ipv6_ws_contract(const char *root, uint64_t *elapsed_ms) {
    char bin[512];
    join_path(bin, sizeof(bin), root, "integration/native-http-ipv6-zero-libc/gs_http_ipv6_ws_contract_gate.elf");
    static const struct { int64_t v[16]; int64_t want; } CASES[] = {
        { { 2,16,256,8080,1,128,1,200,1,1,1,0,0,0,0,0 }, 0 },
        { { 10,28,256,443,1,128,1,101,1,1,1,1,24,1,1,64 }, 0 },
        { { 99,16,256,8080,1,128,1,200,1,1,1,0,0,0,0,0 }, 1201 },
        { { 10,28,128,443,1,128,1,101,1,1,1,1,24,1,1,64 }, 1202 },
        { { 2,16,256,0,1,128,1,200,1,1,1,0,0,0,0,0 }, 1203 },
        { { 2,16,256,8080,1,128,1,404,1,1,1,0,0,0,0,0 }, 1204 },
        { { 2,16,256,8080,1,128,1,200,0,1,1,0,0,0,0,0 }, 1205 },
        { { 2,16,256,8080,1,128,1,200,1,1,2,0,0,0,0,0 }, 1206 },
        { { 10,28,256,443,1,128,1,101,1,1,1,1,12,1,1,64 }, 1207 },
        { { 10,28,256,443,1,128,1,101,1,1,1,1,24,7,1,64 }, 1208 }
    };
    uint64_t t0 = now_us();
    int fail = 0;
    for (size_t i = 0; i < sizeof(CASES) / sizeof(CASES[0]); i++) {
        int64_t got = -1;
        if (run_scalar16_case(bin, CASES[i].v, &got) != 0 || got != CASES[i].want) { fail = 1; break; }
    }
    uint64_t t1 = now_us();
    *elapsed_ms = (t1 >= t0) ? ((t1 - t0) / 1000ULL) : 0ULL;
    return fail;
}

static int stage_verify_suite_contract(const char *root, uint64_t *elapsed_ms) {
    char bin[512];
    join_path(bin, sizeof(bin), root, "integration/native-verify-suite-zero-libc/gs_verify_suite_contract_gate.elf");
    static const struct { int64_t v[16]; int64_t want; } CASES[] = {
        { { 5,200000,0,0,0,1000,25,25000,50,0,100,50,10,4,6,1 }, 0 },
        { { 5,200000,0,0,0,0,25,0,-10,0,100,0,4,10,6,1 }, 0 },
        { { 5,200000,0,0,0,-5,10,0,150,0,100,100,-3,7,10,1 }, 0 },
        { { 4,200000,0,0,0,1000,25,25000,50,0,100,50,10,4,6,1 }, 1301 },
        { { 5,200000,1,0,0,1000,25,25000,50,0,100,50,10,4,6,1 }, 1302 },
        { { 5,200000,0,0,0,1000,25,999,50,0,100,50,10,4,6,1 }, 1303 },
        { { 5,200000,0,0,0,1000,25,25000,50,0,100,99,10,4,6,1 }, 1304 },
        { { 5,200000,0,0,0,1000,25,25000,50,0,100,50,10,4,99,1 }, 1305 },
        { { 5,200000,0,0,0,1000,25,25000,50,0,100,50,10,4,6,0 }, 1308 }
    };
    uint64_t t0 = now_us();
    int fail = 0;
    for (size_t i = 0; i < sizeof(CASES) / sizeof(CASES[0]); i++) {
        int64_t got = -1;
        if (run_scalar16_case(bin, CASES[i].v, &got) != 0 || got != CASES[i].want) { fail = 1; break; }
    }
    uint64_t t1 = now_us();
    *elapsed_ms = (t1 >= t0) ? ((t1 - t0) / 1000ULL) : 0ULL;
    return fail;
}

static int stage_v7_harness_contract(const char *root, uint64_t *elapsed_ms) {
    char hbin[512], v7bin[512], miss[512];
    join_path(hbin, sizeof(hbin), root, "integration/all-trees-master-gate/gs_v7_test_harness.elf");
    join_path(v7bin, sizeof(v7bin), root, "integration/all-trees-master-gate/gs_all_trees_master_gate_v7.elf");
    join_path(miss, sizeof(miss), root, "integration/does-not-exist-stage");
    uint64_t t0 = now_us();
    char *av_usage[2] = { hbin, NULL };
    int rc_usage = run_argv_rc(hbin, av_usage);
    char *av_miss[4] = { hbin, v7bin, miss, NULL };
    int rc_miss = run_argv_rc(hbin, av_miss);
    char *av_pin[4] = { v7bin, "verify-pinned", (char *)root, NULL };
    int rc_pin = run_argv_rc(v7bin, av_pin);
    uint64_t t1 = now_us();
    *elapsed_ms = (t1 >= t0) ? ((t1 - t0) / 1000ULL) : 0ULL;
    if (rc_usage != 2) return 1;
    if (rc_miss != 3) return 2;
    if (rc_pin != 0 && rc_pin != 10 && rc_pin != 20) return 3;
    return 0;
}

static int stage_gates_bin_manifest(const char *root, uint64_t *ms) {
    uint64_t t0 = now_us();
    char dir[512];
    join_path(dir, sizeof(dir), root, "selfhost-pure-gs/gates/bin");
    int rc = verify_manifest_dir(dir);
    *ms = (now_us() >= t0) ? ((now_us() - t0) / 1000ULL) : 0ULL;
    return rc;
}

int main(int argc, char **argv) {
    if (argc >= 3 && s_eq(argv[1], "--verify-manifest")) {
        return verify_manifest_dir(argv[2]);
    }
    const char *root = (argc >= 2) ? argv[1] : ".";
    uint64_t t0 = now_us();
    uint64_t pass = 0, fail = 0;

    for (size_t i = 0; i < NUM_STAGES; i++) {
        uint64_t ms = 0;
        int rc = run_stage(root, &STAGES[i], &ms);
        if (rc == 0) { pass++; put_s("PASS "); }
        else { fail++; put_s("FAIL "); }
        put_s(STAGES[i].name);
        put_s(" rc="); put_u64((uint64_t)rc);
        put_s(" ms="); put_u64(ms); put_s("\n");
    }

    {
        static const struct { const char *name; int (*fn)(const char *, uint64_t *); } EXTRA[] = {
            { "http-ipv6-ws-contract-10", stage_http_ipv6_ws_contract },
            { "verify-suite-contract-9",  stage_verify_suite_contract },
            { "v7-harness-cli-contract",  stage_v7_harness_contract },
            { "gates-bin-manifest-4",     stage_gates_bin_manifest }
        };
        for (size_t i = 0; i < 4; i++) {
            uint64_t ms = 0;
            int rc = EXTRA[i].fn(root, &ms);
            if (rc == 0) { pass++; put_s("PASS "); }
            else { fail++; put_s("FAIL "); }
            put_s(EXTRA[i].name);
            put_s(" rc="); put_u64((uint64_t)rc);
            put_s(" ms="); put_u64(ms); put_s("\n");
        }
    }

    char self_dir[512];
    join_path(self_dir, sizeof(self_dir), root, "integration/all-trees-master-gate");
    int mrc = verify_manifest_dir(self_dir);

    uint64_t wall_ms = (now_us() >= t0) ? ((now_us() - t0) / 1000ULL) : 0ULL;
    put_s("GS_ALL_TREES_CI_GATE pass="); put_u64(pass);
    put_s(" fail="); put_u64(fail);
    put_s(" total="); put_u64((uint64_t)(NUM_STAGES + 4));
    put_s(" manifest_rc="); put_u64((uint64_t)mrc);
    put_s(" wall_ms="); put_u64(wall_ms);
    put_s(" env=empty o_nofollow=0400000\n");

    return (fail == 0 && mrc == 0) ? 0 : (mrc == 2 ? 2 : 1);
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
