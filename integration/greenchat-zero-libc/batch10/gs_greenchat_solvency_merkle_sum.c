/*
 * gs_greenchat_solvency_merkle_sum.c
 *
 * Standalone zero-libc ELF64 proof-of-solvency Merkle-sum tree verifier.
 * Extracts the exact domain-separated SHA-256 verification invariants from
 * /srv/projects/green_chat/server/src/core/solvency_merkle_sum.ts.
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocation, no __udivti3.
 */

typedef unsigned long  u64;
typedef unsigned int   u32;
typedef unsigned char  u8;
typedef long           i64;

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *in, u64 len, char *out);

#define MAX_LEAVES        2000000ULL
#define MAX_AMOUNT_DIGITS 100U
#define MAX_IDENTIFIER    160U
#define MAX_PATH_STEPS    32U
#define HASH_HEX_LEN      64U

static const char LEAF_DOMAIN[]       = "GREENCHAT-SOLVENCY-LIABILITY-LEAF-V1";
static const char NODE_DOMAIN[]       = "GREENCHAT-SOLVENCY-LIABILITY-NODE-V1";
static const char UNARY_DOMAIN[]      = "GREENCHAT-SOLVENCY-LIABILITY-UNARY-V1";
static const char EMPTY_DOMAIN[]      = "GREENCHAT-SOLVENCY-LIABILITY-EMPTY-V1";
static const char COMMITMENT_DOMAIN[] = "GREENCHAT-SOLVENCY-COMMITMENT-V1";

