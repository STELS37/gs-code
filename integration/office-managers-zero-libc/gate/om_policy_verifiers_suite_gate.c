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
    {"verify_tender_offer_authority.elf", 20216, "b78410af6d7ac0c08a7b1043cf2beda2b6f8e2754e2fa8f0a301764a022816da"},
    {"batch2/verify_contract_semantics.elf", 19704, "2e1bddfdcd9cbe460157e43ac8ba70241e599d9945423dc8b0a0dc14757e1e63"},
    {"batch2/verify_tax_fx_basis.elf", 16904, "547beebbe8bb61bfaf2eb14a90a064377ab16b983d43d7fef75d7f7e1dbf9d5c"},
    {"batch3/verify_manager_role_registry.elf", 17344, "5371258c6d708f8edca5416a2a8a9344ebf25d3e6872b917c4ac0a4834939082"},
    {"batch3/verify_resource_price_snapshot.elf", 17992, "eaad61e89020a9e0745285c364a6fcf0f76189c6ace31bbf674f60162cbafed9"},
    {"batch3/verify_tender_price_guard.elf", 16656, "4853570a732ed90239b7b184cb1cb9e48113ff7193b58a95bfa9039fc816209e"},
    {"batch4/verify_bank_economic_policy.elf", 17056, "0f872ee7b0823eab6e7194974d8e7f59e12af9a59dd1d9686b3e45edbeb0555c"},
    {"batch4/verify_execution_order_contract.elf", 16240, "a59cbc90a19e01d570cc3961e3bc492e984e8ec5a71ff4a0f1d61fe2c29f4c80"},
    {"batch4/verify_quote_basis.elf", 15616, "3950f03be1ac27bfd1bab45bb7febba9fbc2dc8472ad5085d571796d221db4cc"},
    {"batch5/verify_downward_gate.elf", 14760, "67e66db92dbdc325f909cab9ffa320d3581d417016c9c4d35737b6c63cf881fd"},
    {"batch5/verify_tender_hourly_service.elf", 15696, "0d1919ac65967e86bed0de1791674379467b9e7e5aa79a7b923f9e5712c6962d"},
    {"batch5/verify_tender_item_reconciliation.elf", 17328, "5d91f85666e3f93e9543b728c295a0b6981784127351f11cb7f1525856bab81e"},
    {"batch6/verify_contract_indexation.elf", 15048, "0d350b09f96d4f86f72a720d6ebfb7044d76dbb71f51b4dc992474c8e743e488"},
    {"batch6/verify_customer_qualification.elf", 16376, "14975be9833c2c97d0d3d233f1a7161f08ac17f9c8d5b756e452c13a4b11d224"},
    {"batch6/verify_manager_outreach_guard.elf", 15072, "392d4bfb577566f8b7d8623c9a59882e3e716d080e84b9c67a15d19adfd694a1"},
    {"batch7/verify_decision_effort.elf", 13832, "450b0d534eac46c51ed45f2d9ec2858f78ae0f122170462870e4da0a2163d638"},
    {"batch7/verify_tender_quote_unit.elf", 13824, "a71c2025b0d37e94091bca0fe70e39f8587dd7b0a57f25edd2c7e45d8c632009"},
    {"batch7/verify_tender_workload.elf", 14944, "120ee0b326ed7e31bf97087bf17e858709453b1a67264bc623ff622ce4f11a6c"},
    {"batch8/verify_carrier_memory_resolution.elf", 13712, "b667eb2fb58d7062fbdff0c787f1da96d1ea8063266c9c3f172a2bb8998dea29"},
    {"batch8/verify_commercial_financing.elf", 18408, "5d638787e89495286e3798902e85504acf0e3827215e95507adcea83d59c3de1"},
    {"batch8/verify_sales_unit_normalization.elf", 15664, "b590c2a477ff97088baec8a77109fca58984608cb37f2f8d8a5728feaaf183c1"},
    {"batch9/verify_ati_publication_lifecycle.elf", 13704, "b070a1c41765d790d4c8f20785924caa2471843b7b1b216aa7dddf4bd2f23c30"},
    {"batch9/verify_email_semantic_fence.elf", 13688, "f91a00089c3fbbe38169e2c5801212d4330f70bd2bbeb27360cfaecc8c14aa1b"},
    {"batch9/verify_tender_provider_reachability.elf", 13728, "a3f956af1d5e1926548813a96ad26c6d9c28431b2cd688584eb04b4e7956044e"},
    {"batch10/verify_discussion_role_policy.elf", 13832, "0f826e18e1b16f1fe1b7dcad656e1b0cd6219fdd4ae8a8dd24fad0d535f6c211"},
    {"batch10/verify_logistics_dialogue_state.elf", 13704, "b93fa7e8f8234e7d8309473b06726353d27c830d63171c9fc63aebf8d196e6b4"},
    {"batch10/verify_tender_etp_pin_audit.elf", 13696, "e98f72a194bf4e1929dbb794e080dde7bff292a5f035168b273df48783018ba7"},
    {"batch11/verify_email_pool_capacity.elf", 13920, "34576f377a4aaaa78478927361d80c738cc0bd6242f50a2f1e14b8b6fcc63e60"},
    {"batch11/verify_tender_tariff_revenue.elf", 13696, "ca23e97c68ad6dd5b12c1a71c259dd9a140ef641e040392a94ad2cc1537d55d1"},
    {"batch11/verify_work_priority_policy.elf", 13696, "fc4a28fdbdc741111f8d20624510751322dd0c67daa772a7a064476871504e21"},
    {"batch12/verify_execution_lineage_health.elf", 15136, "ad00c8b003df0b2ebf80c40e6b2735cff110c78f2fd831ca3b9dd74e95305de2"},
    {"batch12/verify_opportunity_policy.elf", 13728, "b9062c8fe90f940d4a4f4fe90c217a01722ad0f39973bdf935ac701c2ea5ae6d"},
    {"batch12/verify_tender_session_alert.elf", 13840, "cf54f61a46491dd818ac81db639d191b7559cfc453379643b1b6b5f7dfae547d"},
    {"batch13/verify_inbound_policy.elf", 14152, "40f79d5e7e857939e1f364a70f8a26aea59f16f1d6408889ef3198abdddbceed"},
    {"batch13/verify_manager_host_policy.elf", 13872, "f04b2ce728a046a65bf627b114b5ec6b3099ba804edea61ae75b83da52b080a1"},
    {"batch13/verify_provider_ref_policy.elf", 14520, "3062ddc23581cf7739126faaabedb9e2ce90fd084c16731fd0beca30a2e7cf31"},
    {"batch14/verify_carrier_dialogue_policy.elf", 15696, "e219808744a86531565c6dd30cfc078c33f355056536d0c1a7f7b381bd2d2fbf"},
    {"batch14/verify_carrier_payment_policy.elf", 14568, "a479cf4ed3154b06e4fa108753759f3f10799ccfd66d66dd67d1ccc55960bd24"},
    {"batch14/verify_client_request_capacity.elf", 14848, "cfc4867ba5816f5e17eb3e550163d472bfffae194139c0bc3c30f10f13911733"},
    {"batch15/verify_commercial_cargo_risk.elf", 15760, "3949648a7fa9b7fd63e5bc9405eec78d72c48d7dabf4748a66124e8c63c6a9c5"},
    {"batch15/verify_commercial_guard.elf", 13688, "5dab5c16aae7ffeba710ebe0b975fa0e3b9d7a5f6f3d96919f975bedb15a2cfd"},
    {"batch15/verify_commercial_hold_revalidation.elf", 16808, "2d9296ee36ba8a37bbb12e7944c518f86359fafa86f03383ebacbfb8660afe83"},
    {"batch16/verify_customer_counteroffer_policy.elf", 14960, "9fc1384e1d479be39cc1b4eed80a9dcba27365a4d8d1038bad5a7566a8f1b5f9"},
    {"batch16/verify_international_quote_currency.elf", 15248, "1280eaea50479bc7c8601f9c38f51a6d22e7e9b013b43fb190d6658e5991a409"},
    {"batch16/verify_manager_case_policy.elf", 17128, "0e7085f10aa1610fa991dba0db765aeffa39d8ce529b97e2c10f18b69ba70a83"},
    {"batch17/verify_messenger_identity_policy.elf", 13816, "f862ea9207b14bdf14da302cf0ab11ec221d61f37113522f1de2bebfc93043d6"},
    {"batch17/verify_mining_project_pricing.elf", 18536, "d160dc5f0be4bd0ddce9c2c91af297c0e43973fc2401db6d6d68fb95deb51607"},
    {"batch17/verify_opportunity_freshness.elf", 17344, "30e6ea4976b750e904167636a366f7a3951daed5f2846a4c9420d8ffd2711145"},
    {"batch18/verify_outreach_copy_audit.elf", 15368, "a3c5b13d8bdf3256edc0eaa0909a11070d78a3826d41ca001fab657002b8dc02"},
    {"batch18/verify_rail_pricing.elf", 14376, "0807373b97336aea831f97d07b8caadba3e97c6cc31ac76f54f574f8d182fc42"},
    {"batch18/verify_resource_index.elf", 14120, "8f17c6d507442251a70c2285da62e0e9390b441746cb1bfdd551ea5220e1d1a3"},
    {"batch19/verify_shadow_policy.elf", 16776, "55d177b2ffa8ed3819195678fa7fb3fd56b01431228a32095798751128f09d7b"},
    {"batch19/verify_stage_guard.elf", 17000, "7ff5c548fe0bb8dc579b107623e2a98ae043ad9ab51eb891afd60ecb35a3eadf"},
    {"batch19/verify_tender_deadline_watchdog.elf", 15176, "bbeb5992f2979391f3efa2a48460f4b92219c04f1ce7f77b0594c522d38b87d5"},
    {"batch20/verify_tender_demand_qualification.elf", 14720, "256027fd1da6ec994150d0ac8ed344fe2e566eb71b91ad02f0ffb39acc853880"},
    {"batch20/verify_transport_mode_router.elf", 15240, "58f95bb981f5deadbf50a94f0425b4bbd0081962709da68e0b94dfc1551d3a11"},
    {"batch20/verify_workstream_control_policy.elf", 16112, "78182febe0e26911336558dbb6c49878b35bdb5f2f21fb055ca8583a65355c59"},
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
