#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc ELF64 unified acceptance gate for all 10 gate ELFs
 * across integration/src-adapters-stdlib-zero-libc (Phases 1-5):
 *   - Embedded FIPS 180-4 SHA-256
 *   - openat(O_RDONLY | O_NOFOLLOW) + fstat regular/exec/exact-size check
 *   - ELF64 x86-64 ET_EXEC header check (PT_INTERP=0, PT_DYNAMIC=0)
 *   - Direct fork/execve/wait4 with empty envp running --selftest
 *
 * Modes:
 *   --selftest
 *   --verify-all <base-dir>
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage error
 *   30  = selftest failure
 *   201 = open / symlink failure
 *   202 = fstat / exec-bit / size mismatch
 *   203 = SHA-256 digest mismatch
 *   204 = ELF64 header / PT_INTERP / PT_DYNAMIC failure
 *   205 = child --selftest execution failure
 */

#define SYS_READ   0
#define SYS_CLOSE  3
#define SYS_FSTAT  5
#define SYS_FORK   57
#define SYS_EXECVE 59
#define SYS_EXIT   60
#define SYS_WAIT4  61
#define SYS_OPENAT 257

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0400000

#define S_IFMT     0170000u
#define S_IFREG    0100000u

#define MAX_ELF_BYTES 65536u

/* Linux x86-64 struct stat */
struct kstat {
    uint64_t st_dev;
    uint64_t st_ino;
    uint64_t st_nlink;
    uint32_t st_mode;
    uint32_t st_uid;
    uint32_t st_gid;
    uint32_t __pad0;
    uint64_t st_rdev;
    int64_t  st_size;
    int64_t  st_blksize;
    int64_t  st_blocks;
    uint64_t st_atime;
    uint64_t st_atime_nsec;
    uint64_t st_mtime;
    uint64_t st_mtime_nsec;
    uint64_t st_ctime;
    uint64_t st_ctime_nsec;
    int64_t  __unused[3];
};

static inline int64_t sc0(int64_t n) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sc1(int64_t n, int64_t a1) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sc2(int64_t n, int64_t a1, int64_t a2) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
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

static int join_path(const char *dir, const char *rel, char *out, uint64_t cap) {
    uint64_t ld = gs_cstr_len(dir);
    uint64_t lr = gs_cstr_len(rel);
    uint64_t pos = 0;
    if (ld == 0 || lr == 0) return 0;
    int need_slash = (dir[ld - 1] != '/');
    if (ld + (uint64_t)need_slash + lr + 1 > cap) return 0;
    for (uint64_t i = 0; i < ld; i++) out[pos++] = dir[i];
    if (need_slash) out[pos++] = '/';
    for (uint64_t i = 0; i < lr; i++) out[pos++] = rel[i];
    out[pos] = '\0';
    return 1;
}

/* ---- FIPS 180-4 SHA-256 ---- */

static const uint32_t SHA_K[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static inline uint32_t rotr32(uint32_t x, uint32_t r) { return (x >> r) | (x << (32u - r)); }

static void sha256_compress(uint32_t st[8], const uint8_t blk[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)blk[i * 4 + 0] << 24) |
               ((uint32_t)blk[i * 4 + 1] << 16) |
               ((uint32_t)blk[i * 4 + 2] << 8)  |
               ((uint32_t)blk[i * 4 + 3]);
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >> 3);
        uint32_t s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >> 10);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    uint32_t a = st[0], b = st[1], c = st[2], d = st[3];
    uint32_t e = st[4], f = st[5], g = st[6], h = st[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = h + S1 + ch + SHA_K[i] + w[i];
        uint32_t S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        uint32_t t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = c; c = b; b = a; a = t1 + t2;
    }
    st[0] += a; st[1] += b; st[2] += c; st[3] += d;
    st[4] += e; st[5] += f; st[6] += g; st[7] += h;
}

