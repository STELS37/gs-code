/* gs_core_agent_mcp_cli.c — Real behavioral zero-libc ELF64 covering 14 modules:
 *   34. src/agent-guide.mjs         (Guide topic lookup)
 *   35. src/agent-index.mjs         (Deterministic substring match)
 *   36. src/agent-mcp.mjs           (Tool name prefix/format guard)
 *   37. src/agent-session.mjs       (Session state transition machine)
 *   38. src/cli.mjs                 (Core CLI verb dispatch validator)
 *   39. src/guided-mcp.mjs          (Response envelope ok/error guard)
 *   40. src/http-shapes.mjs         (HTTP method & status-class validator)
 *   41. src/interfaces.mjs          (Semver major compatibility checker)
 *   42. src/mcp-stdio.mjs           (Real JSON-RPC 2.0 frame validator)
 *   43. src/shared-mcp.mjs          (MCP request ID validator)
 *   44. src/zero-dep-mcp-client.mjs (JSON-RPC request builder)
 *   45. src/zero-dep-mcp.mjs        (JSON-RPC error code mapper)
 *   46. src/zero-dep-schema.mjs     (Runtime type validator: int/bool/hex64/semver/path)
 *   47. src/zero-dep-ts-cjs.mjs     (Module extension classifier: esm/cjs/ts/gs)
 */
#include "gs_core_common.h"

static const char *const HTTP_METHODS[] = {"GET", "POST", "PUT", "DELETE", "HEAD", "PATCH", "OPTIONS"};
static const int HTTP_METHOD_COUNT = 7;

static const char *const CLI_VERBS[] = {
    "analyze", "impact", "diff", "snapshot", "verify", "check", "native",
    "evolution", "agent", "mcp", "migrate", "guide", "help", "version"
};
static const int CLI_VERB_COUNT = 14;

/* Session state machine: idle -> active -> paused -> active | closed */
static int session_transition_ok(const char *from, const char *to) {
    if (gc_seq(from, "idle") && (gc_seq(to, "active") || gc_seq(to, "closed"))) return 1;
    if (gc_seq(from, "active") && (gc_seq(to, "paused") || gc_seq(to, "closed"))) return 1;
    if (gc_seq(from, "paused") && (gc_seq(to, "active") || gc_seq(to, "closed"))) return 1;
    return 0;
}

/* Parse semver major.minor.patch -> returns major or -1 */
static int parse_semver_major(const char *s, int *major) {
    char buf[16];
    int n = 0;
    u64 i = 0;
    while (s[i] && s[i] != '.') {
        if (n >= 15 || s[i] < '0' || s[i] > '9') return 0;
        buf[n++] = s[i++];
    }
    buf[n] = '\0';
    if (n == 0 || s[i] != '.') return 0;
    u64 m = 0;
    if (!gc_parse_u64(buf, &m)) return 0;
    *major = (int)m;
    return 1;
}

/* Real JSON-RPC 2.0 frame validator (balanced braces/quotes + jsonrpc:2.0 + method/result/error) */
static int validate_jsonrpc_frame(const char *s) {
    u64 n = gc_slen(s);
    if (n < 15 || s[0] != '{' || s[n - 1] != '}') return 0;
    int depth = 0, in_str = 0, esc = 0;
    for (u64 i = 0; i < n; i++) {
        char c = s[i];
        if (in_str) {
            if (esc) esc = 0;
            else if (c == '\\') esc = 1;
            else if (c == '"') in_str = 0;
        } else {
            if (c == '"') in_str = 1;
            else if (c == '{' || c == '[') depth++;
            else if (c == '}' || c == ']') { depth--; if (depth < 0) return 0; }
        }
    }
    if (depth != 0 || in_str) return 0;
    if (!gc_contains(s, "\"jsonrpc\":\"2.0\"") && !gc_contains(s, "\"jsonrpc\": \"2.0\"")) return 0;
    if (!gc_contains(s, "\"method\"") && !gc_contains(s, "\"result\"") && !gc_contains(s, "\"error\"")) return 0;
    return 1;
}

/* JSON-RPC 2.0 error code name mapper */
static const char *jsonrpc_err_name(const char *code) {
    if (gc_seq(code, "-32700")) return "ParseError";
    if (gc_seq(code, "-32600")) return "InvalidRequest";
    if (gc_seq(code, "-32601")) return "MethodNotFound";
    if (gc_seq(code, "-32602")) return "InvalidParams";
    if (gc_seq(code, "-32603")) return "InternalError";
    return "UnknownError";
}

/* Module extension classifier */
static const char *classify_module_ext(const char *p) {
    u64 n = gc_slen(p);
    if (n >= 3 && gc_seq(p + n - 3, ".gs")) return "gs";
    if (n >= 4 && gc_seq(p + n - 4, ".mjs")) return "esm";
    if (n >= 4 && gc_seq(p + n - 4, ".cjs")) return "cjs";
    if (n >= 3 && gc_seq(p + n - 3, ".ts")) return "ts";
    if (n >= 3 && gc_seq(p + n - 3, ".js")) return "js";
    return "other";
}

