/* Standalone zero-libc ELF64 GreenChat Batch 4 validator bundle.
 * Contracts:
 *   1. yield-elig   (integration/greenchat/yield-eligibility.gs)
 *   2. yield-reward (integration/greenchat/yield-reward-shadow.gs)
 *   3. bench-row    (integration/greenchat/yield-benchmark-shadow.gs)
 *   4. bench-ready  (integration/greenchat/yield-benchmark-shadow.gs)
 *   5. evm-fee      (integration/greenchat/verify-evm-fee-components.mjs)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s.
 * Build: -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os
 *        ld -static --no-dynamic-linker -s -nostdlib -e _start
 */

typedef signed long i64;
typedef unsigned long u64;
typedef unsigned int u32;
typedef unsigned char u8;

static inline i64 sys_write(int fd, const char *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1UL), "D"((u64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile(
        "syscall"
        :
        : "a"(60UL), "D"((u64)code)
        : "rcx", "r11", "memory"
    );
    __builtin_unreachable();
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)sys_write(fd, s, c_strlen(s));
}

static void write_u64(int fd, u64 v) {
    char buf[32];
    int i = 31;
    buf[i] = 0;
    if (v == 0) {
        buf[--i] = '0';
    } else {
        while (v > 0) {
            buf[--i] = (char)('0' + (v % 10UL));
            v /= 10UL;
        }
    }
    (void)sys_write(fd, buf + i, (u64)(31 - i));
}

