/*
 * gs_test_mjs_core_gate.c — Standalone Zero-Libc Core .mjs Contract Gate
 *
 * Covers the highest-value active core contract tests from test/ (.mjs)
 * (beyond gs_test_corpus_gate.elf and gs_dev_test_runner.elf) directly
 * against pure-GS zero-libc runtime modules (gs_rt_{fs,proc,arena,crypto,json,http}.s):
 *   1. Crypto/Vectors (native-crypto, native-crypto-vectors):
 *      SHA-256 KATs, HMAC-SHA256 RFC 4231, gs_ct_eq, Base64 RFC 4648 + neg, Hex + neg
 *   2. Merkle Snapshot Integrity (snapshot-merkle):
 *      4-leaf binary Merkle root + 1-bit leaf tamper sensitivity
 *   3. JSON Strict Validation & Escaping (native-json, native-json-validation):
 *      gs_json_validate_strict + negative, gs_json_escape_str/unescape round-trip
 *   4. HTTP Request Builder & Injection Security (native-http1, native-http-codec):
 *      gs_http_build_request GET/POST, CRLF injection reject, URL encode/decode
 *   5. RFC 3339 UTC Time (native-datetime-machine):
 *      epoch 0, 2026-12-25, leap-day 2024-02-29 round-trip + invalid reject
 *   6. Core .mjs Corpus Hygiene (27 core non-native/non-evolution + 1 fixture):
 *      O_NOFOLLOW|O_CLOEXEC + fstat(S_IFREG) + non-empty verification
 *
 * Usage:
 *   gs_test_mjs_core_gate.elf verify-all <repo_root>
 *   gs_test_mjs_core_gate.elf --selftest
 */

typedef unsigned char  u8;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

/* gs_rt_fs.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);

/* gs_rt_proc.s */
extern i64 gs_sys_clock_gettime(i64 clk_id, void *tp);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* gs_rt_arena.s */
extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern void gs_arena_reset(Arena *a);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);

/* gs_rt_crypto.s */
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hmac_sha256(const u8 *key, u64 key_len, const u8 *msg, u64 msg_len, u8 out[32]);
extern i64  gs_ct_eq(const u8 *a, const u8 *b, u64 len);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);
extern i64  gs_hex_decode(const u8 *src, u64 len, u8 *dst);
extern u64  gs_b64_encode(const u8 *src, u64 len, u8 *dst);
extern i64  gs_b64_decode(const u8 *src, u64 len, u8 *dst);

/* gs_rt_json.s */
extern i64 gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);
extern i64 gs_json_escape_str(Arena *a, const u8 *s, u64 len);
extern i64 gs_json_unescape_str(const u8 *src, u64 src_len, Arena *out);
extern i64 gs_json_parse_i64(const u8 *buf, u64 len, i64 *out);
extern i64 gs_json_skip_value(const u8 *buf, u64 len, u64 *pos_io);
extern i64 gs_fmt_rfc3339_utc(i64 epoch_sec, u8 *out, u64 cap);
extern i64 gs_parse_rfc3339_utc(const u8 *s, u64 len, i64 *out_epoch_sec);

/* gs_rt_http.s */
extern i64 gs_http_build_request(Arena *req, const char *method, const char *host,
                                 const char *path, i64 content_len);
extern i64 gs_url_encode(const u8 *src, u64 src_len, Arena *out);
extern i64 gs_url_decode(const u8 *src, u64 src_len, Arena *out);
extern i64 gs_http_parse_query_param(const u8 *q, u64 qlen, const char *key,
                                     const u8 **val_out, u64 *vlen_out);

#define AT_FDCWD         (-100L)
#define O_RDONLY         0L
#define TC_O_NOFOLLOW    0400000L
#define TC_O_CLOEXEC     0x80000L
#define S_IFMT           0170000U
#define S_IFREG          0100000U
#define STAT_MODE_OFF    24UL
#define STAT_SIZE_OFF    48UL
#define CLOCK_MONOTONIC  1L
#define MAX_PATH         1024UL

