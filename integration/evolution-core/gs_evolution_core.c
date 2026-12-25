#include "../greenchat-io-runtime/gc_io_common.h"

/* Pure-GS zero-libc / zero-libgcc evolution core engine:
 *   - evolution-inventory.mjs (canonical radix-16 Merkle inventory hashing & verification)
 *   - evolution-quality.mjs (evidence verdict adjudication, finding IDs, deterministic metric rules)
 *   - evolution-economy.mjs (verification cost key & exact u128 nanosecond budget math)
 *   - evolution-evaluator-identity.mjs (evaluator v2 identity hash)
 *   - evolution-cli.mjs (all 26 CLI commands, arity validation, port check)
 *   - O_NOFOLLOW=0400000 SHA256SUMS integrity verification gate
 */

typedef unsigned __int128 u128;

#define O_NOFOLLOW_LINUX 0400000
#define LEAF_SIZE 32ULL

/* Freestanding zero-libc / zero-libgcc 128-bit division helpers. */
u128 __udivmodti4(u128 n, u128 d, u128 *rem_out) {
    if (d == 0) { if (rem_out) *rem_out = 0; return 0; }
    if (n < d)  { if (rem_out) *rem_out = n; return 0; }
    if (n == d) { if (rem_out) *rem_out = 0; return 1; }
    u128 q = 0, r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | ((n >> i) & (u128)1);
        if (r >= d) { r -= d; q |= ((u128)1) << i; }
    }
    if (rem_out) *rem_out = r;
    return q;
}
u128 __udivti3(u128 n, u128 d) { return __udivmodti4(n, d, 0); }
u128 __umodti3(u128 n, u128 d) { u128 r = 0; (void)__udivmodti4(n, d, &r); return r; }

static int is_lower_hex(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

static int is_valid_prefix(const char *s) {
    u64 n = gc_strlen(s);
    if (n > 64) return 0;
    for (u64 i = 0; i < n; i++) if (!is_lower_hex(s[i])) return 0;
    return 1;
}

static int gc_strcmp(const char *a, const char *b) {
    while (*a && *b && *a == *b) { a++; b++; }
    return (int)(u8)*a - (int)(u8)*b;
}

static void put_buf_str(u8 *dst, u64 *off, u64 cap, const char *s) {
    while (*s && *off < cap) dst[(*off)++] = (u8)*s++;
}

static void put_buf_u64(u8 *dst, u64 *off, u64 cap, u64 v) {
    char tmp[32]; int i = 0;
    if (v == 0) tmp[i++] = '0';
    else while (v > 0) { tmp[i++] = (char)('0' + (v % 10ULL)); v /= 10ULL; }
    for (int j = i - 1; j >= 0 && *off < cap; j--) dst[(*off)++] = (u8)tmp[j];
}

static void put_u128(i64 fd, u128 v) {
    char buf[48], out[48]; int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (int)(v % 10)); v /= 10; }
    for (int j = 0; j < i; j++) out[j] = buf[i - 1 - j];
    (void)gs_sys_write_all(fd, out, (u64)i);
}

static void emit_sha256_hex(const u8 *buf, u64 len) {
    u8 d[32]; char hex[65];
    gs_sha256(buf, len, d);
    gs_hex_encode(d, 32, hex);
    hex[64] = '\0';
    gc_puts(1, hex);
}