static void sha256_hex(const uint8_t *data, uint64_t len, char out_hex[65]) {
    uint32_t st[8] = {
        0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,
        0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u
    };
    uint64_t pos = 0;
    while (pos + 64u <= len) {
        sha256_compress(st, data + pos);
        pos += 64u;
    }
    uint8_t blk[64];
    uint64_t rem = len - pos;
    for (uint64_t i = 0; i < 64u; i++) blk[i] = 0;
    for (uint64_t i = 0; i < rem; i++) blk[i] = data[pos + i];
    blk[rem] = 0x80u;
    if (rem >= 56u) {
        sha256_compress(st, blk);
        for (uint64_t i = 0; i < 64u; i++) blk[i] = 0;
    }
    uint64_t bits = len * 8u;
    for (int i = 0; i < 8; i++) blk[63 - i] = (uint8_t)(bits >> (i * 8));
    sha256_compress(st, blk);

    static const char HEX[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++) {
        uint32_t v = st[i];
        out_hex[i * 8 + 0] = HEX[(v >> 28) & 15u];
        out_hex[i * 8 + 1] = HEX[(v >> 24) & 15u];
        out_hex[i * 8 + 2] = HEX[(v >> 20) & 15u];
        out_hex[i * 8 + 3] = HEX[(v >> 16) & 15u];
        out_hex[i * 8 + 4] = HEX[(v >> 12) & 15u];
        out_hex[i * 8 + 5] = HEX[(v >> 8)  & 15u];
        out_hex[i * 8 + 6] = HEX[(v >> 4)  & 15u];
        out_hex[i * 8 + 7] = HEX[v & 15u];
    }
    out_hex[64] = '\0';
}

/* ---- ELF64 static zero-libc header validator ---- */

static inline uint16_t rd16(const uint8_t *p) {
    return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}
static inline uint64_t rd64(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i] << (i * 8));
    return v;
}
static inline uint32_t rd32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

static int check_elf64_static(const uint8_t *buf, uint64_t len) {
    if (len < 64u) return 0;
    if (buf[0] != 0x7Fu || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2u || buf[5] != 1u) return 0; /* ELFCLASS64, ELFDATA2LSB */
    if (rd16(buf + 16) != 2u) return 0;         /* ET_EXEC */
    if (rd16(buf + 18) != 62u) return 0;        /* EM_X86_64 */
    uint64_t phoff = rd64(buf + 32);
    uint16_t phentsize = rd16(buf + 54);
    uint16_t phnum = rd16(buf + 56);
    if (phentsize < 4u || phnum == 0u) return 0;
    for (uint16_t i = 0; i < phnum; i++) {
        uint64_t off = phoff + (uint64_t)i * (uint64_t)phentsize;
        if (off + 4u > len) return 0;
        uint32_t p_type = rd32(buf + off);
        if (p_type == 3u || p_type == 2u) return 0; /* PT_INTERP or PT_DYNAMIC */
    }
    return 1;
}

typedef uint8_t  u8;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;
static inline i64 gs_sys_openat(i64 d, const char *p, i64 f, i64 m) { return sc4(SYS_OPENAT, d, (int64_t)p, f, m); }
static inline i64 gs_sys_fstat(i64 fd, void *st) { return sc2(SYS_FSTAT, fd, (int64_t)st); }
static inline i64 gs_sys_read(i64 fd, void *b, u64 n) { return sc3(SYS_READ, fd, (int64_t)b, (int64_t)n); }
static inline i64 gs_sys_close(i64 fd) { return sc1(SYS_CLOSE, fd); }
static inline int gs_hex_nib(char c) {
    return (c >= '0' && c <= '9') ? (c - '0') : (c - 'a' + 10);
}
static inline void gs_sha256(const u8 *d, u64 n, u8 out[32]) {
    char h[65];
    sha256_hex(d, n, h);
    for (u64 i = 0; i < 32u; i++) {
        out[i] = (u8)((gs_hex_nib(h[i * 2u]) << 4) | gs_hex_nib(h[i * 2u + 1u]));
    }
}
static inline void gs_hex_encode(const u8 *s, u64 n, u8 *dst) {
    static const char H[] = "0123456789abcdef";
    for (u64 i = 0; i < n; i++) { dst[i*2] = (u8)H[(s[i]>>4)&0x0fu]; dst[i*2+1] = (u8)H[s[i]&0x0fu]; }
}
#include "../../../selfhost-pure-gs/gates/gs_manifest_check.h"
static u8 g_mbuf[16384];

typedef struct {
    const char *rel_path;
} gate_entry;

static const gate_entry GATES[] = {
    { "stdlib_targets_gate.elf" },
    { "adapters_pure_logic_gate.elf" },
    { "phase2/http_method_shape_gate.elf" },
    { "phase2/py_path_guard_gate.elf" },
    { "phase3/ts_type_scanner_gate.elf" },
    { "phase3/cache_residency_utf16_gate.elf" },
    { "phase4/migration_proof_op_gate.elf" },
    { "phase4/flow_layout_gate.elf" },
    { "phase5/diag_reuse_gate.elf" },
    { "phase5/py_migration_type_gate.elf" },
};
#define N_GATES ((uint64_t)(sizeof(GATES) / sizeof(GATES[0])))

