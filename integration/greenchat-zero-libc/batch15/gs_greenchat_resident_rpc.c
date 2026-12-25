/*
 * GreenChat Batch 15: Standalone Zero-Libc ELF64 Resident RPC Engine
 * Mirrors integration/greenchat/greenchat-resident-rpc.gs verbatim:
 *   Request frame (u32 words): [op, a0, a1, a2, a3, a4]
 *   Response frame (u32 words): [status(0=ok,1=bad_req), r0, r1, r2, r3]
 *   Opcodes:
 *     1: netguard_v4(b0, b1, b2, b3)                    -> [0, forbidden(0/1), 0, 0, 0]
 *     2: fee_split(cls, fee)                            -> [0, toFees, toRevenue, 0, 0]
 *     3: yield_eligibility(amt, minS, lockD, kyc, susp) -> [0, eligible, tier, reason, 0]
 *     4: evm_fees(baseF, maxF, prio, gasL, cap)         -> [0, ok, effPrice, maxCost, 0]
 *     5: economic_policy(fG, tG, amt, bp)               -> [0, parSwap, fee, net, 0]
 *     6: social_media(kind, w, h, dur, sz)              -> [0, ok, aspectOk, 0, 0]
 *     7: notify_render(mode, hasSender, hasBody, isCall)-> [0, showSender, showBody, generic, 0]
 *     8: offgrid_lifetime(keyLen, ttlSec, alnumOk)      -> [0, valid, 0, 0, 0]
 *   Plus all 8 formal mathematical security laws verified in --selftest / --verify-laws.
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef unsigned char  u8;

static i64 sys_read(int fd, void *buf, u64 len) {
    i64 ret;
    __asm__ volatile ("syscall" : "=a"(ret) : "a"(0), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

static i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile ("syscall" : "=a"(ret) : "a"(1), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

static u64 str_len(const char *s) {
    u64 n = 0;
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

static void write_all(int fd, const char *s, u64 n) {
    u64 off = 0;
    while (off < n) {
        i64 r = sys_write(fd, s + off, n - off);
        if (r <= 0) break;
        off += (u64)r;
    }
}

static void print_str(int fd, const char *s) {
    write_all(fd, s, str_len(s));
}

static void print_u32(int fd, u32 v) {
    char buf[16];
    int i = 0;
    if (v == 0) {
        write_all(fd, "0", 1);
        return;
    }
    while (v > 0) {
        buf[i++] = (char)('0' + (v % 10));
        v /= 10;
    }
    char out[16];
    for (int j = 0; j < i; j++) out[j] = buf[i - 1 - j];
    write_all(fd, out, (u64)i);
}

static int parse_u32(const char *s, u32 *out) {
    if (!s || !*s) return 0;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        v = v * 10 + (u64)(c - '0');
        if (v > 0xFFFFFFFFULL) return 0;
    }
    *out = (u32)v;
    return 1;
}

typedef struct {
    u32 status;
    u32 r0;
    u32 r1;
    u32 r2;
    u32 r3;
} RpcResp;

static RpcResp make_resp(u32 st, u32 r0, u32 r1, u32 r2, u32 r3) {
    RpcResp r;
    r.status = st; r.r0 = r0; r.r1 = r1; r.r2 = r2; r.r3 = r3;
    return r;
}

/* Exact 64-bit unsigned mul/div returning low 32 bits of floor((a*num)/den),
 * matching rpc_mul_div_u32_req(req, a, num, den) in greenchat-resident-rpc.gs. */
static u32 rpc_mul_div_u32(u32 a, u32 num, u32 den) {
    u64 prod = (u64)a * (u64)num;
    u32 lo = (u32)(prod & 0xFFFFFFFFULL);
    u32 hi = (u32)(prod >> 32);
    u32 rem = 0;
    u32 quot = 0;
    for (u32 k = 0; k < 64; k++) {
        u32 bitPos = 63 - k;
        u32 limb = (bitPos >= 32) ? hi : lo;
        u32 shift = (bitPos >= 32) ? (bitPos - 32) : bitPos;
        u32 bit = (limb >> shift) & 1u;
        rem = (rem << 1) | bit;
        if (rem >= den) {
            rem -= den;
            if (bitPos < 32) {
                quot |= (1u << bitPos);
            }
        }
    }
    return quot;
}