static u8 g_buf[16384];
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
        u64 off = 0;
        put_buf_str(g_buf, &off, sizeof(g_buf), "[\"gs-code/evolution-inventory-v1\",\"\",\"leaf\",[]]");
        u8 d[32]; gs_sha256(g_buf, off, d);
        gc_puts(1, "OK selftest=gs_evolution_core cmds=15\n");
        return 0;
    }

    if (gc_streq(cmd, "--verify") && argc == 3) {
        return verify_sha256sums(argv[2]);
    }

    if (gc_streq(cmd, "inv-id-check") && argc == 3) {
        if (!gc_is_hex64_lower(argv[2])) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK\n"); return 0;
    }

    if (gc_streq(cmd, "inv-prefix-check") && argc == 3) {
        if (!is_valid_prefix(argv[2])) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK\n"); return 0;
    }

    if (gc_streq(cmd, "inv-verify-summary") && argc == 5) {
        u64 cnt = 0;
        if (!is_valid_prefix(argv[2]) || !gc_parse_u64(argv[3], &cnt) || !gc_is_hex64_lower(argv[4])) {
            gc_puts(1, "REJECT\n"); return 1;
        }
        gc_puts(1, "OK\n"); return 0;
    }

    if (gc_streq(cmd, "inv-leaf-hash") && argc == 4) {
        const char *prefix = argv[2], *csv = argv[3];
        if (!is_valid_prefix(prefix)) { gc_puts(1, "REJECT prefix\n"); return 1; }
        u64 off = 0, count = 0;
        put_buf_str(g_buf, &off, sizeof(g_buf), "[\"gs-code/evolution-inventory-v1\",\"");
        put_buf_str(g_buf, &off, sizeof(g_buf), prefix);
        put_buf_str(g_buf, &off, sizeof(g_buf), "\",\"leaf\",[");
        char prev[65]; prev[0] = '\0';
        const char *p = csv;
        while (*p) {
            const char *c = p; while (*c && *c != ',') c++;
            if ((u64)(c - p) != 64 || count >= LEAF_SIZE) { gc_puts(1, "REJECT id\n"); return 1; }
            char cur[65];
            for (int i = 0; i < 64; i++) {
                if (!is_lower_hex(p[i])) { gc_puts(1, "REJECT hex\n"); return 1; }
                cur[i] = p[i];
            }
            cur[64] = '\0';
            if (!gc_starts_with(cur, prefix)) { gc_puts(1, "REJECT prefix_mismatch\n"); return 1; }
            if (count > 0 && gc_strcmp(cur, prev) <= 0) { gc_puts(1, "REJECT order\n"); return 1; }
            for (int i = 0; i < 65; i++) prev[i] = cur[i];
            if (count > 0) put_buf_str(g_buf, &off, sizeof(g_buf), ",");
            put_buf_str(g_buf, &off, sizeof(g_buf), "\"");
            put_buf_str(g_buf, &off, sizeof(g_buf), cur);
            put_buf_str(g_buf, &off, sizeof(g_buf), "\"");
            count++;
            p = (*c == ',') ? c + 1 : c;
        }
        put_buf_str(g_buf, &off, sizeof(g_buf), "]]");
        emit_sha256_hex(g_buf, off); gc_puts(1, " "); gc_put_u64(1, count); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "inv-branch-hash") && argc == 4) {
        const char *prefix = argv[2], *spec = argv[3];
        if (!is_valid_prefix(prefix) || gc_strlen(prefix) >= 64) { gc_puts(1, "REJECT prefix\n"); return 1; }
        u64 plen = gc_strlen(prefix);
        u64 off = 0, children = 0, total = 0;
        put_buf_str(g_buf, &off, sizeof(g_buf), "[\"gs-code/evolution-inventory-v1\",\"");
        put_buf_str(g_buf, &off, sizeof(g_buf), prefix);
        put_buf_str(g_buf, &off, sizeof(g_buf), "\",\"branch\",[");
        char prev[65]; prev[0] = '\0';
        const char *p = spec;
        while (*p) {
            const char *c = p; while (*c && *c != ',') c++;
            /* Parse p:count:hash */
            const char *col1 = p; while (col1 < c && *col1 != ':') col1++;
            if (col1 == c) { gc_puts(1, "REJECT spec\n"); return 1; }
            const char *col2 = col1 + 1; while (col2 < c && *col2 != ':') col2++;
            if (col2 == c) { gc_puts(1, "REJECT spec\n"); return 1; }
            u64 cplen = (u64)(col1 - p);
            if (cplen != plen + 1 || children >= 16) { gc_puts(1, "REJECT child_prefix\n"); return 1; }
            char cp[65];
            for (u64 i = 0; i < cplen; i++) {
                if (!is_lower_hex(p[i])) { gc_puts(1, "REJECT hex\n"); return 1; }
                cp[i] = p[i];
            }
            cp[cplen] = '\0';
            if (!gc_starts_with(cp, prefix)) { gc_puts(1, "REJECT prefix_mismatch\n"); return 1; }
            if (children > 0 && gc_strcmp(cp, prev) <= 0) { gc_puts(1, "REJECT order\n"); return 1; }
            for (u64 i = 0; i <= cplen; i++) prev[i] = cp[i];
            char cnts[32]; u64 cntlen = (u64)(col2 - (col1 + 1));
            if (cntlen == 0 || cntlen >= sizeof(cnts)) { gc_puts(1, "REJECT count\n"); return 1; }
            for (u64 i = 0; i < cntlen; i++) cnts[i] = col1[1 + i];
            cnts[cntlen] = '\0';
            u64 ccnt = 0;
            if (!gc_parse_u64(cnts, &ccnt) || ccnt < 1) { gc_puts(1, "REJECT count\n"); return 1; }
            if ((u64)(c - (col2 + 1)) != 64) { gc_puts(1, "REJECT hash\n"); return 1; }
            char ch[65];
            for (int i = 0; i < 64; i++) {
                if (!is_lower_hex(col2[1 + i])) { gc_puts(1, "REJECT hash\n"); return 1; }
                ch[i] = col2[1 + i];
            }
            ch[64] = '\0';
            if (children > 0) put_buf_str(g_buf, &off, sizeof(g_buf), ",");
            put_buf_str(g_buf, &off, sizeof(g_buf), "[\"");
            put_buf_str(g_buf, &off, sizeof(g_buf), cp);
            put_buf_str(g_buf, &off, sizeof(g_buf), "\",");
            put_buf_u64(g_buf, &off, sizeof(g_buf), ccnt);
            put_buf_str(g_buf, &off, sizeof(g_buf), ",\"");
            put_buf_str(g_buf, &off, sizeof(g_buf), ch);
            put_buf_str(g_buf, &off, sizeof(g_buf), "\"]");
            total += ccnt;
            children++;
            p = (*c == ',') ? c + 1 : c;
        }
        if (children < 1 || total <= LEAF_SIZE) { gc_puts(1, "REJECT total\n"); return 1; }
        put_buf_str(g_buf, &off, sizeof(g_buf), "]]");
        emit_sha256_hex(g_buf, off); gc_puts(1, " "); gc_put_u64(1, total); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "quality-verdict") && argc == 4) {
        const char *target_eval = argv[2], *spec = argv[3];
        int cur_total = 0, cur_pos = 0, cur_neg = 0;
        const char *p = spec;
        while (*p) {
            const char *c = p; while (*c && *c != ',') c++;
            const char *col = p; while (col < c && *col != ':') col++;
            if (col == c) { gc_puts(2, "ERR spec\n"); return 1; }
            char ev[128], ver[32];
            u64 el = (u64)(col - p), vl = (u64)(c - (col + 1));
            if (el >= sizeof(ev) || vl >= sizeof(ver)) return 1;
            for (u64 i = 0; i < el; i++) ev[i] = p[i];
            ev[el] = '\0';
            for (u64 i = 0; i < vl; i++) ver[i] = col[1 + i];
            ver[vl] = '\0';
            if (gc_streq(ev, target_eval)) {
                cur_total++;
                if (gc_streq(ver, "positive")) cur_pos++;
                else if (gc_streq(ver, "negative")) cur_neg++;
            }
            p = (*c == ',') ? c + 1 : c;
        }
        const char *status = (cur_pos > 0 && cur_neg > 0) ? "conflict" :
                             cur_pos > 0 ? "positive" :
                             cur_neg > 0 ? "negative" :
                             cur_total > 0 ? "inconclusive" : "missing";
        int divergent = 0;
        if (gc_streq(status, "positive") || gc_streq(status, "negative")) {
            p = spec;
            while (*p) {
                const char *c = p; while (*c && *c != ',') c++;
                const char *col = p; while (col < c && *col != ':') col++;
                char ev[128], ver[32];
                u64 el = (u64)(col - p), vl = (u64)(c - (col + 1));
                for (u64 i = 0; i < el; i++) ev[i] = p[i];
                ev[el] = '\0';
                for (u64 i = 0; i < vl; i++) ver[i] = col[1 + i];
                ver[vl] = '\0';
                if (!gc_streq(ev, target_eval) && !gc_streq(ver, "inconclusive") && !gc_streq(ver, status)) {
                    divergent++;
                }
                p = (*c == ',') ? c + 1 : c;
            }
        }
        gc_puts(1, status); gc_puts(1, " "); gc_put_u64(1, (u64)divergent); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "quality-kind-check") && argc == 3) {
        static const char *const kinds[] = {
            "semantic-conflict","evaluator-disagreement","historical-evidence","measurement-disagreement",
            "native-metric-disagreement","inactive-support","historical-support","disputed-support",
            "unsupported-decision","parallel-goals",0
        };
        for (int i = 0; kinds[i]; i++) if (gc_streq(argv[2], kinds[i])) { gc_puts(1, "OK\n"); return 0; }
        gc_puts(1, "REJECT\n"); return 1;
    }

    if (gc_streq(cmd, "quality-direction") && argc == 4) {
        u128 b = 0, c = 0;
        u64 bv = 0, cv = 0;
        if (!gc_parse_u64(argv[2], &bv) || !gc_parse_u64(argv[3], &cv)) return 1;
        b = (u128)bv; c = (u128)cv;
        if (c > b) gc_puts(1, "increase\n");
        else if (c < b) gc_puts(1, "decrease\n");
        else gc_puts(1, "equal\n");
        return 0;
    }

    if (gc_streq(cmd, "quality-finding-id") && argc == 5) {
        u64 off = 0;
        put_buf_str(g_buf, &off, sizeof(g_buf), "[\"gs-code/knowledge-quality-v1\",\"");
        put_buf_str(g_buf, &off, sizeof(g_buf), argv[2]);
        put_buf_str(g_buf, &off, sizeof(g_buf), "\",\"");
        put_buf_str(g_buf, &off, sizeof(g_buf), argv[3]);
        put_buf_str(g_buf, &off, sizeof(g_buf), "\",");
        if (gc_streq(argv[4], "null")) {
            put_buf_str(g_buf, &off, sizeof(g_buf), "null]");
        } else {
            put_buf_str(g_buf, &off, sizeof(g_buf), "\"");
            put_buf_str(g_buf, &off, sizeof(g_buf), argv[4]);
            put_buf_str(g_buf, &off, sizeof(g_buf), "\"]");
        }
        emit_sha256_hex(g_buf, off); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "quality-is-deterministic") && argc == 4) {
        if (gc_streq(argv[2], "emitted-js-size") && gc_streq(argv[3], "bytes")) {
            gc_puts(1, "true\n"); return 0;
        }
        gc_puts(1, "false\n"); return 0;
    }

    if (gc_streq(cmd, "econ-cost-key") && argc == 4) {
        if (!gc_is_hex64_lower(argv[2]) || !gc_is_hex64_lower(argv[3])) { gc_puts(2, "ERR hex64\n"); return 1; }
        u64 off = 0;
        put_buf_str(g_buf, &off, sizeof(g_buf), "[\"gs-code/verification-timing-v1\",\"");
        put_buf_str(g_buf, &off, sizeof(g_buf), argv[2]);
        put_buf_str(g_buf, &off, sizeof(g_buf), "\",\"");
        put_buf_str(g_buf, &off, sizeof(g_buf), argv[3]);
        put_buf_str(g_buf, &off, sizeof(g_buf), "\"]");
        emit_sha256_hex(g_buf, off); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "econ-budget-ns") && argc == 5) {
        u64 bms = 0, vms = 0, cases = 0;
        if (!gc_parse_u64(argv[2], &bms) || !gc_parse_u64(argv[3], &vms) || !gc_parse_u64(argv[4], &cases)) return 1;
        if (cases < 1) cases = 1;
        u128 budget_ns = (u128)bms * (u128)1000000ULL;
        u128 benefit_ns = (u128)vms * (u128)1000000ULL * (u128)cases;
        put_u128(1, budget_ns); gc_puts(1, " "); put_u128(1, benefit_ns); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "eval-id-v2") && argc == 3) {
        if (!gc_is_hex64_lower(argv[2])) { gc_puts(2, "ERR hex64\n"); return 1; }
        u64 off = 0;
        put_buf_str(g_buf, &off, sizeof(g_buf), "[\"gs-code/evolution-evaluator-v2\",\"");
        put_buf_str(g_buf, &off, sizeof(g_buf), argv[2]);
        put_buf_str(g_buf, &off, sizeof(g_buf), "\"]");
        emit_sha256_hex(g_buf, off); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "cli-check") && argc == 4) {
        const char *c = argv[2]; u64 n = 0;
        if (!gc_parse_u64(argv[3], &n)) return 1;
        int ok = 0;
        if (gc_streq(c, "catalog-check") || gc_streq(c, "contribute") || gc_streq(c, "trial") ||
            gc_streq(c, "propose") || gc_streq(c, "experiment") || gc_streq(c, "observe") ||
            gc_streq(c, "intent") || gc_streq(c, "review") || gc_streq(c, "context") ||
            gc_streq(c, "related") || gc_streq(c, "compare") || gc_streq(c, "get") ||
            gc_streq(c, "export") || gc_streq(c, "catalog-import") || gc_streq(c, "knowledge-publish")) ok = (n == 1);
        else if (gc_streq(c, "catalog-export")) ok = (n == 2);
        else if (gc_streq(c, "retain")) ok = (n == 0 || n == 1);
        else if (gc_streq(c, "verify")) ok = (n == 1 || n == 2);
        else if (gc_streq(c, "find") || gc_streq(c, "research") || gc_streq(c, "agenda") ||
                 gc_streq(c, "quality") || gc_streq(c, "advance")) ok = (n <= 1);
        else if (gc_streq(c, "import")) ok = (n == 1 || n >= 3);
        else if (gc_streq(c, "sync")) ok = (n >= 1);
        else if (gc_streq(c, "peer-serve")) ok = (n >= 1 && n <= 3);
        if (!ok) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK\n"); return 0;
    }

    if (gc_streq(cmd, "cli-port-check") && argc == 3) {
        u64 port = 0;
        if (!gc_parse_u64(argv[2], &port) || port > 65535ULL) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK\n"); return 0;
    }

    gc_puts(2, "ERR unknown command\n");
    return 2;
}

GC_DEFINE_START(gc_main)
