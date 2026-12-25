/*
 * gs_test_corpus_gate.c — Standalone Zero-Libc Core Test Corpus Gate
 *
 * Replaces Python boilerplate in test/zero-libc-core-suites/ with a single
 * deterministic zero-libc ELF64 gate linked with gs_rt_{fs,proc,arena,crypto}.s:
 *   1. core_tests_suite_gate.elf behavioral contract (--selftest, --verify-all
 *      29/29, --verify-phase 1/2/29, --check-file, fail-closed negative args)
 *   2. linux_regions_core_harness.elf binary stdin/stdout differential parity
 *      (text_eq/neq/slice_eq/at/len incl. lone surrogates/emoji/4097-char,
 *       ints_get_{u8,u16,u32,s32}, ints_put_u16, ints_swap_s32,
 *       guarded_get_s32 + rc=2/3 fail-closed, graph_child CSR, mulberry32)
 *   3. All 111 zero-libc core suite ELF64 harnesses: O_NOFOLLOW|O_CLOEXEC +
 *      S_IFREG + PT_INTERP=0 && PT_DYNAMIC=0 + fork/execve(PATH="") --selftest
 *
 * Usage:
 *   gs_test_corpus_gate.elf verify-all <repo_root>
 *   gs_test_corpus_gate.elf --selftest
 *   gs_test_corpus_gate.elf --list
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
extern u64 gs_cstr_len(const char *s);

/* Runtime imports: gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD         (-100L)
#define O_RDONLY         0L
#define TC_O_NOFOLLOW    0400000L
#define TC_O_CLOEXEC     0x80000L
#define S_IFMT           0170000U
#define S_IFREG          0100000U
#define STAT_MODE_OFF    24UL
#define STAT_SIZE_OFF    48UL
#define CLOCK_MONOTONIC  1L

#define PT_DYNAMIC       2U
#define PT_INTERP        3U

#define MAX_PATH         1024UL
#define MAX_IN_BUF       18000UL
#define MAX_OUT_BUF      4096UL
#define OUT_BUF_SZ       8192UL

static const char *const SUITE_ELFS[] = {
    "test/zero-libc-core-suites/gate/core_tests_suite_gate.elf",
    "test/zero-libc-core-suites/linux_regions_core_harness/linux_regions_core_harness.elf",
    "test/zero-libc-core-suites/phase10/native_repair_core_harness.elf",
    "test/zero-libc-core-suites/phase11/native_program_index_core_harness.elf",
    "test/zero-libc-core-suites/phase12/native_source_compiler_core_harness.elf",
    "test/zero-libc-core-suites/phase13/native_relation_inc_core_harness.elf",
    "test/zero-libc-core-suites/phase14/native_task_goals_core_harness.elf",
    "test/zero-libc-core-suites/phase15/native_state_core_harness.elf",
    "test/zero-libc-core-suites/phase16/native_memory_fragments_core_harness.elf",
    "test/zero-libc-core-suites/phase17/native_computation_core_harness.elf",
    "test/zero-libc-core-suites/phase18/native_app_composition_core_harness.elf",
    "test/zero-libc-core-suites/phase19/native_knowledge_core_harness.elf",
    "test/zero-libc-core-suites/phase20/native_physical_core_harness.elf",
    "test/zero-libc-core-suites/phase21/native_state_tree_core_harness.elf",
    "test/zero-libc-core-suites/phase22/native_crypto_pq_core_harness.elf",
    "test/zero-libc-core-suites/phase23/native_primary_directory_core_harness.elf",
    "test/zero-libc-core-suites/phase24/migration_core_harness.elf",
    "test/zero-libc-core-suites/phase25/native_http1_core_harness.elf",
    "test/zero-libc-core-suites/phase26/shared_capture_core_harness.elf",
    "test/zero-libc-core-suites/phase27/native_model_source_core_harness.elf",
    "test/zero-libc-core-suites/phase28/native_relations_constraints_core_harness.elf",
    "test/zero-libc-core-suites/phase29/native_collection_opt_core_harness.elf",
    "test/zero-libc-core-suites/phase2/record_seq_demand_harness.elf",
    "test/zero-libc-core-suites/phase30/native_active_goals_core_harness.elf",
    "test/zero-libc-core-suites/phase31/native_application_host_core_harness.elf",
    "test/zero-libc-core-suites/phase32/native_source_authoring_core_harness.elf",
    "test/zero-libc-core-suites/phase33/native_parser_core_harness.elf",
    "test/zero-libc-core-suites/phase34/native_png_decode_core_harness.elf",
    "test/zero-libc-core-suites/phase35/native_source_view_core_harness.elf",
    "test/zero-libc-core-suites/phase36/native_application_core_harness.elf",
    "test/zero-libc-core-suites/phase37/native_sequence_delta_core_harness.elf",
    "test/zero-libc-core-suites/phase38/native_work_core_harness.elf",
    "test/zero-libc-core-suites/phase39/native_machine_feedback_core_harness.elf",
    "test/zero-libc-core-suites/phase3/owned_sequence_core_harness.elf",
    "test/zero-libc-core-suites/phase40/native_http_machine_core_harness.elf",
    "test/zero-libc-core-suites/phase41/native_storage_lifetime_core_harness.elf",
    "test/zero-libc-core-suites/phase42/native_recurrence_cycle_core_harness.elf",
    "test/zero-libc-core-suites/phase43/migration_collections_resident_core_harness.elf",
    "test/zero-libc-core-suites/phase44/native_machine_riscv_core_harness.elf",
    "test/zero-libc-core-suites/phase45/native_projection_core_harness.elf",
    "test/zero-libc-core-suites/phase46/native_generic_sequence_core_harness.elf",
    "test/zero-libc-core-suites/phase47/native_composition_core_harness.elf",
    "test/zero-libc-core-suites/phase48/evolution_intent_core_harness.elf",
    "test/zero-libc-core-suites/phase49/incremental_core_harness.elf",
    "test/zero-libc-core-suites/phase4/constructive_linear_core_harness.elf",
    "test/zero-libc-core-suites/phase50/native_machine_linux_core_harness.elf",
    "test/zero-libc-core-suites/phase51/native_verification_economy_core_harness.elf",
    "test/zero-libc-core-suites/phase52/native_state_journal_core_harness.elf",
    "test/zero-libc-core-suites/phase53/native_edit_core_harness.elf",
    "test/zero-libc-core-suites/phase54/native_tensor_memo_core_harness.elf",
    "test/zero-libc-core-suites/phase55/native_postgres_core_harness.elf",
    "test/zero-libc-core-suites/phase56/native_deployment_core_harness.elf",
    "test/zero-libc-core-suites/phase57/native_recurrence_state_core_harness.elf",
    "test/zero-libc-core-suites/phase58/agent_ecosystem_core_harness.elf",
    "test/zero-libc-core-suites/phase59/native_journal_packing_core_harness.elf",
    "test/zero-libc-core-suites/phase5/row_table_page_core_harness.elf",
    "test/zero-libc-core-suites/phase60/native_constructive_affine_core_harness.elf",
    "test/zero-libc-core-suites/phase61/native_json_core_harness.elf",
    "test/zero-libc-core-suites/phase62/native_effect_schedule_core_harness.elf",
    "test/zero-libc-core-suites/phase63/native_postgres_integration_core_harness.elf",
    "test/zero-libc-core-suites/phase64/native_collaboration_goals_core_harness.elf",
    "test/zero-libc-core-suites/phase65/native_incremental_core_harness.elf",
    "test/zero-libc-core-suites/phase66/native_context_core_harness.elf",
    "test/zero-libc-core-suites/phase67/native_raster_image_core_harness.elf",
    "test/zero-libc-core-suites/phase68/native_record_buffer_core_harness.elf",
    "test/zero-libc-core-suites/phase69/evolution_chain_core_harness.elf",
    "test/zero-libc-core-suites/phase6/raster_algebra_core_harness.elf",
    "test/zero-libc-core-suites/phase70/native_machine_core_harness.elf",
    "test/zero-libc-core-suites/phase71/native_binary_store_core_harness.elf",
    "test/zero-libc-core-suites/phase72/native_machine_linux_stream_core_harness.elf",
    "test/zero-libc-core-suites/phase73/native_proof_cache_core_harness.elf",
    "test/zero-libc-core-suites/phase74/native_record_path_refinement_core_harness.elf",
    "test/zero-libc-core-suites/phase75/native_language_budget_core_harness.elf",
    "test/zero-libc-core-suites/phase7/tensor_gguf_core_harness.elf",
    "test/zero-libc-core-suites/phase8/collaboration_core_harness.elf",
    "test/zero-libc-core-suites/phase9/evolution_learned_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/evolution_generalize/evolution_generalize_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/evolution_knowledge_exchange/evolution_knowledge_exchange_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/native_crypto/native_crypto_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/native_journal_object_pages/native_journal_object_pages_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/native_material/native_material_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/native_path/native_path_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/native_postgres_scram/native_postgres_scram_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/native_relations_store/native_relations_store_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/native_state_maintenance/native_state_maintenance_core_harness.elf",
    "test/zero-libc-core-suites/wave-101-110/native_tensor_portfolio/native_tensor_portfolio_core_harness.elf",
    "test/zero-libc-core-suites/wave-76-80/fragment_directory/fragment_directory_core_harness.elf",
    "test/zero-libc-core-suites/wave-76-80/native_constructive_difference/native_constructive_difference_core_harness.elf",
    "test/zero-libc-core-suites/wave-76-80/native_language_prefix/native_language_prefix_core_harness.elf",
    "test/zero-libc-core-suites/wave-76-80/native_machine_region/native_machine_region_core_harness.elf",
    "test/zero-libc-core-suites/wave-76-80/native_machine_thumb/native_machine_thumb_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_compression/native_compression_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_context_membership/native_context_membership_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_diagnostics/native_diagnostics_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_greenchat_slices/native_greenchat_slices_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_language_model/native_language_model_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_parser_graph/native_parser_graph_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_resources/native_resources_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_scram/native_scram_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_tensor_wasm_residency/native_tensor_wasm_residency_core_harness.elf",
    "test/zero-libc-core-suites/wave-81-90/native_websocket_socket/native_websocket_socket_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/evolution/evolution_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_arithmetic_economy/native_arithmetic_economy_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_certificate/native_certificate_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_components/native_components_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_dns/native_dns_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_persistent_sequence/native_persistent_sequence_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_relation_demand/native_relation_demand_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_viewport/native_viewport_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_visual_composition/native_visual_composition_core_harness.elf",
    "test/zero-libc-core-suites/wave-91-100/native_websocket/native_websocket_core_harness.elf",
};

#define NUM_SUITE_ELFS (sizeof(SUITE_ELFS) / sizeof(SUITE_ELFS[0]))

static u8 g_out1[OUT_BUF_SZ];
static u64 g_out1_len = 0;
static u8 g_in[MAX_IN_BUF];
static u8 g_out[MAX_OUT_BUF];
static u8 g_hdr[4096];

static void out1_flush(void) {
    if (g_out1_len > 0) {
        (void)gs_sys_write_all(1, g_out1, g_out1_len);
        g_out1_len = 0;
    }
}

static void out1_bytes(const char *s, u64 n) {
    for (u64 i = 0; i < n; i++) {
        if (g_out1_len >= OUT_BUF_SZ) out1_flush();
        g_out1[g_out1_len++] = (u8)s[i];
    }
}

static void out1_str(const char *s) {
    out1_bytes(s, gs_cstr_len(s));
}

static void out_u64_fd(i64 fd, u64 v) {
    char tmp[24];
    u64 i = 0;
    if (v == 0) {
        if (fd == 1) out1_bytes("0", 1);
        else (void)gs_sys_write_all(fd, "0", 1);
        return;
    }
    while (v > 0) {
        tmp[i++] = (char)('0' + (v % 10));
        v /= 10;
    }
    char rev[24];
    for (u64 j = 0; j < i; j++) rev[j] = tmp[i - 1 - j];
    if (fd == 1) out1_bytes(rev, i);
    else (void)gs_sys_write_all(fd, rev, i);
}

static void err_str(const char *s) {
    (void)gs_sys_write_all(2, s, gs_cstr_len(s));
}

static int fail_msg(const char *tag, const char *detail, int rc) {
    out1_flush();
    err_str("FAIL ");
    err_str(tag);
    if (detail && detail[0]) {
        err_str(" ");
        err_str(detail);
    }
    err_str("\n");
    return rc;
}

static int cstr_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static int buf_contains(const u8 *buf, u64 len, const char *needle) {
    u64 nlen = gs_cstr_len(needle);
    if (nlen == 0) return 1;
    if (nlen > len) return 0;
    for (u64 i = 0; i + nlen <= len; i++) {
        u64 j = 0;
        while (j < nlen && buf[i + j] == (u8)needle[j]) j++;
        if (j == nlen) return 1;
    }
    return 0;
}

static int join_path(char *dst, u64 cap, const char *base, const char *rel) {
    u64 bl = gs_cstr_len(base);
    u64 rl = gs_cstr_len(rel);
    while (bl > 1 && base[bl - 1] == '/') bl--;
    if (bl + 1 + rl + 1 > cap) return -1;
    u64 k = 0;
    for (u64 i = 0; i < bl; i++) dst[k++] = base[i];
    if (k == 0 || dst[k - 1] != '/') dst[k++] = '/';
    for (u64 i = 0; i < rl; i++) dst[k++] = rel[i];
    dst[k] = 0;
    return 0;
}

static u16 rd_u16_le(const u8 *p) {
    return (u16)p[0] | ((u16)p[1] << 8);
}

static u32 rd_u32_le(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}

static u64 rd_u64_le(const u8 *p) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) v |= ((u64)p[i]) << (i * 8);
    return v;
}

static i64 rd_i64_le(const u8 *p) {
    return (i64)rd_u64_le(p);
}

static void wr_u64_le(u8 *p, u64 v) {
    for (int i = 0; i < 8; i++) p[i] = (u8)((v >> (i * 8)) & 0xFFU);
}

static void wr_i64_le(u8 *p, i64 v) {
    wr_u64_le(p, (u64)v);
}

static void wr_u16_le(u8 *p, u16 v) {
    p[0] = (u8)(v & 0xFFU);
    p[1] = (u8)((v >> 8) & 0xFFU);
}

static void wr_u32_le(u8 *p, u32 v) {
    p[0] = (u8)(v & 0xFFU);
    p[1] = (u8)((v >> 8) & 0xFFU);
    p[2] = (u8)((v >> 16) & 0xFFU);
    p[3] = (u8)((v >> 24) & 0xFFU);
}

static void wr_s32_le(u8 *p, int v) {
    wr_u32_le(p, (u32)v);
}

static u64 now_ms(void) {
    u8 tp[16];
    for (int i = 0; i < 16; i++) tp[i] = 0;
    if (gs_sys_clock_gettime(CLOCK_MONOTONIC, tp) < 0) return 0;
    u64 sec = rd_u64_le(tp);
    u64 nsec = rd_u64_le(tp + 8);
    return sec * 1000UL + nsec / 1000000UL;
}

/* Verify ELF64 zero-libc contract via O_NOFOLLOW|O_CLOEXEC + fstat(S_IFREG) */
static int verify_zero_libc_elf(const char *path) {
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | TC_O_NOFOLLOW | TC_O_CLOEXEC, 0);
    if (fd < 0) return 10;
    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) {
        (void)gs_sys_close(fd);
        return 11;
    }
    u32 mode = rd_u32_le(st + STAT_MODE_OFF);
    if ((mode & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        return 12;
    }
    u64 fsz = rd_u64_le(st + STAT_SIZE_OFF);
    if (fsz < 64UL) {
        (void)gs_sys_close(fd);
        return 15;
    }
    u64 to_read = fsz < sizeof(g_hdr) ? fsz : sizeof(g_hdr);
    u64 got = 0;
    while (got < to_read) {
        i64 r = gs_sys_read(fd, g_hdr + got, to_read - got);
        if (r <= 0) break;
        got += (u64)r;
    }
    (void)gs_sys_close(fd);
    if (got < 64UL) return 15;
    if (g_hdr[0] != 0x7F || g_hdr[1] != 'E' || g_hdr[2] != 'L' || g_hdr[3] != 'F') return 15;
    if (g_hdr[4] != 2 || g_hdr[5] != 1) return 15;
    u64 phoff = rd_u64_le(g_hdr + 32);
    u16 phentsize = rd_u16_le(g_hdr + 54);
    u16 phnum = rd_u16_le(g_hdr + 56);
    if (phentsize < 56 || phnum == 0) return 15;
    u64 need = phoff + (u64)phentsize * (u64)phnum;
    if (need > got) return 15;
    for (u16 i = 0; i < phnum; i++) {
        u32 ptype = rd_u32_le(g_hdr + phoff + (u64)i * (u64)phentsize);
        if (ptype == PT_INTERP || ptype == PT_DYNAMIC) return 16;
    }
    return 0;
}