static int rpc_v4_forbidden(u32 b0, u32 b1, u32 b2, u32 b3) {
    (void)b3;
    return (b0 == 0) ||
           (b0 == 10) ||
           (b0 == 100 && b1 >= 64 && b1 <= 127) ||
           (b0 == 127) ||
           (b0 == 169 && b1 == 254) ||
           (b0 == 172 && b1 >= 16 && b1 <= 31) ||
           (b0 == 192 && b1 == 0 && b2 == 0) ||
           (b0 == 192 && b1 == 0 && b2 == 2) ||
           (b0 == 192 && b1 == 168) ||
           (b0 == 198 && (b1 == 18 || b1 == 19)) ||
           (b0 == 198 && b1 == 51 && b2 == 100) ||
           (b0 == 203 && b1 == 0 && b2 == 113) ||
           (b0 >= 224);
}

static RpcResp rpc_eval_fee_split(u32 cls, u32 fee) {
    if (cls == 3 || fee == 0) {
        return make_resp(0, fee, 0, 0, 0);
    }
    u32 num = (cls == 1) ? 2500u : 2000u;
    u32 den = (cls == 1) ? 15000u : 10000u;
    u32 rev = rpc_mul_div_u32(fee, num, den);
    return make_resp(0, fee - rev, rev, 0, 0);
}

static RpcResp rpc_eval_yield(u32 amt, u32 minS, u32 lockD, u32 kyc, u32 susp) {
    if (susp != 0) return make_resp(0, 0, 0, 1, 0);
    if (kyc < 1)   return make_resp(0, 0, 0, 2, 0);
    if (amt < minS) return make_resp(0, 0, 0, 3, 0);
    if (lockD < 7) return make_resp(0, 0, 0, 4, 0);
    u32 tier = (lockD >= 90) ? 3u : (lockD >= 30) ? 2u : 1u;
    return make_resp(0, 1, tier, 0, 0);
}

static int rpc_evm_valid_header(u32 baseF, u32 maxF, u32 prio, u32 gasL) {
    return (gasL > 0) && (maxF >= baseF) && (prio <= maxF);
}

static RpcResp rpc_eval_evm(u32 baseF, u32 maxF, u32 prio, u32 gasL, u32 cap) {
    if (!rpc_evm_valid_header(baseF, maxF, prio, gasL)) {
        return make_resp(0, 0, 0, 0, 0);
    }
    u32 sumP = baseF + prio;
    u32 eff = (sumP < maxF) ? sumP : maxF;
    u64 prod = (u64)gasL * (u64)maxF;
    u32 hi = (u32)(prod >> 32);
    u32 cost = (u32)(prod & 0xFFFFFFFFULL);
    if (hi != 0) {
        return make_resp(0, 0, eff, 0, 0);
    }
    u32 ok = (cap == 0 || cost <= cap) ? 1u : 0u;
    return make_resp(0, ok, eff, cost, 0);
}

static RpcResp rpc_eval_econ(u32 fG, u32 tG, u32 amt, u32 bp) {
    if (bp > 10000u) return make_resp(1, 0, 0, 0, 0);
    if (fG == 1 && tG == 1) return make_resp(0, 1, 0, amt, 0);
    if (bp == 0 || amt == 0) return make_resp(0, 0, 0, amt, 0);
    u32 fee = rpc_mul_div_u32(amt, bp, 10000u);
    return make_resp(0, 0, fee, amt - fee, 0);
}

static int rpc_aspect_ok(u32 w, u32 h) {
    return (w > 0 && h > 0 && w <= 65535u && h <= 65535u && (20u * w >= h) && (w <= 20u * h));
}

