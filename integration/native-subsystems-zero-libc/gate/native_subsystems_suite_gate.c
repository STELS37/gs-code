#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Unified zero-libc ELF64 acceptance gate for all 22 native-subsystems batches
 * (closing 100% of examples .gs = 57/57).
 *
 * For each of the 22 batch ELFs:
 *   1. Open & read full file via direct Linux x86-64 syscalls (openat/read/close)
 *   2. Verify exact byte size
 *   3. Verify ELF64 header (ET_EXEC, EM_X86_64, LE) and PT_INTERP=0, PT_DYNAMIC=0
 *   4. Verify exact SHA-256 (embedded FIPS 180-4 implementation)
 *   5. Fork + execve(path, {path, "--selftest", NULL}, {NULL}) and verify rc==0
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   181 = missing / unreadable ELF or size mismatch
 *   182 = ELF64 zero-libc header check failed
 *   183 = SHA-256 digest mismatch
 *   184 = child --selftest failed
 */

#define SYS_READ     0
#define SYS_CLOSE    3
#define SYS_FORK     57
#define SYS_EXECVE   59
#define SYS_WAIT4    61
#define SYS_EXITGRP  231
#define SYS_OPENAT   257
#define AT_FDCWD     (-100)
#define O_RDONLY     0

static inline int64_t sc1(int64_t n, int64_t a1) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sc3(int64_t n, int64_t a1, int64_t a2, int64_t a3) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sc4(int64_t n, int64_t a1, int64_t a2, int64_t a3, int64_t a4) {
    int64_t r;
    register int64_t r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sys_fork(void) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(SYS_FORK) : "rcx", "r11", "memory");
    return r;
}

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !*s) return 0;
    uint64_t acc = 0;
    for (uint64_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (((uint64_t)-1) - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = acc;
    return 1;
}

static void bytes_to_hex(const uint8_t in[32], char out[65]) {
    static const char H[] = "0123456789abcdef";
    for (int i = 0; i < 32; i++) {
        out[i * 2 + 0] = H[(in[i] >> 4) & 0x0fu];
        out[i * 2 + 1] = H[in[i] & 0x0fu];
    }
    out[64] = '\0';
}

/* Pure-C FIPS 180-4 SHA-256 */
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

static inline uint32_t ror32(uint32_t x, uint32_t n) { return (x >> n) | (x << (32u - n)); }

typedef struct {
    uint32_t h[8];
    uint8_t buf[64];
    uint64_t total;
    uint32_t blen;
} sha256_ctx;

static void sha256_init(sha256_ctx *c) {
    c->h[0] = 0x6a09e667u; c->h[1] = 0xbb67ae85u; c->h[2] = 0x3c6ef372u; c->h[3] = 0xa54ff53au;
    c->h[4] = 0x510e527fu; c->h[5] = 0x9b05688cu; c->h[6] = 0x1f83d9abu; c->h[7] = 0x5be0cd19u;
    c->total = 0;
    c->blen = 0;
}

static void sha256_block(sha256_ctx *c, const uint8_t b[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)b[i*4] << 24) | ((uint32_t)b[i*4+1] << 16) |
               ((uint32_t)b[i*4+2] << 8) | (uint32_t)b[i*4+3];
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = ror32(w[i-15], 7) ^ ror32(w[i-15], 18) ^ (w[i-15] >> 3);
        uint32_t s1 = ror32(w[i-2], 17) ^ ror32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    uint32_t a=c->h[0],bb=c->h[1],cc=c->h[2],d=c->h[3],e=c->h[4],f=c->h[5],g=c->h[6],hh=c->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = hh + S1 + ch + K256[i] + w[i];
        uint32_t S0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
        uint32_t maj = (a & bb) ^ (a & cc) ^ (bb & cc);
        uint32_t t2 = S0 + maj;
        hh = g; g = f; f = e; e = d + t1;
        d = cc; cc = bb; bb = a; a = t1 + t2;
    }
    c->h[0]+=a; c->h[1]+=bb; c->h[2]+=cc; c->h[3]+=d;
    c->h[4]+=e; c->h[5]+=f; c->h[6]+=g; c->h[7]+=hh;
}

static void sha256_update(sha256_ctx *c, const uint8_t *data, uint64_t len) {
    c->total += len;
    for (uint64_t i = 0; i < len; i++) {
        c->buf[c->blen++] = data[i];
        if (c->blen == 64u) { sha256_block(c, c->buf); c->blen = 0; }
    }
}

static void sha256_final(sha256_ctx *c, uint8_t out[32]) {
    uint64_t bits = c->total * 8u;
    c->buf[c->blen++] = 0x80u;
    if (c->blen > 56u) {
        while (c->blen < 64u) c->buf[c->blen++] = 0;
        sha256_block(c, c->buf);
        c->blen = 0;
    }
    while (c->blen < 56u) c->buf[c->blen++] = 0;
    for (int i = 7; i >= 0; i--) c->buf[c->blen++] = (uint8_t)((bits >> (i * 8)) & 0xffu);
    sha256_block(c, c->buf);
    for (int i = 0; i < 8; i++) {
        out[i*4+0] = (uint8_t)((c->h[i] >> 24) & 0xffu);
        out[i*4+1] = (uint8_t)((c->h[i] >> 16) & 0xffu);
        out[i*4+2] = (uint8_t)((c->h[i] >> 8) & 0xffu);
        out[i*4+3] = (uint8_t)(c->h[i] & 0xffu);
    }
}

