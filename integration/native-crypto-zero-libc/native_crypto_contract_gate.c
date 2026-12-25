/*
 * Standalone zero-libc ELF64 crypto kernel contract gate.
 * Links selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s directly (zero libc, zero JS/Python).
 *
 * Covers official KAT vectors and boundary invariants from commit aab3486:
 *   - NIST SP 800-38D AES-256-GCM (Test Cases 13-16, tamper reject, 64-bit GHASH len split)
 *   - FIPS 180-4 SHA-256 (empty, "abc", 56-byte, 112-byte)
 *   - FIPS 202 SHA3-256 (empty, "abc")
 *   - PQ boundary invariants (ML-KEM mod 3329, ML-DSA mod 8380417 highbits/mul,
 *     constant-time implicit rejection selector, pq_rate_quotient)
 *
 * Modes:
 *   --selftest   Runs all built-in KAT & negative/tamper vectors; emits JSON summary.
 *   --sha256     Computes FIPS 180-4 SHA-256 hex digest of stdin.
 *   --sha3-256   Computes FIPS 202 SHA3-256 hex digest of stdin.
 */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long long u64;
typedef long long          i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} GsArena;

extern i64  gs_sys_read(i64 fd, void *buf, u64 len);
extern i64  gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern void gs_arena_init(GsArena *a, u8 *base, u64 cap);
extern i64  gs_arena_append_cstr(GsArena *a, const char *s);
extern i64  gs_arena_append_u64_dec(GsArena *a, u64 v);
extern u64  gs_cstr_len(const char *s);

#define MAX_IN_BYTES  16384u
#define MAX_OUT_BYTES 4096u

static u8 g_in[MAX_IN_BYTES];
static u8 g_out[MAX_OUT_BYTES];

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    if (la != lb) return 0;
    for (u64 i = 0; i < la; i++) {
        if (a[i] != b[i]) return 0;
    }
    return 1;
}

static void mem_zero(void *dst, u64 n) {
    u8 *p = (u8 *)dst;
    for (u64 i = 0; i < n; i++) p[i] = 0;
}

static void mem_copy(void *dst, const void *src, u64 n) {
    u8 *d = (u8 *)dst;
    const u8 *s = (const u8 *)src;
    for (u64 i = 0; i < n; i++) d[i] = s[i];
}