static uint8_t g_elf_buf[MAX_ELF_BYTES];

static int run_child_selftest(const char *path) {
    int64_t pid = sc0(SYS_FORK);
    if (pid < 0) return -1;
    if (pid == 0) {
        char *argv_c[3];
        char *envp_c[1];
        argv_c[0] = (char *)path;
        argv_c[1] = (char *)"--selftest";
        argv_c[2] = 0;
        envp_c[0] = 0;
        /* Suppress child stdout to keep unified output crisp */
        int64_t devnull = sc3(SYS_OPENAT, AT_FDCWD, (int64_t)"/dev/null", 1 /* O_WRONLY */);
        if (devnull >= 0) {
            (void)sc2(33 /* SYS_DUP2 */, devnull, 1);
            (void)sc1(SYS_CLOSE, devnull);
        }
        (void)sc3(SYS_EXECVE, (int64_t)path, (int64_t)argv_c, (int64_t)envp_c);
        (void)sc1(SYS_EXIT, 127);
    }
    int status = 0;
    int64_t w = sc4(SYS_WAIT4, pid, (int64_t)&status, 0, 0);
    if (w != pid) return -1;
    /* WIFEXITED && WEXITSTATUS == 0 */
    if ((status & 0x7F) != 0) return -1;
    return ((status >> 8) & 0xFF) == 0 ? 0 : -1;
}

static int run_selftest(void) {
    char h[65];
    sha256_hex((const uint8_t *)"", 0, h);
    if (!cstr_eq(h, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 30;
    sha256_hex((const uint8_t *)"abc", 3, h);
    if (!cstr_eq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return 30;
    if (N_GATES != 10u) return 30;
    write_cstr(1, "SRC_ADAPTERS_SUITE_GATE_SELFTEST=PASS sha256=OK gates=10\n");
    return 0;
}

static int verify_all(const char *base_dir) {
    char path[512];
    uint64_t passed = 0;
    for (uint64_t i = 0; i < N_GATES; i++) {
        if (!join_path(base_dir, GATES[i].rel_path, path, sizeof(path))) return 201;
        int64_t fd = sc3(SYS_OPENAT, AT_FDCWD, (int64_t)path, O_RDONLY | O_NOFOLLOW);
        if (fd < 0) {
            write_cstr(2, "FAIL_OPEN=");
            write_cstr(2, GATES[i].rel_path);
            write_cstr(2, "\n");
            return 201;
        }
        struct kstat st;
        if (sc2(SYS_FSTAT, fd, (int64_t)&st) < 0 ||
            (st.st_mode & S_IFMT) != S_IFREG ||
            (st.st_mode & 0111u) == 0u ||
            st.st_size < 4096 ||
            (uint64_t)st.st_size > MAX_ELF_BYTES) {
            (void)sc1(SYS_CLOSE, fd);
            write_cstr(2, "FAIL_STAT=");
            write_cstr(2, GATES[i].rel_path);
            write_cstr(2, "\n");
            return 202;
        }
        uint64_t total = 0, need = (uint64_t)st.st_size;
        while (total < need) {
            int64_t n = sc3(SYS_READ, fd, (int64_t)(g_elf_buf + total), (int64_t)(need - total));
            if (n <= 0) { (void)sc1(SYS_CLOSE, fd); return 202; }
            total += (uint64_t)n;
        }
        (void)sc1(SYS_CLOSE, fd);

        if (gs_manifest_verify_file(path, g_elf_buf, total, g_mbuf, sizeof(g_mbuf)) != 0) {
            write_cstr(2, "FAIL_SHA256=");
            write_cstr(2, GATES[i].rel_path);
            write_cstr(2, "\n");
            return 203;
        }
        if (!check_elf64_static(g_elf_buf, total)) {
            write_cstr(2, "FAIL_ELF64=");
            write_cstr(2, GATES[i].rel_path);
            write_cstr(2, "\n");
            return 204;
        }
        if (run_child_selftest(path) != 0) {
            write_cstr(2, "FAIL_EXEC=");
            write_cstr(2, GATES[i].rel_path);
            write_cstr(2, "\n");
            return 205;
        }
        passed++;
    }
    write_cstr(1, "SRC_ADAPTERS_SUITE_GATE=PASS:");
    write_u64(1, passed);
    write_cstr(1, "/");
    write_u64(1, N_GATES);
    write_cstr(1, " FAIL:0\n");
    return 0;
}

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];
    if (cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();
    if (cstr_eq(cmd, "--verify-all") && argc == 3) return verify_all(argv[2]);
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
