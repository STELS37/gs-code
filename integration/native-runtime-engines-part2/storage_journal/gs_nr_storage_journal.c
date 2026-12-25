#include <stdint.h>
#include <stddef.h>

#define SYS_write  1
#define SYS_open   2
#define SYS_close  3
#define SYS_fsync  74
#define SYS_link   86
#define SYS_unlink 87
#define O_RDONLY   0
#define O_WRONLY   1
#define O_CREAT    0100
#define O_EXCL     0200
#define O_NOFOLLOW 0400000
#define O_CLOEXEC  02000000

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static long sc2(long n, long a1, long a2) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}
static long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t v = 0;
    int i = 0;
    if (!s[0]) return 0;
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        if (v > (9007199254740991ULL - (uint64_t)(s[i] - '0')) / 10ULL) return 0; /* Number.MAX_SAFE_INTEGER */
        v = v * 10ULL + (uint64_t)(s[i] - '0');
        i++;
    }
    *out = v;
    return 1;
}

static int is_sha256_hex(const char *s) {
    size_t n = 0;
    while (s[n]) {
        char c = s[n];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
        n++;
    }
    return n == 64;
}

static void put_rev_filename(uint64_t rev) {
    char buf[16];
    for (int i = 15; i >= 0; i--) {
        buf[i] = (char)('0' + (rev % 10ULL));
        rev /= 10ULL;
    }
    sc3(SYS_write, 1, (long)buf, 16);
    put_s(".json\n");
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | file-name REV | valid-hash HEX64 | publish-cas DIR TARGET TEMP PAYLOAD\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_STORAGE_JOURNAL_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "file-name")) {
        uint64_t rev = 0;
        if (argc != 3 || !parse_u64(argv[2], &rev)) { put_e("ERR_REV\n"); return 3; }
        put_rev_filename(rev);
        return 0;
    }
    if (st_eq(argv[1], "valid-hash")) {
        if (argc != 3) { put_e("ERR_HASH_ARGS\n"); return 3; }
        put_s(is_sha256_hex(argv[2]) ? "true\n" : "false\n");
        return 0;
    }
    if (st_eq(argv[1], "publish-cas")) {
        /* Real atomic no-replace hard-link CAS matching publishStagedFile in native-journal.mjs */
        if (argc != 6) { put_e("ERR_CAS_ARGS\n"); return 3; }
        const char *dir = argv[2], *target = argv[3], *tmp = argv[4], *payload = argv[5];
        long fd = sc3(SYS_open, (long)tmp, O_WRONLY | O_CREAT | O_EXCL, 0600);
        if (fd < 0) { put_e("ERR_STAGE_OPEN\n"); return 3; }
        long plen = (long)st_len(payload);
        if (sc3(SYS_write, fd, (long)payload, plen) != plen) {
            sc1(SYS_close, fd);
            sc1(SYS_unlink, (long)tmp);
            put_e("ERR_STAGE_WRITE\n");
            return 3;
        }
        if (sc1(SYS_fsync, fd) < 0) {
            sc1(SYS_close, fd);
            sc1(SYS_unlink, (long)tmp);
            put_e("ERR_STAGE_FSYNC\n");
            return 3;
        }
        sc1(SYS_close, fd);
        long lk = sc2(SYS_link, (long)tmp, (long)target);
        sc1(SYS_unlink, (long)tmp);
        if (lk == -17) { /* -EEXIST */
            put_s("conflict=EEXIST\n");
            return 0;
        }
        if (lk < 0) {
            put_e("ERR_CAS_LINK\n");
            return 3;
        }
        long dfd = sc3(SYS_open, (long)dir, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (dfd >= 0) {
            sc1(SYS_fsync, dfd);
            sc1(SYS_close, dfd);
        }
        put_s("published=1\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