static RpcResp rpc_eval_social(u32 kind, u32 w, u32 h, u32 dur, u32 sz) {
    int aok = rpc_aspect_ok(w, h);
    int ok = 0;
    if (kind == 1) {
        ok = aok && dur >= 1000u && dur <= 180000u && sz > 0 && sz <= 104857600u;
    } else if (kind == 2) {
        ok = aok && dur <= 60000u && sz > 0 && sz <= 52428800u;
    }
    return make_resp(0, ok ? 1u : 0u, aok ? 1u : 0u, 0, 0);
}

static RpcResp rpc_eval_notify(u32 mode, u32 hasSender, u32 hasBody, u32 isCall) {
    u32 m = (mode == 1 || mode == 2) ? mode : 0;
    if (m == 0) return make_resp(0, 0, 0, 1, 0);
    if (isCall != 0) return make_resp(0, hasSender ? 1u : 0u, 0, 0, 0);
    if (m == 1) return make_resp(0, hasSender ? 1u : 0u, 0, 0, 0);
    return make_resp(0, hasSender ? 1u : 0u, hasBody ? 1u : 0u, 0, 0);
}

static RpcResp rpc_eval_offgrid(u32 keyLen, u32 ttlSec, u32 alnumOk) {
    int ok = (alnumOk == 1) && (keyLen >= 6 && keyLen <= 64) && (ttlSec >= 60u && ttlSec <= 2592000u);
    return make_resp(0, ok ? 1u : 0u, 0, 0, 0);
}

static RpcResp guard_rpc_eval(int n, u32 op, u32 a0, u32 a1, u32 a2, u32 a3, u32 a4) {
    if (n < 6) return make_resp(1, 0, 0, 0, 0);
    switch (op) {
        case 1: return make_resp(0, rpc_v4_forbidden(a0, a1, a2, a3) ? 1u : 0u, 0, 0, 0);
        case 2: return rpc_eval_fee_split(a0, a1);
        case 3: return rpc_eval_yield(a0, a1, a2, a3, a4);
        case 4: return rpc_eval_evm(a0, a1, a2, a3, a4);
        case 5: return rpc_eval_econ(a0, a1, a2, a3);
        case 6: return rpc_eval_social(a0, a1, a2, a3, a4);
        case 7: return rpc_eval_notify(a0, a1, a2, a3);
        case 8: return rpc_eval_offgrid(a0, a1, a2);
        default: return make_resp(1, 0, 0, 0, 0);
    }
}

static void print_resp(int fd, RpcResp r) {
    print_str(fd, "{\"status\":");
    print_u32(fd, r.status);
    print_str(fd, ",\"r0\":");
    print_u32(fd, r.r0);
    print_str(fd, ",\"r1\":");
    print_u32(fd, r.r1);
    print_str(fd, ",\"r2\":");
    print_u32(fd, r.r2);
    print_str(fd, ",\"r3\":");
    print_u32(fd, r.r3);
    print_str(fd, "}\n");
}