/* Spawn child with env={"PATH="}, optional stdin bytes, capture stdout */
static int run_child(const char *path, char *const argv[],
                     const u8 *stdin_buf, u64 stdin_len,
                     u8 *out_buf, u64 out_cap, u64 *out_len) {
    int in_p[2] = {-1, -1};
    int out_p[2] = {-1, -1};
    if (stdin_buf && stdin_len > 0) {
        if (gs_sys_pipe2(in_p, 0) < 0) return -1;
    }
    if (gs_sys_pipe2(out_p, 0) < 0) {
        if (in_p[0] >= 0) (void)gs_sys_close(in_p[0]);
        if (in_p[1] >= 0) (void)gs_sys_close(in_p[1]);
        return -1;
    }
    i64 pid = gs_sys_fork();
    if (pid < 0) {
        if (in_p[0] >= 0) (void)gs_sys_close(in_p[0]);
        if (in_p[1] >= 0) (void)gs_sys_close(in_p[1]);
        (void)gs_sys_close(out_p[0]);
        (void)gs_sys_close(out_p[1]);
        return -1;
    }
    if (pid == 0) {
        if (in_p[0] >= 0) {
            (void)gs_sys_close(in_p[1]);
            (void)gs_sys_dup2(in_p[0], 0);
            (void)gs_sys_close(in_p[0]);
        }
        (void)gs_sys_close(out_p[0]);
        (void)gs_sys_dup2(out_p[1], 1);
        (void)gs_sys_close(out_p[1]);
        char path_env[] = "PATH=";
        char *envp[2] = { path_env, (char *)0 };
        (void)gs_sys_execve(path, argv, envp);
        gs_sys_exit_group(127);
    }
    if (in_p[0] >= 0) {
        (void)gs_sys_close(in_p[0]);
        (void)gs_sys_write_all(in_p[1], stdin_buf, stdin_len);
        (void)gs_sys_close(in_p[1]);
    }
    (void)gs_sys_close(out_p[1]);
    u64 got = 0;
    for (;;) {
        u8 sink[256];
        u8 *dst = (got < out_cap) ? (out_buf + got) : sink;
        u64 want = (got < out_cap) ? (out_cap - got) : sizeof(sink);
        i64 r = gs_sys_read(out_p[0], dst, want);
        if (r <= 0) break;
        if (got < out_cap) got += (u64)r;
    }
    (void)gs_sys_close(out_p[0]);
    int status = 0;
    (void)gs_sys_wait4(pid, &status, 0, (void *)0);
    if (out_len) *out_len = got;
    if ((status & 0x7f) != 0) return 128 + (status & 0x7f);
    return (status >> 8) & 0xff;
}

