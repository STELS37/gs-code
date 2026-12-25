#include "../greenchat-io-runtime/gc_io_common.h"

/* Pure-GS zero-libc / zero-libgcc evolution transport engine:
 *   - HTTP pull-only peer routing, validation, framing (src/evolution-exchange.mjs)
 *   - JSON-RPC 2.0 stdio MCP routing & 22-tool registry (src/evolution-mcp.mjs)
 *   - O_NOFOLLOW=0400000 SHA256SUMS integrity verification gate
 */

#define O_NOFOLLOW_LINUX 0400000
#define MAX_MESSAGE_BYTES 67108864ULL /* 64 MiB */
#define BATCH_SIZE 64ULL
#define SCAN_RECORDS 2048ULL

static int is_lower_hex(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static int is_hex_prefix(const char *s) {
    u64 n = gc_strlen(s);
    if (n > 64) return 0;
    for (u64 i = 0; i < n; i++) if (!is_lower_hex(s[i])) return 0;
    return 1;
}

static int is_http_scheme(const char *s) {
    const char *h1 = "http://", *h2 = "https://";
    int m1 = 1, m2 = 1;
    for (int i = 0; h1[i]; i++) {
        char c = s[i]; if (c >= 'A' && c <= 'Z') c = (char)(c + 32);
        if (c != h1[i]) { m1 = 0; break; }
    }
    for (int i = 0; h2[i]; i++) {
        char c = s[i]; if (c >= 'A' && c <= 'Z') c = (char)(c + 32);
        if (c != h2[i]) { m2 = 0; break; }
    }
    return m1 || m2;
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; }
    u64 v = 0; if (!gc_parse_u64(s, &v)) return 0;
    if (neg) { *out = -(i64)v; } else { *out = (i64)v; }
    return 1;
}

static int get_query_param(const char *q, const char *key, char *out, u64 cap, int *present) {
    *present = 0;
    if (!q || !*q) return 0;
    u64 klen = gc_strlen(key);
    const char *p = q;
    while (*p) {
        const char *amp = p;
        while (*amp && *amp != '&') amp++;
        const char *eq = p;
        while (eq < amp && *eq != '=') eq++;
        if ((u64)(eq - p) == klen) {
            int match = 1;
            for (u64 i = 0; i < klen; i++) if (p[i] != key[i]) { match = 0; break; }
            if (match) {
                *present = 1;
                const char *v = (eq < amp) ? eq + 1 : amp;
                u64 vlen = (u64)(amp - v);
                if (vlen >= cap) return 0;
                for (u64 i = 0; i < vlen; i++) out[i] = v[i];
                out[vlen] = '\0';
                return 1;
            }
        }
        p = (*amp == '&') ? amp + 1 : amp;
    }
    return 0;
}

/* 22 exact evolution MCP tools (name, mutating flag) */
static const struct { const char *name; int mutating; } g_tools[] = {
    {"gs_evolution_find", 0},
    {"gs_evolution_sync", 1},
    {"gs_evolution_publish_knowledge", 1},
    {"gs_evolution_agenda", 0},
    {"gs_evolution_quality", 0},
    {"gs_evolution_advance", 1},
    {"gs_evolution_research", 0},
    {"gs_evolution_related", 0},
    {"gs_evolution_compare", 0},
    {"gs_evolution_intent", 1},
    {"gs_evolution_context", 0},
    {"gs_evolution_review", 1},
    {"gs_evolution_retain", 1},
    {"gs_evolution_get", 0},
    {"gs_evolution_propose", 1},
    {"gs_evolution_experiment", 1},
    {"gs_evolution_verify", 1},
    {"gs_evolution_observe", 1},
    {"gs_evolution_export", 0},
    {"gs_evolution_import", 1},
    {"gs_evolution_trial", 1},
    {"gs_evolution_contribute", 1},
    {0, 0}
};

static int find_tool(const char *name) {
    for (int i = 0; g_tools[i].name; i++) {
        if (gc_streq(g_tools[i].name, name)) return i;
    }
    return -1;
}

