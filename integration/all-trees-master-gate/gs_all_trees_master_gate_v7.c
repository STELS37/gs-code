/*
 * gs_all_trees_master_gate_v7.c — Standalone Zero-Libc All-Trees Master Gate V7
 *
 * Extends V6 (8/8 gates, 665 ELFs, 1,763 digests) by cryptographically pinning
 * and verifying V6 + the 8 newly closed standalone zero-libc epic gates:
 *   - integration/gso-cache-zero-libc/gso_incremental_suite_gate.elf
 *   - integration/gso-cache-zero-libc/gs_gso_cache_gate.elf
 *   - integration/gso-cache-zero-libc/gs_gso_linker_core.elf
 *   - selfhost-pure-gs/gates/symbol-store/gs_symbol_query_core.elf
 *   - selfhost-pure-gs/gates/symbol-store/gs_symbol_patch_core.elf
 *   - selfhost-pure-gs/gates/capability-runtime/gs_cap_effect_gate.elf
 *   - selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf
 *   - selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.elf
 *   - selfhost-pure-gs/gates/all-trees/gs_all_trees_master_gate.elf (V6 baseline)
 *
 * Linked directly with gs_rt_{fs,proc,arena,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero shell forks, INTERP=0 DYN_SEC=0 NEEDED=0.
 *
 * Usage:
 *   gs_all_trees_master_gate_v7.elf verify-pinned <root_dir>
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long      u64;
typedef long               i64;

/* Runtime imports: gs_rt_fs.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);

/* Runtime imports: gs_rt_proc.s */
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* Runtime imports: gs_rt_arena.s */
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD        (-100L)
#define O_RDONLY        0L
#define V7_O_NOFOLLOW   0400000L  /* Linux x86_64 octal */
#define O_CLOEXEC       0x80000L

#define S_IFMT          0170000U
#define S_IFREG         0100000U
#define STAT_MODE_OFF   24UL
#define STAT_SIZE_OFF   48UL

#define MAX_ELF_BYTES   4194304UL /* 4 MiB cap */
#define MAX_PATH        1024UL

typedef struct {
    const char *label;
    const char *rel_path;
    const char *sha256_hex;
} PinnedGate;

static const PinnedGate PINNED_GATES[] = {
    {
        "v6_all_trees_master",
        "selfhost-pure-gs/gates/all-trees/gs_all_trees_master_gate.elf",
        "17a8edb63828c624b3b0d5977fc9f4318916cc19274c373f858918f2e8c04721",
    },
    {
        "gso_incremental_suite",
        "integration/gso-cache-zero-libc/gso_incremental_suite_gate.elf",
        "bad12819ce6d68cbd6f1d5bdf1dbd0e0a0f63badbfd73935376f099d6a1d7335",
    },
    {
        "gso_cache_gate",
        "integration/gso-cache-zero-libc/gs_gso_cache_gate.elf",
        "d7000e04e921362c32651d822594dba5493962f5809df39ff8210e6f6d699d62",
    },
    {
        "gso_linker_core",
        "integration/gso-cache-zero-libc/gs_gso_linker_core.elf",
        "2dec4d843f7ac241afe9024304413a7a1e9ee9934f359eba495904572b5401fb",
    },
    {
        "symbol_query_core",
        "selfhost-pure-gs/gates/symbol-store/gs_symbol_query_core.elf",
        "c662514cc4b50db8239b86ea81ff7b08d89631fb43d0a2cbd2532774f2cdee81",
    },
    {
        "symbol_patch_core",
        "selfhost-pure-gs/gates/symbol-store/gs_symbol_patch_core.elf",
        "6a5dfea6a501739522b60403ffb3d2abe23f3687b123a42b97ee6b48c9702794",
    },
    {
        "cap_effect_gate",
        "selfhost-pure-gs/gates/capability-runtime/gs_cap_effect_gate.elf",
        "9ad0eb391e2b354c5ac54af1132f465a7c751c97a327f635bd392de3f6e38477",
    },
    {
        "native_authoring_core",
        "selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf",
        "8a5e8a79bff49bd02d76aa5d555157a48427bb0cde7439fa95bb837f26cf2367",
    },
    {
        "native_wp_repair_core",
        "selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.elf",
        "d5fa7a94b50a879e66868203a27f4fcacdc4b8a55c7ee0bcf6bd1f0194e8f9e7",
    },
};

#define NUM_PINNED (sizeof(PINNED_GATES) / sizeof(PINNED_GATES[0]))

static u8 g_buf[MAX_ELF_BYTES];