static u64 mulberry32_ref(u32 seed, int steps) {
    u32 a = seed;
    u32 out = 0;
    for (int i = 0; i < steps; i++) {
        a = a + 0x6D2B79F5U;
        u32 x = (a ^ (a >> 15)) * (1U | a);
        x = (x + ((x ^ (x >> 7)) * (61U | x))) ^ x;
        out = x ^ (x >> 14);
    }
    return (u64)out;
}

/* Test linux_regions_core_harness.elf with binary stdin/stdout parity */
static int run_lr_op(const char *lr_elf, const char *op, u64 in_len, u64 *out_len) {
    char p0[MAX_PATH];
    u64 l = gs_cstr_len(lr_elf);
    if (l + 1 > MAX_PATH) return -1;
    for (u64 i = 0; i <= l; i++) p0[i] = lr_elf[i];
    char flag_op[] = "--op";
    char op_buf[64];
    u64 ol = gs_cstr_len(op);
    if (ol + 1 > sizeof(op_buf)) return -1;
    for (u64 i = 0; i <= ol; i++) op_buf[i] = op[i];
    char *argv[4] = { p0, flag_op, op_buf, (char *)0 };
    return run_child(p0, argv, g_in, in_len, g_out, sizeof(g_out), out_len);
}

static int lr_expect_scalar(const char *lr_elf, const char *op, u64 in_len, i64 want, u64 *passed) {
    u64 olen = 0;
    int rc = run_lr_op(lr_elf, op, in_len, &olen);
    if (rc != 0 || olen != 8) return -1;
    if (rd_i64_le(g_out) != want) return -1;
    (*passed)++;
    return 0;
}

