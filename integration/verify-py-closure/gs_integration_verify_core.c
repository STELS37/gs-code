/*
 * gs_integration_verify_core.c — Standalone Zero-Libc Integration Verifier
 *
 * Replaces Python boilerplate across all 32 active integration verify suites
 * directories (45 scripts, 422 SHA256SUMS entries) with a single deterministic
 * zero-libc ELF64 engine linked directly with gs_rt_{fs,proc,arena,crypto}.s.
 *
 * Guarantees:
 *   - DET=true, INTERP=0, DYN_SEC=0, NEEDED=0, env -i PATH=""
 *   - O_NOFOLLOW (0400000) + O_CLOEXEC on every opened manifest & target file
 *   - Strict S_IFREG check via fstat & rel-path traversal rejection
 *   - Constant-time SHA-256 comparison (gs_ct_eq)
 *   - Direct ELF64 program-header check (PT_INTERP=0 && PT_DYNAMIC=0) on *.elf
 *   - Direct fork/execve(PATH="") behavioral parity probes on key suite cores
 *
 * Usage:
 *   gs_integration_verify_core.elf verify-all <repo_root>
 *   gs_integration_verify_core.elf verify-dir <dir_path>
 *   gs_integration_verify_core.elf verify-elf <elf_path>
 *   gs_integration_verify_core.elf --list
 *   gs_integration_verify_core.elf --selftest
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

/* Runtime imports: gs_rt_fs.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);

/* Runtime imports: gs_rt_proc.s */
extern i64 gs_sys_fork(void);
extern i64 gs_sys_pipe2(int fds[2], i64 flags);
extern i64 gs_sys_dup2(i64 oldfd, i64 newfd);
extern i64 gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern i64 gs_sys_wait4(i64 pid, int *status, i64 options, void *rusage);
extern i64 gs_sys_clock_gettime(i64 clk_id, void *tp);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* Runtime imports: gs_rt_arena.s */
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern i64  gs_ct_eq(const u8 *a, const u8 *b, u64 len);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD         (-100L)
#define O_RDONLY         0L
#define IV_O_NOFOLLOW    0400000L
#define IV_O_CLOEXEC     0x80000L
#define S_IFMT           0170000U
#define S_IFREG          0100000U
#define STAT_MODE_OFF    24UL
#define STAT_SIZE_OFF    48UL
#define CLOCK_MONOTONIC  1L

#define PT_DYNAMIC       2U
#define PT_INTERP        3U

#define MAX_FILE_BYTES   524288UL   /* 512 KiB (largest entry is 223,600 B) */
#define MAX_MAN_BYTES    65536UL    /* 64 KiB manifest cap */
#define MAX_PATH         1024UL
#define OUT_BUF_SZ       8192UL

static const char *const ACTIVE_DIRS[] = {
    "integration/apps-zero-libc",
    "integration/bench-examples-gs",
    "integration/core-tests-final-closure",
    "integration/core-tests-p121-130",
    "integration/core-tests-p131-140",
    "integration/core-tests-p141-150",
    "integration/core-tests-p151-160",
    "integration/core-tests-p161-170",
    "integration/evolution-core",
    "integration/evolution-transport",
    "integration/final-zero-legacy",
    "integration/greenchat-io-runtime",
    "integration/greenchat-io-wave1",
    "integration/greenchat-io-wave2",
    "integration/greenchat-io-wave3",
    "integration/greenchat-standalone",
    "integration/greenchat-zero-libc",
    "integration/http-zero-libc",
    "integration/live-node-audit",
    "integration/myvpn",
    "integration/native-checkers-zero-libc",
    "integration/native-extra-zero-libc",
    "integration/native-http-wire-zero-libc",
    "integration/native-json-zero-libc",
    "integration/native-runtime-closure",
    "integration/native-runtime-dispatch",
    "integration/native-runtime-engines",
    "integration/native-runtime-engines-other",
    "integration/native-runtime-engines-part2",
    "integration/pkg-cli-gs",
    "integration/slteshka",
    "integration/vscode-zero-libc",
};

#define NUM_ACTIVE_DIRS (sizeof(ACTIVE_DIRS) / sizeof(ACTIVE_DIRS[0]))

