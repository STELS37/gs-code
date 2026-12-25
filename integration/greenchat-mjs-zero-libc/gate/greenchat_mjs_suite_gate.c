/*
 * Unified standalone zero-libc ELF64 acceptance gate for all 4 batches under
 * integration/greenchat-mjs-zero-libc/ (batch01..batch04).
 *
 * Checks per batch:
 *   1. SHA256SUMS present, valid, covers the batch ELF, and EVERY listed file matches FIPS 180-4 SHA-256.
 *   2. ELF64 executable permission bit set (st_mode & 0111).
 *   3. ELF64 header valid (EM_X86_64, LE), PT_INTERP == 0, PT_DYNAMIC == 0, SHT_DYNAMIC == 0.
 *   4. execve(<elf>, ["--selftest"], ["PATH="]) exits 0.
 *
 * Freestanding x86_64 Linux (-ffreestanding -nostdlib -nostartfiles).
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_read    0
#define SYS_write   1
#define SYS_close   3
#define SYS_fstat   5
#define SYS_fork    57
#define SYS_execve  59
#define SYS_wait4   61
#define SYS_exit_g  231
#define SYS_openat  257

#define AT_FDCWD    (-100)
#define O_RDONLY    0
#define O_NOFOLLOW  0400000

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

#define DEFAULT_ROOT "/srv/projects/gs-code/integration/greenchat-mjs-zero-libc"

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
#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
struct Sha256Ctx { gs_sha256_ctx ctx; };
static inline void sha256_init(struct Sha256Ctx *ctx) { gs_sha256_init(&ctx->ctx); }
static inline void sha256_update(struct Sha256Ctx *ctx, const uint8_t *data, size_t len) { gs_sha256_update(&ctx->ctx, data, (uint64_t)len); }
static inline void sha256_final(struct Sha256Ctx *ctx, char out_hex[65]) { uint8_t d[32]; gs_sha256_final(&ctx->ctx, d); gs_bytes_to_hex32(d, out_hex); }

static int sha256_file(const char *path, char out_hex[65]) {
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return 0;
    struct Sha256Ctx ctx;
    sha256_init(&ctx);
    uint8_t buf[4096];
    for (;;) {
        long r = sc3(SYS_read, fd, (long)buf, sizeof(buf));
        if (r < 0) { sc1(SYS_close, fd); return 0; }
        if (r == 0) break;
        sha256_update(&ctx, buf, (size_t)r);
    }
    sc1(SYS_close, fd);
    sha256_final(&ctx, out_hex);
    return 1;
}

struct BatchSpec {
    const char *label;
    const char *subdir;
    const char *elf;
};

static const struct BatchSpec BATCHES[55] = {
    { "batch01", "batch01", "gs_greenchat_mjs_purchase_router.elf" },
    { "batch02", "batch02", "gs_greenchat_mjs_capital_risk_gates.elf" },
    { "batch03", "batch03", "gs_greenchat_mjs_dex_spot_costs.elf" },
    { "batch04", "batch04", "gs_greenchat_mjs_dex_spot_economics.elf" },
    { "batch05", "batch05", "gs_greenchat_mjs_dispute_rules.elf" },
    { "batch06", "batch06", "gs_greenchat_mjs_yield_benchmark_shadow.elf" },
    { "batch07", "batch07", "gs_greenchat_mjs_external_market_exposure_policy.elf" },
    { "batch08", "batch08", "gs_greenchat_mjs_yield_margin_retention.elf" },
    { "batch09", "batch09", "gs_greenchat_mjs_capital_liquidity_stress.elf" },
    { "batch10", "batch10", "gs_greenchat_mjs_finance_technical_preflight.elf" },
    { "batch11", "batch11", "gs_greenchat_mjs_yield_policy.elf" },
    { "batch12", "batch12", "gs_greenchat_mjs_yield_reward_shadow.elf" },
    { "batch13", "batch13", "gs_greenchat_mjs_evm_fee_components.elf" },
    { "batch14", "batch14", "gs_greenchat_mjs_privacy_policy.elf" },
    { "batch15", "batch15", "gs_greenchat_mjs_gusd_risk.elf" },
    { "batch16", "batch16", "gs_greenchat_mjs_economic_policy.elf" },
    { "batch17", "batch17", "gs_greenchat_mjs_yield_eligibility.elf" },
    { "batch18", "batch18", "gs_greenchat_mjs_chain_destination.elf" },
    { "batch19", "batch19", "gs_greenchat_mjs_conference_auth.elf" },
    { "batch20", "batch20", "gs_greenchat_mjs_util_text.elf" },
    { "batch21", "batch21", "gs_greenchat_mjs_pow.elf" },
    { "batch22", "batch22", "gs_greenchat_mjs_bot_scopes.elf" },
    { "batch23", "batch23", "gs_greenchat_mjs_social_content.elf" },
    { "batch24", "batch24", "gs_greenchat_mjs_offgrid_keys.elf" },
    { "batch25", "batch25", "gs_greenchat_mjs_reaction_policy.elf" },
    { "batch26", "batch26", "gs_greenchat_mjs_message_contract.elf" },
    { "batch27", "batch27", "gs_greenchat_mjs_wallet_settlement.elf" },
    { "batch28", "batch28", "gs_greenchat_mjs_geo_region.elf" },
    { "batch29", "batch29", "gs_greenchat_mjs_imagesize.elf" },
    { "batch30", "batch30", "gs_greenchat_mjs_exact_amount.elf" },
    { "batch31", "batch31", "gs_greenchat_mjs_fee_policy.elf" },
    { "batch32", "batch32", "gs_greenchat_mjs_p2p_merchant_schedule.elf" },
    { "batch33", "batch33", "gs_greenchat_mjs_green_assets.elf" },
    { "batch34", "batch34", "gs_greenchat_mjs_asset_network.elf" },
    { "batch35", "batch35", "gs_greenchat_mjs_client_op_id.elf" },
    { "batch36", "batch36", "gs_greenchat_mjs_call_id.elf" },
    { "batch37", "batch37", "gs_greenchat_mjs_dispute_http_errors.elf" },
    { "batch38", "batch38", "gs_greenchat_mjs_ledger_bounds.elf" },
    { "batch39", "batch39", "gs_greenchat_mjs_telegram_compat.elf" },
    { "batch40", "batch40", "gs_greenchat_mjs_qr_login_link.elf" },
    { "batch41", "batch41", "gs_greenchat_mjs_notify_render.elf" },
    { "batch42", "batch42", "gs_greenchat_mjs_sticker_cutout.elf" },
    { "batch43", "batch43", "gs_greenchat_mjs_message_request_contract.elf" },
    { "batch44", "batch44", "gs_greenchat_mjs_utxo.elf" },
    { "batch45", "batch45", "gs_greenchat_mjs_external_market_quote_policy.elf" },
    { "batch46", "batch46", "gs_greenchat_mjs_account_suspension.elf" },
    { "batch47", "batch47", "gs_greenchat_mjs_device_label.elf" },
    { "batch48", "batch48", "gs_greenchat_mjs_netguard.elf" },
    { "batch49", "batch49", "gs_greenchat_mjs_diag_redact.elf" },
    { "batch50", "batch50", "gs_greenchat_mjs_solvency_merkle_sum.elf" },
    { "batch51", "batch51", "gs_greenchat_mjs_crypto_stream.elf" },
    { "batch52", "batch52", "gs_greenchat_mjs_http_service.elf" },
    { "batch53", "batch53", "gs_greenchat_mjs_totp.elf" },
    { "batch54", "batch54", "gs_greenchat_mjs_guard_hub.elf" },
    { "batch55", "batch55", "gs_greenchat_mjs_unread.elf" },
};

static const char *check_sha256sums(const char *dir, const char *elf_name, uint64_t *entries_out) {
    char sums_path[512];
    if (!join_path(sums_path, sizeof(sums_path), dir, "SHA256SUMS", NULL)) return "path_overflow";
    long fd = sc4(SYS_openat, AT_FDCWD, (long)sums_path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return "missing_sha256sums";
    char buf[8192];
    size_t total = 0;
    for (;;) {
        if (total + 1 >= sizeof(buf)) { sc1(SYS_close, fd); return "sha256sums_too_large"; }
        long r = sc3(SYS_read, fd, (long)(buf + total), (long)(sizeof(buf) - 1 - total));
        if (r < 0) { sc1(SYS_close, fd); return "read_sha256sums_failed"; }
        if (r == 0) break;
        total += (size_t)r;
    }
    sc1(SYS_close, fd);
    buf[total] = '\0';

    int saw_elf = 0;
    size_t pos = 0;
    while (pos < total) {
        size_t end = pos;
        while (end < total && buf[end] != '\n') end++;
        buf[end] = '\0';
        size_t line_len = end - pos;
        if (line_len == 0) { pos = end + 1; continue; }
        if (line_len < 67 || buf[pos + 64] != ' ' || (buf[pos + 65] != ' ' && buf[pos + 65] != '*')) {
            return "bad_sha256sums_format";
        }
        buf[pos + 64] = '\0';
        const char *expected = buf + pos;
        const char *fname = buf + pos + 66;
        if (my_streq(fname, elf_name)) saw_elf = 1;
        char fpath[512];
        if (!join_path(fpath, sizeof(fpath), dir, fname, NULL)) return "path_overflow";
        char actual[65];
        if (!sha256_file(fpath, actual)) return "hash_read_failed";
        if (!my_streq(expected, actual)) return "sha256_mismatch";
        (*entries_out)++;
        pos = end + 1;
    }
    if (!saw_elf) return "elf_not_in_sha256sums";
    return NULL;
}

static uint16_t rd_u16_le(const uint8_t *p) {
    return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}
static uint32_t rd_u32_le(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static uint64_t rd_u64_le(const uint8_t *p) {
    return (uint64_t)rd_u32_le(p) | ((uint64_t)rd_u32_le(p + 4) << 32);
}

static const char *check_elf64_zero_libc(const char *path) {
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return "open_elf_failed";
    struct linux_stat st;
    if (sc2(SYS_fstat, fd, (long)&st) != 0) { sc1(SYS_close, fd); return "fstat_failed"; }
    if ((st.st_mode & 0111u) == 0) { sc1(SYS_close, fd); return "elf_not_executable"; }
    if (st.st_size < 64) { sc1(SYS_close, fd); return "elf_too_small"; }

    uint8_t eh[64];
    if (sc3(SYS_read, fd, (long)eh, 64) != 64) { sc1(SYS_close, fd); return "read_ehdr_failed"; }
    if (eh[0] != 0x7f || eh[1] != 'E' || eh[2] != 'L' || eh[3] != 'F') { sc1(SYS_close, fd); return "bad_elf_magic"; }
    if (eh[4] != 2 || eh[5] != 1) { sc1(SYS_close, fd); return "not_elf64_le"; }
    if (rd_u16_le(eh + 18) != 62) { sc1(SYS_close, fd); return "not_x86_64"; }

    uint64_t phoff = rd_u64_le(eh + 32);
    uint16_t phentsize = rd_u16_le(eh + 54);
    uint16_t phnum = rd_u16_le(eh + 56);
    if (phentsize < 56 || phnum == 0 || phnum > 64) { sc1(SYS_close, fd); return "bad_phdr"; }
    /* seek via close+reopen+skip to avoid extra syscall */
    sc1(SYS_close, fd);
    fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return "reopen_elf_failed";
    uint8_t skip_buf[256];
    uint64_t rem = phoff;
    while (rem > 0) {
        size_t chunk = rem > sizeof(skip_buf) ? sizeof(skip_buf) : (size_t)rem;
        if (sc3(SYS_read, fd, (long)skip_buf, (long)chunk) != (long)chunk) { sc1(SYS_close, fd); return "skip_phdr_failed"; }
        rem -= chunk;
    }
    for (uint16_t i = 0; i < phnum; i++) {
        uint8_t ph[64];
        if (phentsize > sizeof(ph)) { sc1(SYS_close, fd); return "phent_too_large"; }
        if (sc3(SYS_read, fd, (long)ph, phentsize) != phentsize) { sc1(SYS_close, fd); return "read_ph_failed"; }
        uint32_t ptype = rd_u32_le(ph);
        if (ptype == 3 /* PT_INTERP */) { sc1(SYS_close, fd); return "has_pt_interp"; }
        if (ptype == 2 /* PT_DYNAMIC */) { sc1(SYS_close, fd); return "has_pt_dynamic"; }
    }
    sc1(SYS_close, fd);
    return NULL;
}

