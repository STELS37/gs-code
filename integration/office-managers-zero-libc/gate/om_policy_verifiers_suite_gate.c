/*
 * om_policy_verifiers_suite_gate.c — Unified Zero-Libc ELF64 Acceptance Gate
 * Covers ALL 57/57 = 100% Office Managers policy verifiers across:
 *   integration/office-managers-zero-libc/ (Batch 1) + batch{2..20}/
 *
 * Checks per binary:
 *   1. openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW) — rejects symlinks & missing files
 *   2. fstat — S_ISREG, exec bit (0111), exact file size match (<= 65536 B)
 *   3. ELF64 header — \x7fELF, ELFCLASS64, ELFDATA2LSB, EM_X86_64,
 *      PT_INTERP=0, PT_DYNAMIC=0, SHT_DYNAMIC=0
 *   4. FIPS 180-4 SHA-256 (gs_sha256) exact 64-hex match
 *   5. Direct fork + execve(path, {path, NULL}, {NULL}) + wait4 — exit code == 0
 */
typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;
typedef struct { u8 *base; u64 cap; u64 pos; } Arena;

extern i64  gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64  gs_sys_read(i64 fd, void *buf, u64 count);
extern i64  gs_sys_close(i64 fd);
extern i64  gs_sys_fstat(i64 fd, void *statbuf);
extern i64  gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64  gs_sys_fork(void);
extern i64  gs_sys_execve(const char *path, char *const argv[], char *const envp[]);
extern i64  gs_sys_wait4(i64 pid, int *wstatus, int options, void *rusage);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));
extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64  gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64  gs_cstr_len(const char *s);
extern i64  gs_arena_append_u8(Arena *a, u8 ch);
extern i64  gs_arena_append_cstr(Arena *a, const char *s);
extern i64  gs_arena_append_i64_dec(Arena *a, i64 val);
extern i64  gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);
extern i64  gs_json_emit_kv_str(Arena *a, const u8 *k, u64 klen, const u8 *v, u64 vlen);
extern i64  gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0400000
#define MAX_ELF_SZ 65536UL
#define DEFAULT_ROOT "/srv/projects/gs-code/integration/office-managers-zero-libc"

typedef struct {
    const char *rel;
    u64 size;
    const char *sha256;
} Target;

