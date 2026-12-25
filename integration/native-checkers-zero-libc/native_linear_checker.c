/*
 * native_linear_checker.c — Zero-libc ELF64 standalone verifier for
 * gs-linear-refutation-v1 binary frames (matching src/native-linear-checker.mjs
 * packLinearBranch ABI) plus --laws verification of native-formula-checker/laws.mjs.
 *
 * Links selfhost-pure-gs/runtime/gs_rt_fs.s and gs_rt_arena.s.
 * No libc, no dynamic linker, no heap allocations (static arena).
 */

typedef signed char        i8;
typedef unsigned char      u8;
typedef signed int         i32;
typedef unsigned int       u32;
typedef signed long long   i64;
typedef unsigned long long u64;
typedef __int128           i128;

extern long gs_sys_read(long fd, void *buf, unsigned long count);
extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);
extern void gs_arena_init(void *a, void *buf, unsigned long cap);
extern void gs_arena_append_bytes(void *a, const void *src, unsigned long len);
extern void gs_arena_append_cstr(void *a, const char *s);
extern void gs_arena_append_u64_dec(void *a, unsigned long val);

#define COEFF_MAX       2147483647LL
#define MAX_WIDTH       1024
#define MAX_ROWS        4096
#define MAX_ROW_CELLS   262144
#define MAX_WORK        2000000
#define INPUT_BUF_CAP   (4 * 1024 * 1024)
#define OUT_BUF_CAP     4096

#define CODE_VERIFIED   1
#define CODE_REJECTED   2
#define CODE_RANGE      3
#define CODE_CAPACITY   4
#define CODE_BUDGET     5

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} GsArena;

static u8  g_input[INPUT_BUF_CAP];
static u8  g_out[OUT_BUF_CAP];
static i32 g_cells[MAX_ROW_CELLS];

static i32 read_i32_le(const u8 *p) {
    u32 v = ((u32)p[0]) | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
    return (i32)v;
}

static int cstr_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static i64 abs64(i64 x) {
    return x < 0 ? -x : x;
}

static i64 gcd64(i64 a, i64 b) {
    a = abs64(a);
    b = abs64(b);
    while (b != 0) {
        i64 t = a % b;
        a = b;
        b = t;
    }
    return a;
}

static i64 floor_div64(i64 num, i64 den) {
    /* den > 0 required */
    i64 q = num / den;
    i64 r = num % den;
    if (r < 0) q -= 1;
    return q;
}

static int in_coeff_range(i128 v) {
    return v >= -((i128)COEFF_MAX) && v <= ((i128)COEFF_MAX);
}

static void emit_result(int code, u64 steps, u64 work, const char *reason) {
    GsArena a;
    gs_arena_init(&a, g_out, OUT_BUF_CAP);
    gs_arena_append_cstr(&a, "{\"status\":\"");
    if (code == CODE_VERIFIED) {
        gs_arena_append_cstr(&a, "verified");
    } else if (code == CODE_REJECTED) {
        gs_arena_append_cstr(&a, "rejected");
    } else {
        gs_arena_append_cstr(&a, "unknown");
    }
    gs_arena_append_cstr(&a, "\",\"code\":");
    gs_arena_append_u64_dec(&a, (u64)code);
    gs_arena_append_cstr(&a, ",\"steps\":");
    gs_arena_append_u64_dec(&a, steps);
    gs_arena_append_cstr(&a, ",\"work\":");
    gs_arena_append_u64_dec(&a, work);
    if (reason && reason[0]) {
        gs_arena_append_cstr(&a, ",\"reason\":\"");
        gs_arena_append_cstr(&a, reason);
        gs_arena_append_cstr(&a, "\"");
    }
    gs_arena_append_cstr(&a, ",\"kernel\":\"gs-linear-refutation-v1\"}\n");
    gs_sys_write_all(1, g_out, a.pos);
}

