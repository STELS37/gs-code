/* Zero-libc ELF64 differential parity verifier for test-mjs-core-gate (replaces node --input-type=module).
 * Verifies 13 RFC vectors: 3 SHA-256, 1 HMAC-SHA256, 7 Base64, 2 RFC3339 timestamps.
 */
typedef unsigned char u8;
typedef unsigned long u64;
typedef long i64;

extern i64  gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hmac_sha256(const u8 *key, u64 key_len, const u8 *msg, u64 msg_len, u8 out[32]);
extern i64  gs_ct_eq(const u8 *a, const u8 *b, u64 len);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);
extern u64  gs_b64_encode(const u8 *src, u64 len, u8 *dst);
extern i64  gs_fmt_rfc3339_utc(i64 epoch_sec, u8 *out, u64 cap);

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static void wstr(i64 fd, const char *s) {
    gs_sys_write_all(fd, s, slen(s));
}

static int check_sha(const char *msg, const char *exp_hex) {
    u8 d[32], hx[64];
    gs_sha256((const u8 *)msg, slen(msg), d);
    gs_hex_encode(d, 32, hx);
    return gs_ct_eq(hx, (const u8 *)exp_hex, 64) == 1;
}

static int check_hmac(const char *key, const char *msg, const char *exp_hex) {
    u8 d[32], hx[64];
    gs_hmac_sha256((const u8 *)key, slen(key), (const u8 *)msg, slen(msg), d);
    gs_hex_encode(d, 32, hx);
    return gs_ct_eq(hx, (const u8 *)exp_hex, 64) == 1;
}

static int check_b64(const char *in, const char *exp) {
    u8 out[64];
    u64 el = slen(exp);
    u64 n = gs_b64_encode((const u8 *)in, slen(in), out);
    return n == el && (el == 0 || gs_ct_eq(out, (const u8 *)exp, el) == 1);
}

static int check_rfc3339(i64 epoch, const char *exp) {
    u8 out[32];
    i64 n = gs_fmt_rfc3339_utc(epoch, out, sizeof(out));
    u64 el = slen(exp);
    return n == (i64)el && gs_ct_eq(out, (const u8 *)exp, el) == 1;
}

int gs_main(void) {
    int ok = 0;
    ok += check_sha("", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    ok += check_sha("abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    ok += check_sha("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq", "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
    ok += check_hmac("Jefe", "what do ya want for nothing?", "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    ok += check_b64("", "");
    ok += check_b64("f", "Zg==");
    ok += check_b64("fo", "Zm8=");
    ok += check_b64("foo", "Zm9v");
    ok += check_b64("foob", "Zm9vYg==");
    ok += check_b64("fooba", "Zm9vYmE=");
    ok += check_b64("foobar", "Zm9vYmFy");
    ok += check_rfc3339(1709164800, "2024-02-29T00:00:00Z");
    ok += check_rfc3339(1798156800, "2026-12-25T00:00:00Z");

    if (ok == 13) {
        wstr(1, "ZERO_LIBC_DIFF_PARITY=PASS vectors=13/13\n");
        return 0;
    }
    wstr(2, "ZERO_LIBC_DIFF_PARITY=FAIL\n");
    return 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %rbp, %rbp\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "mov $231, %eax\n"
        "syscall\n"
    );
}