static u8 g_fbuf[MAX_FILE_BYTES];
static u8 g_mbuf[MAX_MAN_BYTES];
static u8 g_out1[OUT_BUF_SZ];
static u64 g_out1_len = 0;

static void out1_flush(void) {
    if (g_out1_len > 0) {
        (void)gs_sys_write_all(1, g_out1, g_out1_len);
        g_out1_len = 0;
    }
}

static void out1_write(const void *p, u64 n) {
    const u8 *s = (const u8 *)p;
    if (n >= OUT_BUF_SZ) {
        out1_flush();
        (void)gs_sys_write_all(1, s, n);
        return;
    }
    if (g_out1_len + n > OUT_BUF_SZ) {
        out1_flush();
    }
    for (u64 i = 0; i < n; i++) g_out1[g_out1_len + i] = s[i];
    g_out1_len += n;
}

static void out1_str(const char *s) {
    out1_write(s, gs_cstr_len(s));
}

static void out_u64_to(i64 fd, u64 v) {
    char buf[32];
    u64 pos = sizeof(buf);
    if (v == 0) {
        buf[--pos] = '0';
    } else {
        while (v > 0) {
            buf[--pos] = (char)('0' + (v % 10UL));
            v /= 10UL;
        }
    }
    if (fd == 1) out1_write(buf + pos, sizeof(buf) - pos);
    else (void)gs_sys_write_all(fd, buf + pos, sizeof(buf) - pos);
}

static void err_str(const char *s) {
    (void)gs_sys_write_all(2, s, gs_cstr_len(s));
}

static i64 fail_msg(const char *code, const char *detail, i64 rc) {
    out1_flush();
    err_str("ERR ");
    err_str(code);
    if (detail && detail[0] != '\0') {
        err_str(" ");
        err_str(detail);
    }
    err_str("\n");
    return rc;
}

static u16 rd_u16_le(const u8 *p) {
    return (u16)((u16)p[0] | ((u16)p[1] << 8));
}

static u32 rd_u32_le(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}

static u64 rd_u64_le(const u8 *p) {
    return (u64)rd_u32_le(p) | ((u64)rd_u32_le(p + 4UL) << 32);
}

static i64 cstr_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static i64 ends_with(const char *s, const char *suf) {
    u64 ls = gs_cstr_len(s);
    u64 lf = gs_cstr_len(suf);
    if (ls < lf) return 0;
    return gs_mem_eq((const u8 *)(s + (ls - lf)), (const u8 *)suf, lf);
}

static i64 contains_str(const char *hay, u64 hlen, const char *needle) {
    u64 nlen = gs_cstr_len(needle);
    if (nlen == 0) return 1;
    if (hlen < nlen) return 0;
    for (u64 i = 0; i + nlen <= hlen; i++) {
        if (gs_mem_eq((const u8 *)(hay + i), (const u8 *)needle, nlen) == 1) {
            return 1;
        }
    }
    return 0;
}

static i64 is_hex_lower_or_upper(u8 c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
}

static u8 to_lower_hex(u8 c) {
    if (c >= 'A' && c <= 'F') return (u8)(c + 32);
    return c;
}

static i64 starts_with(const char *s, const char *pre) {
    u64 ls = gs_cstr_len(s);
    u64 lp = gs_cstr_len(pre);
    if (ls < lp) return 0;
    return gs_mem_eq((const u8 *)s, (const u8 *)pre, lp);
}

static i64 reject_rel_path_mode(const char *rel, i64 allow_gc_sibling) {
    if (!rel || rel[0] == '\0') return 1;
    if (rel[0] == '/') return 1;
    const char *scan = rel;
    if (allow_gc_sibling) {
        if (starts_with(rel, "../greenchat-io-wave1/")) scan = rel + 22UL;
        else if (starts_with(rel, "../greenchat-io-wave2/")) scan = rel + 22UL;
        else if (starts_with(rel, "../greenchat-io-wave3/")) scan = rel + 22UL;
    }
    if (scan[0] == '\0' || scan[0] == '/') return 1;
    u64 seg_start = 0;
    u64 i = 0;
    for (; scan[i] != '\0'; i++) {
        u8 c = (u8)scan[i];
        if (c < 0x20U) return 1;
        if (c == '/') {
            u64 slen = i - seg_start;
            if (slen == 2UL && scan[seg_start] == '.' && scan[seg_start + 1UL] == '.') return 1;
            seg_start = i + 1UL;
        }
    }
    u64 slen = i - seg_start;
    if (slen == 2UL && scan[seg_start] == '.' && scan[seg_start + 1UL] == '.') return 1;
    return 0;
}

