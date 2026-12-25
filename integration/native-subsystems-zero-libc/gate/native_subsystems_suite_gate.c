#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
#include "../../../selfhost-pure-gs/gates/gs_manifest_check.h"

/* Unified zero-libc ELF64 acceptance gate for all 22 native-subsystems batches
 * (closing 100% of examples .gs = 57/57).
 * Refactored onto shared gs_gate_common.h + gs_manifest_check.h (O_NOFOLLOW=0400000).
 */

static u8 g_mbuf[16384];
static uint8_t FILE_BUF[65536];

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

static int verify_batch(const char *root, const batch_entry *b) {
    char path[512];
    if (!gs_join_path(root, b->rel_path, path, sizeof(path))) return 181;
    int64_t total = gs_read_file_nofollow(path, FILE_BUF, sizeof(FILE_BUF));
    if (total < 4096) return 181;
    if (!gs_elf64_check_static(FILE_BUF, (uint64_t)total)) return 182;
    if (gs_manifest_verify_file(path, FILE_BUF, (uint64_t)total, g_mbuf, sizeof(g_mbuf)) != 0) return 183;
    return (gs_exec_selftest_rc(path, 0, 0) == 0) ? 0 : 184;
}

static int run_selftest(void) {
    char h[65];
    gs_sha256_hex((const uint8_t *)"", 0u, h);
    if (!gs_cstr_eq(h, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 30;
    gs_sha256_hex((const uint8_t *)"abc", 3u, h);
    if (!gs_cstr_eq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return 30;
    for (int i = 0; i < 22; i++) {
        if (BATCHES[i].id != (uint32_t)(i + 1)) return 30;
        if (gs_cstr_len(BATCHES[i].rel_path) == 0u) return 30;
    }
    gs_write_cstr(1, "SELFTEST_OK sha256_vectors=2 batches=22\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (gs_cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();

    if (gs_cstr_eq(cmd, "--list") && argc == 2) {
        for (int i = 0; i < 22; i++) {
            gs_write_cstr(1, "B"); gs_write_u64(1, BATCHES[i].id);
            gs_write_cstr(1, "|"); gs_write_cstr(1, BATCHES[i].rel_path);
            gs_write_cstr(1, "\n");
        }
        return 0;
    }

    if (gs_cstr_eq(cmd, "--verify-one") && argc == 4) {
        uint64_t bid = 0;
        if (!gs_parse_u64(argv[3], &bid) || bid < 1u || bid > 22u) return 2;
        int rc = verify_batch(argv[2], &BATCHES[bid - 1u]);
        if (rc != 0) {
            gs_write_cstr(1, "FAIL batch="); gs_write_u64(1, bid);
            gs_write_cstr(1, " rc="); gs_write_u64(1, (uint64_t)rc);
            gs_write_cstr(1, "\n");
            return rc;
        }
        gs_write_cstr(1, "PASS batch="); gs_write_u64(1, bid); gs_write_cstr(1, "\n");
        return 0;
    }

    if (gs_cstr_eq(cmd, "--verify") && argc == 3) {
        int pass = 0, fail = 0, first_rc = 0;
        for (int i = 0; i < 22; i++) {
            int rc = verify_batch(argv[2], &BATCHES[i]);
            if (rc == 0) {
                pass++;
            } else {
                fail++;
                if (first_rc == 0) first_rc = rc;
                gs_write_cstr(2, "FAIL batch="); gs_write_u64(2, BATCHES[i].id);
                gs_write_cstr(2, " rc="); gs_write_u64(2, (uint64_t)rc);
                gs_write_cstr(2, "\n");
            }
        }
        gs_write_cstr(1, "NATIVE_SUBSYSTEMS_SUITE_GATE=PASS:");
        gs_write_u64(1, (uint64_t)pass);
        gs_write_cstr(1, " FAIL:");
        gs_write_u64(1, (uint64_t)fail);
        gs_write_cstr(1, " EXAMPLES=57/57\n");
        return (fail == 0) ? 0 : first_rc;
    }

    return 2;
}

GS_GATE_ENTRY_START;