static const char *const CORE_MJS_FILES[] = {
    "test/agent-ecosystem.test.mjs",
    "test/agent-mcp.test.mjs",
    "test/behavior.test.mjs",
    "test/change.test.mjs",
    "test/contracts.test.mjs",
    "test/durable-capture.test.mjs",
    "test/flow.test.mjs",
    "test/fragment-directory.test.mjs",
    "test/fragment-snapshot.test.mjs",
    "test/graph.test.mjs",
    "test/gs-multiregion-e2e-bench.test.mjs",
    "test/incremental.test.mjs",
    "test/migration.test.mjs",
    "test/observation-epoch.test.mjs",
    "test/providers.test.mjs",
    "test/selfhost-description.test.mjs",
    "test/shared-capture.test.mjs",
    "test/snapshot-merkle.test.mjs",
    "test/snapshot-store.test.mjs",
    "test/snapshot.test.mjs",
    "test/test-coverage.test.mjs",
    "test/test-priority.test.mjs",
    "test/test-runner.test.mjs",
    "test/typescript-diagnostics.test.mjs",
    "test/workspace.test.mjs",
    "test/zero-dep-ts-frontend.test.mjs",
    "test/zero-dep-ts-migration-smoke.test.mjs",
    "test/fixtures/native-http-date.mjs",
    /* 19 evolution-*.test.mjs (100% of evolution tests under test/) */
    "test/evolution-agenda.test.mjs",
    "test/evolution-algorithm.test.mjs",
    "test/evolution-chain.test.mjs",
    "test/evolution-component.test.mjs",
    "test/evolution-composition.test.mjs",
    "test/evolution-economy.test.mjs",
    "test/evolution-exchange.test.mjs",
    "test/evolution-friction.test.mjs",
    "test/evolution-generalize-structural.test.mjs",
    "test/evolution-generalize.test.mjs",
    "test/evolution-intent.test.mjs",
    "test/evolution-knowledge-exchange.test.mjs",
    "test/evolution-learned.test.mjs",
    "test/evolution-parametric.test.mjs",
    "test/evolution-quality.test.mjs",
    "test/evolution-retention.test.mjs",
    "test/evolution-reuse.test.mjs",
    "test/evolution-rewrite.test.mjs",
    "test/evolution.test.mjs",
};
#define NUM_CORE_MJS (sizeof(CORE_MJS_FILES) / sizeof(CORE_MJS_FILES[0]))

static u8 g_arena_buf[8192];
static u8 g_scratch_buf[4096];
static u8 g_out_buf[4096];
static u64 g_out_len = 0;

static void out_flush(void) {
    if (g_out_len > 0) {
        (void)gs_sys_write_all(1, g_out_buf, g_out_len);
        g_out_len = 0;
    }
}

static void out_str(const char *s) {
    u64 n = gs_cstr_len(s);
    for (u64 i = 0; i < n; i++) {
        if (g_out_len >= sizeof(g_out_buf)) out_flush();
        g_out_buf[g_out_len++] = (u8)s[i];
    }
}

static void out_u64(u64 v) {
    char tmp[24], rev[24];
    u64 i = 0;
    if (v == 0) { out_str("0"); return; }
    while (v > 0) { tmp[i++] = (char)('0' + (v % 10)); v /= 10; }
    for (u64 j = 0; j < i; j++) rev[j] = tmp[i - 1 - j];
    for (u64 j = 0; j < i; j++) {
        if (g_out_len >= sizeof(g_out_buf)) out_flush();
        g_out_buf[g_out_len++] = (u8)rev[j];
    }
}

static void err_str(const char *s) {
    (void)gs_sys_write_all(2, s, gs_cstr_len(s));
}

static int cstr_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}

static int buf_contains(const u8 *buf, u64 len, const char *needle) {
    u64 nl = gs_cstr_len(needle);
    if (nl == 0) return 1;
    if (nl > len) return 0;
    for (u64 i = 0; i + nl <= len; i++) {
        u64 j = 0;
        while (j < nl && buf[i + j] == (u8)needle[j]) j++;
        if (j == nl) return 1;
    }
    return 0;
}

