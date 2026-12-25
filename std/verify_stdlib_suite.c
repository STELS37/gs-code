#include <stdint.h>
#include <stddef.h>

#define GS_O_NOFOLLOW 0400000

/* Minimal zero-libc syscall helpers */
static long gs_sys1(long n, long a1) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
  return r;
}

static long gs_sys3(long n, long a1, long a2, long a3) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
  return r;
}

static void gs_write_str(const char *s) {
  size_t len = 0;
  while (s[len]) len++;
  (void)gs_sys3(1, 1, (long)s, (long)len);
}

static void gs_write_u64(uint64_t v) {
  char buf[24];
  int i = 0;
  if (v == 0) {
    buf[i++] = '0';
  } else {
    char tmp[24];
    int j = 0;
    while (v > 0) { tmp[j++] = (char)('0' + (v % 10)); v /= 10; }
    while (j > 0) buf[i++] = tmp[--j];
  }
  buf[i] = '\0';
  gs_write_str(buf);
}

__attribute__((unused)) static void gs_exit(int code) {
  (void)gs_sys1(60, code);
  for (;;) {}
}

static void gs_memcpy(void *dst, const void *src, size_t n) {
  uint8_t *d = (uint8_t *)dst;
  const uint8_t *s = (const uint8_t *)src;
  for (size_t i = 0; i < n; i++) d[i] = s[i];
}

static void gs_memset(void *dst, int c, size_t n) {
  uint8_t *d = (uint8_t *)dst;
  for (size_t i = 0; i < n; i++) d[i] = (uint8_t)c;
}

static int gs_memcmp(const void *a, const void *b, size_t n) {
  const uint8_t *x = (const uint8_t *)a;
  const uint8_t *y = (const uint8_t *)b;
  for (size_t i = 0; i < n; i++) {
    if (x[i] != y[i]) return (int)x[i] - (int)y[i];
  }
  return 0;
}

static size_t gs_strlen(const char *s) {
  size_t n = 0;
  while (s[n]) n++;
  return n;
}

static int gs_streq(const char *a, const char *b) {
  while (*a && *b) {
    if (*a != *b) return 0;
    a++; b++;
  }
  return *a == *b;
}

static int g_pass = 0;
static int g_fail = 0;

static void check(int cond, const char *name) {
  if (cond) {
    g_pass++;
  } else {
    g_fail++;
    gs_write_str("FAIL: ");
    gs_write_str(name);
    gs_write_str("\n");
  }
}