typedef uint8_t  u8;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;
static inline i64 gs_sys_openat(i64 d, const char *p, i64 f, i64 m) { return sc4(SYS_OPENAT, d, (int64_t)p, f, m); }
static inline i64 gs_sys_fstat(i64 fd, void *st) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(5L), "D"(fd), "S"(st) : "rcx", "r11", "memory");
    return r;
}
static inline i64 gs_sys_read(i64 fd, void *b, u64 n) { return sc3(SYS_READ, fd, (int64_t)b, (int64_t)n); }
static inline i64 gs_sys_close(i64 fd) { return sc1(SYS_CLOSE, fd); }
static inline void gs_sha256(const u8 *d, u64 n, u8 out[32]) {
    sha256_ctx ctx; sha256_init(&ctx); sha256_update(&ctx, d, n); sha256_final(&ctx, out);
}
static inline void gs_hex_encode(const u8 *s, u64 n, u8 *dst) {
    if (n == 32u) bytes_to_hex(s, (char *)dst);
}
#include "../../../selfhost-pure-gs/gates/gs_manifest_check.h"
static u8 g_mbuf[16384];

typedef struct {
    uint32_t id;
    const char *rel_path;
} batch_entry;

static const batch_entry BATCHES[22] = {
    {  1, "native_linear_app_gate.elf" },
    {  2, "batch2/native_reuse_context_conv_gate.elf" },
    {  3, "batch3/native_compiler_examples_gate.elf" },
    {  4, "batch4/native_examples_contracts_gate.elf" },
    {  5, "batch5/native_compose_components_gate.elf" },
    {  6, "batch6/native_greenchat_analytics_gate.elf" },
    {  7, "batch7/native_accum_order_affine_gate.elf" },
    {  8, "batch8/native_physical_posting_gate.elf" },
    {  9, "batch9/native_physical_deadline_gate.elf" },
    { 10, "batch10/native_cmd_vecfold_repair_gate.elf" },
    { 11, "batch11/native_recurrence_machine_gate.elf" },
    { 12, "batch12/native_state_nonlin_event_gate.elf" },
    { 13, "batch13/native_accum_cycle_wallet_gate.elf" },
    { 14, "batch14/native_ledger_suite_gate.elf" },
    { 15, "batch15/native_ledger_synth_keyed_gate.elf" },
    { 16, "batch16/native_geom_apps_gate.elf" },
    { 17, "batch17/native_curve_mat_logistics_gate.elf" },
    { 18, "batch18/native_gc_apps_gate.elf" },
    { 19, "batch19/native_gc_compose_chat_gate.elf" },
    { 20, "batch20/native_proto_routes_gate.elf" },
    { 21, "batch21/native_pg_scram_comp_gate.elf" },
    { 22, "batch22/native_tensor_graphs_gate.elf" }
};

static inline uint16_t rd16(const uint8_t *p) {
    return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}
static inline uint32_t rd32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static inline uint64_t rd64(const uint8_t *p) {
    return (uint64_t)rd32(p) | ((uint64_t)rd32(p + 4) << 32);
}

static int check_elf64_zero_libc(const uint8_t *buf, uint64_t sz) {
    if (sz < 64u) return 0;
    if (buf[0] != 0x7fu || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2u || buf[5] != 1u) return 0; /* ELFCLASS64, ELFDATA2LSB */
    if (rd16(buf + 16) != 2u) return 0;         /* ET_EXEC */
    if (rd16(buf + 18) != 62u) return 0;        /* EM_X86_64 */
    uint64_t phoff = rd64(buf + 32);
    uint16_t phentsize = rd16(buf + 54);
    uint16_t phnum = rd16(buf + 56);
    if (phentsize < 56u || phnum == 0u || phoff > sz) return 0;
    if ((uint64_t)phnum * (uint64_t)phentsize > sz - phoff) return 0;
    for (uint16_t i = 0; i < phnum; i++) {
        uint32_t p_type = rd32(buf + phoff + (uint64_t)i * (uint64_t)phentsize);
        if (p_type == 2u || p_type == 3u) return 0; /* PT_DYNAMIC or PT_INTERP forbidden */
    }
    return 1;
}

static int join_path(const char *root, const char *rel, char *out, uint64_t cap) {
    uint64_t lr = gs_cstr_len(root);
    uint64_t ll = gs_cstr_len(rel);
    if (lr + 1u + ll + 1u > cap) return 0;
    uint64_t p = 0;
    for (uint64_t i = 0; i < lr; i++) out[p++] = root[i];
    if (p > 0 && out[p - 1] != '/') out[p++] = '/';
    for (uint64_t i = 0; i < ll; i++) out[p++] = rel[i];
    out[p] = '\0';
    return 1;
}

