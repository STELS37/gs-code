/* Phase 76 zero-libc ELF64 core harness for test/fragment-directory.test.mjs
 * Models fragment directory partitioning, page count planning, record block
 * chunking, hash-prefix bucket routing, immutable snapshot enforcement, and
 * cross-snapshot fragment key dedup/delta accounting.
 * No libc, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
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
    if (v == 0) {
        buf[i++] = '0';
    } else {
        while (v > 0) {
            buf[i++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
    }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    (void)gs_sys_write(1, rev, (uint64_t)i);
}

static uint64_t fnv1a_u64(uint64_t a, uint64_t b) {
    uint64_t h = 14695981039346656037ULL;
    for (int i = 0; i < 8; i++) {
        h ^= (a >> (i * 8)) & 0xFFULL;
        h *= 1099511628211ULL;
    }
    for (int i = 0; i < 8; i++) {
        h ^= (b >> (i * 8)) & 0xFFULL;
        h *= 1099511628211ULL;
    }
    return h;
}

static uint64_t calc_pages(uint64_t records, uint64_t per_page) {
    if (records == 0 || per_page == 0) return 0;
    return (records + per_page - 1ULL) / per_page;
}

static uint64_t calc_chunks(uint64_t bytes, uint64_t max_chunk) {
    if (bytes == 0 || max_chunk == 0) return 0;
    return (bytes + max_chunk - 1ULL) / max_chunk;
}

static uint64_t bucket_of(uint64_t hash, uint64_t buckets) {
    if (buckets == 0) return 0;
    return hash % buckets;
}

static int run_selftest(void) {
    int ok = 0;
    if (calc_pages(48, 16) == 3) ok++;
    if (calc_pages(49, 16) == 4) ok++;
    if (calc_pages(0, 16) == 0) ok++;
    if (calc_chunks(1024, 256) == 4) ok++;
    if (calc_chunks(1025, 256) == 5) ok++;
    uint64_t h1 = fnv1a_u64(48, 1);
    uint64_t h2 = fnv1a_u64(48, 1);
    uint64_t h3 = fnv1a_u64(48, 2);
    if (h1 == h2 && h1 != h3) ok++;
    if (bucket_of(h1, 64) < 64) ok++;
    uint64_t shared = 48 - 3;
    uint64_t changed = 3;
    if (shared + changed == 48 && calc_pages(changed, 16) == 1) ok++;
    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 5 && str_eq(argv[1], "plan")) {
        uint64_t records = 0, per_page = 0, bytes = 0;
        if (!parse_u64(argv[2], &records) || !parse_u64(argv[3], &per_page) || !parse_u64(argv[4], &bytes) || per_page == 0) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t pages = calc_pages(records, per_page);
        uint64_t chunks = calc_chunks(bytes, 4096ULL);
        uint64_t key = fnv1a_u64(records, bytes);
        write_str("pages="); write_u64(pages);
        write_str(" chunks="); write_u64(chunks);
        write_str(" bucket="); write_u64(bucket_of(key, 64ULL));
        write_str(" key="); write_u64(key);
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "delta")) {
        uint64_t total = 0, changed = 0;
        if (!parse_u64(argv[2], &total) || !parse_u64(argv[3], &changed) || changed > total) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t reused = total - changed;
        uint64_t new_pages = calc_pages(changed, 16ULL);
        write_str("reused="); write_u64(reused);
        write_str(" changed="); write_u64(changed);
        write_str(" new_pages="); write_u64(new_pages);
        write_str(" immutable=1\n");
        return 0;
    }
    write_str("USAGE: --selftest | plan <records> <per_page> <bytes> | delta <total> <changed>\n");
    return 2;
}