static void write_i64(int fd, i64 v) {
    if (v < 0) {
        char m = '-';
        (void)sys_write(fd, &m, 1);
        write_u64(fd, (u64)(-(v + 1)) + 1UL);
    } else {
        write_u64(fd, (u64)v);
    }
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[i] == '-') {
        neg = 1;
        i++;
    }
    if (!s[i]) return 0;
    u64 acc = 0;
    u64 limit = neg ? (9223372036854775807UL + 1UL) : 9223372036854775807UL;
    while (s[i]) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (limit - d) / 10UL) return 0;
        acc = acc * 10UL + d;
        i++;
    }
    if (neg) {
        if (acc == (9223372036854775807UL + 1UL)) {
            *out = (i64)(-9223372036854775807L - 1L);
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static i64 i64_min(i64 a, i64 b) { return a < b ? a : b; }
static i64 i64_max(i64 a, i64 b) { return a > b ? a : b; }

/* 1. yield-eligibility.gs */
static void cmd_yield_elig(int argc, char **argv) {
    if (argc != 21) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 inp[19];
    for (int i = 0; i < 19; i++) {
        if (!parse_i64(argv[i + 2], &inp[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
    }
    i64 p_present = inp[0];
    i64 ref_ok = (inp[1] == 1) ? 1 : 0;
    i64 p_valid = inp[2];
    i64 c_valid = inp[3];

    i64 mask = 0;
    if (inp[4] == 0) mask += 8;
    if (inp[5] == 1) mask += 16;
    if (inp[6] == 1) mask += 32;
    if (inp[7] == 0) mask += 64;
    if (inp[8] == 0) {
        mask += 128;
    } else if (inp[9] == 0) {
        mask += 256;
    }
    if (inp[10] == 0) mask += 512;
    if (inp[11] == 0) mask += 1024;
    if (inp[12] == 0) mask += 2048;
    if (inp[13] == 1 && inp[14] == 0) mask += 4096;
    if (inp[15] == 1 && inp[16] == 0) mask += 8192;
    if (inp[17] == 1 && inp[18] == 0) mask += 16384;

    i64 eligible = 0;
    if (p_present != 1) {
        eligible = 0;
        mask = 1;
        ref_ok = 0;
    } else if (p_valid != 1) {
        eligible = 0;
        mask = 2;
    } else if (c_valid != 1) {
        eligible = 0;
        mask = 4;
    } else {
        eligible = (mask == 0) ? 1 : 0;
    }

    write_i64(1, eligible);
    write_str(1, " ");
    write_i64(1, mask);
    write_str(1, " ");
    write_i64(1, ref_ok);
    write_str(1, "\n");
    sys_exit(0);
}

/* 2. yield-reward-shadow.gs */
static void cmd_yield_reward(int argc, char **argv) {
    if (argc != 11) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 r[9];
    for (int i = 0; i < 9; i++) {
        if (!parse_i64(argv[i + 2], &r[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
    }
    i64 dt1 = r[0], b1 = r[1], v1 = r[2], p1 = r[3];
    i64 dt2 = r[4], b2 = r[5], v2 = r[6], p2 = r[7];
    i64 init_reward = r[8];
    if (dt1 < 0 || dt1 > 31536000L || b1 < 0 || b1 > 20000L || v1 < 0 || v1 > 20000L || p1 < 0 || p1 > 5000000L ||
        dt2 < 0 || dt2 > 31536000L || b2 < 0 || b2 > 20000L || v2 < 0 || v2 > 20000L || p2 < 0 || p2 > 5000000L ||
        init_reward < 0 || init_reward > 100000000L) {
        write_str(1, "-1 -1\n");
        sys_exit(1);
    }
    const u64 denom = 315360000000UL;
    u64 num1 = (u64)p1 * ((u64)dt1 * ((u64)b1 + (u64)v1));
    u64 rew1 = num1 / denom;
    u64 rem1 = num1 % denom;
    u64 num2 = rem1 + (u64)p2 * ((u64)dt2 * ((u64)b2 + (u64)v2));
    u64 rew2 = num2 / denom;
    u64 rem2 = num2 % denom;
    u64 total_rew = (u64)init_reward + rew1 + rew2;

    write_u64(1, total_rew);
    write_str(1, " ");
    write_u64(1, rem2);
    write_str(1, "\n");
    sys_exit(0);
}

/* 3. yield-benchmark-shadow.gs: row blocker mask */
static void cmd_bench_row(int argc, char **argv) {
    if (argc != 13) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 r[11];
    for (int i = 0; i < 11; i++) {
        if (!parse_i64(argv[i + 2], &r[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
    }
    i64 as_of = r[0], obs = r[1], fetched = r[2];
    i64 max_age = r[3], max_lag = r[4], max_skew = r[5];
    i64 promo = r[6], cap = r[7], min_cap = r[8];
    i64 row_liq = r[9], pol_liq = r[10];

    if (as_of < 0 || obs < 0 || fetched < obs ||
        max_age < 0 || max_lag < 0 || max_skew < 0 ||
        cap < 0 || min_cap < 0 ||
        row_liq < 1 || row_liq > 3 ||
        pol_liq < 0 || pol_liq > 3) {
        write_str(1, "-1\n");
        sys_exit(1);
    }
    i64 mask = 0;
    if (obs > as_of + max_skew) mask += 1;
    if (fetched > as_of + max_skew) mask += 2;
    if (as_of >= obs && (as_of - obs) > max_age) mask += 4;
    if ((fetched - obs) > max_lag) mask += 8;
    if (promo != 0) mask += 16;
    if (cap <= 0) mask += 32;
    if (cap < min_cap) mask += 64;
    if (pol_liq != 0 && row_liq != pol_liq) mask += 128;

    write_i64(1, mask);
    write_str(1, "\n");
    sys_exit(0);
}

/* 4. yield-benchmark-shadow.gs: readiness mask */
static void cmd_bench_ready(int argc, char **argv) {
    if (argc != 11) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 r[9];
    for (int i = 0; i < 9; i++) {
        if (!parse_i64(argv[i + 2], &r[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
    }
    i64 sources = r[0], min_sources = r[1];
    i64 domains = r[2], min_domains = r[3];
    i64 max_spread = r[4], cnt = r[5];
    i64 a0 = r[6], a1 = r[7], a2 = r[8];

    if (sources < 0 || min_sources < 1 || domains < 0 || min_domains < 1 ||
        max_spread < 0 || max_spread > 100000L ||
        cnt < 0 || cnt > 3 ||
        a0 < 0 || a0 > 100000L || a1 < 0 || a1 > 100000L || a2 < 0 || a2 > 100000L) {
        write_str(1, "-1\n");
        sys_exit(1);
    }
    i64 b_src = (sources < min_sources) ? 1 : 0;
    i64 b_dom = (domains < min_domains) ? 2 : 0;
    i64 spread = 0;
    if (cnt == 2) {
        spread = i64_max(a0, a1) - i64_min(a0, a1);
    } else if (cnt == 3) {
        spread = i64_max(i64_max(a0, a1), a2) - i64_min(i64_min(a0, a1), a2);
    }
    i64 b_spr = (cnt >= 2 && spread > max_spread) ? 4 : 0;

    write_i64(1, b_src + b_dom + b_spr);
    write_str(1, "\n");
    sys_exit(0);
}

/* 5. verify-evm-fee-components.mjs */
static void cmd_evm_fee(int argc, char **argv) {
    if (argc != 7) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 chain_id = 0, gas_limit = 0, gas_price = 0, raw_l1 = 0, raw_op = 0;
    if (!parse_i64(argv[2], &chain_id) ||
        !parse_i64(argv[3], &gas_limit) ||
        !parse_i64(argv[4], &gas_price) ||
        !parse_i64(argv[5], &raw_l1) ||
        !parse_i64(argv[6], &raw_op)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (gas_limit < 0 || gas_price < 0 || raw_l1 < 0 || raw_op < 0) {
        write_str(2, "ERR_NEG\n");
        sys_exit(1);
    }
    const char *model = "none";
    int is_op = 0;
    if (chain_id == 10 || chain_id == 8453 || chain_id == 42220) {
        model = "op_stack";
        is_op = 1;
    } else if (chain_id == 1 || chain_id == 56 || chain_id == 137 || chain_id == 42161 || chain_id == 43114) {
        model = "execution";
    }
    int ok = (!c_streq(model, "none") && gas_limit > 0 && gas_price > 0) ? 1 : 0;
    u64 exec_u = (u64)gas_limit * (u64)gas_price;
    u64 l1_u = is_op ? (((u64)raw_l1 * 5UL + 3UL) >> 2) : 0UL;
    u64 op_u = is_op ? (((u64)raw_op * 5UL + 3UL) >> 2) : 0UL;
    u64 total_u = exec_u + l1_u + op_u;

    write_i64(1, ok);
    write_str(1, " ");
    write_str(1, model);
    write_str(1, " ");
    write_u64(1, exec_u);
    write_str(1, " ");
    write_u64(1, l1_u);
    write_str(1, " ");
    write_u64(1, op_u);
    write_str(1, " ");
    write_u64(1, total_u);
    write_str(1, "\n");
    sys_exit(0);
}

void c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
    const char *cmd = argv[1];
    if (c_streq(cmd, "yield-elig")) {
        cmd_yield_elig(argc, argv);
    } else if (c_streq(cmd, "yield-reward")) {
        cmd_yield_reward(argc, argv);
    } else if (c_streq(cmd, "bench-row")) {
        cmd_bench_row(argc, argv);
    } else if (c_streq(cmd, "bench-ready")) {
        cmd_bench_ready(argc, argv);
    } else if (c_streq(cmd, "evm-fee")) {
        cmd_evm_fee(argc, argv);
    } else {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %edi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call c_main\n"
    "    mov %eax, %edi\n"
    "    mov $60, %eax\n"
    "    syscall\n"
);