static int verify_laws(u32 *checks_out) {
    u32 checks = 0;
    /* Law 1: hub_ssrf_loopback_law */
    u32 octs[4] = {0, 1, 127, 255};
    for (int i = 0; i < 4; i++) {
        for (int j = 0; j < 4; j++) {
            for (int k = 0; k < 4; k++) {
                if (!rpc_v4_forbidden(127, octs[i], octs[j], octs[k])) return 0;
                if (!rpc_v4_forbidden(169, 254, octs[j], octs[k])) return 0;
                if (!rpc_v4_forbidden(10, octs[i], octs[j], octs[k])) return 0;
                checks++;
            }
        }
    }
    /* Law 2: hub_fee_conservation_law */
    u32 fees[5] = {0, 1, 999, 100000, 100000000};
    for (int i = 0; i < 5; i++) {
        for (u32 cls = 1; cls <= 3; cls++) {
            RpcResp r = rpc_eval_fee_split(cls, fees[i]);
            if (r.status != 0 || r.r0 + r.r1 != fees[i]) return 0;
            checks++;
        }
    }
    /* Law 3: hub_par_swap_zero_tax_law */
    u32 bps[4] = {0, 30, 500, 10000};
    for (int i = 0; i < 5; i++) {
        for (int j = 0; j < 4; j++) {
            RpcResp r = rpc_eval_econ(1, 1, fees[i], bps[j]);
            if (r.status != 0 || r.r0 != 1 || r.r1 != 0 || r.r2 != fees[i]) return 0;
            checks++;
        }
    }
    /* Law 4: hub_yield_suspended_law */
    for (int i = 0; i < 5; i++) {
        RpcResp r = rpc_eval_yield(fees[i], 100, 90, 2, 1);
        if (r.status != 0 || r.r0 != 0 || r.r1 != 0 || r.r2 != 1) return 0;
        checks++;
    }
    /* Law 5: hub_evm_cap_law */
    if (rpc_evm_valid_header(100, 99, 1, 21000)) return 0;
    if (rpc_evm_valid_header(50, 0, 0, 1)) return 0;
    checks += 2;
    /* Law 6: hub_aspect_exact_law */
    u32 dims[4] = {1, 20, 21, 1000};
    for (int i = 0; i < 4; i++) {
        for (int j = 0; j < 4; j++) {
            u32 w = dims[i], h = dims[j];
            int expected = (20u * w >= h && w <= 20u * h);
            if (rpc_aspect_ok(w, h) != expected) return 0;
            checks++;
        }
    }
    /* Law 7: hub_notify_hidden_law */
    for (u32 hs = 0; hs <= 1; hs++) {
        for (u32 hb = 0; hb <= 1; hb++) {
            for (u32 ic = 0; ic <= 1; ic++) {
                RpcResp r = rpc_eval_notify(0, hs, hb, ic);
                if (r.status != 0 || r.r0 != 0 || r.r1 != 0 || r.r2 != 1) return 0;
                checks++;
            }
        }
    }
    /* Law 8: hub_offgrid_bounds_law */
    u32 lens[5] = {0, 5, 6, 64, 65};
    u32 ttls[5] = {0, 59, 60, 2592000, 2592001};
    for (int i = 0; i < 5; i++) {
        for (int j = 0; j < 5; j++) {
            RpcResp r = rpc_eval_offgrid(lens[i], ttls[j], 1);
            int inb = (lens[i] >= 6 && lens[i] <= 64 && ttls[j] >= 60u && ttls[j] <= 2592000u);
            if ((int)r.r0 != inb) return 0;
            checks++;
        }
    }
    *checks_out = checks;
    return 1;
}

static int run_selftest(void) {
    /* 1. netguard */
    RpcResp r1 = guard_rpc_eval(6, 1, 127, 0, 0, 1, 0);
    if (r1.status != 0 || r1.r0 != 1) return 0;
    RpcResp r1b = guard_rpc_eval(6, 1, 8, 8, 8, 8, 0);
    if (r1b.status != 0 || r1b.r0 != 0) return 0;
    /* 2. fee_split */
    RpcResp r2 = guard_rpc_eval(6, 2, 1, 15000, 0, 0, 0);
    if (r2.status != 0 || r2.r0 != 12500 || r2.r1 != 2500) return 0;
    /* 3. yield */
    RpcResp r3 = guard_rpc_eval(6, 3, 500, 100, 90, 1, 0);
    if (r3.status != 0 || r3.r0 != 1 || r3.r1 != 3 || r3.r2 != 0) return 0;
    /* 4. evm */
    RpcResp r4 = guard_rpc_eval(6, 4, 10, 20, 5, 21000, 500000);
    if (r4.status != 0 || r4.r0 != 1 || r4.r1 != 15 || r4.r2 != 420000) return 0;
    /* 5. econ */
    RpcResp r5 = guard_rpc_eval(6, 5, 0, 1, 10000, 50, 0);
    if (r5.status != 0 || r5.r0 != 0 || r5.r1 != 50 || r5.r2 != 9950) return 0;
    /* 6. social */
    RpcResp r6 = guard_rpc_eval(6, 6, 1, 1920, 1080, 5000, 1048576);
    if (r6.status != 0 || r6.r0 != 1 || r6.r1 != 1) return 0;
    /* 7. notify */
    RpcResp r7 = guard_rpc_eval(6, 7, 2, 1, 1, 0, 0);
    if (r7.status != 0 || r7.r0 != 1 || r7.r1 != 1 || r7.r2 != 0) return 0;
    /* 8. offgrid */
    RpcResp r8 = guard_rpc_eval(6, 8, 16, 3600, 1, 0, 0);
    if (r8.status != 0 || r8.r0 != 1) return 0;
    /* fail-closed checks */
    if (guard_rpc_eval(5, 1, 1, 1, 1, 1, 0).status != 1) return 0;
    if (guard_rpc_eval(6, 99, 0, 0, 0, 0, 0).status != 1) return 0;
    if (guard_rpc_eval(6, 5, 0, 0, 100, 10001, 0).status != 1) return 0;

    u32 checks = 0;
    return verify_laws(&checks);
}