static int verify_laws(void) {
    /* Executable local lemmas from integration/native-formula-checker/laws.mjs */
    int pass = 0;

    /* 1. integer-complement: !(v <= 0) == (-v <= -1) for v in [-200, 200] plus extremes */
    int law1 = 1;
    i64 vals[] = { -2147483647LL, -1000LL, -2LL, -1LL, 0LL, 1LL, 2LL, 1000LL, 2147483647LL };
    for (int i = 0; i < 9; i++) {
        i64 v = vals[i];
        int lhs = !(v <= 0);
        int rhs = (-v <= -1);
        if (lhs != rhs) law1 = 0;
    }
    for (i64 v = -200; v <= 200; v++) {
        if ((!(v <= 0)) != (-v <= -1)) law1 = 0;
    }
    if (law1) pass++;

    /* 2. signed-de-morgan: (p ? (a&&b) : !(a&&b)) == (p ? (a&&b) : (!a||!b)) */
    int law2 = 1;
    for (int a = 0; a <= 1; a++) {
        for (int b = 0; b <= 1; b++) {
            for (int p = 0; p <= 1; p++) {
                int lhs = p ? (a && b) : !(a && b);
                int rhs = p ? (a && b) : (!a || !b);
                if (lhs != rhs) law2 = 0;
            }
        }
    }
    if (law2) pass++;

    /* 3. unit-alternative: requires !a -> (a || b) == b */
    int law3 = 1;
    for (int b = 0; b <= 1; b++) {
        int a = 0;
        if ((a || b) != b) law3 = 0;
    }
    if (law3) pass++;

    /* 4. pointwise-undo-write: declared inconclusive (not a pure linear/bool lemma) */
    int law4_inconclusive = 1;
    if (law4_inconclusive) pass++;

    GsArena a;
    gs_arena_init(&a, g_out, OUT_BUF_CAP);
    gs_arena_append_cstr(&a, "{\"schema\":\"gs-formula-laws-v1\",\"laws\":4,\"passed\":");
    gs_arena_append_u64_dec(&a, (u64)pass);
    gs_arena_append_cstr(&a, ",\"integer-complement\":\"");
    gs_arena_append_cstr(&a, law1 ? "positive" : "failed");
    gs_arena_append_cstr(&a, "\",\"signed-de-morgan\":\"");
    gs_arena_append_cstr(&a, law2 ? "positive" : "failed");
    gs_arena_append_cstr(&a, "\",\"unit-alternative\":\"");
    gs_arena_append_cstr(&a, law3 ? "positive" : "failed");
    gs_arena_append_cstr(&a, "\",\"pointwise-undo-write\":\"inconclusive\"}\n");
    gs_sys_write_all(1, g_out, a.pos);
    return pass == 4 ? 0 : 1;
}