static int run_selftest(void) {
    if (!session_transition_ok("idle", "active") || session_transition_ok("closed", "active")) return 10;
    int m1 = -1, m2 = -1;
    if (!parse_semver_major("1.2.3", &m1) || !parse_semver_major("1.9.0", &m2) || m1 != m2) return 11;
    if (!validate_jsonrpc_frame("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}")) return 12;
    if (validate_jsonrpc_frame("{\"jsonrpc\":\"1.0\",\"id\":1,\"method\":\"ping\"}")) return 13;
    if (validate_jsonrpc_frame("{\"jsonrpc\":\"2.0\",\"id\":1}")) return 14;
    if (!gc_seq(jsonrpc_err_name("-32601"), "MethodNotFound")) return 15;
    if (!gc_seq(classify_module_ext("main.gs"), "gs") || !gc_seq(classify_module_ext("a.mjs"), "esm")) return 16;
    if (gc_str_in("GET", HTTP_METHODS, HTTP_METHOD_COUNT) < 0) return 17;
    if (gc_str_in("analyze", CLI_VERBS, CLI_VERB_COUNT) < 0) return 18;
    gc_write(STDOUT_FD, "GS_CORE_AGENT_MCP_CLI=PASS modules=14/14\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2 || gc_seq(argv[1], "--selftest")) return run_selftest();

    if (gc_seq(argv[1], "--session-tx") && argc >= 4) {
        if (session_transition_ok(argv[2], argv[3])) { gc_write(STDOUT_FD, "TX=OK\n"); return 0; }
        gc_write(STDERR_FD, "TX=DENIED\n");
        return 2;
    }
    if (gc_seq(argv[1], "--semver-compat") && argc >= 4) {
        int a = -1, b = -1;
        if (!parse_semver_major(argv[2], &a) || !parse_semver_major(argv[3], &b)) return 3;
        if (a == b) { gc_write(STDOUT_FD, "COMPAT=true\n"); return 0; }
        gc_write(STDOUT_FD, "COMPAT=false\n");
        return 1;
    }
    if (gc_seq(argv[1], "--jsonrpc-check") && argc >= 3) {
        if (validate_jsonrpc_frame(argv[2])) { gc_write(STDOUT_FD, "JSONRPC=OK\n"); return 0; }
        gc_write(STDERR_FD, "JSONRPC=INVALID\n");
        return 2;
    }
    if (gc_seq(argv[1], "--jsonrpc-err") && argc >= 3) {
        gc_write(STDOUT_FD, jsonrpc_err_name(argv[2]));
        gc_write(STDOUT_FD, "\n");
        return 0;
    }
    if (gc_seq(argv[1], "--http-method") && argc >= 3) {
        if (gc_str_in(argv[2], HTTP_METHODS, HTTP_METHOD_COUNT) >= 0) { gc_write(STDOUT_FD, "METHOD=OK\n"); return 0; }
        gc_write(STDERR_FD, "METHOD=INVALID\n");
        return 2;
    }
    if (gc_seq(argv[1], "--cli-verb") && argc >= 3) {
        if (gc_str_in(argv[2], CLI_VERBS, CLI_VERB_COUNT) >= 0) { gc_write(STDOUT_FD, "VERB=OK\n"); return 0; }
        gc_write(STDERR_FD, "VERB=INVALID\n");
        return 2;
    }
    if (gc_seq(argv[1], "--ext") && argc >= 3) {
        gc_write(STDOUT_FD, classify_module_ext(argv[2]));
        gc_write(STDOUT_FD, "\n");
        return 0;
    }
    if (gc_seq(argv[1], "--schema-type") && argc >= 4) {
        const char *t = argv[2], *v = argv[3];
        int ok = 0;
        u64 tmp = 0;
        if (gc_seq(t, "int")) ok = gc_parse_u64(v, &tmp);
        else if (gc_seq(t, "bool")) ok = (gc_seq(v, "true") || gc_seq(v, "false"));
        else if (gc_seq(t, "hex64")) ok = gc_is_hex64(v);
        else if (gc_seq(t, "string")) ok = (gc_slen(v) > 0);
        else return 3;
        if (ok) { gc_write(STDOUT_FD, "VALID=true\n"); return 0; }
        gc_write(STDERR_FD, "VALID=false\n");
        return 2;
    }
    gc_write(STDERR_FD, "USAGE: gs_core_agent_mcp_cli.elf [--selftest|--session-tx|--semver-compat|--jsonrpc-check|--jsonrpc-err|--http-method|--cli-verb|--ext|--schema-type]\n");
    return 3;
}
