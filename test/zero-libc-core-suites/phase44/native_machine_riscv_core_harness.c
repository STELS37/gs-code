/* Phase 44 zero-libc ELF64 core harness for test/native-machine-riscv.test.mjs
 * Models RV32IM ABI checks, instruction encoders (ADDI/LUI/LI/SW/LW/JAL/BEQ),
 * static private-stack frame verifier with fail-closed rejections, and
 * closed-form state recurrence projections.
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

static void write_hex32(uint32_t v) {
    static const char hx[] = "0123456789abcdef";
    char buf[10];
    buf[0] = '0';
    buf[1] = 'x';
    for (int i = 0; i < 8; i++) {
        buf[2 + i] = hx[(v >> ((7 - i) * 4)) & 0xfu];
    }
    (void)gs_sys_write(1, buf, 10);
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

static uint32_t rv_addi(uint32_t rd, uint32_t rs1, int32_t imm12) {
    return ((((uint32_t)imm12) & 0xfffu) << 20) |
           ((rs1 & 0x1fu) << 15) |
           ((rd & 0x1fu) << 7) |
           0x13u;
}

static uint32_t rv_lui(uint32_t rd, uint32_t imm20) {
    return ((imm20 & 0xfffffu) << 12) |
           ((rd & 0x1fu) << 7) |
           0x37u;
}

static uint32_t rv_sw(uint32_t rs2, uint32_t rs1, int32_t off) {
    uint32_t imm = ((uint32_t)off) & 0xfffu;
    return (((imm >> 5) & 0x7fu) << 25) |
           ((rs2 & 0x1fu) << 20) |
           ((rs1 & 0x1fu) << 15) |
           (2u << 12) |
           ((imm & 0x1fu) << 7) |
           0x23u;
}

static uint32_t rv_lw(uint32_t rd, uint32_t rs1, int32_t off) {
    uint32_t imm = ((uint32_t)off) & 0xfffu;
    return (imm << 20) |
           ((rs1 & 0x1fu) << 15) |
           (2u << 12) |
           ((rd & 0x1fu) << 7) |
           0x03u;
}

static int rv_jal(uint32_t link, int64_t delta, uint32_t *out) {
    if (delta < -1048576LL || delta >= 1048576LL) return 0;
    if ((delta & 1LL) != 0) return 0;
    uint32_t v = ((uint32_t)delta) & 0x1fffffu;
    *out = (((v >> 20) & 1u) << 31) |
           (((v >> 1) & 0x3ffu) << 21) |
           (((v >> 11) & 1u) << 20) |
           (((v >> 12) & 0xffu) << 12) |
           ((link & 0x1fu) << 7) |
           0x6fu;
    return 1;
}

static int32_t floor_div_4096(int64_t x) {
    if (x >= 0) return (int32_t)(x / 4096LL);
    return (int32_t)((x - 4095LL) / 4096LL);
}

static int is_nonvolatile(uint32_t rd) {
    return rd == 8u || rd == 9u || (rd >= 18u && rd <= 27u);
}

static int32_t sext12(uint32_t u) {
    u &= 0xfffu;
    if (u & 0x800u) return (int32_t)(u | 0xfffff000u);
    return (int32_t)u;
}

/* Error codes returned by verify_frame:
 *  0: OK (out_stack_bytes = max private frame depth in bytes)
 *  1: ERR_NO_RET
 *  2: ERR_TRAILING_BYTES
 *  3: ERR_UNBALANCED_SP
 *  4: ERR_BAD_ALIGN
 *  5: ERR_OUTSIDE_FRAME
 *  6: ERR_UNINIT_SLOT
 *  7: ERR_OUTSIDE_PRIVATE_STACK
 *  8: ERR_CLOBBER_NONVOL
 *  9: ERR_WRONG_RETVAL
 */