static const Target g_targets[57] = {
    {"verify_tender_offer_authority.elf", 24344, "c2a869b8981e22b05301630be10c844897a60bd9e54075be803ac1fe4c41bc54"},
    {"batch2/verify_contract_semantics.elf", 23832, "d96f89720cff5ea2d71a174dcc274bcc183f0004920c73b637dc03296542bd71"},
    {"batch2/verify_tax_fx_basis.elf", 21032, "d817cabd1d9a049a6d720723e8d816b7c95d6619bd73a8c40e25eb7465b09f12"},
    {"batch3/verify_manager_role_registry.elf", 21472, "64dfe1fe483ee736f66bf5618f32336c6ab5aec5e20e18453ccc3f1017f40db4"},
    {"batch3/verify_resource_price_snapshot.elf", 22120, "c387bfe21f079ed55077b8d5fef97e3f694916e88c85b7b1768878ebc7226ee9"},
    {"batch3/verify_tender_price_guard.elf", 20776, "db107cd0f79f30ad53bacbc69a3fca3a57fee31189a1a8675097bfd1a96bb880"},
    {"batch4/verify_bank_economic_policy.elf", 21184, "f6fe812908f172c00aeb30bd6acb3b8f648e9f1ee8683a23399470fec098b87c"},
    {"batch4/verify_execution_order_contract.elf", 20368, "9d22534a95fb1912772ee14185c237d861ab9ebd0beaa9fea759c52eb4545164"},
    {"batch4/verify_quote_basis.elf", 19744, "4a4f217e58074c4625b504225e4edc7e86fe14f8ccbcd8752b8499e27ff3e965"},
    {"batch5/verify_downward_gate.elf", 18888, "8cfffa9e8dc8828bd7f510b8aec896a06f31966dcc84df8d58384d0125826c45"},
    {"batch5/verify_tender_hourly_service.elf", 19816, "1fbf5aeb7edbf60da61b2c66c8c7f1106ed55b6756dd84d87df509e6efe917e7"},
    {"batch5/verify_tender_item_reconciliation.elf", 21456, "9c74ccc37127aa60c84aeaf31df020ea1293470c53261c06958e10dac5767b65"},
    {"batch6/verify_contract_indexation.elf", 19176, "3b8419016b3c9d0f4a2c35dad540c6ca7ab63f48a57ba1952640b48f7a09164b"},
    {"batch6/verify_customer_qualification.elf", 20504, "f0e659caed18e9ddc22d30bc0c805749347a52586130009ffb82cbcc1b5fc929"},
    {"batch6/verify_manager_outreach_guard.elf", 19200, "aa663a8a233cf25bddc1eecc467399e205e914d33ff2a63709d9fd62296605ea"},
    {"batch7/verify_decision_effort.elf", 17960, "9a6624b8eeac20f0b9ccdf4e198f433260a614a607596b309e462ecd1e8f9b7c"},
    {"batch7/verify_tender_quote_unit.elf", 17952, "33734df3dd10a6f988216a423be0bae7ea09eb2a022f3c4191af7760f0428ba7"},
    {"batch7/verify_tender_workload.elf", 19072, "9ea589ab4b2158ca3b6e6231d83bf35c3ffd6f55eea44c11c38645925cfa7f98"},
    {"batch8/verify_carrier_memory_resolution.elf", 13736, "4fe2efc9a5d0657d655b878f692128dc34100a48356481071177f74a8f58fa5d"},
    {"batch8/verify_commercial_financing.elf", 18440, "f8b6149de6aaf8a50715e35d5cbb6e0ddf2bba18e7f7886090e7ce21a0d240b3"},
    {"batch8/verify_sales_unit_normalization.elf", 19792, "4753ba0d39d0c75823965c5d743bc86fdbc9fc4f6e01a57325c483da35b0bae5"},
    {"batch9/verify_ati_publication_lifecycle.elf", 13736, "0d11a9841cca8a73558966138d1778771d116629286d4e617313e57622c403f6"},
    {"batch9/verify_email_semantic_fence.elf", 13712, "6997eb73cd940b0e89224b6ceaceb3e98351ff1963d6ceb7954c4b1f6d220524"},
    {"batch9/verify_tender_provider_reachability.elf", 13760, "7dac44ca8c991ff40548698af21f7733691cb6dafc000fe215a7d5044cd556fc"},
    {"batch10/verify_discussion_role_policy.elf", 13864, "ec0ef915aa65a44721d6cda40945960708dfc87d22c26a2cd260a1a1b9053ee7"},
    {"batch10/verify_logistics_dialogue_state.elf", 13736, "a30c0da6cf8c5bcf8b87a20dc0756ea758572cc3006e7c18d4c40cf5233c3d0b"},
    {"batch10/verify_tender_etp_pin_audit.elf", 13728, "b588f2d6488ba08673a60885f9ab168d6fbae95be7e9ab80155ccc9c13d60e4f"},
    {"batch11/verify_email_pool_capacity.elf", 18048, "1846270e3598261fed91b2a6ddcebefa9407c547f51149b3ed03337a0fa705bc"},
    {"batch11/verify_tender_tariff_revenue.elf", 13728, "129523fa5fe5af9f9cba0b7e17743ff98c4a8991d5a48b44889f35e95d5ad3d1"},
    {"batch11/verify_work_priority_policy.elf", 13728, "274e73a9ac8a7ec41352824ba4403ce4be79e3d5192760a94c9bcd8373f4da48"},
    {"batch12/verify_execution_lineage_health.elf", 19256, "506720b0de730bc29f2e5d9cb4cd40f8919451eb1e1ba8a467cc0a4862ff8ccb"},
    {"batch12/verify_opportunity_policy.elf", 13752, "540a2ec3ba6ff8cca2f04f0d968f331cd7b3eace86050212c4136aa590b88b2a"},
    {"batch12/verify_tender_session_alert.elf", 13872, "fbdf8a6bd0c4f89a8c977b38e15ea03ab62aa1fcfe946632b1f8de26d14ef2a8"},
    {"batch13/verify_inbound_policy.elf", 14184, "9cfc5b0a198e26305e44f6cdc2d0bc0c6cacc04e755c27b9315739d34804da43"},
    {"batch13/verify_manager_host_policy.elf", 13896, "daa70933bdf616233287fa3a9774dfd040734ccbcb53cb12795b087e2241a7e5"},
    {"batch13/verify_provider_ref_policy.elf", 14552, "a45ecad8bb3c4110f3212125b297ec7b1bdbb35f6a77350383bab7c12602d3d4"},
    {"batch14/verify_carrier_dialogue_policy.elf", 19824, "85866f4d3e3b23323585724221bbfa4dd42b7845daa770d0d572ab2dd1363f23"},
    {"batch14/verify_carrier_payment_policy.elf", 14600, "2fd045c2f64f87331d34a787641f3e25ebaef322dd2dfe407cc984d377ae4991"},
    {"batch14/verify_client_request_capacity.elf", 14880, "b50f026ce0683ce74ea750424c1b73bdf439a2285454190e8e413ebe7ddd2de2"},
    {"batch15/verify_commercial_cargo_risk.elf", 19888, "6e5435d671c43cedaa45d51b963cacf1ab7e3dadf1f68d30d4b8005e3e8108c7"},
    {"batch15/verify_commercial_guard.elf", 17816, "5fe0ac8aeaf71ec462529b9dc4a640581876e735ecb7c4d841581780e1a57284"},
    {"batch15/verify_commercial_hold_revalidation.elf", 20936, "fe8c78b30286ce743a0e278181620813d710bd40c585d4c49fa918aa4488012a"},
    {"batch16/verify_customer_counteroffer_policy.elf", 19088, "23b1d40cee41e32218a65523eed39c1ebc16da5ab2f65092c77c0d65d8699b1b"},
    {"batch16/verify_international_quote_currency.elf", 15272, "40199bc73bf87a4489eb5574d2c0039bf466755f721c1bd7f1f41cde7870d6dc"},
    {"batch16/verify_manager_case_policy.elf", 21256, "fbc8fb480330b03102ced78381998744e4ad4659158ef8f6e78dbc628654bed3"},
    {"batch17/verify_messenger_identity_policy.elf", 13848, "891b8e4bc92eff7850f5892bc7b04be7d11cd4275dd49cc69d0db090f4ffb633"},
    {"batch17/verify_mining_project_pricing.elf", 18568, "71b1be66a5c3878aab9985208e30ded61ba7c05d8d639fc9961898141ec87d24"},
    {"batch17/verify_opportunity_freshness.elf", 21464, "9ac01718ea08a64bef3c2bb1bcb6ac05d3039bf80d3a89e002af0aa6ae6c4733"},
    {"batch18/verify_outreach_copy_audit.elf", 19496, "3b1ae28d11eccbc54454fd6879e4b1ea1a4510a422e5b689d1c3ba7af3fbee72"},
    {"batch18/verify_rail_pricing.elf", 18504, "bd572b32bd92d6f6a6862855f356b571ddc6731ce3674afe9dd920b83464de0f"},
    {"batch18/verify_resource_index.elf", 18248, "b3b136f01b9ba807d09246b62be923d0b143cbce4cb0fcb0c7fbd1212b332810"},
    {"batch19/verify_shadow_policy.elf", 20904, "1faeac2ea522c7fd1ee109e4fefb7a3f50181535f0845fd244a136a66ca67638"},
    {"batch19/verify_stage_guard.elf", 21128, "e84f24cc82a63397cfb26056afd1fcc295c179b9a7eecd4873273f918ffc9149"},
    {"batch19/verify_tender_deadline_watchdog.elf", 19304, "e3633e103f5e3cad7f052221aa64dc949a382296b864c32a6c2ea1ac1940b654"},
    {"batch20/verify_tender_demand_qualification.elf", 18848, "9b45a428d2dc85e627d07b3fc2c36a8bd85034129d34116caad6fb5d448005b1"},
    {"batch20/verify_transport_mode_router.elf", 19368, "075965b4cfbadbc73f974be08bf2c11f42b37c1b2469b2580fe3a3502351d8df"},
    {"batch20/verify_workstream_control_policy.elf", 20240, "aae7206e9dd121f3e32ad662052c974e74303a91f474c2a52d48041fa94d0c93"},
};

