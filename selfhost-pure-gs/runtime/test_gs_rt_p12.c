/* Zero-libc Phase 12 stdlib selftest (pure SysV AMD64 freestanding) */
typedef unsigned char uint8_t;
typedef long int64_t;
typedef unsigned long uint64_t;

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

extern void gs_arena_init(Arena *a, uint8_t *buf, uint64_t cap);
extern int64_t gs_arena_append_cstr(Arena *a, const char *s);
extern int64_t gs_arena_append_u64_dec(Arena *a, uint64_t v);
extern int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t len);
extern int64_t gs_sys_unlink(const char *path);
extern void gs_sys_exit_group(int64_t code) __attribute__((noreturn));

extern int64_t gs_file_write_atomic(const char *path, const uint8_t *data, uint64_t len, int64_t mode);
extern int64_t gs_file_read_bounded(const char *path, uint8_t *buf, uint64_t cap);
extern const char *gs_env_get(char *const envp[], const char *key, uint64_t key_len, uint64_t *out_len);

static uint64_t g_pass = 0, g_fail = 0;

static int eq_n(const uint8_t *a, uint64_t n, const char *b) {
    uint64_t i = 0;
    while (b[i]) i++;
    if (i != n) return 0;
    for (uint64_t j = 0; j < n; j++) {
        if (a[j] != (uint8_t)b[j]) return 0;
    }
    return 1;
}

static void chk(int cond) {
    if (cond) g_pass++; else g_fail++;
}

static void run_tests(void) {
    const char *p = "/tmp/gs_rt_p12_test.dat";
    const char *msg1 = "hello-atomic-world";
    const char *msg2 = "replaced-content-12345";
    uint8_t rbuf[64];
    int64_t n;

    gs_sys_unlink(p);

    /* 1. Atomic write + bounded read */
    chk(gs_file_write_atomic(p, (const uint8_t *)msg1, 18, 0600) == 0);
    n = gs_file_read_bounded(p, rbuf, sizeof(rbuf));
    chk(n == 18 && eq_n(rbuf, 18, msg1));

    /* 2. Atomic overwrite replaces cleanly */
    chk(gs_file_write_atomic(p, (const uint8_t *)msg2, 22, 0644) == 0);
    n = gs_file_read_bounded(p, rbuf, sizeof(rbuf));
    chk(n == 22 && eq_n(rbuf, 22, msg2));

    /* 3. Bounded read rejects oversized file with -5 */
    chk(gs_file_read_bounded(p, rbuf, 10) == -5);

    /* 4. Non-regular file (directory) rejected with -1 */
    chk(gs_file_read_bounded("/tmp", rbuf, sizeof(rbuf)) == -1);

    /* 5. Invalid args rejected */
    chk(gs_file_write_atomic((const char *)0, (const uint8_t *)"x", 1, 0600) == -1);
    chk(gs_file_write_atomic("", (const uint8_t *)"x", 1, 0600) == -1);
    chk(gs_file_read_bounded((const char *)0, rbuf, sizeof(rbuf)) == -1);

    /* 6. Empty file write & read */
    chk(gs_file_write_atomic(p, (const uint8_t *)"", 0, 0600) == 0);
    n = gs_file_read_bounded(p, rbuf, sizeof(rbuf));
    chk(n == 0);

    gs_sys_unlink(p);

    /* 7. Missing file returns negative errno */
    chk(gs_file_read_bounded("/tmp/gs_rt_p12_definitely_missing_file", rbuf, sizeof(rbuf)) < 0);

    /* 8. gs_env_get */
    char *env[] = {
        "FOO=bar",
        "FOOBAR=baz",
        "EMPTY=",
        "PATH=",
        (char *)0
    };
    uint64_t vlen = 99;
    const char *val = gs_env_get(env, "FOO", 3, &vlen);
    chk(val != (const char *)0 && vlen == 3 && eq_n((const uint8_t *)val, vlen, "bar"));

    val = gs_env_get(env, "FOOBAR", 6, &vlen);
    chk(val != (const char *)0 && vlen == 3 && eq_n((const uint8_t *)val, vlen, "baz"));

    val = gs_env_get(env, "EMPTY", 5, &vlen);
    chk(val != (const char *)0 && vlen == 0);

    val = gs_env_get(env, "PATH", 4, &vlen);
    chk(val != (const char *)0 && vlen == 0);

    val = gs_env_get(env, "MISSING", 7, &vlen);
    chk(val == (const char *)0 && vlen == 0);

    /* safe with NULL envp / empty key / NULL out_len */
    chk(gs_env_get((char *const *)0, "PATH", 4, &vlen) == (const char *)0 && vlen == 0);
    chk(gs_env_get(env, "", 0, &vlen) == (const char *)0 && vlen == 0);
    val = gs_env_get(env, "FOO", 3, (uint64_t *)0);
    chk(val != (const char *)0 && eq_n((const uint8_t *)val, 3, "bar"));

    /* emit summary */
    uint8_t obuf[128];
    Arena o;
    gs_arena_init(&o, obuf, sizeof(obuf));
    gs_arena_append_cstr(&o, g_fail == 0 ? "GS_RT_P12_SELFTEST=PASS " : "GS_RT_P12_SELFTEST=FAIL ");
    gs_arena_append_u64_dec(&o, g_pass);
    gs_arena_append_cstr(&o, "/");
    gs_arena_append_u64_dec(&o, g_pass + g_fail);
    gs_arena_append_cstr(&o, "\n");
    gs_sys_write(1, o.base, o.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}

void _start(void) {
    run_tests();
}