/* Raw Linux x86_64 syscalls */
static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1), "D"((i64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static void write_all(int fd, const char *s, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 n = sys_write(fd, s + off, len - off);
        if (n <= 0) break;
        off += (u64)n;
    }
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static void write_str(int fd, const char *s) {
    write_all(fd, s, c_strlen(s));
}

static int c_streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static int c_memeq(const void *a, const void *b, u64 len) {
    const u8 *pa = (const u8 *)a;
    const u8 *pb = (const u8 *)b;
    for (u64 i = 0; i < len; i++) {
        if (pa[i] != pb[i]) return 0;
    }
    return 1;
}

static void c_memcpy(void *dst, const void *src, u64 len) {
    u8 *pd = (u8 *)dst;
    const u8 *ps = (const u8 *)src;
    for (u64 i = 0; i < len; i++) pd[i] = ps[i];
}

/* Simple bounded string builder */
typedef struct {
    char *buf;
    u64   len;
    u64   cap;
    int   overflow;
} sbuf_t;

static void sb_init(sbuf_t *sb, char *buf, u64 cap) {
    sb->buf = buf;
    sb->len = 0;
    sb->cap = cap;
    sb->overflow = 0;
}

static void sb_put_bytes(sbuf_t *sb, const char *s, u64 n) {
    if (sb->len + n > sb->cap) {
        sb->overflow = 1;
        return;
    }
    c_memcpy(sb->buf + sb->len, s, n);
    sb->len += n;
}

static void sb_put_str(sbuf_t *sb, const char *s) {
    sb_put_bytes(sb, s, c_strlen(s));
}

static void sb_put_ch(sbuf_t *sb, char c) {
    sb_put_bytes(sb, &c, 1);
}

static void sb_put_u64(sbuf_t *sb, u64 v) {
    char tmp[24];
    u64 pos = 0;
    if (v == 0) {
        sb_put_ch(sb, '0');
        return;
    }
    while (v > 0) {
        u64 q = v / 10;
        u64 r = v - q * 10;
        tmp[pos++] = (char)('0' + r);
        v = q;
    }
    while (pos > 0) {
        sb_put_ch(sb, tmp[--pos]);
    }
}

/* Validation helpers matching solvency_merkle_sum.ts */
static int is_valid_id(const char *s) {
    u64 n = c_strlen(s);
    if (n == 0 || n > MAX_IDENTIFIER) return 0;
    char c0 = s[0];
    if (!((c0 >= 'A' && c0 <= 'Z') || (c0 >= 'a' && c0 <= 'z') || (c0 >= '0' && c0 <= '9'))) {
        return 0;
    }
    for (u64 i = 1; i < n; i++) {
        char c = s[i];
        int ok = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
                 (c >= '0' && c <= '9') || c == '.' || c == '_' ||
                 c == ':' || c == '@' || c == '/' || c == '-';
        if (!ok) return 0;
    }
    return 1;
}

static int is_valid_hash(const char *s) {
    if (c_strlen(s) != HASH_HEX_LEN) return 0;
    for (u64 i = 0; i < HASH_HEX_LEN; i++) {
        char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    return 1;
}

static int is_valid_amount(const char *s, int allow_zero) {
    u64 n = c_strlen(s);
    if (n == 0 || n > MAX_AMOUNT_DIGITS) return 0;
    if (n == 1 && s[0] == '0') return allow_zero ? 1 : 0;
    if (s[0] < '1' || s[0] > '9') return 0;
    for (u64 i = 1; i < n; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
    }
    return 1;
}

static int parse_u64_strict(const char *s, u64 *out) {
    u64 n = c_strlen(s);
    if (n == 0 || n > 20) return 0;
    if (n > 1 && s[0] == '0') return 0;
    u64 v = 0;
    for (u64 i = 0; i < n; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (v > (18446744073709551615ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *out = v;
    return 1;
}

/* Arbitrary-precision non-negative decimal string addition */
static void dec_add(const char *a, const char *b, char *out, u64 out_cap) {
    u64 la = c_strlen(a);
    u64 lb = c_strlen(b);
    char rev[256];
    u64 pos = 0;
    u32 carry = 0;
    u64 ia = la, ib = lb;
    while (ia > 0 || ib > 0 || carry > 0) {
        u32 da = (ia > 0) ? (u32)(a[--ia] - '0') : 0;
        u32 db = (ib > 0) ? (u32)(b[--ib] - '0') : 0;
        u32 sum = da + db + carry;
        if (sum >= 10) {
            sum -= 10;
            carry = 1;
        } else {
            carry = 0;
        }
        if (pos + 1 < sizeof(rev)) rev[pos++] = (char)('0' + sum);
    }
    if (pos == 0) {
        out[0] = '0';
        out[1] = '\0';
        return;
    }
    if (pos >= out_cap) pos = out_cap - 1;
    for (u64 i = 0; i < pos; i++) {
        out[i] = rev[pos - 1 - i];
    }
    out[pos] = '\0';
}

/* SHA-256 hex digest of a buffer */
static void sha256_hex(const char *msg, u64 len, char out_hex[65]) {
    u8 raw[32];
    gs_sha256((const u8 *)msg, len, raw);
    gs_hex_encode(raw, 32, out_hex);
    out_hex[64] = '\0';
}

/* Node representation */
typedef struct {
    char hash[65];
    char sum[256];
} node_t;

static int compute_leaf_node(const char *asset_id, const char *leaf_commitment, const char *amount_nano, node_t *out) {
    char msg[1024];
    sbuf_t sb;
    sb_init(&sb, msg, sizeof(msg));
    sb_put_str(&sb, LEAF_DOMAIN);
    sb_put_ch(&sb, '\n');
    sb_put_str(&sb, "{\"version\":1,\"asset_id\":\"");
    sb_put_str(&sb, asset_id);
    sb_put_str(&sb, "\",\"leaf_commitment\":\"");
    sb_put_str(&sb, leaf_commitment);
    sb_put_str(&sb, "\",\"amount_nano\":\"");
    sb_put_str(&sb, amount_nano);
    sb_put_str(&sb, "\"}");
    if (sb.overflow) return 0;
    sha256_hex(sb.buf, sb.len, out->hash);
    u64 alen = c_strlen(amount_nano);
    if (alen >= sizeof(out->sum)) return 0;
    c_memcpy(out->sum, amount_nano, alen + 1);
    return 1;
}

static int compute_binary_node(const node_t *left, const node_t *right, node_t *out) {
    char msg[1536];
    sbuf_t sb;
    sb_init(&sb, msg, sizeof(msg));
    sb_put_str(&sb, NODE_DOMAIN);
    sb_put_ch(&sb, '\n');
    sb_put_str(&sb, "{\"left_hash\":\"");
    sb_put_str(&sb, left->hash);
    sb_put_str(&sb, "\",\"left_sum_nano\":\"");
    sb_put_str(&sb, left->sum);
    sb_put_str(&sb, "\",\"right_hash\":\"");
    sb_put_str(&sb, right->hash);
    sb_put_str(&sb, "\",\"right_sum_nano\":\"");
    sb_put_str(&sb, right->sum);
    sb_put_str(&sb, "\"}");
    if (sb.overflow) return 0;
    sha256_hex(sb.buf, sb.len, out->hash);
    dec_add(left->sum, right->sum, out->sum, sizeof(out->sum));
    return 1;
}

static int compute_unary_node(const node_t *child, node_t *out) {
    char msg[1024];
    sbuf_t sb;
    sb_init(&sb, msg, sizeof(msg));
    sb_put_str(&sb, UNARY_DOMAIN);
    sb_put_ch(&sb, '\n');
    sb_put_str(&sb, "{\"child_hash\":\"");
    sb_put_str(&sb, child->hash);
    sb_put_str(&sb, "\",\"child_sum_nano\":\"");
    sb_put_str(&sb, child->sum);
    sb_put_str(&sb, "\"}");
    if (sb.overflow) return 0;
    sha256_hex(sb.buf, sb.len, out->hash);
    u64 slen = c_strlen(child->sum);
    if (slen >= sizeof(out->sum)) return 0;
    c_memcpy(out->sum, child->sum, slen + 1);
    return 1;
}

static int compute_empty_node(const char *asset_id, node_t *out) {
    char msg[512];
    sbuf_t sb;
    sb_init(&sb, msg, sizeof(msg));
    sb_put_str(&sb, EMPTY_DOMAIN);
    sb_put_ch(&sb, '\n');
    sb_put_str(&sb, "{\"version\":1,\"asset_id\":\"");
    sb_put_str(&sb, asset_id);
    sb_put_str(&sb, "\"}");
    if (sb.overflow) return 0;
    sha256_hex(sb.buf, sb.len, out->hash);
    out->sum[0] = '0';
    out->sum[1] = '\0';
    return 1;
}

static int compute_commitment_hash(
    const char *snapshot_id,
    const char *asset_id,
    const char *ledger_audit_head,
    const node_t *root,
    u64 leaf_count,
    char out_hex[65]
) {
    char msg[1536];
    sbuf_t sb;
    sb_init(&sb, msg, sizeof(msg));
    sb_put_str(&sb, COMMITMENT_DOMAIN);
    sb_put_ch(&sb, '\n');
    sb_put_str(&sb, "{\"version\":1,\"snapshot_id\":\"");
    sb_put_str(&sb, snapshot_id);
    sb_put_str(&sb, "\",\"asset_id\":\"");
    sb_put_str(&sb, asset_id);
    sb_put_str(&sb, "\",\"ledger_audit_head\":\"");
    sb_put_str(&sb, ledger_audit_head);
    sb_put_str(&sb, "\",\"liability_root\":\"");
    sb_put_str(&sb, root->hash);
    sb_put_str(&sb, "\",\"total_liabilities_nano\":\"");
    sb_put_str(&sb, root->sum);
    sb_put_str(&sb, "\",\"leaf_count\":");
    sb_put_u64(&sb, leaf_count);
    sb_put_ch(&sb, '}');
    if (sb.overflow) return 0;
    sha256_hex(sb.buf, sb.len, out_hex);
    return 1;
}

static void print_invalid(const char *reason) {
    write_str(1, "{\"ok\":false,\"reason\":\"");
    write_str(1, reason);
    write_str(1, "\",\"computed_root\":null,\"computed_total_liabilities_nano\":null,\"computed_commitment_hash\":null}\n");
}

static void print_valid(const node_t *root, const char *commitment_hash) {
    write_str(1, "{\"ok\":true,\"reason\":\"liability inclusion and committed total are valid\",\"computed_root\":\"");
    write_str(1, root->hash);
    write_str(1, "\",\"computed_total_liabilities_nano\":\"");
    write_str(1, root->sum);
    write_str(1, "\",\"computed_commitment_hash\":\"");
    write_str(1, commitment_hash);
    write_str(1, "\"}\n");
}

/* Parse a sibling step "l:<hash>:<sum>" or "r:<hash>:<sum>" */
static int parse_sibling_step(const char *step, char expected_side, char hash_out[65], char sum_out[128]) {
    if (step[0] != expected_side || step[1] != ':') return 0;
    const char *p = step + 2;
    u64 colon = 0;
    int found = 0;
    for (u64 i = 0; p[i]; i++) {
        if (p[i] == ':') {
            colon = i;
            found = 1;
            break;
        }
    }
    if (!found || colon != HASH_HEX_LEN) return 0;
    c_memcpy(hash_out, p, HASH_HEX_LEN);
    hash_out[HASH_HEX_LEN] = '\0';
    if (!is_valid_hash(hash_out)) return 0;
    const char *sum_str = p + colon + 1;
    if (!is_valid_amount(sum_str, 1)) return 0;
    u64 slen = c_strlen(sum_str);
    if (slen >= 128) return 0;
    c_memcpy(sum_out, sum_str, slen + 1);
    return 1;
}

static int verify_proof_args(int argc, char **argv) {
    /*
     * argv[0] = prog
     * argv[1] = "--verify"
     * argv[2] = snapshot_id
     * argv[3] = asset_id
     * argv[4] = ledger_audit_head
     * argv[5] = liability_root
     * argv[6] = total_liabilities_nano
     * argv[7] = leaf_count
     * argv[8] = leaf_index
     * argv[9] = commitment_hash
     * argv[10] = leaf_commitment
     * argv[11] = leaf_amount_nano
     * argv[12] = path_len
     * argv[13..] = step tokens ("u", "l:<hash>:<sum>", "r:<hash>:<sum>")
     */
    if (argc < 13) {
        print_invalid("missing required arguments");
        return 1;
    }
    const char *snapshot_id       = argv[2];
    const char *asset_id          = argv[3];
    const char *ledger_audit_head = argv[4];
    const char *liability_root    = argv[5];
    const char *total_str         = argv[6];
    const char *leaf_count_str    = argv[7];
    const char *leaf_index_str    = argv[8];
    const char *expected_commit   = argv[9];
    const char *leaf_commitment   = argv[10];
    const char *leaf_amount_str   = argv[11];
    const char *path_len_str      = argv[12];

    if (!is_valid_id(snapshot_id))       { print_invalid("invalid snapshot id"); return 1; }
    if (!is_valid_id(asset_id))          { print_invalid("invalid asset id"); return 1; }
    if (!is_valid_hash(ledger_audit_head)) { print_invalid("invalid ledger audit head"); return 1; }
    if (!is_valid_hash(liability_root))    { print_invalid("invalid liability root"); return 1; }
    if (!is_valid_hash(expected_commit))   { print_invalid("invalid commitment hash"); return 1; }
    if (!is_valid_amount(total_str, 1))    { print_invalid("invalid total liabilities"); return 1; }

    u64 leaf_count = 0, leaf_index = 0, path_len = 0;
    if (!parse_u64_strict(leaf_count_str, &leaf_count) || leaf_count == 0 || leaf_count > MAX_LEAVES) {
        print_invalid("invalid leaf count");
        return 1;
    }
    if (!parse_u64_strict(leaf_index_str, &leaf_index) || leaf_index >= leaf_count) {
        print_invalid("invalid leaf index");
        return 1;
    }
    if (!parse_u64_strict(path_len_str, &path_len) || path_len > MAX_PATH_STEPS) {
        print_invalid("invalid proof path");
        return 1;
    }
    if ((u64)(argc - 13) != path_len) {
        print_invalid("proof path length mismatch");
        return 1;
    }
    if (!is_valid_hash(leaf_commitment))      { print_invalid("invalid leaf commitment"); return 1; }
    if (!is_valid_amount(leaf_amount_str, 0)) { print_invalid("invalid leaf amount"); return 1; }

    node_t node;
    if (!compute_leaf_node(asset_id, leaf_commitment, leaf_amount_str, &node)) {
        print_invalid("internal leaf digest overflow");
        return 1;
    }

    u64 index = leaf_index;
    u64 width = leaf_count;
    u64 step_idx = 0;

    while (width > 1) {
        if (step_idx >= path_len) {
            print_invalid("proof path is too short");
            return 1;
        }
        const char *tok = argv[13 + (int)step_idx];
        int expects_unary = ((index & 1ULL) == 0ULL && index + 1ULL >= width);
        char expected_side = expects_unary ? 'u' : (((index & 1ULL) == 0ULL) ? 'r' : 'l');

        if (expects_unary) {
            if (!c_streq(tok, "u")) {
                print_invalid("proof path shape does not match leaf index/count");
                return 1;
            }
            node_t next;
            if (!compute_unary_node(&node, &next)) {
                print_invalid("internal unary digest overflow");
                return 1;
            }
            node = next;
        } else {
            if (tok[0] != expected_side) {
                print_invalid("proof path shape does not match leaf index/count");
                return 1;
            }
            node_t sib;
            char sib_sum[128];
            if (!parse_sibling_step(tok, expected_side, sib.hash, sib_sum)) {
                print_invalid("invalid proof sibling step");
                return 1;
            }
            c_memcpy(sib.sum, sib_sum, c_strlen(sib_sum) + 1);
            node_t next;
            int ok = (expected_side == 'l')
                ? compute_binary_node(&sib, &node, &next)
                : compute_binary_node(&node, &sib, &next);
            if (!ok) {
                print_invalid("internal binary digest overflow");
                return 1;
            }
            node = next;
        }
        index >>= 1;
        width = (width + 1ULL) >> 1;
        step_idx++;
    }

    if (step_idx != path_len) {
        print_invalid("proof path is too long");
        return 1;
    }
    if (!c_memeq(node.hash, liability_root, HASH_HEX_LEN)) {
        print_invalid("computed liability root does not match proof");
        return 1;
    }
    if (!c_streq(node.sum, total_str)) {
        print_invalid("computed liability sum does not match proof");
        return 1;
    }

    char computed_commit[65];
    if (!compute_commitment_hash(snapshot_id, asset_id, ledger_audit_head, &node, leaf_count, computed_commit)) {
        print_invalid("internal commitment digest overflow");
        return 1;
    }
    if (!c_memeq(computed_commit, expected_commit, HASH_HEX_LEN)) {
        print_invalid("commitment metadata hash mismatch");
        return 1;
    }

    print_valid(&node, computed_commit);
    return 0;
}

static int empty_commitment_args(int argc, char **argv) {
    if (argc != 5) {
        print_invalid("invalid empty commitment args");
        return 1;
    }
    const char *snapshot_id       = argv[2];
    const char *asset_id          = argv[3];
    const char *ledger_audit_head = argv[4];
    if (!is_valid_id(snapshot_id))         { print_invalid("invalid snapshot id"); return 1; }
    if (!is_valid_id(asset_id))            { print_invalid("invalid asset id"); return 1; }
    if (!is_valid_hash(ledger_audit_head)) { print_invalid("invalid ledger audit head"); return 1; }
    node_t root;
    if (!compute_empty_node(asset_id, &root)) {
        print_invalid("internal empty digest overflow");
        return 1;
    }
    char ch[65];
    if (!compute_commitment_hash(snapshot_id, asset_id, ledger_audit_head, &root, 0, ch)) {
        print_invalid("internal commitment digest overflow");
        return 1;
    }
    write_str(1, "{\"ok\":true,\"version\":1,\"liability_root\":\"");
    write_str(1, root.hash);
    write_str(1, "\",\"total_liabilities_nano\":\"0\",\"leaf_count\":0,\"commitment_hash\":\"");
    write_str(1, ch);
    write_str(1, "\"}\n");
    return 0;
}

static int run_selftest(void) {
    int passed = 0;

    /* 1. SHA-256 sanity ("abc") */
    char hex[65];
    sha256_hex("abc", 3, hex);
    if (!c_streq(hex, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return 10;
    passed++;

    /* 2. ID validation */
    if (!is_valid_id("snap-2026-12-22T01:00:00Z")) return 11;
    if (!is_valid_id("GUSD:mainnet/v1")) return 12;
    if (is_valid_id("-bad")) return 13;
    if (is_valid_id("bad id")) return 14;
    if (is_valid_id("")) return 15;
    passed++;

    /* 3. Hash validation */
    if (!is_valid_hash("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return 16;
    if (is_valid_hash("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD")) return 17;
    if (is_valid_hash("short")) return 18;
    passed++;

    /* 4. Amount validation */
    if (!is_valid_amount("1", 0)) return 19;
    if (is_valid_amount("0", 0)) return 20;
    if (!is_valid_amount("0", 1)) return 21;
    if (is_valid_amount("01", 1)) return 22;
    if (is_valid_amount("-5", 1)) return 23;
    passed++;

    /* 5. Big-int decimal addition */
    char sum[128];
    dec_add("999999999999999999999999999999", "1", sum, sizeof(sum));
    if (!c_streq(sum, "1000000000000000000000000000000")) return 24;
    dec_add("12345", "67890", sum, sizeof(sum));
    if (!c_streq(sum, "80235")) return 25;
    passed++;

    /* 6. Single-leaf round-trip */
    const char *snap = "snap-selftest";
    const char *asset = "GUSD:mainnet/v1";
    const char *head = "0000000000000000000000000000000000000000000000000000000000000001";
    const char *lc = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    node_t leaf;
    if (!compute_leaf_node(asset, lc, "42000000000", &leaf)) return 26;
    char ch[65];
    if (!compute_commitment_hash(snap, asset, head, &leaf, 1, ch)) return 27;
    if (!is_valid_hash(ch)) return 28;
    passed++;

    /* 7. Binary + unary composition */
    node_t leaf2, parent, uparent;
    const char *lc2 = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
    if (!compute_leaf_node(asset, lc2, "8000000000", &leaf2)) return 29;
    if (!compute_binary_node(&leaf, &leaf2, &parent)) return 30;
    if (!c_streq(parent.sum, "50000000000")) return 31;
    if (!compute_unary_node(&parent, &uparent)) return 32;
    if (!c_streq(uparent.sum, "50000000000")) return 33;
    if (c_streq(parent.hash, uparent.hash)) return 34;
    passed++;

    /* 8. Empty node */
    node_t enode;
    if (!compute_empty_node(asset, &enode)) return 35;
    if (!c_streq(enode.sum, "0")) return 36;
    if (!is_valid_hash(enode.hash)) return 37;
    passed++;

    write_str(1, "{\"ok\":true,\"selftest\":");
    char nbuf[16];
    sbuf_t sb;
    sb_init(&sb, nbuf, sizeof(nbuf));
    sb_put_u64(&sb, (u64)passed);
    write_all(1, sb.buf, sb.len);
    write_str(1, "}\n");
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc < 2) {
        print_invalid("missing command");
        return 1;
    }
    if (c_streq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (c_streq(argv[1], "--verify")) {
        return verify_proof_args(argc, argv);
    }
    if (c_streq(argv[1], "--empty")) {
        return empty_commitment_args(argc, argv);
    }
    print_invalid("unknown command");
    return 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %eax, %edi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