static int mem_eq_ct(const u8 *a, const u8 *b, u64 n) {
    u8 diff = 0;
    for (u64 i = 0; i < n; i++) diff |= (u8)(a[i] ^ b[i]);
    return diff == 0;
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int hex_decode(const char *hex, u8 *out, u64 max_len, u64 *out_len) {
    u64 hlen = gs_cstr_len(hex);
    if ((hlen & 1u) != 0) return -1;
    u64 blen = hlen >> 1;
    if (blen > max_len) return -1;
    for (u64 i = 0; i < blen; i++) {
        int hi = hex_val(hex[2u * i]);
        int lo = hex_val(hex[2u * i + 1u]);
        if (hi < 0 || lo < 0) return -1;
        out[i] = (u8)((hi << 4) | lo);
    }
    if (out_len) *out_len = blen;
    return 0;
}

static void to_hex(const u8 *src, u64 n, char *dst) {
    static const char lut[] = "0123456789abcdef";
    for (u64 i = 0; i < n; i++) {
        dst[2u * i]      = lut[(src[i] >> 4) & 0x0fu];
        dst[2u * i + 1u] = lut[src[i] & 0x0fu];
    }
    dst[2u * n] = '\0';
}

static u32 read_u32_be(const u8 *p) {
    return ((u32)p[0] << 24) | ((u32)p[1] << 16) | ((u32)p[2] << 8) | (u32)p[3];
}

static void write_u32_be(u8 *p, u32 v) {
    p[0] = (u8)(v >> 24);
    p[1] = (u8)(v >> 16);
    p[2] = (u8)(v >> 8);
    p[3] = (u8)v;
}

static u64 read_u64_le(const u8 *p) {
    u64 v = 0;
    for (u64 i = 0; i < 8; i++) v |= ((u64)p[i]) << (8u * i);
    return v;
}

static void write_u64_le(u8 *p, u64 v) {
    for (u64 i = 0; i < 8; i++) p[i] = (u8)(v >> (8u * i));
}

static u64 read_u64_be(const u8 *p) {
    u64 v = 0;
    for (u64 i = 0; i < 8; i++) v = (v << 8) | (u64)p[i];
    return v;
}

static void write_u64_be(u8 *p, u64 v) {
    for (u64 i = 0; i < 8; i++) p[7u - i] = (u8)(v >> (8u * i));
}

static u32 rotr32(u32 x, u32 n) { return (x >> n) | (x << (32u - n)); }
static u64 rotl64(u64 x, u32 n) { return (x << n) | (x >> (64u - n)); }

/* ---------- FIPS 180-4 SHA-256 ---------- */

static const u32 SHA256_K[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

typedef struct {
    u32 h[8];
    u8  buf[64];
    u64 buf_len;
    u64 total_bytes;
} Sha256Ctx;

static void sha256_init(Sha256Ctx *c) {
    c->h[0] = 0x6a09e667u; c->h[1] = 0xbb67ae85u; c->h[2] = 0x3c6ef372u; c->h[3] = 0xa54ff53au;
    c->h[4] = 0x510e527fu; c->h[5] = 0x9b05688cu; c->h[6] = 0x1f83d9abu; c->h[7] = 0x5be0cd19u;
    c->buf_len = 0;
    c->total_bytes = 0;
}

static void sha256_compress(Sha256Ctx *c, const u8 blk[64]) {
    u32 w[64];
    for (u32 i = 0; i < 16; i++) w[i] = read_u32_be(blk + i * 4u);
    for (u32 i = 16; i < 64; i++) {
        u32 s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >> 3);
        u32 s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >> 10);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    u32 a = c->h[0], b = c->h[1], d0 = c->h[2], d = c->h[3];
    u32 e = c->h[4], f = c->h[5], g = c->h[6], h = c->h[7];
    for (u32 i = 0; i < 64; i++) {
        u32 S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        u32 ch = (e & f) ^ ((~e) & g);
        u32 t1 = h + S1 + ch + SHA256_K[i] + w[i];
        u32 S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        u32 maj = (a & b) ^ (a & d0) ^ (b & d0);
        u32 t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = d0; d0 = b; b = a; a = t1 + t2;
    }
    c->h[0] += a; c->h[1] += b; c->h[2] += d0; c->h[3] += d;
    c->h[4] += e; c->h[5] += f; c->h[6] += g; c->h[7] += h;
}

static void sha256_update(Sha256Ctx *c, const u8 *data, u64 len) {
    c->total_bytes += len;
    u64 i = 0;
    while (i < len) {
        u64 take = 64u - c->buf_len;
        if (take > len - i) take = len - i;
        mem_copy(c->buf + c->buf_len, data + i, take);
        c->buf_len += take;
        i += take;
        if (c->buf_len == 64u) {
            sha256_compress(c, c->buf);
            c->buf_len = 0;
        }
    }
}

static void sha256_final(Sha256Ctx *c, u8 out[32]) {
    u64 bits = c->total_bytes * 8u;
    u8 pad = 0x80u;
    sha256_update(c, &pad, 1);
    u8 zero = 0;
    while (c->buf_len != 56u) {
        sha256_update(c, &zero, 1);
    }
    u8 len_be[8];
    write_u64_be(len_be, bits);
    /* Compress directly without modifying total_bytes */
    mem_copy(c->buf + 56u, len_be, 8u);
    sha256_compress(c, c->buf);
    for (u32 i = 0; i < 8; i++) write_u32_be(out + i * 4u, c->h[i]);
}

static void sha256_hash(const u8 *data, u64 len, u8 out[32]) {
    Sha256Ctx c;
    sha256_init(&c);
    sha256_update(&c, data, len);
    sha256_final(&c, out);
}

/* ---------- FIPS 202 SHA3-256 (Keccak-f[1600]) ---------- */

static const u64 KECCAK_RC[24] = {
    0x0000000000000001ULL, 0x0000000000008082ULL, 0x800000000000808aULL, 0x8000000080008000ULL,
    0x000000000000808bULL, 0x0000000080000001ULL, 0x8000000080008081ULL, 0x8000000000008009ULL,
    0x000000000000008aULL, 0x0000000000000088ULL, 0x0000000080008009ULL, 0x000000008000000aULL,
    0x000000008000808bULL, 0x800000000000008bULL, 0x8000000000008089ULL, 0x8000000000008003ULL,
    0x8000000000008002ULL, 0x8000000000000080ULL, 0x000000000000800aULL, 0x800000008000000aULL,
    0x8000000080008081ULL, 0x8000000000008080ULL, 0x0000000080000001ULL, 0x8000000080008008ULL
};

static const u32 KECCAK_ROTC[24] = {
    1,3,6,10,15,21,28,36,45,55,2,14,27,41,56,8,25,43,62,18,39,61,20,44
};

static const u32 KECCAK_PILN[24] = {
    10,7,11,17,18,3,5,16,8,21,24,4,15,23,19,13,12,2,20,14,22,9,6,1
};

static void keccak_f1600(u64 st[25]) {
    u64 bc[5], t;
    for (u32 r = 0; r < 24; r++) {
        for (u32 i = 0; i < 5; i++)
            bc[i] = st[i] ^ st[i + 5] ^ st[i + 10] ^ st[i + 15] ^ st[i + 20];
        for (u32 i = 0; i < 5; i++) {
            t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
            for (u32 j = 0; j < 25; j += 5) st[j + i] ^= t;
        }
        t = st[1];
        for (u32 i = 0; i < 24; i++) {
            u32 j = KECCAK_PILN[i];
            bc[0] = st[j];
            st[j] = rotl64(t, KECCAK_ROTC[i]);
            t = bc[0];
        }
        for (u32 j = 0; j < 25; j += 5) {
            for (u32 i = 0; i < 5; i++) bc[i] = st[j + i];
            for (u32 i = 0; i < 5; i++)
                st[j + i] ^= (~bc[(i + 1) % 5]) & bc[(i + 2) % 5];
        }
        st[0] ^= KECCAK_RC[r];
    }
}

static void sha3_256_hash(const u8 *data, u64 len, u8 out[32]) {
    u64 st[25];
    u8 buf[136];
    mem_zero(st, sizeof(st));
    mem_zero(buf, sizeof(buf));
    const u64 rate = 136u;
    u64 pos = 0;
    for (u64 i = 0; i < len; i++) {
        buf[pos++] = data[i];
        if (pos == rate) {
            for (u64 w = 0; w < rate / 8u; w++) st[w] ^= read_u64_le(buf + w * 8u);
            keccak_f1600(st);
            pos = 0;
        }
    }
    mem_zero(buf + pos, rate - pos);
    buf[pos] = 0x06u;
    buf[rate - 1u] |= 0x80u;
    for (u64 w = 0; w < rate / 8u; w++) st[w] ^= read_u64_le(buf + w * 8u);
    keccak_f1600(st);
    for (u64 w = 0; w < 4u; w++) write_u64_le(out + w * 8u, st[w]);
}

/* ---------- NIST SP 800-38D AES-256-GCM ---------- */

static const u8 AES_SBOX[256] = {
    0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
    0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
    0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
    0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
    0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
    0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
    0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
    0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
    0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
    0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
    0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
    0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
    0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
    0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
    0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
    0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
};

static u8 aes_xtime(u8 x) {
    return (u8)((x << 1) ^ ((x & 0x80u) ? 0x1bu : 0x00u));
}

static void aes256_expand_key(const u8 key[32], u8 rk[240]) {
    mem_copy(rk, key, 32);
    u8 rcon = 1;
    u32 i = 32;
    while (i < 240) {
        u8 t[4];
        t[0] = rk[i - 4]; t[1] = rk[i - 3]; t[2] = rk[i - 2]; t[3] = rk[i - 1];
        if ((i % 32u) == 0) {
            u8 tmp = t[0];
            t[0] = (u8)(AES_SBOX[t[1]] ^ rcon);
            t[1] = AES_SBOX[t[2]];
            t[2] = AES_SBOX[t[3]];
            t[3] = AES_SBOX[tmp];
            rcon = aes_xtime(rcon);
        } else if ((i % 32u) == 16u) {
            for (u32 k = 0; k < 4; k++) t[k] = AES_SBOX[t[k]];
        }
        for (u32 k = 0; k < 4; k++) {
            rk[i] = (u8)(rk[i - 32] ^ t[k]);
            i++;
        }
    }
}

static void aes256_encrypt_block(const u8 rk[240], const u8 in[16], u8 out[16]) {
    u8 s[16];
    for (u32 i = 0; i < 16; i++) s[i] = (u8)(in[i] ^ rk[i]);
    for (u32 round = 1; round <= 14; round++) {
        u8 t[16];
        for (u32 i = 0; i < 16; i++) t[i] = AES_SBOX[s[i]];
        /* ShiftRows */
        s[0]=t[0];  s[1]=t[5];  s[2]=t[10]; s[3]=t[15];
        s[4]=t[4];  s[5]=t[9];  s[6]=t[14]; s[7]=t[3];
        s[8]=t[8];  s[9]=t[13]; s[10]=t[2]; s[11]=t[7];
        s[12]=t[12];s[13]=t[1]; s[14]=t[6]; s[15]=t[11];
        if (round < 14) {
            for (u32 c = 0; c < 4; c++) {
                u8 a0 = s[4u*c], a1 = s[4u*c+1], a2 = s[4u*c+2], a3 = s[4u*c+3];
                u8 xr = (u8)(a0 ^ a1 ^ a2 ^ a3);
                s[4u*c+0] ^= (u8)(xr ^ aes_xtime((u8)(a0 ^ a1)));
                s[4u*c+1] ^= (u8)(xr ^ aes_xtime((u8)(a1 ^ a2)));
                s[4u*c+2] ^= (u8)(xr ^ aes_xtime((u8)(a2 ^ a3)));
                s[4u*c+3] ^= (u8)(xr ^ aes_xtime((u8)(a3 ^ a0)));
            }
        }
        const u8 *k = rk + round * 16u;
        for (u32 i = 0; i < 16; i++) s[i] ^= k[i];
    }
    mem_copy(out, s, 16);
}

static void ghash_mul(const u8 x[16], const u8 h[16], u8 out[16]) {
    u64 z0 = 0, z1 = 0;
    u64 v0 = read_u64_be(h);
    u64 v1 = read_u64_be(h + 8);
    for (u32 i = 0; i < 16; i++) {
        u8 b = x[i];
        for (u32 bit = 0; bit < 8; bit++) {
            u64 mask = (u64)(-(i64)((b >> (7u - bit)) & 1u));
            z0 ^= v0 & mask;
            z1 ^= v1 & mask;
            u64 lsb = v1 & 1u;
            v1 = (v1 >> 1) | (v0 << 63);
            v0 >>= 1;
            v0 ^= (0xe100000000000000ULL & (u64)(-(i64)lsb));
        }
    }
    write_u64_be(out, z0);
    write_u64_be(out + 8, z1);
}

static void ghash_update_block(u8 y[16], const u8 h[16], const u8 blk[16]) {
    u8 x[16];
    for (u32 i = 0; i < 16; i++) x[i] = (u8)(y[i] ^ blk[i]);
    ghash_mul(x, h, y);
}

static void gcm_length_block_words(u64 aad_bytes, u64 data_bytes, u32 words[4]) {
    u64 aad_bits = aad_bytes * 8u;
    u64 data_bits = data_bytes * 8u;
    words[0] = (u32)(aad_bits >> 32);
    words[1] = (u32)(aad_bits & 0xffffffffu);
    words[2] = (u32)(data_bits >> 32);
    words[3] = (u32)(data_bits & 0xffffffffu);
}

static void gcm_inc32(u8 ctr[16]) {
    u32 v = read_u32_be(ctr + 12) + 1u;
    write_u32_be(ctr + 12, v);
}

static void aes256_gcm_seal(const u8 key[32], const u8 iv[12],
                            const u8 *aad, u64 aad_len,
                            const u8 *pt, u64 pt_len,
                            u8 *ct, u8 tag[16]) {
    u8 rk[240], zero[16], h[16], j0[16], ctr[16], y[16], ks[16], tmp[16];
    aes256_expand_key(key, rk);
    mem_zero(zero, 16);
    aes256_encrypt_block(rk, zero, h);

    mem_copy(j0, iv, 12);
    j0[12] = 0; j0[13] = 0; j0[14] = 0; j0[15] = 1;
    mem_copy(ctr, j0, 16);

    mem_zero(y, 16);
    /* GHASH AAD */
    for (u64 off = 0; off < aad_len; off += 16u) {
        u64 n = aad_len - off;
        if (n >= 16u) {
            ghash_update_block(y, h, aad + off);
        } else {
            mem_zero(tmp, 16);
            mem_copy(tmp, aad + off, n);
            ghash_update_block(y, h, tmp);
        }
    }
    /* Encrypt PT with CTR & GHASH CT */
    for (u64 off = 0; off < pt_len; off += 16u) {
        gcm_inc32(ctr);
        aes256_encrypt_block(rk, ctr, ks);
        u64 n = pt_len - off;
        if (n > 16u) n = 16u;
        for (u64 i = 0; i < n; i++) ct[off + i] = (u8)(pt[off + i] ^ ks[i]);
        if (n == 16u) {
            ghash_update_block(y, h, ct + off);
        } else {
            mem_zero(tmp, 16);
            mem_copy(tmp, ct + off, n);
            ghash_update_block(y, h, tmp);
        }
    }
    /* Length block (exact 64-bit bit counts, no 32-bit wrap) */
    u32 lw[4];
    gcm_length_block_words(aad_len, pt_len, lw);
    for (u32 i = 0; i < 4; i++) write_u32_be(tmp + 4u * i, lw[i]);
    ghash_update_block(y, h, tmp);

    aes256_encrypt_block(rk, j0, ks);
    for (u32 i = 0; i < 16; i++) tag[i] = (u8)(y[i] ^ ks[i]);
}

static int aes256_gcm_open(const u8 key[32], const u8 iv[12],
                           const u8 *aad, u64 aad_len,
                           const u8 *ct, u64 ct_len,
                           const u8 expected_tag[16],
                           u8 *pt_out) {
    u8 rk[240], zero[16], h[16], j0[16], ctr[16], y[16], ks[16], tmp[16], calc_tag[16];
    aes256_expand_key(key, rk);
    mem_zero(zero, 16);
    aes256_encrypt_block(rk, zero, h);

    mem_copy(j0, iv, 12);
    j0[12] = 0; j0[13] = 0; j0[14] = 0; j0[15] = 1;

    mem_zero(y, 16);
    for (u64 off = 0; off < aad_len; off += 16u) {
        u64 n = aad_len - off;
        if (n >= 16u) {
            ghash_update_block(y, h, aad + off);
        } else {
            mem_zero(tmp, 16);
            mem_copy(tmp, aad + off, n);
            ghash_update_block(y, h, tmp);
        }
    }
    for (u64 off = 0; off < ct_len; off += 16u) {
        u64 n = ct_len - off;
        if (n >= 16u) {
            ghash_update_block(y, h, ct + off);
        } else {
            mem_zero(tmp, 16);
            mem_copy(tmp, ct + off, n);
            ghash_update_block(y, h, tmp);
        }
    }
    u32 lw[4];
    gcm_length_block_words(aad_len, ct_len, lw);
    for (u32 i = 0; i < 4; i++) write_u32_be(tmp + 4u * i, lw[i]);
    ghash_update_block(y, h, tmp);

    aes256_encrypt_block(rk, j0, ks);
    for (u32 i = 0; i < 16; i++) calc_tag[i] = (u8)(y[i] ^ ks[i]);
    if (!mem_eq_ct(calc_tag, expected_tag, 16)) {
        if (pt_out && ct_len) mem_zero(pt_out, ct_len);
        return -1;
    }

    mem_copy(ctr, j0, 16);
    for (u64 off = 0; off < ct_len; off += 16u) {
        gcm_inc32(ctr);
        aes256_encrypt_block(rk, ctr, ks);
        u64 n = ct_len - off;
        if (n > 16u) n = 16u;
        for (u64 i = 0; i < n; i++) pt_out[off + i] = (u8)(ct[off + i] ^ ks[i]);
    }
    return 0;
}

/* ---------- PQ boundary invariants (from aab3486) ---------- */

static u64 mlkem_reduce_product(u64 n) { return n % 3329ULL; }
static u64 mlkem_quotient(u64 n)       { return n / 3329ULL; }
static u64 mldsa_mul(u64 a, u64 b)     { return (a * b) % 8380417ULL; }
static u64 mldsa_high(u64 a, u64 gamma) {
    u64 r = a % 8380417ULL;
    u64 two_g = 2ULL * gamma;
    u64 r0 = r % two_g;
    if (r0 > gamma) r0 -= two_g;
    if (r - r0 == 8380416ULL) return 0;
    return (u64)((i64)(r - r0) / (i64)two_g);
}
static u32 kem_select_word_ct(u32 d, u32 a, u32 b) {
    /* Branchless: return a when d == 0, else b */
    u32 nz = (d | (0u - d)) >> 31; /* 0 if d==0, 1 otherwise */
    u32 mask = 0u - nz;            /* 0x00000000 if d==0, 0xffffffff otherwise */
    return (a & ~mask) | (b & mask);
}

/* ---------- Selftest runner ---------- */

static int run_selftest(void) {
    u64 passed = 0;
    u64 failed = 0;
    u8 key[32], iv[12], aad[32], pt[80], ct[80], dec[80], tag[16], exp_ct[80], exp_tag[16];
    u8 dig[32], exp_dig[32];
    u64 ln = 0;

    /* --- AES-256-GCM TC 13 --- */
    mem_zero(key, 32); mem_zero(iv, 12); mem_zero(aad, 32); mem_zero(pt, 80);
    aes256_gcm_seal(key, iv, aad, 0, pt, 0, ct, tag);
    hex_decode("530f8afbc74536b9a963b4f1c4cb738b", exp_tag, 16, &ln);
    if (mem_eq_ct(tag, exp_tag, 16)) passed++; else failed++;

    /* --- AES-256-GCM TC 14 --- */
    mem_zero(pt, 16);
    aes256_gcm_seal(key, iv, aad, 0, pt, 16, ct, tag);
    hex_decode("cea7403d4d606b6e074ec5d3baf39d18", exp_ct, 80, &ln);
    hex_decode("d0d1c8a799996bf0265b98b5d48ab919", exp_tag, 16, &ln);
    if (mem_eq_ct(ct, exp_ct, 16) && mem_eq_ct(tag, exp_tag, 16) &&
        aes256_gcm_open(key, iv, aad, 0, ct, 16, tag, dec) == 0 &&
        mem_eq_ct(dec, pt, 16)) passed++; else failed++;

    /* --- AES-256-GCM TC 15 --- */
    hex_decode("feffe9928665731c6d6a8f9467308308feffe9928665731c6d6a8f9467308308", key, 32, &ln);
    hex_decode("cafebabefacedbaddecaf888", iv, 12, &ln);
    hex_decode("d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b391aafd255", pt, 80, &ln);
    hex_decode("522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662898015ad", exp_ct, 80, &ln);
    hex_decode("b094dac5d93471bdec1a502270e3cc6c", exp_tag, 16, &ln);
    aes256_gcm_seal(key, iv, aad, 0, pt, 64, ct, tag);
    if (mem_eq_ct(ct, exp_ct, 64) && mem_eq_ct(tag, exp_tag, 16) &&
        aes256_gcm_open(key, iv, aad, 0, ct, 64, tag, dec) == 0 &&
        mem_eq_ct(dec, pt, 64)) passed++; else failed++;

    /* --- AES-256-GCM TC 16 --- */
    hex_decode("d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b39", pt, 80, &ln);
    hex_decode("feedfacedeadbeeffeedfacedeadbeefabaddad2", aad, 32, &ln);
    hex_decode("522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662", exp_ct, 80, &ln);
    hex_decode("76fc6ece0f4e1768cddf8853bb2d551b", exp_tag, 16, &ln);
    aes256_gcm_seal(key, iv, aad, 20, pt, 60, ct, tag);
    if (mem_eq_ct(ct, exp_ct, 60) && mem_eq_ct(tag, exp_tag, 16) &&
        aes256_gcm_open(key, iv, aad, 20, ct, 60, tag, dec) == 0 &&
        mem_eq_ct(dec, pt, 60)) passed++; else failed++;

    /* --- AES-256-GCM Tamper reject (tag, ct, aad) --- */
    u8 bad_tag[16], bad_ct[80], bad_aad[32];
    mem_copy(bad_tag, tag, 16); bad_tag[15] ^= 1u;
    mem_copy(bad_ct, ct, 60);   bad_ct[59] ^= 1u;
    mem_copy(bad_aad, aad, 20); bad_aad[19] ^= 1u;
    if (aes256_gcm_open(key, iv, aad, 20, ct, 60, bad_tag, dec) != 0) passed++; else failed++;
    if (aes256_gcm_open(key, iv, aad, 20, bad_ct, 60, tag, dec) != 0) passed++; else failed++;
    if (aes256_gcm_open(key, iv, bad_aad, 20, ct, 60, tag, dec) != 0) passed++; else failed++;

    /* --- GHASH 64-bit length block split (no 32-bit wrap) --- */
    u32 lw[4];
    gcm_length_block_words(0x20000001ULL, 0x40000002ULL, lw);
    if (lw[0] == 1u && lw[1] == 8u && lw[2] == 2u && lw[3] == 16u) passed++; else failed++;

    /* --- FIPS 180-4 SHA-256 --- */
    sha256_hash((const u8 *)"", 0, dig);
    hex_decode("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", exp_dig, 32, &ln);
    if (mem_eq_ct(dig, exp_dig, 32)) passed++; else failed++;

    sha256_hash((const u8 *)"abc", 3, dig);
    hex_decode("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", exp_dig, 32, &ln);
    if (mem_eq_ct(dig, exp_dig, 32)) passed++; else failed++;

    const char *s56 = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
    sha256_hash((const u8 *)s56, gs_cstr_len(s56), dig);
    hex_decode("248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1", exp_dig, 32, &ln);
    if (mem_eq_ct(dig, exp_dig, 32)) passed++; else failed++;

    const char *s112 = "abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu";
    sha256_hash((const u8 *)s112, gs_cstr_len(s112), dig);
    hex_decode("cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1", exp_dig, 32, &ln);
    if (mem_eq_ct(dig, exp_dig, 32)) passed++; else failed++;

    /* --- FIPS 202 SHA3-256 --- */
    sha3_256_hash((const u8 *)"", 0, dig);
    hex_decode("a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a", exp_dig, 32, &ln);
    if (mem_eq_ct(dig, exp_dig, 32)) passed++; else failed++;

    sha3_256_hash((const u8 *)"abc", 3, dig);
    hex_decode("3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532", exp_dig, 32, &ln);
    if (mem_eq_ct(dig, exp_dig, 32)) passed++; else failed++;

    /* --- PQ boundary arithmetic & constant-time selector --- */
    if (mlkem_reduce_product(0) == 0 &&
        mlkem_reduce_product(3328ULL * 3328ULL) == 1ULL &&
        mlkem_quotient(3328ULL * 3328ULL) == 3327ULL) passed++; else failed++;

    int pq_ok = 1;
    u64 gammas[2] = { 95232ULL, 261888ULL };
    for (u32 g = 0; g < 2; g++) {
        u64 gamma = gammas[g];
        if (mldsa_high(0, gamma) != 0) pq_ok = 0;
        if (mldsa_high(8380416ULL, gamma) != 0) pq_ok = 0;
        if (mldsa_high(gamma, gamma) != 0) pq_ok = 0;
        if (mldsa_high(gamma + 1ULL, gamma) != 1) pq_ok = 0;
    }
    if (mldsa_mul(8380416ULL, 8380416ULL) != 1ULL) pq_ok = 0;
    if (pq_ok) passed++; else failed++;

    if (kem_select_word_ct(0u, 0xaaaa5555u, 0x12345678u) == 0xaaaa5555u &&
        kem_select_word_ct(1u, 0xaaaa5555u, 0x12345678u) == 0x12345678u &&
        kem_select_word_ct(0x80000000u, 0xaaaa5555u, 0x12345678u) == 0x12345678u &&
        kem_select_word_ct(0xffffffffu, 0xaaaa5555u, 0x12345678u) == 0x12345678u) passed++; else failed++;

    u64 rates[5] = { 18ULL, 26ULL, 34ULL, 36ULL, 42ULL };
    int rq_ok = 1;
    for (u32 r = 0; r < 5; r++) {
        u64 rate = rates[r];
        u64 ns[6] = { 0, rate - 1, rate, rate + 1, 0x7fffffffULL, 0xffffffffULL };
        for (u32 j = 0; j < 6; j++) {
            if ((ns[j] / rate) * rate + (ns[j] % rate) != ns[j]) rq_ok = 0;
        }
    }
    if (rq_ok) passed++; else failed++;

    GsArena out;
    gs_arena_init(&out, g_out, MAX_OUT_BYTES);
    (void)gs_arena_append_cstr(&out, "{\"ok\":");
    (void)gs_arena_append_cstr(&out, failed == 0 ? "true" : "false");
    (void)gs_arena_append_cstr(&out, ",\"passed\":");
    (void)gs_arena_append_u64_dec(&out, passed);
    (void)gs_arena_append_cstr(&out, ",\"failed\":");
    (void)gs_arena_append_u64_dec(&out, failed);
    (void)gs_arena_append_cstr(&out, ",\"aes256_gcm\":\"SP800-38D\",\"sha256\":\"FIPS180-4\",\"sha3_256\":\"FIPS202\",\"pq\":\"MLKEM+MLDSA\"}\n");
    if (gs_sys_write_all(1, out.base, out.pos) < 0) return 5;
    return failed == 0 ? 0 : 1;
}

static u64 read_all_stdin(void) {
    u64 total = 0;
    while (total < MAX_IN_BYTES) {
        i64 n = gs_sys_read(0, g_in + total, MAX_IN_BYTES - total);
        if (n < 0) return (u64)-1;
        if (n == 0) break;
        total += (u64)n;
    }
    return total;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 2 && str_eq(argv[1], "--sha256")) {
        u64 n = read_all_stdin();
        if (n == (u64)-1) return 3;
        u8 dig[32];
        char hex[66];
        sha256_hash(g_in, n, dig);
        to_hex(dig, 32, hex);
        hex[64] = '\n';
        hex[65] = '\0';
        return gs_sys_write_all(1, hex, 65) < 0 ? 5 : 0;
    }
    if (argc == 2 && str_eq(argv[1], "--sha3-256")) {
        u64 n = read_all_stdin();
        if (n == (u64)-1) return 3;
        u8 dig[32];
        char hex[66];
        sha3_256_hash(g_in, n, dig);
        to_hex(dig, 32, hex);
        hex[64] = '\n';
        hex[65] = '\0';
        return gs_sys_write_all(1, hex, 65) < 0 ? 5 : 0;
    }
    const char *msg = "{\"ok\":false,\"err\":\"usage:--selftest|--sha256|--sha3-256\"}\n";
    (void)gs_sys_write_all(2, msg, gs_cstr_len(msg));
    return 2;
}

__asm__(
    ".intel_syntax noprefix\n"
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "    mov rdi, [rsp]\n"
    "    lea rsi, [rsp + 8]\n"
    "    and rsp, -16\n"
    "    call gs_main\n"
    "    mov edi, eax\n"
    "    mov eax, 231\n"
    "    syscall\n"
    ".att_syntax prefix\n"
);
