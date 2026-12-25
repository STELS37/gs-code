#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
#include "../../../selfhost-pure-gs/gates/gs_manifest_check.h"

/* Standalone zero-libc ELF64 unified acceptance gate for all 10 gate ELFs
 * across integration/src-adapters-stdlib-zero-libc (Phases 1-5).
 * Refactored onto shared gs_gate_common.h + gs_manifest_check.h.
 */

#define MAX_ELF_BYTES 65536u

static u8 g_mbuf[16384];
static uint8_t g_elf_buf[MAX_ELF_BYTES];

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

static int run_selftest(void) {
    char h[65];
    gs_sha256_hex((const uint8_t *)"", 0, h);
    if (!gs_cstr_eq(h, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 30;
    gs_sha256_hex((const uint8_t *)"abc", 3, h);
    if (!gs_cstr_eq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return 30;
    if (N_GATES != 10u) return 30;
    gs_write_cstr(1, "SRC_ADAPTERS_SUITE_GATE_SELFTEST=PASS sha256=OK gates=10\n");
    return 0;
}

static int verify_all(const char *base_dir) {
    char path[512];
    uint64_t passed = 0;
    for (uint64_t i = 0; i < N_GATES; i++) {
        if (!gs_join_path(base_dir, GATES[i].rel_path, path, sizeof(path))) return 201;
        int64_t fd = gs_sys_openat(GS_AT_FDCWD, path, GS_O_RDONLY | GS_O_NOFOLLOW, 0);
        if (fd < 0) {
            gs_write_cstr(2, "FAIL_OPEN=");
            gs_write_cstr(2, GATES[i].rel_path);
            gs_write_cstr(2, "\n");
            return 201;
        }
        uint8_t st[144];
        if (gs_sys_fstat(fd, st) < 0 ||
            (gs_rd32(st + 24) & GS_S_IFMT) != GS_S_IFREG ||
            (gs_rd32(st + 24) & 0111u) == 0u ||
            (int64_t)gs_rd64(st + 48) < 4096 ||
            gs_rd64(st + 48) > MAX_ELF_BYTES) {
            (void)gs_sys_close(fd);
            gs_write_cstr(2, "FAIL_STAT=");
            gs_write_cstr(2, GATES[i].rel_path);
            gs_write_cstr(2, "\n");
            return 202;
        }
        uint64_t total = 0, need = gs_rd64(st + 48);
        while (total < need) {
            int64_t n = gs_sys_read(fd, g_elf_buf + total, need - total);
            if (n <= 0) { (void)gs_sys_close(fd); return 202; }
            total += (uint64_t)n;
        }
        (void)gs_sys_close(fd);

        if (gs_manifest_verify_file(path, g_elf_buf, total, g_mbuf, sizeof(g_mbuf)) != 0) {
            gs_write_cstr(2, "FAIL_SHA256=");
            gs_write_cstr(2, GATES[i].rel_path);
            gs_write_cstr(2, "\n");
            return 203;
        }
        if (!gs_elf64_check_static(g_elf_buf, total)) {
            gs_write_cstr(2, "FAIL_ELF64=");
            gs_write_cstr(2, GATES[i].rel_path);
            gs_write_cstr(2, "\n");
            return 204;
        }
        if (gs_exec_selftest_rc(path, 0, 1) != 0) {
            gs_write_cstr(2, "FAIL_EXEC=");
            gs_write_cstr(2, GATES[i].rel_path);
            gs_write_cstr(2, "\n");
            return 205;
        }
        passed++;
    }
    gs_write_cstr(1, "SRC_ADAPTERS_SUITE_GATE=PASS:");
    gs_write_u64(1, passed);
    gs_write_cstr(1, "/");
    gs_write_u64(1, N_GATES);
    gs_write_cstr(1, " FAIL:0\n");
    return 0;
}

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];
    if (gs_cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();
    if (gs_cstr_eq(cmd, "--verify-all") && argc == 3) return verify_all(argv[2]);
    return 2;
}

GS_GATE_ENTRY_START;