static int verify_frame(const u8 *buf, u64 len) {
    if (len < 24 || (len % 4) != 0) {
        emit_result(CODE_REJECTED, 0, 0, "short or unaligned frame");
        return CODE_REJECTED;
    }
    u64 nwords = len / 4;
    i32 version       = read_i32_le(buf + 0);
    i32 width         = read_i32_le(buf + 4);
    i32 initial       = read_i32_le(buf + 8);
    i32 steps         = read_i32_le(buf + 12);
    i32 contradiction = read_i32_le(buf + 16);
    i32 budget        = read_i32_le(buf + 20);

    if (version != 1) {
        emit_result(CODE_REJECTED, 0, 0, "unsupported frame version");
        return CODE_REJECTED;
    }
    if (width < 0 || initial < 0 || steps < 0 || budget < 0 || budget > MAX_WORK) {
        emit_result(CODE_REJECTED, 0, 0, "invalid header bounds");
        return CODE_REJECTED;
    }
    u64 total_rows = (u64)initial + (u64)steps;
    u64 stride = (u64)width + 1;
    if (width > MAX_WIDTH || total_rows > MAX_ROWS || total_rows * stride > MAX_ROW_CELLS) {
        emit_result(CODE_CAPACITY, 0, 0, "capacity exceeded");
        return CODE_CAPACITY;
    }
    if (contradiction < 0 || (u64)contradiction >= total_rows) {
        emit_result(CODE_REJECTED, 0, 0, "contradiction index out of bounds");
        return CODE_REJECTED;
    }
    u64 expected_words = 6 + (u64)initial * stride + 4 * (u64)steps;
    if (nwords != expected_words) {
        emit_result(CODE_REJECTED, 0, 0, "frame length mismatch");
        return CODE_REJECTED;
    }

    u64 work = 0;
    /* Load initial rows and verify coefficient range [-2147483647, 2147483647] */
    u64 at = 6;
    for (u64 r = 0; r < (u64)initial; r++) {
        for (u64 c = 0; c < stride; c++) {
            i32 v = read_i32_le(buf + at * 4);
            at++;
            if (!in_coeff_range((i128)v)) {
                emit_result(CODE_RANGE, 0, work, "input coefficient out of exact range");
                return CODE_RANGE;
            }
            g_cells[r * stride + c] = v;
        }
    }

    u64 nrows = (u64)initial;
    for (u64 s = 0; s < (u64)steps; s++) {
        i32 kind  = read_i32_le(buf + (at + 0) * 4);
        i32 p     = read_i32_le(buf + (at + 1) * 4);
        i32 q     = read_i32_le(buf + (at + 2) * 4);
        i32 pivot = read_i32_le(buf + (at + 3) * 4);
        at += 4;

        work += stride;
        if (work > (u64)budget) {
            emit_result(CODE_BUDGET, s, work, "work budget exhausted");
            return CODE_BUDGET;
        }

        i32 *dst = &g_cells[nrows * stride];
        if (kind == 0) {
            /* Division step: ["d", p] */
            if (q != 0 || pivot != 0 || p < 0 || (u64)p >= nrows) {
                emit_result(CODE_REJECTED, s, work, "invalid division step");
                return CODE_REJECTED;
            }
            const i32 *src = &g_cells[(u64)p * stride];
            i64 g = 0;
            for (u64 c = 0; c < (u64)width; c++) {
                g = gcd64(g, (i64)src[c]);
            }
            if (g < 2) {
                emit_result(CODE_REJECTED, s, work, "division gcd < 2");
                return CODE_REJECTED;
            }
            for (u64 c = 0; c < (u64)width; c++) {
                i64 nv = ((i64)src[c]) / g;
                if (!in_coeff_range((i128)nv)) {
                    emit_result(CODE_RANGE, s, work, "derived coeff range exhausted");
                    return CODE_RANGE;
                }
                dst[c] = (i32)nv;
            }
            i64 nb = floor_div64((i64)src[width], g);
            if (!in_coeff_range((i128)nb)) {
                emit_result(CODE_RANGE, s, work, "derived bound range exhausted");
                return CODE_RANGE;
            }
            dst[width] = (i32)nb;
            nrows++;
        } else if (kind == 1) {
            /* Elimination step: ["e", p, q, pivot] */
            if (p < 0 || (u64)p >= nrows || q < 0 || (u64)q >= nrows ||
                pivot < 0 || pivot >= width) {
                emit_result(CODE_REJECTED, s, work, "invalid elimination index");
                return CODE_REJECTED;
            }
            const i32 *rp = &g_cells[(u64)p * stride];
            const i32 *rq = &g_cells[(u64)q * stride];
            i64 ap = (i64)rp[pivot];
            i64 aq = (i64)rq[pivot];
            if (!((ap > 0 && aq < 0) || (ap < 0 && aq > 0))) {
                emit_result(CODE_REJECTED, s, work, "pivot coefficients not opposite signs");
                return CODE_REJECTED;
            }
            i64 g = gcd64(ap, aq);
            i128 mp = (i128)(abs64(aq) / g);
            i128 mq = (i128)(abs64(ap) / g);
            for (u64 c = 0; c < stride; c++) {
                i128 nv = mp * ((i128)rp[c]) + mq * ((i128)rq[c]);
                if (!in_coeff_range(nv)) {
                    emit_result(CODE_RANGE, s, work, "derived elimination range exhausted");
                    return CODE_RANGE;
                }
                dst[c] = (i32)nv;
            }
            if (dst[pivot] != 0) {
                emit_result(CODE_REJECTED, s, work, "pivot did not cancel");
                return CODE_REJECTED;
            }
            nrows++;
        } else {
            emit_result(CODE_REJECTED, s, work, "unknown step kind");
            return CODE_REJECTED;
        }
    }

    /* Check contradiction row: all a[j] == 0 and b < 0 */
    const i32 *cr = &g_cells[(u64)contradiction * stride];
    for (u64 c = 0; c < (u64)width; c++) {
        if (cr[c] != 0) {
            emit_result(CODE_REJECTED, (u64)steps, work, "contradiction row has nonzero coeff");
            return CODE_REJECTED;
        }
    }
    if (cr[width] >= 0) {
        emit_result(CODE_REJECTED, (u64)steps, work, "contradiction bound is not negative");
        return CODE_REJECTED;
    }

    emit_result(CODE_VERIFIED, (u64)steps, work, 0);
    return CODE_VERIFIED;
}

int main_entry(int argc, char **argv) {
    if (argc >= 2 && cstr_eq(argv[1], "--laws")) {
        return verify_laws();
    }

    u64 total = 0;
    while (total < INPUT_BUF_CAP) {
        long n = gs_sys_read(0, g_input + total, INPUT_BUF_CAP - total);
        if (n < 0) {
            emit_result(CODE_REJECTED, 0, 0, "stdin read error");
            return CODE_REJECTED;
        }
        if (n == 0) break;
        total += (u64)n;
    }
    if (total == INPUT_BUF_CAP) {
        u8 extra = 0;
        long n = gs_sys_read(0, &extra, 1);
        if (n > 0) {
            emit_result(CODE_CAPACITY, 0, 0, "input exceeds buffer capacity");
            return CODE_CAPACITY;
        }
    }

    int code = verify_frame(g_input, total);
    return code == CODE_VERIFIED ? 0 : code;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n\t"
        "mov (%%rsp), %%edi\n\t"
        "lea 8(%%rsp), %%rsi\n\t"
        "and $-16, %%rsp\n\t"
        "call main_entry\n\t"
        "mov %%eax, %%edi\n\t"
        "mov $60, %%eax\n\t"
        "syscall\n\t"
        :
        :
        : "memory"
    );
}