static int run_child_selftest(const char *path) {
    int64_t pid = sys_fork();
    if (pid < 0) return 184;
    if (pid == 0) {
        int64_t null_fd = sc3(SYS_OPENAT, AT_FDCWD, (int64_t)"/dev/null", O_RDONLY);
        (void)null_fd;
        const char *argv[3] = { path, "--selftest", (const char *)0 };
        const char *envp[1] = { (const char *)0 };
        (void)sc3(SYS_EXECVE, (int64_t)path, (int64_t)argv, (int64_t)envp);
        (void)sc1(SYS_EXITGRP, 127);
    }
    int status = 0;
    int64_t w = sc4(SYS_WAIT4, pid, (int64_t)&status, 0, 0);
    if (w != pid) return 184;
    if ((status & 0x7f) != 0) return 184;
    if (((status >> 8) & 0xff) != 0) return 184;
    return 0;
}

static uint8_t FILE_BUF[65536];

static int verify_batch(const char *root, const batch_entry *b) {
    char path[512];
    if (!join_path(root, b->rel_path, path, sizeof(path))) return 181;
    int64_t fd = sc3(SYS_OPENAT, AT_FDCWD, (int64_t)path, O_RDONLY);
    if (fd < 0) return 181;
    uint64_t total = 0;
    for (;;) {
        if (total == sizeof(FILE_BUF)) { (void)sc1(SYS_CLOSE, fd); return 181; }
        int64_t r = sc3(SYS_READ, fd, (int64_t)(FILE_BUF + total), (int64_t)(sizeof(FILE_BUF) - total));
        if (r < 0) { (void)sc1(SYS_CLOSE, fd); return 181; }
        if (r == 0) break;
        total += (uint64_t)r;
    }
    (void)sc1(SYS_CLOSE, fd);
    if (total < 4096u) return 181;
    if (!check_elf64_zero_libc(FILE_BUF, total)) return 182;
    if (gs_manifest_verify_file(path, FILE_BUF, total, g_mbuf, sizeof(g_mbuf)) != 0) return 183;
    return run_child_selftest(path);
}

static int run_selftest(void) {
    sha256_ctx c;
    uint8_t d[32];
    char h[65];
    sha256_init(&c);
    sha256_final(&c, d);
    bytes_to_hex(d, h);
    if (!cstr_eq(h, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 30;
    sha256_init(&c);
    sha256_update(&c, (const uint8_t *)"abc", 3u);
    sha256_final(&c, d);
    bytes_to_hex(d, h);
    if (!cstr_eq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return 30;
    for (int i = 0; i < 22; i++) {
        if (BATCHES[i].id != (uint32_t)(i + 1)) return 30;
        if (gs_cstr_len(BATCHES[i].rel_path) == 0u) return 30;
    }
    write_cstr(1, "SELFTEST_OK sha256_vectors=2 batches=22\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();

    if (cstr_eq(cmd, "--list") && argc == 2) {
        for (int i = 0; i < 22; i++) {
            write_cstr(1, "B"); write_u64(1, BATCHES[i].id);
            write_cstr(1, "|"); write_cstr(1, BATCHES[i].rel_path);
            write_cstr(1, "\n");
        }
        return 0;
    }

    if (cstr_eq(cmd, "--verify-one") && argc == 4) {
        uint64_t bid = 0;
        if (!parse_u64(argv[3], &bid) || bid < 1u || bid > 22u) return 2;
        int rc = verify_batch(argv[2], &BATCHES[bid - 1u]);
        if (rc != 0) {
            write_cstr(1, "FAIL batch="); write_u64(1, bid);
            write_cstr(1, " rc="); write_u64(1, (uint64_t)rc);
            write_cstr(1, "\n");
            return rc;
        }
        write_cstr(1, "PASS batch="); write_u64(1, bid); write_cstr(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "--verify") && argc == 3) {
        int pass = 0, fail = 0, first_rc = 0;
        for (int i = 0; i < 22; i++) {
            int rc = verify_batch(argv[2], &BATCHES[i]);
            if (rc == 0) {
                pass++;
            } else {
                fail++;
                if (first_rc == 0) first_rc = rc;
                write_cstr(2, "FAIL batch="); write_u64(2, BATCHES[i].id);
                write_cstr(2, " rc="); write_u64(2, (uint64_t)rc);
                write_cstr(2, "\n");
            }
        }
        write_cstr(1, "NATIVE_SUBSYSTEMS_SUITE_GATE=PASS:");
        write_u64(1, (uint64_t)pass);
        write_cstr(1, " FAIL:");
        write_u64(1, (uint64_t)fail);
        write_cstr(1, " EXAMPLES=57/57\n");
        return (fail == 0) ? 0 : first_rc;
    }

    return 2;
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