static int run_batch(void) {
    char buf[4096];
    u64 len = 0;
    for (;;) {
        if (len >= sizeof(buf)) return 1;
        i64 r = sys_read(0, buf + len, sizeof(buf) - len);
        if (r < 0) return 1;
        if (r == 0) break;
        len += (u64)r;
    }
    u64 pos = 0;
    while (pos < len) {
        u64 end = pos;
        while (end < len && buf[end] != '\n') end++;
        u64 lstart = pos;
        u64 lend = end;
        if (lend > lstart && buf[lend - 1] == '\r') lend--;
        pos = (end < len) ? end + 1 : end;
        if (lend == lstart) continue;

        u32 w[6] = {0, 0, 0, 0, 0, 0};
        int cnt = 0;
        int ok = 1;
        u64 p = lstart;
        while (p < lend && cnt < 6) {
            while (p < lend && (buf[p] == ' ' || buf[p] == '\t')) p++;
            if (p >= lend) break;
            u64 ts = p;
            u64 val = 0;
            while (p < lend && buf[p] != ' ' && buf[p] != '\t') {
                char c = buf[p];
                if (c < '0' || c > '9') { ok = 0; break; }
                val = val * 10 + (u64)(c - '0');
                if (val > 0xFFFFFFFFULL) { ok = 0; break; }
                p++;
            }
            if (!ok || p == ts) { ok = 0; break; }
            w[cnt++] = (u32)val;
        }
        while (p < lend && (buf[p] == ' ' || buf[p] == '\t')) p++;
        if (!ok || p < lend || cnt < 6) {
            print_resp(1, make_resp(1, 0, 0, 0, 0));
        } else {
            print_resp(1, guard_rpc_eval(6, w[0], w[1], w[2], w[3], w[4], w[5]));
        }
    }
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        print_resp(1, make_resp(1, 0, 0, 0, 0));
        return 1;
    }
    if (str_eq(argv[1], "--selftest")) {
        if (run_selftest()) {
            print_str(1, "{\"ok\":true,\"selftest\":8,\"laws\":8}\n");
            return 0;
        }
        print_str(1, "{\"ok\":false}\n");
        return 1;
    }
    if (str_eq(argv[1], "--verify-laws")) {
        u32 checks = 0;
        if (verify_laws(&checks)) {
            print_str(1, "{\"ok\":true,\"laws\":8,\"checks\":");
            print_u32(1, checks);
            print_str(1, "}\n");
            return 0;
        }
        print_str(1, "{\"ok\":false}\n");
        return 1;
    }
    if (str_eq(argv[1], "--batch")) {
        return run_batch();
    }
    if (str_eq(argv[1], "--eval")) {
        if (argc != 8) {
            print_resp(1, make_resp(1, 0, 0, 0, 0));
            return 1;
        }
        u32 w[6];
        for (int i = 0; i < 6; i++) {
            if (!parse_u32(argv[2 + i], &w[i])) {
                print_resp(1, make_resp(1, 0, 0, 0, 0));
                return 1;
            }
        }
        RpcResp r = guard_rpc_eval(6, w[0], w[1], w[2], w[3], w[4], w[5]);
        print_resp(1, r);
        return (r.status == 0) ? 0 : 1;
    }
    print_resp(1, make_resp(1, 0, 0, 0, 0));
    return 1;
}

void _start(void) __attribute__((naked));
void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %rax, %rdi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