static u8 g_file_buf[MAX_ELF_SZ];
static u8 g_out_buf[16384], g_jscratch_buf[2048];
static Arena g_out, g_jscratch;
static char g_path_buf[512];

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a), lb = gs_cstr_len(b);
    return la == lb && (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}
static int parse_u64(const char *s, u64 *out) {
    if (!s || !*s) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return 0;
        v = v * 10 + (u64)(c - '0');
    }
    *out = v;
    return 1;
}
static void write_cstr(i64 fd, const char *s) { (void)gs_sys_write_all(fd, s, gs_cstr_len(s)); }
static void write_i64_line(i64 fd, i64 v) {
    u8 buf[64]; Arena a; gs_arena_init(&a, buf, sizeof(buf));
    (void)gs_arena_append_i64_dec(&a, v); (void)gs_arena_append_u8(&a, '\n');
    (void)gs_sys_write_all(fd, a.base, a.pos);
}

static u16 rd16(const u8 *p) { return (u16)p[0] | ((u16)p[1] << 8); }
static u32 rd32(const u8 *p) { return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24); }
static u64 rd64(const u8 *p) { return (u64)rd32(p) | ((u64)rd32(p + 4) << 32); }

/* Returns 0 if valid static zero-libc x86-64 ELF64, negative error code otherwise */
static int check_elf64_zero_libc(const u8 *buf, u64 len) {
    if (len < 64) return -10;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return -11;
    if (buf[4] != 2 || buf[5] != 1) return -12; /* ELFCLASS64, ELFDATA2LSB */
    if (rd16(buf + 18) != 0x3e) return -13;     /* EM_X86_64 */
    u64 e_phoff = rd64(buf + 32);
    u64 e_shoff = rd64(buf + 40);
    u16 e_phentsize = rd16(buf + 54);
    u16 e_phnum = rd16(buf + 56);
    u16 e_shentsize = rd16(buf + 58);
    u16 e_shnum = rd16(buf + 60);
    if (e_phentsize < 56 || e_phoff + (u64)e_phentsize * e_phnum > len) return -14;
    for (u16 i = 0; i < e_phnum; i++) {
        u32 p_type = rd32(buf + e_phoff + (u64)i * e_phentsize);
        if (p_type == 3) return -15; /* PT_INTERP */
        if (p_type == 2) return -16; /* PT_DYNAMIC */
    }
    if (e_shoff != 0 && e_shnum > 0) {
        if (e_shentsize < 64 || e_shoff + (u64)e_shentsize * e_shnum > len) return -17;
        for (u16 i = 0; i < e_shnum; i++) {
            u32 sh_type = rd32(buf + e_shoff + (u64)i * e_shentsize + 4);
            if (sh_type == 6) return -18; /* SHT_DYNAMIC */
        }
    }
    return 0;
}

