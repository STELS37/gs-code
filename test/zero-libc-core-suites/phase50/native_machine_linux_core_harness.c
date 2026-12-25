/* Phase 50 zero-libc ELF64 core harness for test/native-machine-linux.test.mjs
 * Models Linux x86-64 standalone ELF verifier (magic, entry, W^X segment,
 * non-exec stack, isolation policy), signed ABI admission & exit codes
 * (0=OK, 2=short input, 3=contract failure), and seccomp syscall allowlist
 * (rejecting getpid, read(1), write(2), and x32 bit).
 * No libc, no __uint128_t division, deterministic static link.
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
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    if (s[0] == '0' && (s[1] == 'x' || s[1] == 'X')) {
        s += 2;
        if (!*s) return 0;
        uint64_t u = 0;
        while (*s) {
            char c = *s++;
            uint64_t d;
            if (c >= '0' && c <= '9') d = (uint64_t)(c - '0');
            else if (c >= 'a' && c <= 'f') d = (uint64_t)(c - 'a' + 10);
            else if (c >= 'A' && c <= 'F') d = (uint64_t)(c - 'A' + 10);
            else return 0;
            u = (u << 4) | d;
        }
        *out = neg ? -(int64_t)u : (int64_t)u;
        return 1;
    }
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

/* ELF header & security verifier:
 * 0: OK
 * 1: ERR_MAGIC
 * 2: ERR_ENTRY
 * 3: ERR_WX_SEG
 * 4: ERR_EXEC_STACK
 * 5: ERR_ISOLATION
 */
static int verify_elf_meta(uint32_t magic, uint64_t entry, uint64_t exp_entry,
                           uint32_t text_flags, uint32_t stack_flags,
                           int req_iso, int has_iso, int nnp) {
    if (magic != 0x464c457fu) return 1;
    if (entry == 0ULL || entry != exp_entry) return 2;
    if ((text_flags & 2u) != 0u) return 3; /* writable + executable */
    if ((stack_flags & 1u) != 0u) return 4; /* executable stack */
    if (req_iso && (!has_iso || !nnp)) return 5;
    return 0;
}

/* Seccomp allowlist model matching test/native-machine-linux.test.mjs:
 * Allows only read(0, ...) when has_input!=0, write(1, ...), exit(60).
 * Rejects x32 syscalls (nr >= 0x40000000), getpid(39), read(1), write(2).
 */
static int seccomp_allow(uint64_t nr, int64_t arg0, int has_input) {
    if (nr >= 0x40000000ULL) return 0;
    if (nr == 0ULL) return (has_input && arg0 == 0) ? 1 : 0;
    if (nr == 1ULL) return (arg0 == 1) ? 1 : 0;
    if (nr == 60ULL) return 1;
    return 0;
}

/* Non-box contract admission: x, y in [-100, 100], x < y -> x - y.
 * Returns 0 on OK, 2 on short input, 3 on contract failure.
 */
static int eval_nonbox(int byte_len, int64_t x, int64_t y, int64_t *out) {
    if (byte_len < 16) return 2;
    if (x < -100 || x > 100 || y < -100 || y > 100 || !(x < y)) return 3;
    *out = x - y;
    return 0;
}

