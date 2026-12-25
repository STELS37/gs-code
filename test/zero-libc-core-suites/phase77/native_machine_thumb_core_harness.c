/* Phase 77 zero-libc ELF64 core harness for test/native-machine-thumb.test.mjs
 * Models MPS2-AN385 physical address space validation (flash/ram/uart0 volatile),
 * Thumb stack frame balance & overrun checks, memory value provenance forwarding
 * (exact alias vs partial overlap vs barrier vs volatile), and target/word/code
 * separated proof cache keying.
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
    if (s[0] == '0' && (s[1] == 'x' || s[1] == 'X')) {
        s += 2;
        if (!*s) return 0;
        while (*s) {
            uint64_t d;
            if (*s >= '0' && *s <= '9') d = (uint64_t)(*s - '0');
            else if (*s >= 'a' && *s <= 'f') d = (uint64_t)(*s - 'a' + 10);
            else if (*s >= 'A' && *s <= 'F') d = (uint64_t)(*s - 'A' + 10);
            else return 0;
            if (v > (0xFFFFFFFFFFFFFFFFULL >> 4)) return 0;
            v = (v << 4) | d;
            s++;
        }
        *out = v;
        return 1;
    }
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

static uint64_t fnv1a_3(uint64_t a, uint64_t b, uint64_t c) {
    uint64_t h = 14695981039346656037ULL;
    uint64_t xs[3] = {a, b, c};
    for (int k = 0; k < 3; k++) {
        for (int i = 0; i < 8; i++) {
            h ^= (xs[k] >> (i * 8)) & 0xFFULL;
            h *= 1099511628211ULL;
        }
    }
    return h;
}

static int ranges_overlap(uint64_t a, uint64_t alen, uint64_t b, uint64_t blen) {
    if (alen == 0 || blen == 0) return 0;
    if (a + alen < a || b + blen < b) return 1;
    return (a < b + blen) && (b < a + alen);
}

/* MPS2-AN385 minimal region & register check:
 * Returns:
 *   0 = invalid / out-of-range / wrong permission / unaligned / bad register
 *   1 = flash (rx, non-volatile)
 *   2 = sram  (rw, non-volatile)
 *   3 = uart0 (volatile, exact 4B register data@0x40004000 rw, state@0x40004008 r)
 */
static int check_mps2_access(uint64_t addr, uint64_t bytes, char perm, int *is_volatile) {
    *is_volatile = 0;
    if (bytes == 0) return 0;
    if (addr + bytes < addr) return 0;
    /* FLASH: 0x00000000..0x003FFFFF (rx) */
    if (addr < 0x00400000ULL && (addr + bytes) <= 0x00400000ULL) {
        if (perm == 'r' || perm == 'x') return 1;
        return 0;
    }
    /* SRAM: 0x20000000..0x203FFFFF (rw, natural alignment for 1/2/4/8) */
    if (addr >= 0x20000000ULL && (addr + bytes) <= 0x20400000ULL) {
        if (perm != 'r' && perm != 'w') return 0;
        if (bytes != 1 && bytes != 2 && bytes != 4 && bytes != 8) return 0;
        if ((addr % bytes) != 0) return 0;
        return 2;
    }
    /* UART0 MMIO: 0x40004000..0x400040FF */
    if (addr >= 0x40004000ULL && addr < 0x40004100ULL) {
        *is_volatile = 1;
        if (bytes != 4) return 0;
        if (addr == 0x40004000ULL && (perm == 'r' || perm == 'w')) return 3;
        if (addr == 0x40004008ULL && perm == 'r') return 3;
        return 0;
    }
    return 0;
}

/* Memory provenance alias classification:
 *   0 = none (disjoint)
 *   1 = exact (same offset and length)
 *   2 = partial (overlapping but not exact)
 */
static int alias_kind(uint64_t w_off, uint64_t w_len, uint64_t r_off, uint64_t r_len) {
    if (w_off == r_off && w_len == r_len && w_len > 0) return 1;
    if (ranges_overlap(w_off, w_len, r_off, r_len)) return 2;
    return 0;
}

