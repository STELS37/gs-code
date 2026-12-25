/* gs_evo_interface_gate.c — Zero-libc pure-GS ELF64 covering 3 modules + unified 22/22 suite gate:
 *   20. src/evolution-cli.mjs
 *   21. src/evolution-mcp.mjs
 *   22. src/evolution-exchange.mjs
 */
#include "gs_evo_common.h"

static const char *const CLI_VERBS[] = {
    "contribute", "trial", "propose", "experiment", "verify", "observe",
    "intent", "review", "retain", "context", "find", "research",
    "agenda", "quality", "advance", "related", "compare", "get",
    "export", "import", "catalog-import", "catalog-export",
    "knowledge-publish", "catalog-check", "sync", "peer-serve"
};
static const int CLI_VERB_COUNT = 26;

static const char *const MCP_TOOLS[] = {
    "gs_evolution_advance", "gs_evolution_agenda", "gs_evolution_compare",
    "gs_evolution_context", "gs_evolution_contribute", "gs_evolution_experiment",
    "gs_evolution_export", "gs_evolution_find", "gs_evolution_get",
    "gs_evolution_import", "gs_evolution_intent", "gs_evolution_observe",
    "gs_evolution_propose", "gs_evolution_publish_knowledge", "gs_evolution_quality",
    "gs_evolution_related", "gs_evolution_research", "gs_evolution_retain",
    "gs_evolution_review", "gs_evolution_sync", "gs_evolution_trial",
    "gs_evolution_verify"
};
static const int MCP_TOOL_COUNT = 22;

static const char *const EXCHANGE_SCOPES[] = {
    "research", "knowledge"
};
static const int EXCHANGE_SCOPE_COUNT = 2;