static int run_selftest(void) {
    int pass = 0;

    /* 1. Valid ELF metadata passes */
    if (verify_elf_meta(0x464c457fu, 0x401000ULL, 0x401000ULL, 5u, 6u, 1, 1, 1) == 0) pass++;
    /* 2. Bad magic rejected */
    if (verify_elf_meta(0x464c457eu, 0x401000ULL, 0x401000ULL, 5u, 6u, 0, 0, 0) == 1) pass++;
    /* 3. Altered entry rejected */
    if (verify_elf_meta(0x464c457fu, 0x401001ULL, 0x401000ULL, 5u, 6u, 0, 0, 0) == 2) pass++;
    /* 4. W+X segment rejected */
    if (verify_elf_meta(0x464c457fu, 0x401000ULL, 0x401000ULL, 7u, 6u, 0, 0, 0) == 3) pass++;
    /* 5. Executable stack rejected */
    if (verify_elf_meta(0x464c457fu, 0x401000ULL, 0x401000ULL, 5u, 7u, 0, 0, 0) == 4) pass++;
    /* 6. Missing isolation boundary rejected */
    if (verify_elf_meta(0x464c457fu, 0x401000ULL, 0x401000ULL, 5u, 6u, 1, 0, 0) == 5) pass++;

    /* 7. Seccomp allowlist permits read(0)/write(1)/exit(60) & blocks getpid/read(1)/write(2)/x32 */
    if (seccomp_allow(0, 0, 1) && !seccomp_allow(0, 0, 0) &&
        !seccomp_allow(0, 1, 1) && seccomp_allow(1, 1, 0) &&
        !seccomp_allow(1, 2, 1) && seccomp_allow(60, 0, 0) &&
        !seccomp_allow(39, 0, 1) && !seccomp_allow(0x40000000ULL, 0, 1)) {
        pass++;
    }

    /* 8. Non-box admission: OK (0), short (2), contract fail (3) */
    {
        int64_t r = 0;
        if (eval_nonbox(16, -100, 100, &r) == 0 && r == -200 &&
            eval_nonbox(15, 1, 2, &r) == 2 &&
            eval_nonbox(16, 4, 3, &r) == 3 &&
            eval_nonbox(16, 100, 100, &r) == 3) {
            pass++;
        }
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_machine_linux=8/8\n");
        return 0;
    }
    write_str("SELFTEST_FAIL ");
    write_u64((uint64_t)pass);
    write_str("/8\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("USAGE\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "verify-elf") && argc == 10) {
        int64_t magic, entry, exp_e, tf, sf, ri, hi, nnp;
        if (!parse_i64(argv[2], &magic) || !parse_i64(argv[3], &entry) ||
            !parse_i64(argv[4], &exp_e) || !parse_i64(argv[5], &tf) ||
            !parse_i64(argv[6], &sf) || !parse_i64(argv[7], &ri) ||
            !parse_i64(argv[8], &hi) || !parse_i64(argv[9], &nnp)) {
            return 1;
        }
        int rc = verify_elf_meta((uint32_t)magic, (uint64_t)entry, (uint64_t)exp_e,
                                 (uint32_t)tf, (uint32_t)sf, (int)ri, (int)hi, (int)nnp);
        if (rc == 0) {
            write_str("OK\n");
            return 0;
        }
        write_str("ERR ");
        write_u64((uint64_t)rc);
        write_str("\n");
        return 1;
    }

    if (str_eq(cmd, "seccomp") && argc == 5) {
        int64_t nr, arg0, has_in;
        if (!parse_i64(argv[2], &nr) || !parse_i64(argv[3], &arg0) || !parse_i64(argv[4], &has_in)) {
            return 1;
        }
        if (seccomp_allow((uint64_t)nr, arg0, (int)has_in)) {
            write_str("ALLOW\n");
            return 0;
        }
        write_str("KILL\n");
        return 1;
    }

    if (str_eq(cmd, "nonbox") && argc == 5) {
        int64_t bl, x, y, out = 0;
        if (!parse_i64(argv[2], &bl) || !parse_i64(argv[3], &x) || !parse_i64(argv[4], &y)) {
            return 1;
        }
        int rc = eval_nonbox((int)bl, x, y, &out);
        if (rc == 0) {
            write_i64(out);
            write_str("\n");
            return 0;
        }
        return rc;
    }

    if (str_eq(cmd, "weighted") && argc >= 4) {
        int64_t bl = 0, n = 0;
        if (!parse_i64(argv[2], &bl) || !parse_i64(argv[3], &n) ||
            n < 0 || n > 6 || argc != 4 + (int)n) {
            return 1;
        }
        if (bl < n * 8) return 2;
        if (n == 0) {
            write_str("42\n");
            return 0;
        }
        int64_t sum = 0;
        for (int i = 0; i < (int)n; i++) {
            int64_t x = 0;
            if (!parse_i64(argv[4 + i], &x)) return 1;
            if (x < -100 || x > 100) return 3;
            sum += x * (int64_t)(i + 1);
        }
        write_i64(sum);
        write_str("\n");
        return 0;
    }

    write_str("UNKNOWN_CMD\n");
    return 2;
}