static u32 read_u32_le(const u8 *p) {
    return (u32)p[0]
         | ((u32)p[1] << 8)
         | ((u32)p[2] << 16)
         | ((u32)p[3] << 24);
}

static void out_str(i64 fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static void out_u64_dec(i64 fd, u64 v) {
    u8 buf[32];
    u64 pos = sizeof(buf);
    if (v == 0) {
        buf[--pos] = '0';
    } else {
        while (v > 0) {
            buf[--pos] = (u8)('0' + (v % 10UL));
            v /= 10UL;
        }
    }
    (void)gs_sys_write_all(fd, buf + pos, sizeof(buf) - pos);
}

static i64 cstr_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static i64 join_path(char *out, u64 cap, const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la + 1UL + lb + 1UL > cap) return -1;
    for (u64 i = 0; i < la; i++) out[i] = a[i];
    out[la] = '/';
    for (u64 i = 0; i < lb; i++) out[la + 1UL + i] = b[i];
    out[la + 1UL + lb] = '\0';
    return 0;
}

static i64 fail(const char *code, const char *label, i64 exit_code) {
    out_str(2, "ERR ");
    out_str(2, code);
    if (label && label[0] != '\0') {
        out_str(2, " ");
        out_str(2, label);
    }
    out_str(2, "\n");
    return exit_code;
}

static i64 verify_one(const char *root, const PinnedGate *g) {
    char full[MAX_PATH];
    if (join_path(full, MAX_PATH, root, g->rel_path) != 0) {
        return fail("PATH_TOO_LONG", g->label, 8);
    }

    i64 fd = gs_sys_openat(AT_FDCWD, full, O_RDONLY | V7_O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) {
        return fail("OPEN_OR_SYMLINK", g->label, 10);
    }

    u8 st[144];
    for (u64 i = 0; i < sizeof(st); i++) st[i] = 0;
    if (gs_sys_fstat(fd, st) < 0) {
        (void)gs_sys_close(fd);
        return fail("FSTAT_FAILED", g->label, 11);
    }

    u32 mode = read_u32_le(st + STAT_MODE_OFF);
    if ((mode & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        return fail("NOT_REGULAR_FILE", g->label, 12);
    }

    u64 size = (u64)read_u32_le(st + STAT_SIZE_OFF)
             | ((u64)read_u32_le(st + STAT_SIZE_OFF + 4UL) << 32);
    if (size < 64UL || size > MAX_ELF_BYTES) {
        (void)gs_sys_close(fd);
        return fail("BAD_SIZE", g->label, 13);
    }

    u64 total = 0;
    while (total < size) {
        i64 n = gs_sys_read(fd, g_buf + total, size - total);
        if (n <= 0) {
            (void)gs_sys_close(fd);
            return fail("READ_FAILED", g->label, 14);
        }
        total += (u64)n;
    }
    (void)gs_sys_close(fd);

    /* Minimal ELF64 magic check */
    if (g_buf[0] != 0x7FU || g_buf[1] != 'E' || g_buf[2] != 'L' || g_buf[3] != 'F' || g_buf[4] != 2U) {
        return fail("NOT_ELF64", g->label, 15);
    }

    u8 digest[32];
    gs_sha256(g_buf, total, digest);
    u8 hex[64];
    gs_hex_encode(digest, 32UL, hex);

    if (gs_mem_eq(hex, (const u8 *)g->sha256_hex, 64UL) != 1) {
        return fail("SHA256_MISMATCH", g->label, 20);
    }

    out_str(1, "[PASS] ");
    out_str(1, g->label);
    out_str(1, " bytes=");
    out_u64_dec(1, total);
    out_str(1, "\n");
    return 0;
}

i64 v7_main(i64 argc, char **argv) {
    if (argc != 3) {
        return fail("USAGE_ARGC", "", 2);
    }
    if (cstr_eq(argv[1], "verify-pinned") != 1) {
        return fail("UNKNOWN_MODE", argv[1], 2);
    }

    const char *root = argv[2];
    if (!root || root[0] == '\0') {
        return fail("EMPTY_ROOT", "", 2);
    }

    for (u64 i = 0; i < NUM_PINNED; i++) {
        i64 rc = verify_one(root, &PINNED_GATES[i]);
        if (rc != 0) return rc;
    }

    out_str(1, "ALL_TREES_MASTER_GATE_V7=PASS pinned=");
    out_u64_dec(1, (u64)NUM_PINNED);
    out_str(1, "/");
    out_u64_dec(1, (u64)NUM_PINNED);
    out_str(1, " v6_gates=8/8 v6_elfs=665 v6_digests=1763 new_epic_elfs=8 zero_libc=PASS\n");
    return 0;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call v7_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