static i64 reject_rel_path(const char *rel) {
    return reject_rel_path_mode(rel, 0);
}

static i64 join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    while (la > 1UL && a[la - 1UL] == '/') la--;
    if (la + 1UL + lb + 1UL > cap) return -1;
    for (u64 i = 0; i < la; i++) out[i] = a[i];
    out[la] = '/';
    for (u64 i = 0; i < lb; i++) out[la + 1UL + i] = b[i];
    out[la + 1UL + lb] = '\0';
    return 0;
}

static i64 read_reg_nofollow(const char *path, u8 *buf, u64 cap, u64 *out_len) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | IV_O_NOFOLLOW | IV_O_CLOEXEC, 0);
    if (fd < 0) return -10;

    u8 st[144];
    for (u64 i = 0; i < sizeof(st); i++) st[i] = 0;
    if (gs_sys_fstat(fd, st) < 0) {
        (void)gs_sys_close(fd);
        return -11;
    }

    u32 mode = rd_u32_le(st + STAT_MODE_OFF);
    if ((mode & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        return -12;
    }

    u64 sz = rd_u64_le(st + STAT_SIZE_OFF);
    if (sz > cap) {
        (void)gs_sys_close(fd);
        return -13;
    }

    u64 total = 0;
    while (total < sz) {
        i64 n = gs_sys_read(fd, buf + total, sz - total);
        if (n <= 0) {
            (void)gs_sys_close(fd);
            return -14;
        }
        total += (u64)n;
    }
    (void)gs_sys_close(fd);
    *out_len = total;
    return 0;
}

static i64 verify_elf64_zero_libc_buf(const u8 *buf, u64 len) {
    if (len < 64UL) return -15;
    if (buf[0] != 0x7FU || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F' || buf[4] != 2U) {
        return -15;
    }
    u64 e_phoff = rd_u64_le(buf + 32UL);
    u16 e_phentsize = rd_u16_le(buf + 54UL);
    u16 e_phnum = rd_u16_le(buf + 56UL);
    if (e_phentsize < 56U) return -16;
    if (e_phnum == 0U) return -16;
    u64 end = e_phoff + (u64)e_phentsize * (u64)e_phnum;
    if (end < e_phoff || end > len) return -16;
    for (u16 i = 0; i < e_phnum; i++) {
        u32 p_type = rd_u32_le(buf + e_phoff + (u64)i * (u64)e_phentsize);
        if (p_type == PT_INTERP || p_type == PT_DYNAMIC) {
            return -17;
        }
    }
    return 0;
}