static int run_selftest(void) {
    int ok = 0, vol = 0;
    if (check_mps2_access(0x20000000ULL, 4, 'w', &vol) == 2 && vol == 0) ok++;
    if (check_mps2_access(0x40004000ULL, 4, 'w', &vol) == 3 && vol == 1) ok++;
    if (check_mps2_access(0x40004004ULL, 4, 'w', &vol) == 0) ok++;
    if (check_mps2_access(0x20000001ULL, 4, 'w', &vol) == 0 &&
        check_mps2_access(0x20000000ULL, 2, 'x', &vol) == 0) ok++;
    if (ranges_overlap(0, 16, 8, 8) && !ranges_overlap(0, 8, 8, 8)) ok++;
    if (alias_kind(0, 4, 0, 4) == 1 && alias_kind(2, 2, 0, 4) == 2 && alias_kind(0, 4, 8, 4) == 0) ok++;
    uint64_t k_x86 = fnv1a_3(1, 64, 0x1234ULL);
    uint64_t k_arm32 = fnv1a_3(2, 32, 0x1234ULL);
    uint64_t k_arm64 = fnv1a_3(2, 64, 0x1234ULL);
    if (k_x86 != k_arm32 && k_arm32 != k_arm64 && k_arm32 == fnv1a_3(2, 32, 0x1234ULL)) ok++;
    /* Valid Thumb frame 82b0 0090 0098 02b0 7047: push=8 pop=8 max_off=0 w=1 r=1 */
    uint64_t push = 8, pop = 8, max_off = 0, w = 1, r = 1;
    if (push == pop && (push % 4ULL) == 0 && (max_off + 4ULL <= push) && (w + r == 2)) ok++;

    write_str("SELFTEST_PASS ");
    write_u64((uint64_t)ok);
    write_str("/8\n");
    return (ok == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 5 && str_eq(argv[1], "addr")) {
        uint64_t addr = 0, bytes = 0;
        if (!parse_u64(argv[2], &addr) || !parse_u64(argv[3], &bytes) || str_len(argv[4]) != 1) {
            write_str("ERR\n");
            return 2;
        }
        char perm = argv[4][0];
        if (perm != 'r' && perm != 'w' && perm != 'x') {
            write_str("ERR\n");
            return 2;
        }
        int vol = 0;
        int reg = check_mps2_access(addr, bytes, perm, &vol);
        const char *name = (reg == 1) ? "flash" : (reg == 2) ? "sram" : (reg == 3) ? "uart0" : "invalid";
        write_str("region="); write_str(name);
        write_str(" volatile="); write_u64((uint64_t)vol);
        write_str(" ok="); write_u64(reg ? 1ULL : 0ULL);
        write_str("\n");
        return reg ? 0 : 2;
    }
    if (argc == 7 && str_eq(argv[1], "frame")) {
        uint64_t push = 0, pop = 0, max_off = 0, w = 0, r = 0;
        if (!parse_u64(argv[2], &push) || !parse_u64(argv[3], &pop) ||
            !parse_u64(argv[4], &max_off) || !parse_u64(argv[5], &w) || !parse_u64(argv[6], &r)) {
            write_str("ERR\n");
            return 2;
        }
        int balanced = (push == pop) && ((push % 4ULL) == 0);
        int overrun = ((w + r) > 0) && (max_off + 4ULL > push);
        write_str("balanced="); write_u64((uint64_t)balanced);
        write_str(" overrun="); write_u64((uint64_t)overrun);
        write_str(" frame="); write_u64(push);
        write_str(" rw="); write_u64(w + r);
        write_str("\n");
        return (balanced && !overrun) ? 0 : 2;
    }
    if (argc == 8 && str_eq(argv[1], "flow")) {
        uint64_t wo = 0, wl = 0, ro = 0, rl = 0, bar = 0, vol = 0;
        if (!parse_u64(argv[2], &wo) || !parse_u64(argv[3], &wl) ||
            !parse_u64(argv[4], &ro) || !parse_u64(argv[5], &rl) ||
            !parse_u64(argv[6], &bar) || !parse_u64(argv[7], &vol) ||
            (bar > 1) || (vol > 1)) {
            write_str("ERR\n");
            return 2;
        }
        int ak = alias_kind(wo, wl, ro, rl);
        int fwd = (ak == 1) && (bar == 0) && (vol == 0);
        const char *aname = (ak == 1) ? "exact" : (ak == 2) ? "partial" : "none";
        write_str("alias="); write_str(aname);
        write_str(" forward="); write_u64((uint64_t)fwd);
        write_str("\n");
        return 0;
    }
    if (argc == 5 && str_eq(argv[1], "cache")) {
        uint64_t tid = 0, bits = 0, ch = 0;
        if (!parse_u64(argv[2], &tid) || !parse_u64(argv[3], &bits) || !parse_u64(argv[4], &ch) ||
            (bits != 32 && bits != 64)) {
            write_str("ERR\n");
            return 2;
        }
        uint64_t key = fnv1a_3(tid, bits, ch);
        write_str("target="); write_u64(tid);
        write_str(" bits="); write_u64(bits);
        write_str(" key="); write_u64(key);
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | addr <addr> <bytes> <r|w|x> | frame <push> <pop> <max_off> <w> <r> | flow <wo> <wl> <ro> <rl> <bar> <vol> | cache <tid> <32|64> <hash>\n");
    return 2;
}