static int verify_frame(const uint32_t *words, int n, int *out_stack_bytes) {
    int sp_delta = 0;
    int max_frame = 0;
    uint32_t init_mask = 0;
    int saw_ret = 0;
    int a0_saved_slot = -1;
    int a0_clobbered = 0;

    if (n <= 0) return 1;

    for (int i = 0; i < n; i++) {
        uint32_t w = words[i];
        if (saw_ret) return 2;

        if (w == 0x00008067u) {
            if (sp_delta != 0) return 3;
            if (a0_clobbered) return 9;
            saw_ret = 1;
            continue;
        }

        uint32_t op = w & 0x7fu;
        uint32_t rd = (w >> 7) & 0x1fu;
        uint32_t funct3 = (w >> 12) & 0x7u;
        uint32_t rs1 = (w >> 15) & 0x1fu;
        uint32_t rs2 = (w >> 20) & 0x1fu;

        if (op == 0x13u && funct3 == 0u) { /* ADDI */
            int32_t imm = sext12(w >> 20);
            if (rd == 2u && rs1 == 2u) {
                if ((imm % 16) != 0) return 4;
                sp_delta += imm;
                if (sp_delta > 0) return 3;
                if (-sp_delta > max_frame) max_frame = -sp_delta;
            } else {
                if (is_nonvolatile(rd)) return 8;
                if (rd == 10u) a0_clobbered = 1;
            }
            continue;
        }

        if (op == 0x23u && funct3 == 2u) { /* SW */
            uint32_t imm_u = ((w >> 25) << 5) | ((w >> 7) & 0x1fu);
            int32_t off = sext12(imm_u);
            if (rs1 != 2u) return 7;
            if (off < 0 || off >= -sp_delta || (off & 3) != 0) return 5;
            int slot = off / 4;
            if (slot < 32) init_mask |= (1u << slot);
            if (rs2 == 10u && !a0_clobbered) a0_saved_slot = slot;
            continue;
        }

        if (op == 0x03u && funct3 == 2u) { /* LW */
            int32_t off = sext12(w >> 20);
            if (rs1 != 2u) return 7;
            if (off < 0 || off >= -sp_delta || (off & 3) != 0) return 5;
            int slot = off / 4;
            if (slot >= 32 || ((init_mask >> slot) & 1u) == 0u) return 6;
            if (is_nonvolatile(rd)) return 8;
            if (rd == 10u) {
                if (slot == a0_saved_slot) a0_clobbered = 0;
                else a0_clobbered = 1;
            }
            continue;
        }

        return 7;
    }

    if (!saw_ret) return 1;
    *out_stack_bytes = max_frame;
    return 0;
}

static uint64_t state_proj(int kind, uint64_t n) {
    switch (kind) {
        case 0: /* position = 3*n*(n-1)/2 */
            return (n == 0) ? 0ULL : (3ULL * n * (n - 1ULL)) / 2ULL;
        case 1: /* velocity = 3*n */
            return 3ULL * n;
        case 2: /* integral_position = n*(n-1) */
            return (n == 0) ? 0ULL : n * (n - 1ULL);
        case 3: /* clock_position = n*(n-1)*(n-2)/6 */
            if (n < 3) return 0ULL;
            {
                uint64_t a = n, b = n - 1ULL, c = n - 2ULL;
                if ((a % 2ULL) == 0) a /= 2ULL;
                else if ((b % 2ULL) == 0) b /= 2ULL;
                else c /= 2ULL;
                if ((a % 3ULL) == 0) a /= 3ULL;
                else if ((b % 3ULL) == 0) b /= 3ULL;
                else c /= 3ULL;
                return a * b * c;
            }
        case 4: /* accumulated = s2 = n*(n-1)*(2*n-1)/6 */
            if (n < 2) return 0ULL;
            {
                uint64_t a = n, b = n - 1ULL, c = 2ULL * n - 1ULL;
                if ((a % 2ULL) == 0) a /= 2ULL;
                else b /= 2ULL;
                if ((a % 3ULL) == 0) a /= 3ULL;
                else if ((b % 3ULL) == 0) b /= 3ULL;
                else c /= 3ULL;
                return a * b * c;
            }
        case 5: /* accumulated6 = 6*s2 */
            return (n < 2) ? 0ULL : 6ULL * state_proj(4, n);
        case 6: /* mixed_result = 2*s2 */
            return (n < 2) ? 0ULL : 2ULL * state_proj(4, n);
        default:
            return 0ULL;
    }
}