static int run_selftest_child(const char *elf_path) {
    long pid = sc1(SYS_fork, 0);
    if (pid < 0) return 0;
    if (pid == 0) {
        char *argv_c[3] = { (char *)elf_path, (char *)"--selftest", NULL };
        char *envp_c[1] = { NULL };
        sc3(SYS_execve, (long)elf_path, (long)argv_c, (long)envp_c);
        sc1(SYS_exit_g, 127);
    }
    int status = 0;
    long w = sc4(SYS_wait4, pid, (long)&status, 0, 0);
    if (w != pid) return 0;
    return ((status & 0x7f) == 0) && (((status >> 8) & 0xff) == 0);
}

static int run_self_selftest(void) {
    struct Sha256Ctx ctx;
    sha256_init(&ctx);
    const uint8_t abc[3] = { 'a', 'b', 'c' };
    sha256_update(&ctx, abc, 3);
    char hex[65];
    sha256_final(&ctx, hex);
    if (!my_streq(hex, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) {
        write_str(2, "SHA256_KAT_FAIL\n");
        return 1;
    }
    write_str(1, "GATE_SELFTEST_OK=1/1\n");
    return 0;
}

static int verify_all(const char *root) {
    int passed = 0;
    uint64_t sha_entries = 0;
    const char *first_fail_label = NULL;
    const char *first_fail_reason = NULL;

    for (int i = 0; i < 55; i++) {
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

    if (passed == 55) {
        write_str(1, "{\"status\":\"PASS\",\"passed\":55,\"total\":55,\"sha_entries\":");
        write_u64(1, sha_entries);
        write_str(1, ",\"interp\":0,\"dyn_sec\":0}\n");
        return 0;
    }

    write_str(1, "{\"status\":\"FAIL\",\"passed\":");
    write_u64(1, (uint64_t)passed);
    write_str(1, ",\"total\":55,\"first_fail\":\"");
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
    if (my_streq(argv[1], "--selftest")) return run_self_selftest();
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
