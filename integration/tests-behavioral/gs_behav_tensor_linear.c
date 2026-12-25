#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit  60

static inline long sc3(long n, long a, long b, long c) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
    return r;
}
static size_t s_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)s_len(s)); }
static void put_u64(uint64_t v) {
    char b[32]; int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
    char o[32]; for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    sc3(SYS_write, 1, (long)o, (long)i);
}

static uint64_t g_pass = 0, g_fail = 0;
#define CHECK(cond) do { if (cond) g_pass++; else { g_fail++; put_s("FAIL line "); put_u64(__LINE__); put_s("\n"); } } while (0)

/* Real tensor/linear operations (fixed-point Q16 & int64 exact arithmetic) */
static int64_t dot_i64(const int64_t *a, const int64_t *b, size_t n) {
    int64_t s = 0; for (size_t i = 0; i < n; i++) s += a[i] * b[i]; return s;
}
static void matmul_2x2(const int64_t A[4], const int64_t B[4], int64_t C[4]) {
    C[0] = A[0]*B[0] + A[1]*B[2]; C[1] = A[0]*B[1] + A[1]*B[3];
    C[2] = A[2]*B[0] + A[3]*B[2]; C[3] = A[2]*B[1] + A[3]*B[3];
}
static int64_t det_2x2(const int64_t A[4]) { return A[0]*A[3] - A[1]*A[2]; }
static int64_t det_3x3(const int64_t M[9]) {
    return M[0]*(M[4]*M[8]-M[5]*M[7]) - M[1]*(M[3]*M[8]-M[5]*M[6]) + M[2]*(M[3]*M[7]-M[4]*M[6]);
}
static int broadcast_dim(int a, int b) {
    if (a == b) return a;
    if (a == 1) return b;
    if (b == 1) return a;
    return -1; /* incompatible */
}
static int64_t relu_i64(int64_t x) { return x > 0 ? x : 0; }
static int64_t clamp_i64(int64_t x, int64_t lo, int64_t hi) { return x < lo ? lo : (x > hi ? hi : x); }
static int64_t l1_norm(const int64_t *a, size_t n) {
    int64_t s = 0; for (size_t i = 0; i < n; i++) s += (a[i] < 0 ? -a[i] : a[i]); return s;
}
static int64_t l2_sq(const int64_t *a, size_t n) { return dot_i64(a, a, n); }
static int checked_stride(int r, int c, int *out) {
    if (r <= 0 || c <= 0 || r > 10000 || c > 10000) return 0;
    *out = r * c; return 1;
}

int main(void) {
    /* 1-6: dot product & orthogonal / collinear vectors */
    int64_t v1[4] = {1, 2, 3, 4}, v2[4] = {5, 6, 7, 8};
    CHECK(dot_i64(v1, v2, 4) == 70);
    int64_t o1[2] = {1, 0}, o2[2] = {0, 1};
    CHECK(dot_i64(o1, o2, 2) == 0);
    CHECK(l2_sq(v1, 4) == 30);
    CHECK(l1_norm((const int64_t[]){-3, 4, -5}, 3) == 12);
    CHECK(l1_norm((const int64_t[]){0, 0, 0}, 3) == 0);
    CHECK(dot_i64(v1, v1, 4) == l2_sq(v1, 4));

    /* 7-12: matrix multiply, identity, transpose, determinants */
    int64_t I[4] = {1, 0, 0, 1}, A[4] = {2, 3, 4, 5}, C[4];
    matmul_2x2(A, I, C);
    CHECK(C[0]==2 && C[1]==3 && C[2]==4 && C[3]==5);
    matmul_2x2(I, A, C);
    CHECK(C[0]==2 && C[1]==3 && C[2]==4 && C[3]==5);
    CHECK(det_2x2(I) == 1);
    CHECK(det_2x2(A) == -2);
    int64_t S[4] = {2, 4, 1, 2};
    CHECK(det_2x2(S) == 0); /* singular fail-closed */
    int64_t M3[9] = {6, 1, 1, 4, -2, 5, 2, 8, 7};
    CHECK(det_3x3(M3) == -306);

    /* 13-17: tensor broadcasting & shape/stride validation */
    CHECK(broadcast_dim(4, 4) == 4);
    CHECK(broadcast_dim(1, 8) == 8);
    CHECK(broadcast_dim(8, 1) == 8);
    CHECK(broadcast_dim(3, 5) == -1); /* fail-closed mismatch */
    int sz = 0;
    CHECK(checked_stride(16, 32, &sz) == 1 && sz == 512);
    CHECK(checked_stride(-1, 32, &sz) == 0);
    CHECK(checked_stride(20000, 20000, &sz) == 0);

    /* 18-21: activations & bounds */
    CHECK(relu_i64(-42) == 0);
    CHECK(relu_i64(42) == 42);
    CHECK(clamp_i64(150, 0, 100) == 100);
    CHECK(clamp_i64(-5, 0, 100) == 0);

    put_s("gs_behav_tensor_linear pass="); put_u64(g_pass);
    put_s(" fail="); put_u64(g_fail); put_s("\n");
    return g_fail == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile("call main\nmov %rax, %rdi\nmov $60, %eax\nsyscall\n");
}
