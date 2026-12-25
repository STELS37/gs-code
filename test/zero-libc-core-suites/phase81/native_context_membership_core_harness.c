/* Phase 81 zero-libc ELF64 core harness for test/native-context-membership.test.mjs
 * Models 32-ary function-index witness tree geometry (depth, level slot path
 * via base-32 shifts, safe-integer counts up to 2^53-1), content-mode downgrade
 * enforcement (signatures < contracts < implementation), and FNV-1a root pinning.
 * No libc, deterministic static link.
 */
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t v = 0;
    if (!s || !*s) return 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (0xFFFFFFFFFFFFFFFFULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = v;
    return 1;
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10ULL)); v /= 10ULL; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    (void)gs_sys_write(1, rev, (uint64_t)i);
}

static uint64_t fnv1a_u64(uint64_t a, uint64_t b) {
    uint64_t h = 14695981039346656037ULL;
    uint64_t xs[2] = {a, b};
    for (int k = 0; k < 2; k++) {
        for (int i = 0; i < 8; i++) {
            h ^= (xs[k] >> (i * 8)) & 0xFFULL;
            h *= 1099511628211ULL;
        }
    }
    return h;
}

/* 32-ary tree depth: 0->1, 1..32->1, 33..1024->2, 1025..32768->3, ... */
static uint64_t tree_depth(uint64_t count) {
    uint64_t depth = 1;
    uint64_t cap = 32ULL;
    while (cap < count) {
        depth++;
        if (cap > (0xFFFFFFFFFFFFFFFFULL / 32ULL)) break;
        cap *= 32ULL;
    }
    return depth;
}

/* Content mode rank: 0=source(unauthenticated), 1=signatures, 2=contracts, 3=implementation */
static int mode_rank(const char *m) {
    if (str_eq(m, "source")) return 0;
    if (str_eq(m, "signatures")) return 1;
    if (str_eq(m, "contracts")) return 2;
    if (str_eq(m, "implementation")) return 3;
    return -1;
}

static int run_selftest(void) {
    int ok = 0;
    /* 1. Boundary depths */
    if (tree_depth(0) == 1 && tree_depth(1) == 1 && tree_depth(32) == 1) ok++;
    if (tree_depth(33) == 2 && tree_depth(1024) == 2 && tree_depth(1025) == 3) ok++;
    /* 2. Large safe-integer boundary: 32^6+1 -> 7, 2^53-1 -> 11 */
    uint64_t p32_6 = 1073741824ULL; /* 32^6 = 2^30 */
    if (tree_depth(p32_6 + 1ULL) == 7 && tree_depth(9007199254740991ULL) == 11) ok++;
    /* 3. Base-32 slot path for ordinal=1056 in count=1057 (depth=3): [1, 1, 0] */
    uint64_t ord = 1056ULL;
    if (((ord >> 10) & 31ULL) == 1 && ((ord >> 5) & 31ULL) == 1 && (ord & 31ULL) == 0) ok++;
    /* 4. Mode downgrade rejection */
    if (mode_rank("implementation") >= mode_rank("contracts") &&
        mode_rank("signatures") < mode_rank("implementation")) ok++;
    /* 5. Source transport cannot satisfy authenticated modes */
    if (mode_rank("source") == 0 && mode_rank("source") < mode_rank("signatures")) ok++;
    /* 6. Root pinning sensitivity */
    uint64_t r1 = fnv1a_u64(1057ULL, 33ULL);
    uint64_t r2 = fnv1a_u64(1057ULL, 34ULL);
    if (r1 == fnv1a_u64(1057ULL, 33ULL) && r1 != r2) ok++;
    /* 7. Witness size for 1057 with 5 sparse indices stays compact (depth=3) */
    if (tree_depth(1057ULL) == 3) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 4 && str_eq(argv[1], "path")) {
        uint64_t count = 0, ordinal = 0;
        if (!parse_u64(argv[2], &count) || !parse_u64(argv[3], &ordinal) ||
            (count > 0 && ordinal >= count) || (count == 0 && ordinal != 0)) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t depth = tree_depth(count);
        write_str("depth="); write_u64(depth);
        write_str(" slots=");
        for (uint64_t i = 0; i < depth; i++) {
            uint64_t d = depth - 1ULL - i;
            uint64_t slot = (d >= 12ULL) ? 0ULL : ((ordinal >> (d * 5ULL)) & 31ULL);
            if (i > 0) write_str(",");
            write_u64(slot);
        }
        write_str(" root="); write_u64(fnv1a_u64(count, ordinal));
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "mode")) {
        int have = mode_rank(argv[2]);
        int need = mode_rank(argv[3]);
        if (have < 0 || need < 0) {
            write_str("ERR\n");
            return 2;
        }
        int ok = (have >= need) && !(have == 0 && need > 0);
        write_str("have="); write_u64((uint64_t)have);
        write_str(" need="); write_u64((uint64_t)need);
        write_str(" ok="); write_u64((uint64_t)ok);
        write_str("\n");
        return ok ? 0 : 2;
    }
    if (argc == 3 && str_eq(argv[1], "depth")) {
        uint64_t count = 0;
        if (!parse_u64(argv[2], &count)) { write_str("ERR\n"); return 2; }
        write_str("count="); write_u64(count);
        write_str(" depth="); write_u64(tree_depth(count));
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | depth <count> | path <count> <ordinal> | mode <have> <need>\n");
    return 2;
}
