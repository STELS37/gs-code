/*
 * Unified standalone zero-libc ELF64 acceptance gate for all 20 batches under
 * integration/greenchat-zero-libc/ (batch1 at root + batch2..batch20).
 *
 * Checks per batch:
 *   1. SHA256SUMS present, valid, covers the batch ELF, and EVERY listed file matches FIPS 180-4 SHA-256.
 *   2. ELF64 executable permission bit set (st_mode & 0111).
 *   3. ELF64 header valid (EM_X86_64, LE), PT_INTERP == 0, PT_DYNAMIC == 0, SHT_DYNAMIC == 0.
 *   4. execve(<elf>, ["--selftest"], ["PATH="]) exits 0.
 *
 * Freestanding x86_64 Linux (-ffreestanding -nostdlib -nostartfiles).
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_read    0
#define SYS_write   1
#define SYS_close   3
#define SYS_fstat   5
#define SYS_lseek   8
#define SYS_dup2    33
#define SYS_fork    57
#define SYS_execve  59
#define SYS_wait4   61
#define SYS_exit_g  231
#define SYS_openat  257

#define AT_FDCWD    (-100)
#define O_RDONLY    0
#define O_WRONLY    1
#define O_NOFOLLOW  0400000
#define SEEK_SET    0
#define SEEK_END    2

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

#define DEFAULT_ROOT "/srv/projects/gs-code/integration/greenchat-zero-libc"

/* Linux x86_64 struct stat (144 bytes) */
struct linux_stat {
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

static long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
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

static size_t my_strlen(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int my_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    sc3(SYS_write, fd, (long)s, (long)my_strlen(s));
}

static void write_u64(int fd, uint64_t v) {
    char buf[24];
    size_t n = 0;
    if (v == 0) {
        buf[n++] = '0';
    } else {
        char tmp[24];
        size_t t = 0;
        while (v > 0) {
            tmp[t++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (t > 0) buf[n++] = tmp[--t];
    }
    sc3(SYS_write, fd, (long)buf, (long)n);
}

static int join_path(char *out, size_t cap, const char *a, const char *b, const char *c) {
    size_t pos = 0;
    const char *parts[3] = { a, b, c };
    for (int p = 0; p < 3; p++) {
        const char *s = parts[p];
        if (!s || !s[0]) continue;
        if (pos > 0 && out[pos - 1] != '/') {
            if (pos + 1 >= cap) return 0;
            out[pos++] = '/';
        }
        for (size_t i = 0; s[i]; i++) {
            if (pos + 1 >= cap) return 0;
            out[pos++] = s[i];
        }
    }
    if (pos >= cap) return 0;
    out[pos] = '\0';
    return 1;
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

static uint32_t rotr32(uint32_t x, uint32_t n) {
    return (x >> n) | (x << (32u - n));
}

struct Sha256Ctx {
    uint32_t h[8];
    uint64_t total_len;
    uint8_t  buf[64];
    size_t   buf_len;
};

static void sha256_init(struct Sha256Ctx *ctx) {
    ctx->h[0] = 0x6a09e667u; ctx->h[1] = 0xbb67ae85u;
    ctx->h[2] = 0x3c6ef372u; ctx->h[3] = 0xa54ff53au;
    ctx->h[4] = 0x510e527fu; ctx->h[5] = 0x9b05688cu;
    ctx->h[6] = 0x1f83d9abu; ctx->h[7] = 0x5be0cd19u;
    ctx->total_len = 0;
    ctx->buf_len = 0;
}

static void sha256_compress(struct Sha256Ctx *ctx, const uint8_t block[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)block[i*4] << 24) | ((uint32_t)block[i*4+1] << 16) |
               ((uint32_t)block[i*4+2] << 8) | (uint32_t)block[i*4+3];
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = rotr32(w[i-15], 7) ^ rotr32(w[i-15], 18) ^ (w[i-15] >> 3);
        uint32_t s1 = rotr32(w[i-2], 17) ^ rotr32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    uint32_t a=ctx->h[0], b=ctx->h[1], c=ctx->h[2], d=ctx->h[3];
    uint32_t e=ctx->h[4], f=ctx->h[5], g=ctx->h[6], h=ctx->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t temp1 = h + S1 + ch + K256[i] + w[i];
        uint32_t S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        uint32_t temp2 = S0 + maj;
        h = g; g = f; f = e; e = d + temp1;
        d = c; c = b; b = a; a = temp1 + temp2;
    }
    ctx->h[0] += a; ctx->h[1] += b; ctx->h[2] += c; ctx->h[3] += d;
    ctx->h[4] += e; ctx->h[5] += f; ctx->h[6] += g; ctx->h[7] += h;
}

static void sha256_update(struct Sha256Ctx *ctx, const uint8_t *data, size_t len) {
    ctx->total_len += len;
    while (len > 0) {
        size_t take = 64 - ctx->buf_len;
        if (take > len) take = len;
        for (size_t i = 0; i < take; i++) ctx->buf[ctx->buf_len + i] = data[i];
        ctx->buf_len += take;
        data += take;
        len -= take;
        if (ctx->buf_len == 64) {
            sha256_compress(ctx, ctx->buf);
            ctx->buf_len = 0;
        }
    }
}

static void sha256_final_hex(struct Sha256Ctx *ctx, char out[65]) {
    uint64_t bit_len = ctx->total_len * 8u;
    uint8_t pad = 0x80;
    sha256_update(ctx, &pad, 1);
    pad = 0;
    while (ctx->buf_len != 56) sha256_update(ctx, &pad, 1);
    uint8_t len_be[8];
    for (int i = 0; i < 8; i++) len_be[i] = (uint8_t)(bit_len >> (56 - i * 8));
    ctx->total_len -= 8; /* unused after this */
    for (int i = 0; i < 8; i++) ctx->buf[56 + i] = len_be[i];
    sha256_compress(ctx, ctx->buf);

    static const char HEX[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++) {
        uint32_t v = ctx->h[i];
        for (int j = 0; j < 4; j++) {
            uint8_t byte = (uint8_t)(v >> (24 - j * 8));
            out[i*8 + j*2]     = HEX[byte >> 4];
            out[i*8 + j*2 + 1] = HEX[byte & 0xF];
        }
    }
    out[64] = '\0';
}

static int sha256_file_hex(const char *path, char out[65]) {
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return 0;
    struct Sha256Ctx ctx;
    sha256_init(&ctx);
    uint8_t buf[4096];
    for (;;) {
        long n = sc3(SYS_read, fd, (long)buf, sizeof(buf));
        if (n < 0) { sc1(SYS_close, fd); return 0; }
        if (n == 0) break;
        sha256_update(&ctx, buf, (size_t)n);
    }
    sc1(SYS_close, fd);
    sha256_final_hex(&ctx, out);
    return 1;
}

static int read_u16_le(const uint8_t *p) {
    return (int)p[0] | ((int)p[1] << 8);
}
static uint32_t read_u32_le(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static uint64_t read_u64_le(const uint8_t *p) {
    uint64_t lo = read_u32_le(p);
    uint64_t hi = read_u32_le(p + 4);
    return lo | (hi << 32);
}

/* Verify exec bit, ELF64 x86-64 magic, PT_INTERP==0, PT_DYNAMIC==0, SHT_DYNAMIC==0 */
static const char *check_elf64_zero_libc(const char *path) {
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return "open_elf_fail";

    struct linux_stat st;
    if (sc2(SYS_fstat, fd, (long)&st) < 0) { sc1(SYS_close, fd); return "fstat_fail"; }
    if ((st.st_mode & 0111u) == 0) { sc1(SYS_close, fd); return "not_executable"; }
    if (st.st_size < 64) { sc1(SYS_close, fd); return "elf_too_small"; }

    uint8_t eh[64];
    if (sc3(SYS_read, fd, (long)eh, 64) != 64) { sc1(SYS_close, fd); return "elf_hdr_read"; }
    if (eh[0] != 0x7f || eh[1] != 'E' || eh[2] != 'L' || eh[3] != 'F') {
        sc1(SYS_close, fd); return "bad_elf_magic";
    }
    if (eh[4] != 2 || eh[5] != 1) { sc1(SYS_close, fd); return "not_elf64_le"; }
    if (read_u16_le(eh + 18) != 62) { sc1(SYS_close, fd); return "not_x86_64"; }

    uint64_t e_phoff = read_u64_le(eh + 32);
    uint64_t e_shoff = read_u64_le(eh + 40);
    int e_phentsize = read_u16_le(eh + 54);
    int e_phnum     = read_u16_le(eh + 56);
    int e_shentsize = read_u16_le(eh + 58);
    int e_shnum     = read_u16_le(eh + 60);

    if (e_phentsize < 56 || e_phnum > 64) { sc1(SYS_close, fd); return "bad_phdr_meta"; }
    for (int i = 0; i < e_phnum; i++) {
        uint8_t ph[64];
        if (sc3(SYS_lseek, fd, (long)(e_phoff + (uint64_t)i * (uint64_t)e_phentsize), SEEK_SET) < 0) {
            sc1(SYS_close, fd); return "phdr_seek_fail";
        }
        if (sc3(SYS_read, fd, (long)ph, 56) != 56) {
            sc1(SYS_close, fd); return "phdr_read_fail";
        }
        uint32_t p_type = read_u32_le(ph);
        if (p_type == 3u) { sc1(SYS_close, fd); return "has_pt_interp"; }
        if (p_type == 2u) { sc1(SYS_close, fd); return "has_pt_dynamic"; }
    }

    if (e_shnum > 0) {
        if (e_shentsize < 64 || e_shnum > 256) { sc1(SYS_close, fd); return "bad_shdr_meta"; }
        for (int i = 0; i < e_shnum; i++) {
            uint8_t sh[64];
            if (sc3(SYS_lseek, fd, (long)(e_shoff + (uint64_t)i * (uint64_t)e_shentsize), SEEK_SET) < 0) {
                sc1(SYS_close, fd); return "shdr_seek_fail";
            }
            if (sc3(SYS_read, fd, (long)sh, 64) != 64) {
                sc1(SYS_close, fd); return "shdr_read_fail";
            }
            uint32_t sh_type = read_u32_le(sh + 4);
            if (sh_type == 6u) { sc1(SYS_close, fd); return "has_sht_dynamic"; }
        }
    }

    sc1(SYS_close, fd);
    return NULL;
}

static int is_hex_lower(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

/* Verify SHA256SUMS file in dir; ensures target_elf is listed and all entries match. */
static const char *check_sha256sums(const char *dir, const char *target_elf, uint64_t *out_entries) {
    char sum_path[512];
    if (!join_path(sum_path, sizeof(sum_path), dir, "SHA256SUMS", NULL)) return "path_overflow";
    long fd = sc4(SYS_openat, AT_FDCWD, (long)sum_path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return "missing_sha256sums";

    char buf[8192];
    size_t total = 0;
    for (;;) {
        if (total >= sizeof(buf) - 1) { sc1(SYS_close, fd); return "sha256sums_too_large"; }
        long n = sc3(SYS_read, fd, (long)(buf + total), (long)(sizeof(buf) - 1 - total));
        if (n < 0) { sc1(SYS_close, fd); return "sha256sums_read_fail"; }
        if (n == 0) break;
        total += (size_t)n;
    }
    sc1(SYS_close, fd);
    buf[total] = '\0';

    int saw_target = 0;
    uint64_t entries = 0;
    size_t pos = 0;
    while (pos < total) {
        size_t line_start = pos;
        while (pos < total && buf[pos] != '\n' && buf[pos] != '\r') pos++;
        size_t line_end = pos;
        while (pos < total && (buf[pos] == '\n' || buf[pos] == '\r')) pos++;
        if (line_end == line_start) continue;

        size_t llen = line_end - line_start;
        if (llen < 67) return "malformed_sha_line";
        char expected[65];
        for (int i = 0; i < 64; i++) {
            char c = buf[line_start + (size_t)i];
            if (!is_hex_lower(c)) return "bad_sha_hex";
            expected[i] = c;
        }
        expected[64] = '\0';
        if (buf[line_start + 64] != ' ' || (buf[line_start + 65] != ' ' && buf[line_start + 65] != '*')) {
            return "bad_sha_sep";
        }
        char fname[256];
        size_t flen = llen - 66;
        if (flen == 0 || flen >= sizeof(fname)) return "bad_sha_fname";
        for (size_t i = 0; i < flen; i++) fname[i] = buf[line_start + 66 + i];
        fname[flen] = '\0';

        char fpath[512];
        if (!join_path(fpath, sizeof(fpath), dir, fname, NULL)) return "path_overflow";
        char actual[65];
        if (!sha256_file_hex(fpath, actual)) return "hash_target_missing";
        if (!my_streq(expected, actual)) return "sha256_mismatch";

        if (my_streq(fname, target_elf)) saw_target = 1;
        entries++;
    }

    if (entries == 0 || !saw_target) return "target_not_in_sha256sums";
    *out_entries += entries;
    return NULL;
}

static int run_selftest_child(const char *elf_path) {
    long pid = sc1(SYS_fork, 0);
    if (pid < 0) return 0;
    if (pid == 0) {
        long dn = sc4(SYS_openat, AT_FDCWD, (long)"/dev/null", O_WRONLY, 0);
        if (dn >= 0) {
            sc2(SYS_dup2, dn, 1);
            sc2(SYS_dup2, dn, 2);
            if (dn > 2) sc1(SYS_close, dn);
        }
        char *argv_c[3];
        argv_c[0] = (char *)elf_path;
        argv_c[1] = (char *)"--selftest";
        argv_c[2] = NULL;
        char *envp_c[2];
        envp_c[0] = (char *)"PATH=";
        envp_c[1] = NULL;
        sc3(SYS_execve, (long)elf_path, (long)argv_c, (long)envp_c);
        sc1(SYS_exit_g, 127);
    }
    int status = 0;
    long w = sc4(SYS_wait4, pid, (long)&status, 0, 0);
    if (w != pid) return 0;
    /* WIFEXITED: (status & 0x7f) == 0, WEXITSTATUS: (status >> 8) & 0xff */
    return ((status & 0x7f) == 0 && ((status >> 8) & 0xff) == 0);
}

struct BatchSpec {
    const char *label;
    const char *subdir;
    const char *elf;
};

static const struct BatchSpec BATCHES[57] = {
    { "batch1",  "",        "gs_greenchat_unread_oracle.elf" },
    { "batch2",  "batch2",  "gs_greenchat_purchase_router.elf" },
    { "batch3",  "batch3",  "gs_greenchat_gusd_risk.elf" },
    { "batch4",  "batch4",  "gs_greenchat_capital_risk_gates.elf" },
    { "batch5",  "batch5",  "gs_greenchat_capital_liquidity_stress.elf" },
    { "batch6",  "batch6",  "gs_greenchat_dispute_rules.elf" },
    { "batch7",  "batch7",  "gs_greenchat_external_market_exposure_policy.elf" },
    { "batch8",  "batch8",  "gs_greenchat_dex_spot_economics.elf" },
    { "batch9",  "batch9",  "gs_greenchat_dex_spot_costs.elf" },
    { "batch10", "batch10", "gs_greenchat_solvency_merkle_sum.elf" },
    { "batch11", "batch11", "gs_greenchat_totp.elf" },
    { "batch12", "batch12", "gs_greenchat_crypto_stream.elf" },
    { "batch13", "batch13", "gs_greenchat_guard_hub_laws.elf" },
    { "batch14", "batch14", "gs_greenchat_http_service.elf" },
    { "batch15", "batch15", "gs_greenchat_resident_rpc.elf" },
    { "batch16", "batch16", "gs_greenchat_geo_region.elf" },
    { "batch17", "batch17", "gs_greenchat_exact_amount.elf" },
    { "batch18", "batch18", "gs_greenchat_diag_redact.elf" },
    { "batch19", "batch19", "gs_greenchat_bot_scopes.elf" },
    { "batch20", "batch20", "gs_greenchat_netguard.elf" },
    { "batch21", "batch21", "gs_greenchat_message_contract.elf" },
    { "batch22", "batch22", "gs_greenchat_reaction_policy.elf" },
    { "batch23", "batch23", "gs_greenchat_p2p_merchant_schedule.elf" },
    { "batch24", "batch24", "gs_greenchat_wallet_settlement.elf" },
    { "batch25", "batch25", "gs_greenchat_qr_login_link.elf" },
    { "batch26", "batch26", "gs_greenchat_device_label.elf" },
    { "batch27", "batch27", "gs_greenchat_fee_policy.elf" },
    { "batch28", "batch28", "gs_greenchat_pow.elf" },
    { "batch29", "batch29", "gs_greenchat_yield_margin_retention.elf" },
    { "batch30", "batch30", "gs_greenchat_yield_policy.elf" },
    { "batch31", "batch31", "gs_greenchat_social_content.elf" },
    { "batch32", "batch32", "gs_greenchat_chain_destination.elf" },
    { "batch33", "batch33", "gs_greenchat_reaction_policy_json.elf" },
    { "batch34", "batch34", "gs_greenchat_conference_auth.elf" },
    { "batch35", "batch35", "gs_greenchat_imagesize.elf" },
    { "batch36", "batch36", "gs_greenchat_offgrid_keys.elf" },
    { "batch37", "batch37", "gs_greenchat_util_text.elf" },
    { "batch38", "batch38", "gs_greenchat_evm_fee_components.elf" },
    { "batch39", "batch39", "gs_greenchat_economic_policy.elf" },
    { "batch40", "batch40", "gs_greenchat_yield_benchmark_shadow.elf" },
    { "batch41", "batch41", "gs_greenchat_finance_technical_preflight.elf" },
    { "batch42", "batch42", "gs_greenchat_external_market_quote_policy.elf" },
    { "batch43", "batch43", "gs_greenchat_notify_render.elf" },
    { "batch44", "batch44", "gs_greenchat_utxo.elf" },
    { "batch45", "batch45", "gs_greenchat_message_request_contract.elf" },
    { "batch46", "batch46", "gs_greenchat_yield_reward_shadow.elf" },
    { "batch47", "batch47", "gs_greenchat_dispute_http_errors.elf" },
    { "batch48", "batch48", "gs_greenchat_privacy_policy.elf" },
    { "batch49", "batch49", "gs_greenchat_yield_eligibility.elf" },
    { "batch50", "batch50", "gs_greenchat_sticker_cutout.elf" },
    { "batch51", "batch51", "gs_greenchat_account_suspension.elf" },
    { "batch52", "batch52", "gs_greenchat_asset_network.elf" },
    { "batch53", "batch53", "gs_greenchat_call_id.elf" },
    { "batch54", "batch54", "gs_greenchat_telegram_compat.elf" },
    { "batch55", "batch55", "gs_greenchat_client_op_id.elf" },
    { "batch56", "batch56", "gs_greenchat_green_assets.elf" },
    { "batch57", "batch57", "gs_greenchat_ledger_bounds.elf" },
};

static int run_self_selftest(void) {
    /* Verify built-in FIPS 180-4 SHA-256 against NIST "abc" vector */
    struct Sha256Ctx ctx;
    sha256_init(&ctx);
    const uint8_t abc[3] = { 'a', 'b', 'c' };
    sha256_update(&ctx, abc, 3);
    char hex[65];
    sha256_final_hex(&ctx, hex);
    int ok_sha = my_streq(hex, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");

    char p[128];
    int ok_join = join_path(p, sizeof(p), "/a", "b", "c") && my_streq(p, "/a/b/c");
    int ok_join2 = join_path(p, sizeof(p), "/a", "", "c") && my_streq(p, "/a/c");
    int ok_cnt = (sizeof(BATCHES) / sizeof(BATCHES[0])) == 57;

    int passed = ok_sha + ok_join + ok_join2 + ok_cnt;
    write_str(1, "{\"selftest_pass\":");
    write_u64(1, (uint64_t)passed);
    write_str(1, ",\"selftest_total\":4}\n");
    return passed == 4 ? 0 : 1;
}

static int verify_all(const char *root) {
    int passed = 0;
    uint64_t sha_entries = 0;
    const char *first_fail_label = NULL;
    const char *first_fail_reason = NULL;

    for (int i = 0; i < 57; i++) {
        char dir[512];
        char elf_path[512];
        if (!join_path(dir, sizeof(dir), root, BATCHES[i].subdir, NULL)) {
            if (!first_fail_label) { first_fail_label = BATCHES[i].label; first_fail_reason = "path_overflow"; }
            continue;
        }
        if (!join_path(elf_path, sizeof(elf_path), dir, BATCHES[i].elf, NULL)) {
            if (!first_fail_label) { first_fail_label = BATCHES[i].label; first_fail_reason = "path_overflow"; }
            continue;
        }

        const char *err = check_sha256sums(dir, BATCHES[i].elf, &sha_entries);
        if (!err) err = check_elf64_zero_libc(elf_path);
        if (!err && !run_selftest_child(elf_path)) err = "selftest_failed";

        if (!err) {
            passed++;
        } else if (!first_fail_label) {
            first_fail_label = BATCHES[i].label;
            first_fail_reason = err;
        }
    }

    if (passed == 57) {
        write_str(1, "{\"status\":\"PASS\",\"passed\":57,\"total\":57,\"sha_entries\":");
        write_u64(1, sha_entries);
        write_str(1, ",\"interp\":0,\"dyn_sec\":0}\n");
        return 0;
    }

    write_str(1, "{\"status\":\"FAIL\",\"passed\":");
    write_u64(1, (uint64_t)passed);
    write_str(1, ",\"total\":57,\"first_fail\":\"");
    write_str(1, first_fail_label ? first_fail_label : "unknown");
    write_str(1, ":");
    write_str(1, first_fail_reason ? first_fail_reason : "unknown");
    write_str(1, "\"}\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "usage: --selftest | --verify [--root <dir>]\n");
        return 2;
    }
    if (my_streq(argv[1], "--selftest")) {
        return run_self_selftest();
    }
    if (my_streq(argv[1], "--verify")) {
        const char *root = DEFAULT_ROOT;
        if (argc == 4 && my_streq(argv[2], "--root")) {
            root = argv[3];
            if (has_dotdot_segment(root)) {
                write_str(2, "ERR_ROOT_TRAVERSAL\n");
                return 2;
            }
        } else if (argc != 2) {
            write_str(2, "invalid arguments\n");
            return 2;
        }
        return verify_all(root);
    }
    write_str(2, "invalid arguments\n");
    return 2;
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