static int json_contains(const char *hay, const char *needle) {
    u64 nlen = gc_strlen(needle);
    for (const char *p = hay; *p; p++) {
        u64 i = 0;
        while (i < nlen && p[i] && p[i] == needle[i]) i++;
        if (i == nlen) return 1;
    }
    return 0;
}

static int json_extract_str(const char *json, const char *key, char *out, u64 cap) {
    char pat[64]; u64 klen = gc_strlen(key);
    if (klen + 3 >= sizeof(pat)) return 0;
    pat[0] = '"';
    for (u64 i = 0; i < klen; i++) pat[1+i] = key[i];
    pat[1+klen] = '"';
    pat[2+klen] = '\0';
    u64 plen = 2 + klen;
    const char *p = json;
    while (*p) {
        u64 i = 0;
        while (i < plen && p[i] && p[i] == pat[i]) i++;
        if (i == plen) {
            const char *q = p + plen;
            while (*q == ' ' || *q == '\t' || *q == '\r' || *q == '\n') q++;
            if (*q == ':') {
                q++;
                while (*q == ' ' || *q == '\t' || *q == '\r' || *q == '\n') q++;
                if (*q == '"') {
                    q++;
                    u64 j = 0;
                    while (*q && *q != '"' && j + 1 < cap) {
                        if (*q == '\\' && q[1]) q++;
                        out[j++] = *q++;
                    }
                    if (*q != '"') return 0;
                    out[j] = '\0';
                    return 1;
                }
            }
        }
        p++;
    }
    return 0;
}

static u8 g_sums[65536];
static u8 g_filebuf[1048576];

static int verify_sha256sums(const char *sums_path) {
    i64 fd = gs_sys_openat(AT_FDCWD, sums_path, O_RDONLY | O_NOFOLLOW_LINUX | O_CLOEXEC, 0);
    if (fd < 0) { gc_puts(2, "FAIL open sums\n"); return 1; }
    i64 n = gs_sys_read(fd, g_sums, sizeof(g_sums) - 1);
    (void)gs_sys_close(fd);
    if (n <= 0) { gc_puts(2, "FAIL read sums\n"); return 1; }
    g_sums[n] = 0;
    int ok = 0, total = 0;
    char *p = (char *)g_sums;
    while (*p) {
        char *eol = p;
        while (*eol && *eol != '\n') eol++;
        if (eol == p) { p = (*eol) ? eol + 1 : eol; continue; }
        if ((u64)(eol - p) < 67 || p[64] != ' ' || (p[65] != ' ' && p[65] != '*')) {
            gc_puts(2, "FAIL malformed sums\n"); return 1;
        }
        char exp[65]; for (int i = 0; i < 64; i++) exp[i] = p[i]; exp[64] = '\0';
        char *fname = p + 66; char saved = *eol; *eol = '\0';
        i64 ffd = gs_sys_openat(AT_FDCWD, fname, O_RDONLY | O_NOFOLLOW_LINUX | O_CLOEXEC, 0);
        if (ffd < 0) { *eol = saved; gc_puts(2, "FAIL open target\n"); return 1; }
        u64 got_total = 0;
        for (;;) {
            if (got_total >= sizeof(g_filebuf)) { (void)gs_sys_close(ffd); gc_puts(2, "FAIL too large\n"); return 1; }
            i64 r = gs_sys_read(ffd, g_filebuf + got_total, sizeof(g_filebuf) - got_total);
            if (r < 0) { (void)gs_sys_close(ffd); gc_puts(2, "FAIL read target\n"); return 1; }
            if (r == 0) break;
            got_total += (u64)r;
        }
        (void)gs_sys_close(ffd);
        u8 dig[32]; char got[65];
        gs_sha256(g_filebuf, got_total, dig);
        gs_hex_encode(dig, 32, got); got[64] = '\0';
        *eol = saved;
        total++;
        if (!gc_streq(exp, got)) { gc_puts(2, "FAIL hash mismatch\n"); return 1; }
        ok++;
        p = (*eol) ? eol + 1 : eol;
    }
    if (total == 0) { gc_puts(2, "FAIL empty sums\n"); return 1; }
    gc_puts(1, "GATE_PASS "); gc_put_u64(1, (u64)ok); gc_puts(1, "/"); gc_put_u64(1, (u64)total); gc_puts(1, "\n");
    return 0;
}