static i64 verify_dir_manifest(const char *dir_path, i64 allow_gc_sibling, u64 *out_entries, u64 *out_elfs) {
    char mpath[MAX_PATH];
    if (join_path(mpath, MAX_PATH, dir_path, "SHA256SUMS") != 0) {
        return fail_msg("PATH_TOO_LONG", dir_path, 8);
    }

    u64 mlen = 0;
    i64 rc = read_reg_nofollow(mpath, g_mbuf, MAX_MAN_BYTES - 1UL, &mlen);
    if (rc != 0) {
        return fail_msg("OPEN_OR_SYMLINK", mpath, 10);
    }
    g_mbuf[mlen] = '\0';

    u64 pos = 0;
    u64 entries = 0;
    u64 elfs = 0;
    while (pos < mlen) {
        u64 line_start = pos;
        while (pos < mlen && g_mbuf[pos] != '\n') pos++;
        u64 line_end = pos;
        if (pos < mlen && g_mbuf[pos] == '\n') pos++;
        if (line_end > line_start && g_mbuf[line_end - 1UL] == '\r') line_end--;

        while (line_start < line_end && (g_mbuf[line_start] == ' ' || g_mbuf[line_start] == '\t')) {
            line_start++;
        }
        if (line_start >= line_end || g_mbuf[line_start] == '#') continue;

        u64 l = line_end - line_start;
        if (l < 66UL) return fail_msg("BAD_MANIFEST_LINE", mpath, 18);

        u8 exp_hex[64];
        for (u64 i = 0; i < 64UL; i++) {
            u8 c = g_mbuf[line_start + i];
            if (!is_hex_lower_or_upper(c)) return fail_msg("BAD_HEX_DIGEST", mpath, 18);
            exp_hex[i] = to_lower_hex(c);
        }

        u64 sep = line_start + 64UL;
        if (g_mbuf[sep] != ' ' && g_mbuf[sep] != '\t') return fail_msg("BAD_MANIFEST_SEP", mpath, 18);
        while (sep < line_end && (g_mbuf[sep] == ' ' || g_mbuf[sep] == '\t')) sep++;
        if (sep < line_end && g_mbuf[sep] == '*') sep++;
        if (sep >= line_end) return fail_msg("EMPTY_REL_PATH", mpath, 18);

        u64 rlen = line_end - sep;
        if (rlen >= 512UL) return fail_msg("PATH_TOO_LONG", mpath, 8);
        char rel[512];
        for (u64 i = 0; i < rlen; i++) rel[i] = (char)g_mbuf[sep + i];
        rel[rlen] = '\0';

        if (reject_rel_path_mode(rel, allow_gc_sibling)) {
            return fail_msg("BAD_REL_PATH", rel, 19);
        }

        char fpath[MAX_PATH];
        if (join_path(fpath, MAX_PATH, dir_path, rel) != 0) {
            return fail_msg("PATH_TOO_LONG", rel, 8);
        }

        u64 flen = 0;
        rc = read_reg_nofollow(fpath, g_fbuf, MAX_FILE_BYTES, &flen);
        if (rc != 0) {
            return fail_msg("OPEN_OR_SYMLINK", fpath, 10);
        }

        u8 dig[32];
        u8 got_hex[64];
        gs_sha256(g_fbuf, flen, dig);
        gs_hex_encode(dig, 32UL, got_hex);
        if (gs_ct_eq(got_hex, exp_hex, 64UL) != 1) {
            return fail_msg("SHA256_MISMATCH", fpath, 20);
        }

        if (ends_with(rel, ".elf")) {
            rc = verify_elf64_zero_libc_buf(g_fbuf, flen);
            if (rc == -15) return fail_msg("NOT_ELF64", fpath, 15);
            if (rc == -16) return fail_msg("BAD_ELF64_PHDR", fpath, 16);
            if (rc == -17) return fail_msg("NOT_ZERO_LIBC", fpath, 17);
            elfs++;
        }
        entries++;
    }

    if (entries == 0UL) return fail_msg("EMPTY_MANIFEST", mpath, 18);
    *out_entries += entries;
    *out_elfs += elfs;
    return 0;
}

static i64 run_probe(const char *root, const char *rel_bin, const char *const args[], i64 exp_rc, const char *exp_substr) {
    char bin_path[MAX_PATH];
    if (join_path(bin_path, MAX_PATH, root, rel_bin) != 0) {
        return fail_msg("PATH_TOO_LONG", rel_bin, 8);
    }

    char *argv[12];
    argv[0] = bin_path;
    int ai = 1;
    for (int i = 0; args[i] != 0 && ai < 11; i++) {
        argv[ai++] = (char *)args[i];
    }
    argv[ai] = 0;

    static char empty_path[] = "PATH=";
    char *envp[2] = { empty_path, 0 };

    int pfds[2] = { -1, -1 };
    if (gs_sys_pipe2(pfds, IV_O_CLOEXEC) < 0) {
        return fail_msg("PIPE2_FAILED", rel_bin, 30);
    }

    i64 pid = gs_sys_fork();
    if (pid < 0) {
        (void)gs_sys_close(pfds[0]);
        (void)gs_sys_close(pfds[1]);
        return fail_msg("FORK_FAILED", rel_bin, 31);
    }
    if (pid == 0) {
        (void)gs_sys_close(pfds[0]);
        (void)gs_sys_dup2(pfds[1], 1);
        (void)gs_sys_close(pfds[1]);
        (void)gs_sys_execve(bin_path, argv, envp);
        gs_sys_exit_group(127);
    }

    (void)gs_sys_close(pfds[1]);
    char outbuf[2048];
    u64 total = 0;
    for (;;) {
        if (total >= sizeof(outbuf) - 1UL) break;
        i64 n = gs_sys_read(pfds[0], outbuf + total, sizeof(outbuf) - 1UL - total);
        if (n <= 0) break;
        total += (u64)n;
    }
    outbuf[total] = '\0';
    (void)gs_sys_close(pfds[0]);

    int status = 0;
    if (gs_sys_wait4(pid, &status, 0, 0) < 0) {
        return fail_msg("WAIT4_FAILED", rel_bin, 32);
    }
    i64 rc = (status & 0x7f) == 0 ? ((status >> 8) & 0xff) : (128 + (status & 0x7f));
    if (rc != exp_rc) {
        return fail_msg("PROBE_RC_MISMATCH", rel_bin, 33);
    }
    if (exp_substr && !contains_str(outbuf, total, exp_substr)) {
        return fail_msg("PROBE_OUT_MISMATCH", rel_bin, 34);
    }
    return 0;
}