static int run_child_empty_env(const char *path) {
    i64 pid = gs_sys_fork();
    if (pid < 0) return -30;
    if (pid == 0) {
        /* Redirect stdout(1) and stderr(2) to /dev/null via close+openat? Just keep minimal: dup not in rt, close 1/2 */
        (void)gs_sys_close(1);
        (void)gs_sys_close(2);
        char *argv[2];
        argv[0] = (char *)path;
        argv[1] = 0;
        char *envp[1];
        envp[0] = 0;
        (void)gs_sys_execve(path, argv, envp);
        gs_sys_exit_group(127);
    }
    int status = -1;
    i64 wr = gs_sys_wait4(pid, &status, 0, 0);
    if (wr != pid) return -31;
    if ((status & 0x7f) != 0) return -32;
    int code = (status >> 8) & 0xff;
    return (code == 0) ? 0 : -33;
}

static int verify_one(const char *full_path, u64 exp_size, const char *exp_sha, int exec_check) {
    i64 fd = gs_sys_openat(AT_FDCWD, full_path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) { (void)gs_sys_close(fd); return -2; }
    u32 st_mode = rd32(st + 24);
    i64 st_size = (i64)rd64(st + 48);
    if ((st_mode & 0170000U) != 0100000U) { (void)gs_sys_close(fd); return -3; } /* S_ISREG */
    if ((st_mode & 0111U) == 0) { (void)gs_sys_close(fd); return -4; }           /* exec bit */
    if (st_size <= 0 || (u64)st_size > MAX_ELF_SZ) { (void)gs_sys_close(fd); return -5; }
    if (exp_size != 0 && (u64)st_size != exp_size) { (void)gs_sys_close(fd); return -6; }

    u64 got = 0;
    while (got < (u64)st_size) {
        i64 n = gs_sys_read(fd, g_file_buf + got, (u64)st_size - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    (void)gs_sys_close(fd);
    if (got != (u64)st_size) return -7;

    int ec = check_elf64_zero_libc(g_file_buf, got);
    if (ec != 0) return ec;

    if (exp_sha) {
        u8 digest[32], hex[65];
        gs_sha256(g_file_buf, got, digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        if (!gs_mem_eq(hex, (const u8 *)exp_sha, 64)) return -20;
    }
    if (exec_check) {
        int rc = run_child_empty_env(full_path);
        if (rc != 0) return rc;
    }
    return 0;
}

static int run_negative_self_tests(i64 *gp, i64 *gf) {
    /* 1. Empty / short buffer */
    if (check_elf64_zero_libc((const u8 *)"", 0) == -10) (*gp)++; else (*gf)++;
    /* 2. Bad magic */
    u8 fake[64];
    for (int i = 0; i < 64; i++) fake[i] = 0;
    if (check_elf64_zero_libc(fake, 64) == -11) (*gp)++; else (*gf)++;
    /* 3. Wrong class (32-bit) */
    fake[0] = 0x7f; fake[1] = 'E'; fake[2] = 'L'; fake[3] = 'F'; fake[4] = 1; fake[5] = 1;
    if (check_elf64_zero_libc(fake, 64) == -12) (*gp)++; else (*gf)++;
    /* 4. Wrong machine */
    fake[4] = 2; fake[18] = 0x03; fake[19] = 0x00;
    if (check_elf64_zero_libc(fake, 64) == -13) (*gp)++; else (*gf)++;
    /* 5. PT_INTERP rejected */
    u8 elf_interp[120];
    for (int i = 0; i < 120; i++) elf_interp[i] = 0;
    elf_interp[0]=0x7f; elf_interp[1]='E'; elf_interp[2]='L'; elf_interp[3]='F';
    elf_interp[4]=2; elf_interp[5]=1; elf_interp[18]=0x3e;
    elf_interp[32]=64; /* e_phoff=64 */
    elf_interp[54]=56; /* e_phentsize=56 */
    elf_interp[56]=1;  /* e_phnum=1 */
    elf_interp[64]=3;  /* PT_INTERP */
    if (check_elf64_zero_libc(elf_interp, 120) == -15) (*gp)++; else (*gf)++;
    /* 6. PT_DYNAMIC rejected */
    elf_interp[64]=2;  /* PT_DYNAMIC */
    if (check_elf64_zero_libc(elf_interp, 120) == -16) (*gp)++; else (*gf)++;
    /* 7. Missing file rejected */
    if (verify_one("/nonexistent/om_gate_missing.elf", 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    /* 8. FIPS 180-4 empty-input SHA-256 vector */
    u8 d[32], h[65];
    gs_sha256((const u8 *)"", 0, d);
    gs_hex_encode(d, 32, h); h[64] = 0;
    if (gs_mem_eq(h, (const u8 *)"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", 64)) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static void build_path(const char *root, const char *rel) {
    u64 rl = gs_cstr_len(root), pl = gs_cstr_len(rel);
    u64 pos = 0;
    for (u64 i = 0; i < rl && pos < 500; i++) g_path_buf[pos++] = root[i];
    if (pos > 0 && g_path_buf[pos - 1] != '/') g_path_buf[pos++] = '/';
    for (u64 i = 0; i < pl && pos < 510; i++) g_path_buf[pos++] = rel[i];
    g_path_buf[pos] = 0;
}

i64 gs_main(i64 argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--self-test-negative")) {
        i64 gp = 0, gf = 0;
        int ok = run_negative_self_tests(&gp, &gf);
        write_cstr(1, "NEGATIVE_GUARDS passed="); write_i64_line(1, gp);
        (void)gf;
        return ok ? 0 : 1;
    }
    if (argc == 4 && str_eq(argv[1], "--check-file")) {
        u64 esz = 0;
        if (!parse_u64(argv[3], &esz)) return 2;
        int rc = verify_one(argv[2], esz, 0, 0);
        write_cstr(1, "CHECK_FILE_RC="); write_i64_line(1, rc);
        return (rc == 0) ? 0 : 1;
    }
    if (argc == 5 && str_eq(argv[1], "--check-file")) {
        u64 esz = 0;
        if (!parse_u64(argv[3], &esz)) return 2;
        int rc = verify_one(argv[2], esz, argv[4], 1);
        write_cstr(1, "CHECK_FILE_RC="); write_i64_line(1, rc);
        return (rc == 0) ? 0 : 1;
    }

    const char *root = DEFAULT_ROOT;
    int json_mode = 0;
    for (i64 i = 1; i < argc; i++) {
        if (str_eq(argv[i], "--json")) json_mode = 1;
        else if (str_eq(argv[i], "--root") && i + 1 < argc) root = argv[++i];
        else { write_cstr(2, "ERR_ARGS\n"); return 2; }
    }

    i64 passed = 0, failed = 0;
    i64 first_err = 0;
    const char *first_fail = "";
    for (int i = 0; i < 57; i++) {
        build_path(root, g_targets[i].rel);
        int rc = verify_one(g_path_buf, g_targets[i].size, g_targets[i].sha256, 1);
        if (rc == 0) passed++;
        else {
            failed++;
            if (first_err == 0) { first_err = rc; first_fail = g_targets[i].rel; }
        }
    }
    i64 gp = 0, gf = 0;
    (void)run_negative_self_tests(&gp, &gf);
    int ok = (failed == 0 && gf == 0);

    if (json_mode) {
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"gate", 4, (const u8 *)"om_policy_verifiers_suite_gate", 30);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"targets_passed", 14, passed);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"targets_total", 13, 57);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"guards_passed", 13, gp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"failed", 6, failed + gf);
        (void)gs_arena_append_u8(&g_out, '}');
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            write_cstr(2, "ERR_JSON_INVALID\n"); return 3;
        }
        (void)gs_arena_append_u8(&g_out, '\n');
        (void)gs_sys_write_all(1, g_out.base, g_out.pos);
        return ok ? 0 : 1;
    }

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_POLICY_VERIFIERS_SUITE_GATE PASS targets=" : "OM_POLICY_VERIFIERS_SUITE_GATE FAIL targets=");
    (void)gs_arena_append_i64_dec(&g_out, passed); (void)gs_arena_append_cstr(&g_out, "/57 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/8 failed=");
    (void)gs_arena_append_i64_dec(&g_out, failed + gf);
    if (first_err != 0) {
        (void)gs_arena_append_cstr(&g_out, " first_fail=");
        (void)gs_arena_append_cstr(&g_out, first_fail);
        (void)gs_arena_append_cstr(&g_out, " err=");
        (void)gs_arena_append_i64_dec(&g_out, first_err);
    }
    (void)gs_arena_append_u8(&g_out, '\n');
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return ok ? 0 : 1;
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
    "  call gs_sys_exit_group\n"
);