static int gc_main(int argc, char **argv) {
    if (argc < 2) { gc_puts(2, "ERR usage\n"); return 2; }
    const char *cmd = argv[1];

    if (gc_streq(cmd, "--selftest")) {
        if (find_tool("gs_evolution_find") < 0 || find_tool("gs_evolution_contribute") < 0) return 1;
        if (!is_http_scheme("https://example.com") || is_http_scheme("ftp://x")) return 1;
        gc_puts(1, "OK selftest=gs_evolution_transport tools=22\n");
        return 0;
    }

    if (gc_streq(cmd, "--verify") && argc == 3) {
        return verify_sha256sums(argv[2]);
    }

    if (gc_streq(cmd, "http-route") && argc == 4) {
        const char *method = argv[2], *target = argv[3];
        char path[256]; const char *query = "";
        u64 i = 0;
        while (target[i] && target[i] != '?' && i + 1 < sizeof(path)) { path[i] = target[i]; i++; }
        path[i] = '\0';
        if (target[i] == '?') query = target + i + 1;

        if (gc_streq(method, "GET") && gc_streq(path, "/v1/root")) {
            gc_puts(1, "200 ROUTE_ROOT\n"); return 0;
        }
        if (gc_streq(method, "POST") && gc_streq(path, "/v1/records")) {
            gc_puts(1, "200 ROUTE_RECORDS\n"); return 0;
        }
        if (gc_streq(method, "GET") && gc_streq(path, "/v1/node")) {
            char root[128], prefix[128]; int pr = 0, pp = 0;
            (void)get_query_param(query, "root", root, sizeof(root), &pr);
            (void)get_query_param(query, "prefix", prefix, sizeof(prefix), &pp);
            if (!pr || !gc_is_hex64_lower(root) || !pp || !is_hex_prefix(prefix)) {
                gc_puts(1, "400 invalid node params\n"); return 1;
            }
            gc_puts(1, "200 ROUTE_NODE "); gc_puts(1, root); gc_puts(1, " "); gc_puts(1, prefix); gc_puts(1, "\n");
            return 0;
        }
        if (gc_streq(method, "GET") && gc_streq(path, "/v1/scan")) {
            char root[128], after[128]; int pr = 0, pa = 0;
            (void)get_query_param(query, "root", root, sizeof(root), &pr);
            (void)get_query_param(query, "after", after, sizeof(after), &pa);
            if (!pr || !gc_is_hex64_lower(root) || (pa && !gc_is_hex64_lower(after))) {
                gc_puts(1, "400 invalid scan params\n"); return 1;
            }
            gc_puts(1, "200 ROUTE_SCAN "); gc_puts(1, root); gc_puts(1, " "); gc_puts(1, pa ? after : "-"); gc_puts(1, "\n");
            return 0;
        }
        gc_puts(1, "404 Unknown GS exchange operation\n");
        return 1;
    }

    if (gc_streq(cmd, "http-response") && argc == 4) {
        u64 status = 0;
        if (!gc_parse_u64(argv[2], &status) || status < 100 || status > 599) return 1;
        const char *reason = status == 200 ? "OK" : status == 400 ? "Bad Request" :
                             status == 404 ? "Not Found" : status == 409 ? "Conflict" : "Status";
        gc_puts(1, "HTTP/1.1 "); gc_put_u64(1, status); gc_puts(1, " "); gc_puts(1, reason);
        gc_puts(1, "\r\ncontent-type: application/json; charset=utf-8\r\ncontent-length: ");
        gc_put_u64(1, gc_strlen(argv[3]));
        gc_puts(1, "\r\ncache-control: no-store\r\n\r\n");
        gc_puts(1, argv[3]);
        return 0;
    }

    if (gc_streq(cmd, "peer-url-validate") && argc == 3) {
        const char *u = argv[2];
        if (!is_http_scheme(u)) { gc_puts(1, "REJECT\n"); return 1; }
        const char *auth = u;
        while (*auth && !(*auth == '/' && auth[1] == '/')) auth++;
        if (!*auth) { gc_puts(1, "REJECT\n"); return 1; }
        auth += 2;
        const char *path = auth;
        while (*path && *path != '/' && *path != '?' && *path != '#') {
            if (*path == '@') { gc_puts(1, "REJECT\n"); return 1; }
            path++;
        }
        for (const char *p = u; *p; p++) {
            if (*p == '?' || *p == '#') { gc_puts(1, "REJECT\n"); return 1; }
        }
        u64 len = gc_strlen(u);
        while (len > 0 && u[len-1] == '/') len--;
        gc_puts(1, "OK "); (void)gs_sys_write_all(1, u, len); gc_puts(1, "/\n");
        return 0;
    }

    if (gc_streq(cmd, "catalog-filename-check") && argc == 3) {
        const char *n = argv[2];
        u64 len = gc_strlen(n);
        if (len != 69 || !gc_streq(n + 64, ".json")) { gc_puts(1, "REJECT\n"); return 1; }
        for (int i = 0; i < 64; i++) if (!is_lower_hex(n[i])) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK "); (void)gs_sys_write_all(1, n, 64); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "pull-strategy") && argc == 6) {
        u64 rcount = 0, ksize = 0, cov = 0; i64 msize = -1;
        if (!gc_parse_u64(argv[2], &rcount) || !gc_parse_u64(argv[3], &ksize) ||
            !parse_i64(argv[4], &msize) || !gc_parse_u64(argv[5], &cov)) return 1;
        if (cov) { gc_puts(1, "covered\n"); return 0; }
        if (rcount >= BATCH_SIZE && rcount <= SCAN_RECORDS &&
            ksize <= rcount / 16ULL && (msize < 0 || (u64)msize <= rcount / 16ULL)) {
            gc_puts(1, "scan\n"); return 0;
        }
        gc_puts(1, "merkle\n"); return 0;
    }

    if (gc_streq(cmd, "batch-validate") && argc == 4) {
        if (!gc_is_hex64_lower(argv[2])) { gc_puts(1, "REJECT root\n"); return 1; }
        char ids[64][65]; u64 count = 0;
        const char *p = argv[3];
        if (!*p) { gc_puts(1, "REJECT empty\n"); return 1; }
        while (*p) {
            const char *c = p; while (*c && *c != ',') c++;
            if ((u64)(c - p) != 64 || count >= BATCH_SIZE) { gc_puts(1, "REJECT id\n"); return 1; }
            for (u64 i = 0; i < 64; i++) {
                if (!is_lower_hex(p[i])) { gc_puts(1, "REJECT id\n"); return 1; }
                ids[count][i] = p[i];
            }
            ids[count][64] = '\0';
            for (u64 j = 0; j < count; j++) {
                if (gc_streq(ids[j], ids[count])) { gc_puts(1, "REJECT dup\n"); return 1; }
            }
            count++;
            p = (*c == ',') ? c + 1 : c;
        }
        gc_puts(1, "OK "); gc_put_u64(1, count); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "content-length-check") && argc == 3) {
        u64 b = 0;
        if (!gc_parse_u64(argv[2], &b) || b > MAX_MESSAGE_BYTES) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK\n"); return 0;
    }

    if (gc_streq(cmd, "scope-check") && argc == 3) {
        if (gc_streq(argv[2], "research") || gc_streq(argv[2], "knowledge")) {
            gc_puts(1, "OK "); gc_puts(1, argv[2]); gc_puts(1, "\n"); return 0;
        }
        gc_puts(1, "REJECT\n"); return 1;
    }

    if (gc_streq(cmd, "mcp-tools-list")) {
        gc_puts(1, "{\"tools\":[");
        for (int i = 0; g_tools[i].name; i++) {
            if (i > 0) gc_puts(1, ",");
            gc_puts(1, "{\"name\":\""); gc_puts(1, g_tools[i].name);
            gc_puts(1, "\",\"mutating\":"); gc_puts(1, g_tools[i].mutating ? "true" : "false");
            gc_puts(1, "}");
        }
        gc_puts(1, "]}\n");
        return 0;
    }

    if (gc_streq(cmd, "mcp-tool-check") && argc == 3) {
        int idx = find_tool(argv[2]);
        if (idx < 0) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, g_tools[idx].mutating ? "OK mutating\n" : "OK readonly\n");
        return 0;
    }

    if (gc_streq(cmd, "mcp-stdio-dispatch") && argc == 3) {
        const char *line = argv[2];
        if (!json_contains(line, "\"jsonrpc\":\"2.0\"") && !json_contains(line, "\"jsonrpc\": \"2.0\"")) {
            gc_puts(1, "{\"jsonrpc\":\"2.0\",\"error\":{\"code\":-32600,\"message\":\"Invalid Request\"}}\n");
            return 1;
        }
        char method[64];
        if (!json_extract_str(line, "method", method, sizeof(method))) {
            gc_puts(1, "{\"jsonrpc\":\"2.0\",\"error\":{\"code\":-32600,\"message\":\"Missing method\"}}\n");
            return 1;
        }
        if (gc_streq(method, "initialize")) {
            gc_puts(1, "{\"jsonrpc\":\"2.0\",\"result\":{\"serverInfo\":{\"name\":\"gs-code-evolution\"}}}\n");
            return 0;
        }
        if (gc_streq(method, "ping")) {
            gc_puts(1, "{\"jsonrpc\":\"2.0\",\"result\":{}}\n");
            return 0;
        }
        if (gc_streq(method, "tools/list")) {
            gc_puts(1, "{\"jsonrpc\":\"2.0\",\"result\":{\"toolCount\":22}}\n");
            return 0;
        }
        if (gc_streq(method, "tools/call")) {
            char name[64];
            if (!json_extract_str(line, "name", name, sizeof(name)) || find_tool(name) < 0) {
                gc_puts(1, "{\"jsonrpc\":\"2.0\",\"error\":{\"code\":-32602,\"message\":\"Unknown tool\"}}\n");
                return 1;
            }
            int idx = find_tool(name);
            gc_puts(1, "{\"jsonrpc\":\"2.0\",\"result\":{\"tool\":\""); gc_puts(1, name);
            gc_puts(1, "\",\"mutating\":"); gc_puts(1, g_tools[idx].mutating ? "true" : "false");
            gc_puts(1, "}}\n");
            return 0;
        }
        gc_puts(1, "{\"jsonrpc\":\"2.0\",\"error\":{\"code\":-32601,\"message\":\"Method not found\"}}\n");
        return 1;
    }

    if (gc_streq(cmd, "mcp-area-check") && argc == 3) {
        static const char *const areas[] = {
            "language","compiler","proof","runtime","storage","agent","interop","ecosystem","other",0
        };
        for (int i = 0; areas[i]; i++) if (gc_streq(argv[2], areas[i])) { gc_puts(1, "OK\n"); return 0; }
        gc_puts(1, "REJECT\n"); return 1;
    }

    if (gc_streq(cmd, "mcp-kind-check") && argc == 3) {
        static const char *const kinds[] = {
            "proposal","program","experiment","link","evidence","observation",
            "friction","timing","intent","review","learned",0
        };
        for (int i = 0; kinds[i]; i++) if (gc_streq(argv[2], kinds[i])) { gc_puts(1, "OK\n"); return 0; }
        gc_puts(1, "REJECT\n"); return 1;
    }

    gc_puts(2, "ERR unknown command\n");
    return 2;
}

GC_DEFINE_START(gc_main)