static int lr_expect_rc(const char *lr_elf, const char *op, u64 in_len, int want_rc, u64 *passed) {
    u64 olen = 0;
    int rc = run_lr_op(lr_elf, op, in_len, &olen);
    if (rc != want_rc || olen != 0) return -1;
    (*passed)++;
    return 0;
}

static u64 pack_u16_pair(const u16 *a, u64 alen, const u16 *b, u64 blen, const i64 *sc, u64 nsc) {
    u64 off = 0;
    wr_u64_le(g_in + off, alen); off += 8;
    wr_u64_le(g_in + off, blen); off += 8;
    for (u64 i = 0; i < nsc; i++) { wr_i64_le(g_in + off, sc[i]); off += 8; }
    for (u64 i = 0; i < alen; i++) { wr_u16_le(g_in + off, a[i]); off += 2; }
    for (u64 i = 0; i < blen; i++) { wr_u16_le(g_in + off, b[i]); off += 2; }
    return off;
}

static int test_linux_regions_parity(const char *lr_elf, u64 *passed) {
    static u16 big1[4097];
    static u16 big2[4096];
    for (u64 i = 0; i < 4097; i++) big1[i] = 0x4E2D;
    for (u64 i = 0; i < 4096; i++) big2[i] = 0x4E2D;

    /* 1. text_eq / text_neq incl. lone surrogates, emoji, 4097-char BMP */
    u16 surr_hi[1] = {0xD800};
    u16 surr_lo[1] = {0xDFFF};
    u16 emoji[2]   = {0xD83D, 0xDE00};
    u16 nul1[1]    = {0};
    u16 ch_a[1]    = {'a'};
    u16 ch_ab[2]   = {'a', 'b'};

    if (lr_expect_scalar(lr_elf, "text_eq", pack_u16_pair(0, 0, 0, 0, 0, 0), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_eq", pack_u16_pair(nul1, 1, nul1, 1, 0, 0), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_eq", pack_u16_pair(surr_hi, 1, surr_hi, 1, 0, 0), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_eq", pack_u16_pair(surr_hi, 1, surr_lo, 1, 0, 0), 0, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_eq", pack_u16_pair(emoji, 2, emoji, 2, 0, 0), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_eq", pack_u16_pair(big1, 4097, big1, 4097, 0, 0), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_eq", pack_u16_pair(big1, 4097, big2, 4096, 0, 0), 0, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_neq", pack_u16_pair(ch_a, 1, ch_ab, 2, 0, 0), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_neq", pack_u16_pair(surr_hi, 1, surr_lo, 1, 0, 0), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_neq", pack_u16_pair(ch_a, 1, ch_a, 1, 0, 0), 0, passed) < 0) return -1;

    /* 2. text_slice_eq */
    u16 abc[3] = {'a', 'b', 'c'};
    u16 bc[2]  = {'b', 'c'};
    i64 s_neg[1] = {-2};
    i64 s_one[1] = {1};
    i64 s_big[1] = {9};
    if (lr_expect_scalar(lr_elf, "text_slice_eq", pack_u16_pair(abc, 3, abc, 3, s_neg, 1), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_slice_eq", pack_u16_pair(abc, 3, bc, 2, s_one, 1), 1, passed) < 0) return -1;
    if (lr_expect_scalar(lr_elf, "text_slice_eq", pack_u16_pair(abc, 3, 0, 0, s_big, 1), 1, passed) < 0) return -1;

    /* 3. text_at / text_len */
    u16 mixed[7] = {'A', 0, 0xD800, 0xD83D, 0xDE00, 0xFFFF, 0xDC00};
    u64 off = 0;
    wr_u64_le(g_in + off, 7); off += 8;
    for (int i = 0; i < 7; i++) wr_u16_le(g_in + off + (u64)i * 2, mixed[i]);
    if (lr_expect_scalar(lr_elf, "text_len", 8 + 14, 7, passed) < 0) return -1;
    int idxs[4] = {-1, 2, 3, 7};
    i64 want_at[4] = {-1, 0xD800, 0xD83D, -1};
    for (int t = 0; t < 4; t++) {
        wr_u64_le(g_in, 7);
        wr_i64_le(g_in + 8, idxs[t]);
        for (int i = 0; i < 7; i++) wr_u16_le(g_in + 16 + (u64)i * 2, mixed[i]);
        if (lr_expect_scalar(lr_elf, "text_at", 16 + 14, want_at[t], passed) < 0) return -1;
    }

    /* 4. ints_get_u8/u16/u32/s32 + OOB sentinel -17 */
    wr_u64_le(g_in, 3); wr_i64_le(g_in + 8, 2); g_in[16] = 0; g_in[17] = 128; g_in[18] = 255;
    if (lr_expect_scalar(lr_elf, "ints_get_u8", 19, 255, passed) < 0) return -1;
    wr_u64_le(g_in, 3); wr_i64_le(g_in + 8, 9007199254740991LL);
    if (lr_expect_scalar(lr_elf, "ints_get_u8", 19, -17, passed) < 0) return -1;

    wr_u64_le(g_in, 3); wr_i64_le(g_in + 8, 1);
    wr_u16_le(g_in + 16, 0); wr_u16_le(g_in + 18, 32768); wr_u16_le(g_in + 20, 65535);
    if (lr_expect_scalar(lr_elf, "ints_get_u16", 22, 32768, passed) < 0) return -1;

    wr_u64_le(g_in, 3); wr_i64_le(g_in + 8, 2);
    wr_u32_le(g_in + 16, 0U); wr_u32_le(g_in + 20, 2147483648U); wr_u32_le(g_in + 24, 4294967295U);
    if (lr_expect_scalar(lr_elf, "ints_get_u32", 28, 4294967295LL, passed) < 0) return -1;

    wr_u64_le(g_in, 3); wr_i64_le(g_in + 8, 0);
    wr_s32_le(g_in + 16, (-2147483647 - 1)); wr_s32_le(g_in + 20, -1); wr_s32_le(g_in + 24, 2147483647);
    if (lr_expect_scalar(lr_elf, "ints_get_s32", 28, -2147483648LL, passed) < 0) return -1;

    /* 5. ints_put_u16 valid + domain reject rc=3 + OOB no-op */
    wr_u64_le(g_in, 3); wr_i64_le(g_in + 8, 1); wr_i64_le(g_in + 16, 65535);
    wr_u16_le(g_in + 24, 7); wr_u16_le(g_in + 26, 8); wr_u16_le(g_in + 28, 9);
    u64 olen = 0;
    if (run_lr_op(lr_elf, "ints_put_u16", 30, &olen) != 0 || olen != 6) return -1;
    if (rd_u16_le(g_out) != 7 || rd_u16_le(g_out + 2) != 65535 || rd_u16_le(g_out + 4) != 9) return -1;
    (*passed)++;

    wr_u64_le(g_in, 2); wr_i64_le(g_in + 8, 1); wr_i64_le(g_in + 16, 65536);
    wr_u16_le(g_in + 24, 7); wr_u16_le(g_in + 26, 8);
    if (lr_expect_rc(lr_elf, "ints_put_u16", 28, 3, passed) < 0) return -1;

    wr_u64_le(g_in, 2); wr_i64_le(g_in + 8, -1); wr_i64_le(g_in + 16, 65536);
    wr_u16_le(g_in + 24, 7); wr_u16_le(g_in + 26, 8);
    if (run_lr_op(lr_elf, "ints_put_u16", 28, &olen) != 0 || olen != 4) return -1;
    if (rd_u16_le(g_out) != 7 || rd_u16_le(g_out + 2) != 8) return -1;
    (*passed)++;

    /* 6. ints_swap_s32 */
    wr_u64_le(g_in, 2); wr_s32_le(g_in + 8, 9); wr_s32_le(g_in + 12, 3);
    if (run_lr_op(lr_elf, "ints_swap_s32", 16, &olen) != 0 || olen != 8) return -1;
    if ((int)rd_u32_le(g_out) != 3 || (int)rd_u32_le(g_out + 4) != 9) return -1;
    (*passed)++;

    /* 7. guarded_get_s32 + fail-closed rc=2 / rc=3 */
    wr_u64_le(g_in, 2); wr_i64_le(g_in + 8, 1); wr_i64_le(g_in + 16, 1);
    wr_s32_le(g_in + 24, 12); wr_s32_le(g_in + 28, 34);
    if (lr_expect_scalar(lr_elf, "guarded_get_s32", 32, 34, passed) < 0) return -1;
    wr_i64_le(g_in + 16, 0);
    if (lr_expect_scalar(lr_elf, "guarded_get_s32", 32, -1, passed) < 0) return -1;
    wr_i64_le(g_in + 8, 2); wr_i64_le(g_in + 16, 1);
    if (lr_expect_rc(lr_elf, "guarded_get_s32", 32, 3, passed) < 0) return -1;
    wr_i64_le(g_in + 8, 0); wr_i64_le(g_in + 16, 2);
    if (lr_expect_rc(lr_elf, "guarded_get_s32", 32, 3, passed) < 0) return -1;
    for (int i = 0; i < 23; i++) g_in[i] = 0;
    if (lr_expect_rc(lr_elf, "guarded_get_s32", 23, 2, passed) < 0) return -1;
    wr_u64_le(g_in, 1UL << 32); wr_i64_le(g_in + 8, 0); wr_i64_le(g_in + 16, 0);
    if (lr_expect_rc(lr_elf, "guarded_get_s32", 24, 3, passed) < 0) return -1;

    /* 8. graph_child CSR */
    wr_u64_le(g_in, 4); wr_u64_le(g_in + 8, 5);
    wr_i64_le(g_in + 16, 0); wr_i64_le(g_in + 24, 2);
    int offsets[4] = {0, 3, 3, 5};
    int edges[5]   = {12, 13, 14, 21, 22};
    for (int i = 0; i < 4; i++) wr_s32_le(g_in + 32 + (u64)i * 4, offsets[i]);
    for (int i = 0; i < 5; i++) wr_s32_le(g_in + 48 + (u64)i * 4, edges[i]);
    if (lr_expect_scalar(lr_elf, "graph_child", 68, 14, passed) < 0) return -1;
    wr_i64_le(g_in + 16, 1); wr_i64_le(g_in + 24, 0);
    if (lr_expect_scalar(lr_elf, "graph_child", 68, -1, passed) < 0) return -1;
    wr_i64_le(g_in + 16, 2); wr_i64_le(g_in + 24, 1);
    if (lr_expect_scalar(lr_elf, "graph_child", 68, 22, passed) < 0) return -1;
    wr_i64_le(g_in + 16, 4); wr_i64_le(g_in + 24, 0);
    if (lr_expect_scalar(lr_elf, "graph_child", 68, -1, passed) < 0) return -1;

    /* 9. mulberry32 exact PRNG parity */
    u32 seeds[4] = {0U, 1U, 42U, 20261225U};
    int steps[4] = {1, 10, 100, 50};
    for (int i = 0; i < 4; i++) {
        wr_i64_le(g_in, (i64)seeds[i]);
        wr_i64_le(g_in + 8, (i64)steps[i]);
        if (lr_expect_scalar(lr_elf, "mulberry32", 16, (i64)mulberry32_ref(seeds[i], steps[i]), passed) < 0) return -1;
    }

    return 0;
}

static int test_core_gate(const char *root, const char *gate_elf, u64 *passed) {
    char p0[MAX_PATH], suites_dir[MAX_PATH], sample_elf[MAX_PATH];
    u64 l = gs_cstr_len(gate_elf);
    if (l + 1 > MAX_PATH) return -1;
    for (u64 i = 0; i <= l; i++) p0[i] = gate_elf[i];
    if (join_path(suites_dir, MAX_PATH, root, "test/zero-libc-core-suites") < 0) return -1;
    if (join_path(sample_elf, MAX_PATH, root, "test/zero-libc-core-suites/phase2/record_seq_demand_harness.elf") < 0) return -1;

    char f_self[] = "--selftest";
    char f_all[]  = "--verify-all";
    char f_ph[]   = "--verify-phase";
    char f_chk[]  = "--check-file";
    char f_bog[]  = "--bogus-flag";
    char ph1[] = "1", ph29[] = "29", ph99[] = "99";
    u64 olen = 0;

    char *a_self[3] = { p0, f_self, (char *)0 };
    if (run_child(p0, a_self, 0, 0, g_out, sizeof(g_out), &olen) != 0) return -1;
    if (!buf_contains(g_out, olen, "\"ok\":true") || !buf_contains(g_out, olen, "\"suites\":29")) return -1;
    (*passed)++;

    char *a_all[4] = { p0, f_all, suites_dir, (char *)0 };
    if (run_child(p0, a_all, 0, 0, g_out, sizeof(g_out), &olen) != 0) return -1;
    if (!buf_contains(g_out, olen, "\"total\":29,\"passed\":29,\"failed\":0")) return -1;
    (*passed)++;

    char *a_ph1[5] = { p0, f_ph, ph1, suites_dir, (char *)0 };
    if (run_child(p0, a_ph1, 0, 0, g_out, sizeof(g_out), &olen) != 0) return -1;
    if (!buf_contains(g_out, olen, "\"ok\":true")) return -1;
    (*passed)++;

    char *a_ph29[5] = { p0, f_ph, ph29, suites_dir, (char *)0 };
    if (run_child(p0, a_ph29, 0, 0, g_out, sizeof(g_out), &olen) != 0) return -1;
    if (!buf_contains(g_out, olen, "\"ok\":true")) return -1;
    (*passed)++;

    static u8 fbuf[65536];
    i64 gfd = gs_sys_openat(AT_FDCWD, p0, O_RDONLY | TC_O_NOFOLLOW | TC_O_CLOEXEC, 0);
    if (gfd < 0) return -1;
    u64 gtot = 0;
    while (gtot < sizeof(fbuf)) {
        i64 r = gs_sys_read(gfd, fbuf + gtot, sizeof(fbuf) - gtot);
        if (r <= 0) break;
        gtot += (u64)r;
    }
    (void)gs_sys_close(gfd);
    u8 dig[32];
    char hex[65];
    gs_sha256(fbuf, gtot, dig);
    gs_hex_encode(dig, 32, (u8 *)hex);
    hex[64] = 0;

    char *a_chk[5] = { p0, f_chk, p0, hex, (char *)0 };
    if (run_child(p0, a_chk, 0, 0, g_out, sizeof(g_out), &olen) != 0) return -1;
    if (!buf_contains(g_out, olen, "\"ok\":true")) return -1;
    (*passed)++;

    /* Negative fail-closed checks */
    char bad_sha[65];
    for (int i = 0; i < 64; i++) bad_sha[i] = '0';
    bad_sha[64] = 0;
    char *a_bsha[5] = { p0, f_chk, p0, bad_sha, (char *)0 };
    if (run_child(p0, a_bsha, 0, 0, g_out, sizeof(g_out), &olen) != 3) return -1;
    (*passed)++;

    char *a_bog[3] = { p0, f_bog, (char *)0 };
    if (run_child(p0, a_bog, 0, 0, g_out, sizeof(g_out), &olen) == 0) return -1;
    (*passed)++;

    char *a_ph99[5] = { p0, f_ph, ph99, suites_dir, (char *)0 };
    if (run_child(p0, a_ph99, 0, 0, g_out, sizeof(g_out), &olen) == 0) return -1;
    (*passed)++;

    char missing_path[] = "/nonexistent_gs_corpus_gate_file.elf";
    char *a_miss[5] = { p0, f_chk, missing_path, bad_sha, (char *)0 };
    if (run_child(p0, a_miss, 0, 0, g_out, sizeof(g_out), &olen) == 0) return -1;
    (*passed)++;

    (void)sample_elf;

    return 0;
}

int tc_main(int argc, char **argv) {
    if (argc < 2) {
        return fail_msg("USAGE", "verify-all <root> | --selftest | --list", 2);
    }
    if (cstr_eq(argv[1], "--list")) {
        for (u64 i = 0; i < NUM_SUITE_ELFS; i++) {
            out1_str(SUITE_ELFS[i]);
            out1_str("\n");
        }
        out1_flush();
        return 0;
    }
    if (cstr_eq(argv[1], "--selftest")) {
        u64 m = mulberry32_ref(42U, 100);
        if (m == 0) return fail_msg("SELFTEST", "mulberry32_zero", 3);
        if (NUM_SUITE_ELFS != 111UL) return fail_msg("SELFTEST", "suite_count", 3);
        out1_str("GS_TEST_CORPUS_GATE_SELFTEST=PASS suites=");
        out_u64_fd(1, (u64)NUM_SUITE_ELFS);
        out1_str(" mulberry42_100=");
        out_u64_fd(1, m);
        out1_str(" zero_libc=1\n");
        out1_flush();
        return 0;
    }
    if (cstr_eq(argv[1], "verify-all")) {
        if (argc < 3) return fail_msg("USAGE", "verify-all <repo_root>", 2);
        const char *root = argv[2];
        u64 t0 = now_ms();
        u64 elfs_ok = 0;
        u64 selftest_ok = 0;
        u64 gate_checks = 0;
        u64 lr_checks = 0;
        char full[MAX_PATH];

        /* 1. Verify all 111 ELFs: O_NOFOLLOW|O_CLOEXEC + S_IFREG + PT_INTERP=0 + --selftest */
        for (u64 i = 0; i < NUM_SUITE_ELFS; i++) {
            if (join_path(full, MAX_PATH, root, SUITE_ELFS[i]) < 0)
                return fail_msg("PATH_TOO_LONG", SUITE_ELFS[i], 10);
            int rc = verify_zero_libc_elf(full);
            if (rc != 0) return fail_msg("ELF_CHECK", SUITE_ELFS[i], rc);
            elfs_ok++;

            u64 flen = gs_cstr_len(full);
            int is_gs = 0;
            if (flen > 4 && full[flen - 4] == '.' && full[flen - 3] == 'e' &&
                full[flen - 2] == 'l' && full[flen - 1] == 'f') {
                char gs_path[MAX_PATH];
                for (u64 j = 0; j < flen - 4; j++) gs_path[j] = full[j];
                gs_path[flen - 4] = '.';
                gs_path[flen - 3] = 'g';
                gs_path[flen - 2] = 's';
                gs_path[flen - 1] = '\0';
                i64 gfd = gs_sys_openat(AT_FDCWD, gs_path, O_RDONLY | TC_O_NOFOLLOW | TC_O_CLOEXEC, 0);
                if (gfd >= 0) {
                    (void)gs_sys_close(gfd);
                    is_gs = 1;
                }
            }
            u64 olen = 0;
            if (is_gs) {
                /* Pure-GS binary scalar-stdin ABI: 4x i64 LE zero args (cmd=0 selftest). */
                u8 gs_in[32];
                for (u64 j = 0; j < 32; j++) gs_in[j] = 0;
                char *cargv[2] = { full, (char *)0 };
                int src = run_child(full, cargv, gs_in, 32, g_out, sizeof(g_out), &olen);
                if (src != 0 || olen != 8 || rd_i64_le(g_out) <= 0)
                    return fail_msg("SELFTEST_FAIL", SUITE_ELFS[i], 20);
            } else {
                char f_self[] = "--selftest";
                char *cargv[3] = { full, f_self, (char *)0 };
                int src = run_child(full, cargv, 0, 0, g_out, sizeof(g_out), &olen);
                if (src != 0) return fail_msg("SELFTEST_FAIL", SUITE_ELFS[i], 20);
            }
            selftest_ok++;
        }

        /* 2. core_tests_suite_gate.elf behavioral contract */
        if (join_path(full, MAX_PATH, root, "test/zero-libc-core-suites/gate/core_tests_suite_gate.elf") < 0)
            return fail_msg("PATH_TOO_LONG", "gate", 10);
        if (test_core_gate(root, full, &gate_checks) < 0)
            return fail_msg("GATE_CONTRACT_FAIL", "core_tests_suite_gate.elf", 21);

        /* 3. linux_regions_core_harness.elf binary differential parity */
        if (join_path(full, MAX_PATH, root, "test/zero-libc-core-suites/linux_regions_core_harness/linux_regions_core_harness.elf") < 0)
            return fail_msg("PATH_TOO_LONG", "linux_regions", 10);
        if (test_linux_regions_parity(full, &lr_checks) < 0)
            return fail_msg("LR_PARITY_FAIL", "linux_regions_core_harness.elf", 22);

        u64 dt = now_ms() - t0;
        out1_str("GS_TEST_CORPUS_GATE=PASS elfs=");
        out_u64_fd(1, elfs_ok);
        out1_str("/");
        out_u64_fd(1, (u64)NUM_SUITE_ELFS);
        out1_str(" selftests=");
        out_u64_fd(1, selftest_ok);
        out1_str(" gate_checks=");
        out_u64_fd(1, gate_checks);
        out1_str(" lr_parity=");
        out_u64_fd(1, lr_checks);
        out1_str(" elapsed_ms=");
        out_u64_fd(1, dt);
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
    "  call tc_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