static int run_selftest(void) {
    int pass = 0;

    /* 1. SW / LW canonical encodings from native-machine-riscv.test.mjs */
    if (rv_sw(6, 5, 0) == 0x0062a023u && rv_lw(6, 5, 0) == 0x0002a303u) pass++;

    /* 2. Valid minimal frame */
    {
        const uint32_t ok_frame[] = {
            0xff010113u, /* addi sp, sp, -16 */
            0x00a12023u, /* sw a0, 0(sp) */
            0x00012503u, /* lw a0, 0(sp) */
            0x01010113u, /* addi sp, sp, 16 */
            0x00008067u  /* ret */
        };
        int sb = 0;
        if (verify_frame(ok_frame, 5, &sb) == 0 && sb == 16) pass++;
    }

    /* 3. Uninitialized slot rejected */
    {
        const uint32_t bad[] = {
            0xff010113u, 0x00a12023u, 0x00412503u, 0x01010113u, 0x00008067u
        };
        int sb = 0;
        if (verify_frame(bad, 5, &sb) == 6) pass++;
    }

    /* 4. Outside frame rejected */
    {
        const uint32_t bad[] = {
            0xff010113u, 0x00a12023u, 0x01012503u, 0x01010113u, 0x00008067u
        };
        int sb = 0;
        if (verify_frame(bad, 5, &sb) == 5) pass++;
    }

    /* 5. Unbalanced sp rejected */
    {
        const uint32_t bad[] = {
            0xff010113u, 0x00a12023u, 0x00012503u, 0x00008067u
        };
        int sb = 0;
        if (verify_frame(bad, 4, &sb) == 3) pass++;
    }

    /* 6. Clobbered nonvolatile s0 (x8) rejected */
    {
        const uint32_t bad[] = {
            0xff010113u, 0x00a12023u, 0x00000413u, 0x00012503u, 0x01010113u, 0x00008067u
        };
        int sb = 0;
        if (verify_frame(bad, 6, &sb) == 8) pass++;
    }

    /* 7. Trailing bytes after ret rejected */
    {
        const uint32_t bad[] = { 0x00008067u, 0x00008067u };
        int sb = 0;
        if (verify_frame(bad, 2, &sb) == 2) pass++;
    }

    /* 8. JAL encoding + state projection exactness */
    {
        uint32_t j = 0;
        if (rv_jal(1, 8, &j) && j == 0x008000efu && !rv_jal(1, 1048576, &j) &&
            state_proj(0, 10) == 135ULL && state_proj(3, 5) == 10ULL && state_proj(4, 5) == 30ULL) {
            pass++;
        }
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_machine_riscv=8/8\n");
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

    if (str_eq(cmd, "abi-check") && argc == 6) {
        int64_t tid, nargs, rreg, salign;
        if (!parse_i64(argv[2], &tid) || !parse_i64(argv[3], &nargs) ||
            !parse_i64(argv[4], &rreg) || !parse_i64(argv[5], &salign)) {
            write_str("ERR_PARSE\n");
            return 1;
        }
        if (tid == 1 && nargs == 8 && rreg == 10 && salign == 16) {
            write_str("OK\n");
            return 0;
        }
        write_str("ERR_ABI\n");
        return 1;
    }

    if (str_eq(cmd, "enc-addi") && argc == 5) {
        int64_t rd, rs1, imm;
        if (!parse_i64(argv[2], &rd) || !parse_i64(argv[3], &rs1) || !parse_i64(argv[4], &imm)) {
            return 1;
        }
        write_hex32(rv_addi((uint32_t)rd, (uint32_t)rs1, (int32_t)imm));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "enc-lui") && argc == 4) {
        int64_t rd, imm;
        if (!parse_i64(argv[2], &rd) || !parse_i64(argv[3], &imm)) return 1;
        write_hex32(rv_lui((uint32_t)rd, (uint32_t)imm));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "enc-li") && argc == 4) {
        int64_t rd, val;
        if (!parse_i64(argv[2], &rd) || !parse_i64(argv[3], &val)) return 1;
        int32_t v = (int32_t)(uint32_t)val;
        int32_t hi = floor_div_4096((int64_t)v + 2048LL);
        int32_t lo = v - hi * 4096;
        write_i64(hi);
        write_str(" ");
        write_i64(lo);
        write_str(" ");
        if (hi == 0) {
            write_hex32(rv_addi((uint32_t)rd, 0u, lo));
        } else {
            write_hex32(rv_lui((uint32_t)rd, (uint32_t)hi));
            if (lo != 0) {
                write_str(" ");
                write_hex32(rv_addi((uint32_t)rd, (uint32_t)rd, lo));
            }
        }
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "enc-sw") && argc == 5) {
        int64_t rs2, rs1, off;
        if (!parse_i64(argv[2], &rs2) || !parse_i64(argv[3], &rs1) || !parse_i64(argv[4], &off)) return 1;
        write_hex32(rv_sw((uint32_t)rs2, (uint32_t)rs1, (int32_t)off));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "enc-lw") && argc == 5) {
        int64_t rd, rs1, off;
        if (!parse_i64(argv[2], &rd) || !parse_i64(argv[3], &rs1) || !parse_i64(argv[4], &off)) return 1;
        write_hex32(rv_lw((uint32_t)rd, (uint32_t)rs1, (int32_t)off));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "enc-jal") && argc == 4) {
        int64_t link, delta;
        uint32_t out = 0;
        if (!parse_i64(argv[2], &link) || !parse_i64(argv[3], &delta)) return 1;
        if (!rv_jal((uint32_t)link, delta, &out)) {
            write_str("ERR_JAL_RANGE\n");
            return 1;
        }
        write_hex32(out);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "verify-frame") && argc >= 3) {
        int64_t n64 = 0;
        if (!parse_i64(argv[2], &n64) || n64 < 0 || n64 > 64 || argc != 3 + (int)n64) {
            write_str("ERR_ARGS\n");
            return 1;
        }
        uint32_t words[64];
        for (int i = 0; i < (int)n64; i++) {
            int64_t w64 = 0;
            if (!parse_i64(argv[3 + i], &w64)) return 1;
            words[i] = (uint32_t)w64;
        }
        int stack_bytes = 0;
        int rc = verify_frame(words, (int)n64, &stack_bytes);
        if (rc == 0) {
            write_str("OK ");
            write_u64((uint64_t)stack_bytes);
            write_str("\n");
            return 0;
        }
        write_str("ERR ");
        write_u64((uint64_t)rc);
        write_str("\n");
        return 1;
    }

    if (str_eq(cmd, "state-proj") && argc == 4) {
        int64_t kind = 0, n = 0;
        if (!parse_i64(argv[2], &kind) || !parse_i64(argv[3], &n) || kind < 0 || kind > 6 || n < 0) {
            return 1;
        }
        write_u64(state_proj((int)kind, (uint64_t)n));
        write_str("\n");
        return 0;
    }

    write_str("UNKNOWN_CMD\n");
    return 2;
}