static u64 now_ms(void) {
    struct { i64 tv_sec; i64 tv_nsec; } ts;
    ts.tv_sec = 0;
    ts.tv_nsec = 0;
    (void)gs_sys_clock_gettime(CLOCK_MONOTONIC, &ts);
    return (u64)ts.tv_sec * 1000UL + (u64)(ts.tv_nsec / 1000000L);
}

static i64 run_behavioral_probes(const char *root, u64 *out_probes) {
    static const char *const a1[] = { "--self-test", 0 };
    static const char *const a2[] = { "py_wallet_payout_net", "1500000", "200000", "500000", 0 };
    static const char *const a3[] = { "py_tiered_withdrawal", "2", "100", 0 };
    static const char *const a4[] = { "--selftest", 0 };
    static const char *const a5[] = { "verify-audit", "0", "0", "296", "15", 0 };
    static const char *const a6[] = { "verify-audit", "1", "0", "296", "15", 0 };
    static const char *const a7[] = { "source_language", "eval", "2 + 3 * 4", 0 };
    static const char *const a8[] = { "crypto_codec", "sha256", "abc", 0 };
    static const char *const a9[] = { "module_policy", "path-topo", "move,line,cubic,close", 0 };

    typedef struct {
        const char *bin;
        const char *const *args;
        i64 exp_rc;
        const char *exp_sub;
    } Probe;

    const Probe probes[] = {
        { "integration/apps-zero-libc/zero_rewrite_settlement_verifier.elf", a1, 0, "\"cases_passed\":29" },
        { "integration/apps-zero-libc/zero_rewrite_settlement_verifier.elf", a2, 0, "\"result\":1000000" },
        { "integration/apps-zero-libc/zero_rewrite_settlement_verifier.elf", a3, 3, "\"rejected\"" },
        { "integration/live-node-audit/gs_live_node_audit.elf", a4, 0, "GS_LIVE_NODE_AUDIT_SELFTEST_OK" },
        { "integration/live-node-audit/gs_live_node_audit.elf", a5, 0, "LIVE_NODE_AUDIT_PASS pkg=0 shell=0 covered=296/296 routes=15" },
        { "integration/live-node-audit/gs_live_node_audit.elf", a6, 3, 0 },
        { "integration/native-runtime-dispatch/gs_nr_dispatch.elf", a7, 0, "14\n" },
        { "integration/native-runtime-dispatch/gs_nr_dispatch.elf", a8, 0, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" },
        { "integration/native-runtime-dispatch/gs_nr_dispatch.elf", a9, 0, "PATH_OK steps=4 coords=10" },
    };

    u64 n = sizeof(probes) / sizeof(probes[0]);
    for (u64 i = 0; i < n; i++) {
        i64 rc = run_probe(root, probes[i].bin, probes[i].args, probes[i].exp_rc, probes[i].exp_sub);
        if (rc != 0) return rc;
    }
    *out_probes = n;
    return 0;
}

static i64 do_selftest(void) {
    static const u8 abc[3] = { 'a', 'b', 'c' };
    static const u8 exp[64] = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    u8 dig[32], hex[64];
    gs_sha256(abc, 3UL, dig);
    gs_hex_encode(dig, 32UL, hex);
    if (gs_ct_eq(hex, exp, 64UL) != 1) return fail_msg("SELFTEST_SHA256", "", 40);
    if (!reject_rel_path("../secret")) return fail_msg("SELFTEST_TRAV1", "", 41);
    if (!reject_rel_path("/etc/passwd")) return fail_msg("SELFTEST_TRAV2", "", 42);
    if (!reject_rel_path("a/../b")) return fail_msg("SELFTEST_TRAV3", "", 43);
    if (reject_rel_path("a/b/c.elf")) return fail_msg("SELFTEST_TRAV4", "", 44);
    out1_str("GS_INTEGRATION_VERIFY_SELFTEST=PASS dirs=");
    out_u64_to(1, (u64)NUM_ACTIVE_DIRS);
    out1_str(" zero_libc=1 nofollow=0400000\n");
    out1_flush();
    return 0;
}

i64 iv_main(i64 argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--list") == 1) {
        for (u64 i = 0; i < NUM_ACTIVE_DIRS; i++) {
            out1_str(ACTIVE_DIRS[i]);
            out1_str("\n");
        }
        out1_flush();
        return 0;
    }
    if (argc == 2 && cstr_eq(argv[1], "--selftest") == 1) {
        return do_selftest();
    }
    if (argc != 3) {
        return fail_msg("USAGE_ARGC", "verify-all|verify-dir|verify-elf|--list|--selftest", 2);
    }

    if (cstr_eq(argv[1], "verify-elf") == 1) {
        u64 flen = 0;
        i64 rc = read_reg_nofollow(argv[2], g_fbuf, MAX_FILE_BYTES, &flen);
        if (rc != 0) return fail_msg("OPEN_OR_SYMLINK", argv[2], 10);
        rc = verify_elf64_zero_libc_buf(g_fbuf, flen);
        if (rc == -15) return fail_msg("NOT_ELF64", argv[2], 15);
        if (rc == -16) return fail_msg("BAD_ELF64_PHDR", argv[2], 16);
        if (rc == -17) return fail_msg("NOT_ZERO_LIBC", argv[2], 17);
        out1_str("VERIFY_ELF=PASS bytes=");
        out_u64_to(1, flen);
        out1_str(" zero_libc=1\n");
        out1_flush();
        return 0;
    }

    if (cstr_eq(argv[1], "verify-dir") == 1) {
        u64 entries = 0, elfs = 0;
        i64 rc = verify_dir_manifest(argv[2], 0, &entries, &elfs);
        if (rc != 0) return rc;
        out1_str("VERIFY_DIR=PASS entries=");
        out_u64_to(1, entries);
        out1_str(" elfs=");
        out_u64_to(1, elfs);
        out1_str(" zero_libc=1\n");
        out1_flush();
        return 0;
    }

    if (cstr_eq(argv[1], "verify-all") == 1) {
        const char *root = argv[2];
        if (!root || root[0] == '\0') return fail_msg("EMPTY_ROOT", "", 2);

        u64 t0 = now_ms();
        u64 total_entries = 0;
        u64 total_elfs = 0;
        char dir_path[MAX_PATH];

        for (u64 i = 0; i < NUM_ACTIVE_DIRS; i++) {
            if (join_path(dir_path, MAX_PATH, root, ACTIVE_DIRS[i]) != 0) {
                return fail_msg("PATH_TOO_LONG", ACTIVE_DIRS[i], 8);
            }
            i64 rc = verify_dir_manifest(dir_path, 1, &total_entries, &total_elfs);
            if (rc != 0) return rc;
        }

        u64 probes = 0;
        i64 rc = run_behavioral_probes(root, &probes);
        if (rc != 0) return rc;

        u64 dt = now_ms() - t0;
        out1_str("GS_INTEGRATION_VERIFY_ALL=PASS dirs=");
        out_u64_to(1, (u64)NUM_ACTIVE_DIRS);
        out1_str("/");
        out_u64_to(1, (u64)NUM_ACTIVE_DIRS);
        out1_str(" entries=");
        out_u64_to(1, total_entries);
        out1_str(" elfs=");
        out_u64_to(1, total_elfs);
        out1_str(" probes=");
        out_u64_to(1, probes);
        out1_str(" elapsed_ms=");
        out_u64_to(1, dt);
        out1_str(" zero_libc=1 zero_py=1\n");
        out1_flush();
        return 0;
    }

    return fail_msg("UNKNOWN_MODE", argv[1], 2);
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call iv_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