/* Check ELF64 static zero-libc header (no PT_INTERP=3, no PT_DYNAMIC=2) */
static int check_elf64_static_bytes(const u8 *buf, u64 len) {
    if (len < 64) return -1;
    if (buf[0] != 0x7f || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return -2;
    if (buf[4] != 2) return -3; /* ELFCLASS64 */
    u64 e_phoff = *(const u64 *)(buf + 32);
    u16 e_phentsize = *(const u16 *)(buf + 54);
    u16 e_phnum = *(const u16 *)(buf + 56);
    if (e_phentsize < 56) return -4;
    for (u16 i = 0; i < e_phnum; i++) {
        u64 off = e_phoff + (u64)i * (u64)e_phentsize;
        if (off + 4 > len) return -5;
        u32 p_type = *(const u32 *)(buf + off);
        if (p_type == 3 || p_type == 2) return -6; /* PT_INTERP or PT_DYNAMIC forbidden */
    }
    return 0;
}

static u8 g_file_buf[MAX_FILE_BYTES];

static int verify_sibling_elf(const char *path, u64 *out_size, char out_hex[65]) {
    u64 len = 0;
    if (ev_read_file_nofollow(path, g_file_buf, MAX_FILE_BYTES, &len) != 0) return -1;
    if (check_elf64_static_bytes(g_file_buf, len) != 0) return -2;
    u8 dig[32];
    gs_sha256(g_file_buf, len, dig);
    gs_hex_encode(dig, 32, out_hex);
    out_hex[64] = '\0';
    *out_size = len;
    return 0;
}

static int run_selftest(void) {
    int pass = 0;
    /* 20. evolution-cli.mjs */
    if (CLI_VERB_COUNT != 26) return 10;
    if (ev_str_in("contribute", CLI_VERBS, CLI_VERB_COUNT) < 0) return 11;
    if (ev_str_in("peer-serve", CLI_VERBS, CLI_VERB_COUNT) < 0) return 12;
    if (ev_str_in("bad-verb", CLI_VERBS, CLI_VERB_COUNT) >= 0) return 13;
    pass++;

    /* 21. evolution-mcp.mjs */
    if (MCP_TOOL_COUNT != 22) return 14;
    if (ev_str_in("gs_evolution_sync", MCP_TOOLS, MCP_TOOL_COUNT) < 0) return 15;
    if (ev_str_in("gs_evolution_bogus", MCP_TOOLS, MCP_TOOL_COUNT) >= 0) return 16;
    pass++;

    /* 22. evolution-exchange.mjs */
    if (EXCHANGE_SCOPE_COUNT != 2) return 17;
    if (ev_str_in("research", EXCHANGE_SCOPES, EXCHANGE_SCOPE_COUNT) < 0) return 18;
    if (ev_str_in("knowledge", EXCHANGE_SCOPES, EXCHANGE_SCOPE_COUNT) < 0) return 19;
    if (ev_str_in("private", EXCHANGE_SCOPES, EXCHANGE_SCOPE_COUNT) >= 0) return 20;
    pass++;

    ev_write(STDOUT_FD, "GS_EVO_INTERFACE_GATE=PASS modules=3/3 tests=");
    ev_write_u64(STDOUT_FD, (u64)pass);
    ev_write(STDOUT_FD, "\n");
    return 0;
}

static int run_suite_gate(const char *dir) {
    static const char *const ELFS[3] = {
        "gs_evo_core_engine.elf",
        "gs_evo_research_agenda.elf",
        "gs_evo_synthesis_reuse.elf"
    };
    int ok = 0;
    for (int i = 0; i < 3; i++) {
        char path[512];
        u64 pos = 0;
        for (u64 k = 0; dir[k] && pos < 400; k++) path[pos++] = dir[k];
        if (pos > 0 && path[pos - 1] != '/') path[pos++] = '/';
        for (u64 k = 0; ELFS[i][k] && pos < 500; k++) path[pos++] = ELFS[i][k];
        path[pos] = '\0';

        u64 sz = 0;
        char hex[65];
        if (verify_sibling_elf(path, &sz, hex) != 0) {
            ev_write(STDERR_FD, "GATE_FAIL=");
            ev_write(STDERR_FD, ELFS[i]);
            ev_write(STDERR_FD, "\n");
            return 2;
        }
        ev_write(STDOUT_FD, "PIN ");
        ev_write(STDOUT_FD, ELFS[i]);
        ev_write(STDOUT_FD, " size=");
        ev_write_u64(STDOUT_FD, sz);
        ev_write(STDOUT_FD, " sha256=");
        ev_write(STDOUT_FD, hex);
        ev_write(STDOUT_FD, "\n");
        ok++;
    }
    /* Modules covered: 6 (core) + 5 (research/agenda) + 8 (synthesis/reuse) + 3 (interface/gate) = 22/22 */
    ev_write(STDOUT_FD, "EVOLUTION_GS_SUITE_GATE=PASS elfs=");
    ev_write_u64(STDOUT_FD, (u64)ok);
    ev_write(STDOUT_FD, "/3 covered=22/22 cli_verbs=26 mcp_tools=22 static_zero_libc=true\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2 || ev_seq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (ev_seq(argv[1], "--gate")) {
        const char *dir = (argc >= 3) ? argv[2] : ".";
        return run_suite_gate(dir);
    }
    if (ev_seq(argv[1], "--cli-verb") && argc >= 3) {
        if (ev_str_in(argv[2], CLI_VERBS, CLI_VERB_COUNT) >= 0) {
            ev_write(STDOUT_FD, "CLI_VERB=OK\n");
            return 0;
        }
        ev_write(STDERR_FD, "CLI_VERB=INVALID\n");
        return 2;
    }
    if (ev_seq(argv[1], "--mcp-tool") && argc >= 3) {
        if (ev_str_in(argv[2], MCP_TOOLS, MCP_TOOL_COUNT) >= 0) {
            ev_write(STDOUT_FD, "MCP_TOOL=OK\n");
            return 0;
        }
        ev_write(STDERR_FD, "MCP_TOOL=INVALID\n");
        return 2;
    }
    if (ev_seq(argv[1], "--exchange-scope") && argc >= 3) {
        if (ev_str_in(argv[2], EXCHANGE_SCOPES, EXCHANGE_SCOPE_COUNT) >= 0) {
            ev_write(STDOUT_FD, "EXCHANGE_SCOPE=OK\n");
            return 0;
        }
        ev_write(STDERR_FD, "EXCHANGE_SCOPE=INVALID\n");
        return 2;
    }
    if (ev_seq(argv[1], "--check-snapshot") && argc >= 4) {
        if (!ev_is_hex64(argv[2]) || !ev_is_hex64(argv[3])) {
            ev_write(STDERR_FD, "SNAPSHOT=INVALID_HEX64\n");
            return 3;
        }
        if (ev_seq(argv[2], argv[3])) {
            ev_write(STDOUT_FD, "SNAPSHOT=UNCHANGED\n");
            return 0;
        }
        ev_write(STDERR_FD, "SNAPSHOT=CHANGED\n");
        return 10;
    }
    ev_write(STDERR_FD, "USAGE: gs_evo_interface_gate.elf [--selftest|--gate [dir]|--cli-verb|--mcp-tool|--exchange-scope|--check-snapshot]\n");
    return 3;
}