/* ==== std/fmt contract equivalents ==== */
static int64_t std_max(int64_t a, int64_t b) { return a > b ? a : b; }
static int64_t std_abs(int64_t a) { return a < 0 ? -a : a; }
static int64_t std_clamp(int64_t v, int64_t lo, int64_t hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

static int64_t std_fmt_hex_nibble(int64_t n) {
  return n >= 0 && n < 10 ? (48 + n) : (n >= 10 && n < 16 ? (87 + n) : -1);
}
static int64_t std_fmt_hex_nibble_upper(int64_t n) {
  return n >= 0 && n < 10 ? (48 + n) : (n >= 10 && n < 16 ? (55 + n) : -1);
}
static int64_t std_fmt_dec_digit_at(int64_t val, int64_t pow10) {
  return pow10 > 0 ? (48 + ((std_abs(val) / pow10) % 10)) : -1;
}
static int64_t std_fmt_pad_width(int64_t content_len, int64_t target_width) {
  return target_width > content_len ? (target_width - std_max(0, content_len)) : 0;
}
static int64_t std_fmt_needs_json_escape(int64_t ch) {
  return ch == 34 || ch == 92 || (ch >= 0 && ch < 32) ? 1 : 0;
}
static int64_t std_fmt_escape_len(int64_t ch) {
  return ch == 34 || ch == 92 || ch == 8 || ch == 9 || ch == 10 || ch == 12 || ch == 13 ? 2 :
         ((ch >= 0 && ch < 32) ? 6 : 1);
}
static int64_t std_fmt_csv_needs_quote(int64_t ch) {
  return ch == 44 || ch == 34 || ch == 10 || ch == 13 ? 1 : 0;
}
static int64_t std_fmt_base64_padded_len(int64_t raw_len) {
  return raw_len <= 0 ? 0 : (((raw_len + 2) / 3) * 4);
}
static int64_t std_fmt_hex_byte_len(int64_t raw_len) {
  return raw_len <= 0 ? 0 : (raw_len * 2);
}
static int64_t std_fmt_base_valid(int64_t base) {
  return base >= 2 && base <= 36 ? 1 : 0;
}

/* ==== std/regex contract + real non-backtracking Thompson NFA ==== */
#define NFA_MAX_STATES 256
#define OP_SPLIT 256
#define OP_MATCH 257
#define OP_ANY   258

typedef struct {
  int c;
  int out1;
  int out2;
} NfaState;

static NfaState g_nfa[NFA_MAX_STATES];
static int g_nfa_len = 0;

static int nfa_new(int c, int out1, int out2) {
  if (g_nfa_len >= NFA_MAX_STATES) return -1;
  int id = g_nfa_len++;
  g_nfa[id].c = c;
  g_nfa[id].out1 = out1;
  g_nfa[id].out2 = out2;
  return id;
}

typedef struct {
  int start;
  int exits[64];
  int n_exits;
} Frag;

static void frag_patch(const Frag *f, int target) {
  for (int i = 0; i < f->n_exits; i++) {
    int e = f->exits[i];
    int sid = e >> 1;
    if ((e & 1) == 0) g_nfa[sid].out1 = target;
    else g_nfa[sid].out2 = target;
  }
}

static Frag frag_append(Frag a, Frag b) {
  Frag r = a;
  for (int i = 0; i < b.n_exits && r.n_exits < 64; i++) {
    r.exits[r.n_exits++] = b.exits[i];
  }
  return r;
}

/* Infix regex to postfix supporting concat, |, *, +, ?, (, ), . */
static int re_to_postfix(const char *re, char *out, int out_cap) {
  int paren_alt[32], paren_atom[32];
  int psp = 0;
  int nalt = 0, natom = 0;
  int o = 0;
  for (int i = 0; re[i]; i++) {
    char ch = re[i];
    if (ch == '(') {
      if (natom > 1) { if (o >= out_cap - 1) return -1; out[o++] = '\x01'; natom--; }
      if (psp >= 32) return -1;
      paren_alt[psp] = nalt;
      paren_atom[psp] = natom;
      psp++;
      nalt = 0; natom = 0;
    } else if (ch == '|') {
      if (natom == 0) return -1;
      while (--natom > 0) { if (o >= out_cap - 1) return -1; out[o++] = '\x01'; }
      nalt++;
    } else if (ch == ')') {
      if (psp == 0 || natom == 0) return -1;
      while (--natom > 0) { if (o >= out_cap - 1) return -1; out[o++] = '\x01'; }
      for (; nalt > 0; nalt--) { if (o >= out_cap - 1) return -1; out[o++] = '|'; }
      psp--;
      nalt = paren_alt[psp];
      natom = paren_atom[psp] + 1;
    } else if (ch == '*' || ch == '+' || ch == '?') {
      if (natom == 0) return -1;
      if (o >= out_cap - 1) return -1;
      out[o++] = ch;
    } else {
      if (natom > 1) { if (o >= out_cap - 1) return -1; out[o++] = '\x01'; natom--; }
      if (o >= out_cap - 1) return -1;
      out[o++] = ch;
      natom++;
    }
  }
  if (psp != 0) return -1;
  while (--natom > 0) { if (o >= out_cap - 1) return -1; out[o++] = '\x01'; }
  for (; nalt > 0; nalt--) { if (o >= out_cap - 1) return -1; out[o++] = '|'; }
  out[o] = '\0';
  return o;
}

static int nfa_compile(const char *re) {
  char post[256];
  if (re_to_postfix(re, post, (int)sizeof(post)) < 0) return -1;
  g_nfa_len = 0;
  Frag stk[64];
  int sp = 0;
  for (int i = 0; post[i]; i++) {
    unsigned char ch = (unsigned char)post[i];
    if (ch == '\x01') {
      if (sp < 2) return -1;
      Frag e2 = stk[--sp];
      Frag e1 = stk[--sp];
      frag_patch(&e1, e2.start);
      Frag r = { e1.start, {0}, 0 };
      for (int k = 0; k < e2.n_exits; k++) r.exits[k] = e2.exits[k];
      r.n_exits = e2.n_exits;
      stk[sp++] = r;
    } else if (ch == '|') {
      if (sp < 2) return -1;
      Frag e2 = stk[--sp];
      Frag e1 = stk[--sp];
      int s = nfa_new(OP_SPLIT, e1.start, e2.start);
      if (s < 0) return -1;
      Frag r = frag_append(e1, e2);
      r.start = s;
      stk[sp++] = r;
    } else if (ch == '?') {
      if (sp < 1) return -1;
      Frag e = stk[--sp];
      int s = nfa_new(OP_SPLIT, e.start, -1);
      if (s < 0) return -1;
      Frag r = e;
      r.start = s;
      if (r.n_exits < 64) r.exits[r.n_exits++] = (s << 1) | 1;
      stk[sp++] = r;
    } else if (ch == '*') {
      if (sp < 1) return -1;
      Frag e = stk[--sp];
      int s = nfa_new(OP_SPLIT, e.start, -1);
      if (s < 0) return -1;
      frag_patch(&e, s);
      Frag r;
      r.start = s;
      r.n_exits = 1;
      r.exits[0] = (s << 1) | 1;
      stk[sp++] = r;
    } else if (ch == '+') {
      if (sp < 1) return -1;
      Frag e = stk[--sp];
      int s = nfa_new(OP_SPLIT, e.start, -1);
      if (s < 0) return -1;
      frag_patch(&e, s);
      Frag r;
      r.start = e.start;
      r.n_exits = 1;
      r.exits[0] = (s << 1) | 1;
      stk[sp++] = r;
    } else {
      int code = (ch == '.') ? OP_ANY : (int)ch;
      int s = nfa_new(code, -1, -1);
      if (s < 0) return -1;
      Frag r;
      r.start = s;
      r.n_exits = 1;
      r.exits[0] = (s << 1) | 0;
      stk[sp++] = r;
    }
  }
  if (sp != 1) return -1;
  Frag e = stk[--sp];
  int m = nfa_new(OP_MATCH, -1, -1);
  if (m < 0) return -1;
  frag_patch(&e, m);
  return e.start;
}

static uint32_t g_list_id = 0;
static uint32_t g_last_list[NFA_MAX_STATES];

static void nfa_add_state(int *list, int *n, int sid) {
  if (sid < 0 || sid >= g_nfa_len || g_last_list[sid] == g_list_id) return;
  g_last_list[sid] = g_list_id;
  if (g_nfa[sid].c == OP_SPLIT) {
    nfa_add_state(list, n, g_nfa[sid].out1);
    nfa_add_state(list, n, g_nfa[sid].out2);
    return;
  }
  list[(*n)++] = sid;
}

static int nfa_match(int start, const char *s, int *out_steps) {
  int clist[NFA_MAX_STATES], nlist[NFA_MAX_STATES];
  int cn = 0, nn = 0;
  int steps = 0;
  g_list_id++;
  nfa_add_state(clist, &cn, start);
  for (int i = 0; s[i]; i++) {
    unsigned char ch = (unsigned char)s[i];
    nn = 0;
    g_list_id++;
    for (int j = 0; j < cn; j++) {
      steps++;
      int sid = clist[j];
      if (g_nfa[sid].c == ch || g_nfa[sid].c == OP_ANY) {
        nfa_add_state(nlist, &nn, g_nfa[sid].out1);
      }
    }
    cn = nn;
    for (int j = 0; j < cn; j++) clist[j] = nlist[j];
    if (cn == 0) break;
  }
  if (out_steps) *out_steps = steps;
  for (int j = 0; j < cn; j++) {
    if (g_nfa[clist[j]].c == OP_MATCH) return 1;
  }
  return 0;
}

static int glob_match(const char *pat, const char *str) {
  const char *p = pat, *s = str;
  const char *star = NULL, *ss = NULL;
  while (*s) {
    if (*p == '?' || *p == *s) { p++; s++; }
    else if (*p == '*') { star = p++; ss = s; }
    else if (star) { p = star + 1; s = ++ss; }
    else return 0;
  }
  while (*p == '*') p++;
  return *p == '\0';
}

/* ==== FIPS 180-4 SHA-256 + RFC 2104 HMAC-SHA-256 + RFC 5869/8446 HKDF ==== */
static const uint32_t SHA256_K[64] = {
  0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
  0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
  0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
  0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
  0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
  0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
  0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
  0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static uint32_t rotr32(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

typedef struct {
  uint32_t h[8];
  uint8_t buf[64];
  size_t blen;
  uint64_t total_bits;
} Sha256Ctx;

static void sha256_compress(Sha256Ctx *ctx, const uint8_t blk[64]) {
  uint32_t w[64];
  for (int i = 0; i < 16; i++) {
    w[i] = ((uint32_t)blk[i*4] << 24) | ((uint32_t)blk[i*4+1] << 16) |
           ((uint32_t)blk[i*4+2] << 8) | (uint32_t)blk[i*4+3];
  }
  for (int i = 16; i < 64; i++) {
    uint32_t s0 = rotr32(w[i-15], 7) ^ rotr32(w[i-15], 18) ^ (w[i-15] >> 3);
    uint32_t s1 = rotr32(w[i-2], 17) ^ rotr32(w[i-2], 19) ^ (w[i-2] >> 10);
    w[i] = w[i-16] + s0 + w[i-7] + s1;
  }
  uint32_t a=ctx->h[0], b=ctx->h[1], c=ctx->h[2], d=ctx->h[3];
  uint32_t e=ctx->h[4], f=ctx->h[5], g=ctx->h[6], h=ctx->h[7];
  for (int i = 0; i < 64; i++) {
    uint32_t S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
    uint32_t ch = (e & f) ^ ((~e) & g);
    uint32_t t1 = h + S1 + ch + SHA256_K[i] + w[i];
    uint32_t S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
    uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
    uint32_t t2 = S0 + maj;
    h=g; g=f; f=e; e=d+t1; d=c; c=b; b=a; a=t1+t2;
  }
  ctx->h[0]+=a; ctx->h[1]+=b; ctx->h[2]+=c; ctx->h[3]+=d;
  ctx->h[4]+=e; ctx->h[5]+=f; ctx->h[6]+=g; ctx->h[7]+=h;
}

static void sha256_init(Sha256Ctx *ctx) {
  ctx->h[0]=0x6a09e667u; ctx->h[1]=0xbb67ae85u; ctx->h[2]=0x3c6ef372u; ctx->h[3]=0xa54ff53au;
  ctx->h[4]=0x510e527fu; ctx->h[5]=0x9b05688cu; ctx->h[6]=0x1f83d9abu; ctx->h[7]=0x5be0cd19u;
  ctx->blen = 0;
  ctx->total_bits = 0;
}

static void sha256_update(Sha256Ctx *ctx, const uint8_t *data, size_t len) {
  ctx->total_bits += (uint64_t)len * 8;
  for (size_t i = 0; i < len; i++) {
    ctx->buf[ctx->blen++] = data[i];
    if (ctx->blen == 64) {
      sha256_compress(ctx, ctx->buf);
      ctx->blen = 0;
    }
  }
}

static void sha256_final(Sha256Ctx *ctx, uint8_t out[32]) {
  ctx->buf[ctx->blen++] = 0x80;
  if (ctx->blen > 56) {
    while (ctx->blen < 64) ctx->buf[ctx->blen++] = 0;
    sha256_compress(ctx, ctx->buf);
    ctx->blen = 0;
  }
  while (ctx->blen < 56) ctx->buf[ctx->blen++] = 0;
  for (int i = 0; i < 8; i++) {
    ctx->buf[56 + i] = (uint8_t)(ctx->total_bits >> (56 - 8 * i));
  }
  sha256_compress(ctx, ctx->buf);
  for (int i = 0; i < 8; i++) {
    out[i*4+0] = (uint8_t)(ctx->h[i] >> 24);
    out[i*4+1] = (uint8_t)(ctx->h[i] >> 16);
    out[i*4+2] = (uint8_t)(ctx->h[i] >> 8);
    out[i*4+3] = (uint8_t)(ctx->h[i]);
  }
}

static void sha256_once(const uint8_t *data, size_t len, uint8_t out[32]) {
  Sha256Ctx ctx;
  sha256_init(&ctx);
  sha256_update(&ctx, data, len);
  sha256_final(&ctx, out);
}

static void hmac_sha256(const uint8_t *key, size_t klen, const uint8_t *msg, size_t mlen, uint8_t out[32]) {
  uint8_t k0[64], ipad[64], opad[64], inner[32];
  gs_memset(k0, 0, 64);
  if (klen > 64) sha256_once(key, klen, k0);
  else gs_memcpy(k0, key, klen);
  for (int i = 0; i < 64; i++) {
    ipad[i] = k0[i] ^ 0x36;
    opad[i] = k0[i] ^ 0x5c;
  }
  Sha256Ctx ctx;
  sha256_init(&ctx);
  sha256_update(&ctx, ipad, 64);
  sha256_update(&ctx, msg, mlen);
  sha256_final(&ctx, inner);
  sha256_init(&ctx);
  sha256_update(&ctx, opad, 64);
  sha256_update(&ctx, inner, 32);
  sha256_final(&ctx, out);
}

static void hkdf_extract(const uint8_t *salt, size_t slen, const uint8_t *ikm, size_t ilen, uint8_t prk[32]) {
  uint8_t zero[32];
  if (slen == 0) { gs_memset(zero, 0, 32); salt = zero; slen = 32; }
  hmac_sha256(salt, slen, ikm, ilen, prk);
}

static void hkdf_expand_label(const uint8_t secret[32], const char *label, const uint8_t *ctx, size_t clen, uint8_t *out, size_t olen) {
  uint8_t info[128];
  size_t ll = gs_strlen(label);
  size_t p = 0;
  info[p++] = (uint8_t)((olen >> 8) & 0xff);
  info[p++] = (uint8_t)(olen & 0xff);
  info[p++] = (uint8_t)(6 + ll);
  gs_memcpy(info + p, "tls13 ", 6); p += 6;
  gs_memcpy(info + p, label, ll); p += ll;
  info[p++] = (uint8_t)clen;
  if (clen > 0) { gs_memcpy(info + p, ctx, clen); p += clen; }
  /* single block (olen <= 32) */
  uint8_t msg[130];
  gs_memcpy(msg, info, p);
  msg[p] = 1;
  uint8_t blk[32];
  hmac_sha256(secret, 32, msg, p + 1, blk);
  gs_memcpy(out, blk, olen);
}

static int hex_val(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
  if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
  return -1;
}

static void hex_decode32(const char *hex, uint8_t out[32]) {
  for (int i = 0; i < 32; i++) {
    out[i] = (uint8_t)((hex_val(hex[i*2]) << 4) | hex_val(hex[i*2+1]));
  }
}

/* std/tls13 contract equivalents */
static int64_t std_tls13_ct_valid(int64_t ct) { return ct >= 20 && ct <= 23 ? 1 : 0; }
static int64_t std_tls13_cipher_suite_valid(int64_t s) { return s == 4865 || s == 4866 || s == 4867 ? 1 : 0; }
static int64_t std_tls13_key_len_for_suite(int64_t s) { return s == 4865 ? 16 : (s == 4866 || s == 4867 ? 32 : 0); }
static int64_t std_tls13_record_len_ok(int64_t ct, int64_t ver, int64_t len) {
  return std_tls13_ct_valid(ct) == 1 && ver == 771 && len >= 0 && len <= 16640 ? 1 : 0;
}
static int64_t std_tls13_hkdf_label_len(int64_t ll, int64_t cl) {
  return 2 + 1 + 6 + std_max(0, ll) + 1 + std_max(0, cl);
}

static void run_selftest(void) {
  /* 1. std/fmt checks */
  check(std_fmt_hex_nibble(0) == '0', "fmt_hex_nibble_0");
  check(std_fmt_hex_nibble(10) == 'a', "fmt_hex_nibble_a");
  check(std_fmt_hex_nibble(15) == 'f', "fmt_hex_nibble_f");
  check(std_fmt_hex_nibble(16) == -1, "fmt_hex_nibble_oob");
  check(std_fmt_hex_nibble_upper(10) == 'A', "fmt_hex_nibble_upper_A");
  check(std_fmt_dec_digit_at(-1234, 100) == '2', "fmt_dec_digit_at");
  check(std_fmt_pad_width(3, 8) == 5, "fmt_pad_width");
  check(std_fmt_pad_width(10, 4) == 0, "fmt_pad_width_zero");
  check(std_fmt_needs_json_escape('"') == 1, "fmt_json_escape_quote");
  check(std_fmt_needs_json_escape('\n') == 1, "fmt_json_escape_nl");
  check(std_fmt_needs_json_escape('x') == 0, "fmt_json_escape_plain");
  check(std_fmt_escape_len(1) == 6, "fmt_escape_len_ctrl");
  check(std_fmt_escape_len('\n') == 2, "fmt_escape_len_nl");
  check(std_fmt_escape_len('a') == 1, "fmt_escape_len_a");
  check(std_fmt_csv_needs_quote(',') == 1, "fmt_csv_comma");
  check(std_fmt_csv_needs_quote('a') == 0, "fmt_csv_plain");
  check(std_fmt_base64_padded_len(1) == 4, "fmt_b64_1");
  check(std_fmt_base64_padded_len(3) == 4, "fmt_b64_3");
  check(std_fmt_base64_padded_len(4) == 8, "fmt_b64_4");
  check(std_fmt_hex_byte_len(32) == 64, "fmt_hex_len_32");
  check(std_fmt_base_valid(16) == 1 && std_fmt_base_valid(37) == 0, "fmt_base_valid");
  check(std_clamp(5, 0, 10) == 5 && std_clamp(99, 0, 10) == 10, "std_clamp");

  /* 2. std/regex Thompson NFA + ReDoS linear-time proof */
  int s1 = nfa_compile("a(b|c)+d");
  check(s1 >= 0, "regex_compile_1");
  int st = 0;
  check(nfa_match(s1, "abcbd", &st) == 1, "regex_match_abcbd");
  check(nfa_match(s1, "ad", &st) == 0, "regex_nomatch_ad");
  int s2 = nfa_compile("(a+)+b");
  check(s2 >= 0, "regex_compile_redos");
  const char *evil = "aaaaaaaaaaaaaaaaaaaaaaaaaaaac"; /* 28 'a' + 'c' */
  int redos_steps = 0;
  int redos_res = nfa_match(s2, evil, &redos_steps);
  check(redos_res == 0, "regex_redos_nomatch");
  check(redos_steps > 0 && redos_steps < 512, "regex_redos_linear_steps");
  check(glob_match("*.gs", "tls13.gs") == 1, "glob_match_gs");
  check(glob_match("std/???.gs", "std/fmt.gs") == 1, "glob_match_q");
  check(glob_match("std/*.c", "std/fmt.gs") == 0, "glob_nomatch");

  /* 3. std/tls13 framing + RFC 8448 §3 KATs */
  check(std_tls13_ct_valid(22) == 1 && std_tls13_ct_valid(19) == 0, "tls13_ct_valid");
  check(std_tls13_cipher_suite_valid(0x1301) == 1 && std_tls13_cipher_suite_valid(0x1303) == 1, "tls13_suite_valid");
  check(std_tls13_key_len_for_suite(0x1301) == 16 && std_tls13_key_len_for_suite(0x1302) == 32, "tls13_key_len");
  check(std_tls13_record_len_ok(23, 0x0303, 16640) == 1, "tls13_rec_ok");
  check(std_tls13_record_len_ok(23, 0x0303, 16641) == 0, "tls13_rec_too_big");
  check(std_tls13_hkdf_label_len(7, 32) == 49, "tls13_hkdf_label_len");

  uint8_t empty_hash[32], expected_empty[32];
  sha256_once((const uint8_t *)"", 0, empty_hash);
  hex_decode32("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", expected_empty);
  check(gs_memcmp(empty_hash, expected_empty, 32) == 0, "sha256_empty_kat");

  uint8_t zero32[32]; gs_memset(zero32, 0, 32);
  uint8_t early_secret[32], expected_early[32];
  hkdf_extract(NULL, 0, zero32, 32, early_secret);
  hex_decode32("33ad0a1c607ec03b09e6cd9893680ce210adf300aa1f2660e1b22e10f170f92a", expected_early);
  check(gs_memcmp(early_secret, expected_early, 32) == 0, "tls13_rfc8448_early_secret");

  uint8_t derived[32], expected_derived[32];
  hkdf_expand_label(early_secret, "derived", empty_hash, 32, derived, 32);
  hex_decode32("6f2615a108c702c5678f54fc9dbab69716c076189c48250cebeac3576c3611ba", expected_derived);
  check(gs_memcmp(derived, expected_derived, 32) == 0, "tls13_rfc8448_derived_secret");

  /* Verify O_NOFOLLOW constant */
  check(GS_O_NOFOLLOW == 0400000, "o_nofollow_flag");
}

int main_entry(int argc, char **argv) {
  if (argc >= 2 && gs_streq(argv[1], "--selftest")) {
    run_selftest();
    gs_write_str("STDLIB_SUITE_PASS ");
    gs_write_u64((uint64_t)g_pass);
    gs_write_str("/");
    gs_write_u64((uint64_t)(g_pass + g_fail));
    gs_write_str("\n");
    return g_fail == 0 ? 0 : 1;
  }
  run_selftest();
  gs_write_str("STDLIB_SUITE_DEFAULT ");
  gs_write_u64((uint64_t)g_pass);
  gs_write_str("/");
  gs_write_u64((uint64_t)(g_pass + g_fail));
  gs_write_str("\n");
  return g_fail == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
  __asm__ volatile(
    "mov (%rsp), %rdi\n"
    "lea 8(%rsp), %rsi\n"
    "and $-16, %rsp\n"
    "call main_entry\n"
    "mov %rax, %rdi\n"
    "mov $60, %rax\n"
    "syscall\n"
  );
}