static u32 rd_u32_le(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}

static u64 rd_u64_le(const u8 *p) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) v |= ((u64)p[i]) << (i * 8);
    return v;
}

static u64 now_ms(void) {
    u8 tp[16];
    for (int i = 0; i < 16; i++) tp[i] = 0;
    if (gs_sys_clock_gettime(CLOCK_MONOTONIC, tp) < 0) return 0;
    return rd_u64_le(tp) * 1000UL + rd_u64_le(tp + 8) / 1000000UL;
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

static int check_hex_digest(const u8 dig[32], const char *want_hex) {
    u8 got[64];
    gs_hex_encode(dig, 32, got);
    return gs_ct_eq(got, (const u8 *)want_hex, 64) == 1;
}

/* 1. Crypto & RFC vectors */
static int test_crypto_contracts(u64 *passed) {
    u8 dig[32], dig2[32], b64[128], raw[128];

    /* SHA-256("") */
    gs_sha256((const u8 *)"", 0, dig);
    if (!check_hex_digest(dig, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return -1;
    (*passed)++;

    /* SHA-256("abc") */
    gs_sha256((const u8 *)"abc", 3, dig);
    if (!check_hex_digest(dig, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return -1;
    (*passed)++;

    /* SHA-256 56-byte multi-block vector */
    const char *m56 = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
    gs_sha256((const u8 *)m56, 56, dig);
    if (!check_hex_digest(dig, "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1")) return -1;
    (*passed)++;

    /* ct_eq positive & 1-bit flip negative */
    if (gs_ct_eq(dig, dig, 32) != 1) return -1;
    (*passed)++;
    for (int i = 0; i < 32; i++) dig2[i] = dig[i];
    dig2[31] ^= 0x01;
    if (gs_ct_eq(dig, dig2, 32) != 0) return -1;
    (*passed)++;

    /* HMAC-SHA256 RFC 4231 test vector 2 */
    const char *key = "Jefe";
    const char *msg = "what do ya want for nothing?";
    gs_hmac_sha256((const u8 *)key, 4, (const u8 *)msg, 28, dig);
    if (!check_hex_digest(dig, "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843")) return -1;
    (*passed)++;

    /* RFC 4648 Base64 encode/decode all 7 vectors */
    const char *b_in[7]  = {"", "f", "fo", "foo", "foob", "fooba", "foobar"};
    const char *b_out[7] = {"", "Zg==", "Zm8=", "Zm9v", "Zm9vYg==", "Zm9vYmE=", "Zm9vYmFy"};
    for (int i = 0; i < 7; i++) {
        u64 ilen = gs_cstr_len(b_in[i]);
        u64 wlen = gs_cstr_len(b_out[i]);
        u64 elen = gs_b64_encode((const u8 *)b_in[i], ilen, b64);
        if (elen != wlen || !gs_mem_eq(b64, (const u8 *)b_out[i], wlen)) return -1;
        i64 dlen = gs_b64_decode(b64, elen, raw);
        if (dlen != (i64)ilen || !gs_mem_eq(raw, (const u8 *)b_in[i], ilen)) return -1;
        (*passed)++;
    }

    /* Base64 malformed negative */
    if (gs_b64_decode((const u8 *)"abc", 3, raw) >= 0) return -1;
    (*passed)++;

    /* Hex invalid negative */
    if (gs_hex_decode((const u8 *)"zz", 2, raw) >= 0) return -1;
    (*passed)++;

    return 0;
}

/* 2. Merkle binary tree root + tamper sensitivity */
static void merkle_4(const char *leaves[4], u8 root[32]) {
    u8 h[4][32], p[2][32], cat[64];
    for (int i = 0; i < 4; i++) gs_sha256((const u8 *)leaves[i], gs_cstr_len(leaves[i]), h[i]);
    for (int i = 0; i < 32; i++) { cat[i] = h[0][i]; cat[32 + i] = h[1][i]; }
    gs_sha256(cat, 64, p[0]);
    for (int i = 0; i < 32; i++) { cat[i] = h[2][i]; cat[32 + i] = h[3][i]; }
    gs_sha256(cat, 64, p[1]);
    for (int i = 0; i < 32; i++) { cat[i] = p[0][i]; cat[32 + i] = p[1][i]; }
    gs_sha256(cat, 64, root);
}

static int test_merkle_contracts(u64 *passed) {
    const char *l1[4] = {"leaf0", "leaf1", "leaf2", "leaf3"};
    const char *l2[4] = {"leaf0", "leaf1", "leafX", "leaf3"};
    u8 r1[32], r2[32], r3[32];
    merkle_4(l1, r1);
    merkle_4(l1, r3);
    merkle_4(l2, r2);
    if (gs_ct_eq(r1, r3, 32) != 1) return -1;
    (*passed)++;
    if (gs_ct_eq(r1, r2, 32) != 0) return -1;
    (*passed)++;
    return 0;
}

/* 3. JSON strict validation & RFC 8259 escape/unescape */
static int test_json_contracts(u64 *passed) {
    Arena a, sc;
    gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
    gs_arena_init(&sc, g_scratch_buf, sizeof(g_scratch_buf));

    const char *ok_j = "{\"k\":[1,true,null,\"v\"]}";
    if (gs_json_validate_strict((const u8 *)ok_j, gs_cstr_len(ok_j), &sc) != 0) return -1;
    (*passed)++;

    const char *bad_j1 = "{\"k\":1,}";
    gs_arena_reset(&sc);
    if (gs_json_validate_strict((const u8 *)bad_j1, gs_cstr_len(bad_j1), &sc) == 0) return -1;
    (*passed)++;

    const char *bad_j2 = "{k:1}";
    gs_arena_reset(&sc);
    if (gs_json_validate_strict((const u8 *)bad_j2, gs_cstr_len(bad_j2), &sc) == 0) return -1;
    (*passed)++;

    const char *bad_j3 = "{\"k\":[1,2";
    gs_arena_reset(&sc);
    if (gs_json_validate_strict((const u8 *)bad_j3, gs_cstr_len(bad_j3), &sc) == 0) return -1;
    (*passed)++;

    /* Escape + unescape round-trip incl. control char 0x01 */
    const u8 orig[8] = {'a', '"', '\\', '\n', '\t', 0x01, 'z', 0};
    gs_arena_reset(&a);
    if (gs_json_escape_str(&a, orig, 7) != 0) return -1;
    if (!buf_contains(a.base, a.pos, "\\u0001")) return -1;
    (*passed)++;

    gs_arena_reset(&sc);
    if (gs_json_unescape_str(a.base, a.pos, &sc) != 0) return -1;
    if (sc.pos != 7 || !gs_mem_eq(sc.base, orig, 7)) return -1;
    (*passed)++;

    /* native-json-integer: gs_json_parse_i64 positive, negative, malformed */
    i64 iv = 0;
    if (gs_json_parse_i64((const u8 *)"42", 2, &iv) != 0 || iv != 42) return -1;
    if (gs_json_parse_i64((const u8 *)"-9001", 5, &iv) != 0 || iv != -9001) return -1;
    if (gs_json_parse_i64((const u8 *)"12x", 3, &iv) == 0) return -1;
    (*passed)++;

    /* native-json-query: gs_json_skip_value nested object + malformed reject */
    const char *nested = "{\"a\":[1,{\"b\":true}],\"c\":2},9";
    u64 pos = 0;
    if (gs_json_skip_value((const u8 *)nested, gs_cstr_len(nested), &pos) != 0) return -1;
    if (nested[pos] != ',') return -1;
    pos = 0;
    if (gs_json_skip_value((const u8 *)"{\"unclosed\":1", 13, &pos) == 0) return -1;
    (*passed)++;

    return 0;
}

/* 4. HTTP request builder, CRLF injection rejection, URL codec */
static int test_http_contracts(u64 *passed) {
    Arena a, b;
    gs_arena_init(&a, g_arena_buf, sizeof(g_arena_buf));
    gs_arena_init(&b, g_scratch_buf, sizeof(g_scratch_buf));

    if (gs_http_build_request(&a, "GET", "example.com", "/v1/health", -1) != 0) return -1;
    if (!buf_contains(a.base, a.pos, "GET /v1/health HTTP/1.1\r\nHost: example.com\r\n")) return -1;
    (*passed)++;

    gs_arena_reset(&a);
    if (gs_http_build_request(&a, "POST", "example.com", "/v1/ingest", 42) != 0) return -1;
    if (!buf_contains(a.base, a.pos, "Content-Length: 42\r\n")) return -1;
    (*passed)++;

    /* CRLF injection fail-closed */
    gs_arena_reset(&a);
    if (gs_http_build_request(&a, "GET", "example.com", "/ok\r\nEvil: 1", -1) == 0) return -1;
    (*passed)++;

    gs_arena_reset(&a);
    if (gs_http_build_request(&a, "GET", "bad\r\nhost", "/", -1) == 0) return -1;
    (*passed)++;

    /* URL encode/decode round-trip */
    const char *u = "a b+c/d=e&f";
    gs_arena_reset(&a);
    if (gs_url_encode((const u8 *)u, gs_cstr_len(u), &a) != 0) return -1;
    gs_arena_reset(&b);
    if (gs_url_decode(a.base, a.pos, &b) != 0) return -1;
    if (b.pos != gs_cstr_len(u) || !gs_mem_eq(b.base, (const u8 *)u, b.pos)) return -1;
    (*passed)++;

    /* query param parser: extract existing key + missing key reject */
    const char *qs = "mode=fast&gen=4&flag=1";
    const u8 *vp = (const u8 *)0;
    u64 vl = 0;
    if (gs_http_parse_query_param((const u8 *)qs, gs_cstr_len(qs), "gen", &vp, &vl) != 1) return -1;
    if (vl != 1 || vp[0] != '4') return -1;
    if (gs_http_parse_query_param((const u8 *)qs, gs_cstr_len(qs), "absent", &vp, &vl) != 0) return -1;
    (*passed)++;

    return 0;
}

/* 5. RFC 3339 UTC formatting & parsing */
static int test_time_contracts(u64 *passed) {
    u8 buf[32];
    i64 epochs[3] = {0L, 1709164800L, 1798156800L}; /* 1970-01-01, 2024-02-29, 2026-12-25 */
    const char *want[3] = {
        "1970-01-01T00:00:00Z",
        "2024-02-29T00:00:00Z",
        "2026-12-25T00:00:00Z",
    };
    for (int i = 0; i < 3; i++) {
        i64 n = gs_fmt_rfc3339_utc(epochs[i], buf, sizeof(buf));
        if (n != 20 || !gs_mem_eq(buf, (const u8 *)want[i], 20)) return -1;
        i64 parsed = -1;
        if (gs_parse_rfc3339_utc(buf, 20, &parsed) != 0 || parsed != epochs[i]) return -1;
        (*passed)++;
    }
    i64 bad = 0;
    const char *inv = "2023-02-29T00:00:00Z";
    if (gs_parse_rfc3339_utc((const u8 *)inv, 20, &bad) == 0) return -1;
    (*passed)++;
    return 0;
}

/* 6. Verify core .mjs corpus hygiene (supports retired test/<name>.test.mjs -> 0):
 *    - test/fixtures/native-http-date.mjs must exist as non-symlink regular non-empty file.
 *    - Retired test/<name>.test.mjs entries may be absent (ENOENT); if present they must be
 *      non-symlink regular non-empty files (ELOOP/EACCES/empty/non-regular fail closed). */
static int test_core_mjs_hygiene(const char *root, u64 *present_out, u64 *retired_out) {
    char full[MAX_PATH];
    u8 st[144];
    u64 present = 0, retired = 0;
    for (u64 i = 0; i < NUM_CORE_MJS; i++) {
        if (join_path(full, MAX_PATH, root, CORE_MJS_FILES[i]) < 0) return -1;
        int required = cstr_eq(CORE_MJS_FILES[i], "test/fixtures/native-http-date.mjs");
        i64 fd = gs_sys_openat(AT_FDCWD, full, O_RDONLY | TC_O_NOFOLLOW | TC_O_CLOEXEC, 0);
        if (fd < 0) {
            if (!required && fd == -2L) { retired++; continue; }
            return -1;
        }
        if (gs_sys_fstat(fd, st) < 0) { (void)gs_sys_close(fd); return -1; }
        u32 mode = rd_u32_le(st + STAT_MODE_OFF);
        u64 sz = rd_u64_le(st + STAT_SIZE_OFF);
        (void)gs_sys_close(fd);
        if ((mode & S_IFMT) != S_IFREG || sz == 0) return -1;
        present++;
    }
    *present_out = present;
    *retired_out = retired;
    return 0;
}

int mc_main(int argc, char **argv) {
    if (argc < 2) {
        err_str("FAIL USAGE verify-all <repo_root> | --selftest\n");
        return 2;
    }
    if (cstr_eq(argv[1], "--selftest")) {
        u64 c = 0, m = 0, j = 0, h = 0, t = 0;
        if (test_crypto_contracts(&c) < 0) { err_str("FAIL CRYPTO\n"); return 10; }
        if (test_merkle_contracts(&m) < 0) { err_str("FAIL MERKLE\n"); return 11; }
        if (test_json_contracts(&j) < 0)   { err_str("FAIL JSON\n");   return 12; }
        if (test_http_contracts(&h) < 0)   { err_str("FAIL HTTP\n");   return 13; }
        if (test_time_contracts(&t) < 0)   { err_str("FAIL TIME\n");   return 14; }
        out_str("GS_TEST_MJS_CORE_GATE_SELFTEST=PASS crypto="); out_u64(c);
        out_str(" merkle="); out_u64(m);
        out_str(" json="); out_u64(j);
        out_str(" http="); out_u64(h);
        out_str(" time="); out_u64(t);
        out_str(" zero_libc=1\n");
        out_flush();
        return 0;
    }
    if (cstr_eq(argv[1], "verify-all")) {
        if (argc < 3) { err_str("FAIL USAGE verify-all <repo_root>\n"); return 2; }
        u64 t0 = now_ms();
        u64 c = 0, m = 0, j = 0, h = 0, tm = 0, mf_present = 0, mf_retired = 0;
        if (test_crypto_contracts(&c) < 0) { err_str("FAIL CRYPTO\n"); return 10; }
        if (test_merkle_contracts(&m) < 0) { err_str("FAIL MERKLE\n"); return 11; }
        if (test_json_contracts(&j) < 0)   { err_str("FAIL JSON\n");   return 12; }
        if (test_http_contracts(&h) < 0)   { err_str("FAIL HTTP\n");   return 13; }
        if (test_time_contracts(&tm) < 0)  { err_str("FAIL TIME\n");   return 14; }
        if (test_core_mjs_hygiene(argv[2], &mf_present, &mf_retired) < 0) { err_str("FAIL CORE_MJS_HYGIENE\n"); return 15; }
        u64 dt = now_ms() - t0;
        out_str("GS_TEST_MJS_CORE_GATE=PASS crypto="); out_u64(c);
        out_str(" merkle="); out_u64(m);
        out_str(" json="); out_u64(j);
        out_str(" http="); out_u64(h);
        out_str(" time="); out_u64(tm);
        out_str(" core_mjs="); out_u64(mf_present + mf_retired);
        out_str("/"); out_u64((u64)NUM_CORE_MJS);
        out_str(" active="); out_u64(mf_present);
        out_str(" retired="); out_u64(mf_retired);
        out_str(" elapsed_ms="); out_u64(dt);
        out_str(" zero_libc=1 zero_node=1\n");
        out_flush();
        return 0;
    }
    err_str("FAIL UNKNOWN_MODE\n");
    return 2;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call mc_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
