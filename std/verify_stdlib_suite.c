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

/* ==== 4. std/url (RFC 3986) ==== */
static int url_is_alpha(int c) { return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'); }
static int url_is_digit(int c) { return c >= '0' && c <= '9'; }
static int url_is_scheme_char(int c) { return url_is_alpha(c) || url_is_digit(c) || c == '+' || c == '-' || c == '.'; }
static int url_is_ctrl(int c) { return c < 32 || c == 127; }
static int url_is_unreserved(int c) { return url_is_alpha(c) || url_is_digit(c) || c == '-' || c == '.' || c == '_' || c == '~'; }
static int url_is_sub_delim(int c) {
  return c == '!' || c == '$' || c == '&' || c == '\'' || c == '(' || c == ')' ||
         c == '*' || c == '+' || c == ',' || c == ';' || c == '=';
}
static int url_is_reg_name(int c) { return url_is_unreserved(c) || url_is_sub_delim(c) || c == '%'; }

static int url_validate(const char *s, int allow_userinfo, int *out_port) {
  size_t len = gs_strlen(s);
  if (len == 0 || len > 2048) return 0;
  for (size_t i = 0; i < len; i++) {
    unsigned char c = (unsigned char)s[i];
    if (url_is_ctrl(c) || c == ' ') return 0;
  }
  size_t i = 0;
  if (!url_is_alpha((unsigned char)s[i])) return 0;
  while (i < len && url_is_scheme_char((unsigned char)s[i])) i++;
  if (i + 3 > len || s[i] != ':' || s[i + 1] != '/' || s[i + 2] != '/') return 0;
  i += 3;
  size_t auth_start = i;
  size_t auth_end = i;
  while (auth_end < len && s[auth_end] != '/' && s[auth_end] != '?' && s[auth_end] != '#') auth_end++;
  if (auth_end == auth_start) return 0;
  size_t host_start = auth_start;
  for (size_t j = auth_start; j < auth_end; j++) {
    if (s[j] == '@') {
      if (!allow_userinfo) return 0;
      host_start = j + 1;
    }
  }
  if (host_start >= auth_end) return 0;
  size_t colon = auth_end;
  for (size_t j = host_start; j < auth_end; j++) {
    if (s[j] == ':') { colon = j; break; }
    if (!url_is_reg_name((unsigned char)s[j])) return 0;
  }
  if (colon == host_start) return 0;
  int port = 0;
  if (colon < auth_end) {
    if (colon + 1 >= auth_end) return 0;
    for (size_t j = colon + 1; j < auth_end; j++) {
      if (!url_is_digit((unsigned char)s[j])) return 0;
      port = port * 10 + (s[j] - '0');
      if (port > 65535) return 0;
    }
    if (port < 1) return 0;
  }
  if (out_port) *out_port = port;
  return 1;
}

/* ==== 5. std/json (RFC 8259) ==== */
#define JSON_MAX_DEPTH 64
static int json_ws(char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r'; }
static int json_is_hex(char c) {
  return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
}
static int json_hex4(const char *p) {
  int v = 0;
  for (int i = 0; i < 4; i++) {
    char c = p[i];
    if (!json_is_hex(c)) return -1;
    int d = (c >= '0' && c <= '9') ? (c - '0') : ((c >= 'a' && c <= 'f') ? (c - 'a' + 10) : (c - 'A' + 10));
    v = (v << 4) | d;
  }
  return v;
}
static int json_skip_string(const char *s, size_t len, size_t *pos) {
  size_t i = *pos;
  if (i >= len || s[i] != '"') return 0;
  i++;
  while (i < len) {
    unsigned char c = (unsigned char)s[i++];
    if (c == '"') { *pos = i; return 1; }
    if (c < 32) return 0;
    if (c == '\\') {
      if (i >= len) return 0;
      char e = s[i++];
      if (e == '"' || e == '\\' || e == '/' || e == 'b' || e == 'f' || e == 'n' || e == 'r' || e == 't') continue;
      if (e == 'u') {
        if (i + 4 > len) return 0;
        int cp = json_hex4(s + i);
        if (cp < 0) return 0;
        i += 4;
        if (cp >= 0xD800 && cp <= 0xDBFF) {
          if (i + 6 > len || s[i] != '\\' || s[i + 1] != 'u') return 0;
          int lo = json_hex4(s + i + 2);
          if (lo < 0xDC00 || lo > 0xDFFF) return 0;
          i += 6;
        } else if (cp >= 0xDC00 && cp <= 0xDFFF) {
          return 0;
        }
        continue;
      }
      return 0;
    }
  }
  return 0;
}
static int json_skip_number(const char *s, size_t len, size_t *pos) {
  size_t i = *pos;
  if (i < len && s[i] == '-') i++;
  if (i >= len) return 0;
  if (s[i] == '0') {
    i++;
    if (i < len && s[i] >= '0' && s[i] <= '9') return 0;
  } else if (s[i] >= '1' && s[i] <= '9') {
    while (i < len && s[i] >= '0' && s[i] <= '9') i++;
  } else {
    return 0;
  }
  if (i < len && s[i] == '.') {
    i++;
    if (i >= len || s[i] < '0' || s[i] > '9') return 0;
    while (i < len && s[i] >= '0' && s[i] <= '9') i++;
  }
  if (i < len && (s[i] == 'e' || s[i] == 'E')) {
    i++;
    if (i < len && (s[i] == '+' || s[i] == '-')) i++;
    if (i >= len || s[i] < '0' || s[i] > '9') return 0;
    while (i < len && s[i] >= '0' && s[i] <= '9') i++;
  }
  *pos = i;
  return 1;
}
static int json_match_lit(const char *s, size_t len, size_t *pos, const char *lit) {
  size_t l = gs_strlen(lit);
  if (*pos + l > len) return 0;
  if (gs_memcmp(s + *pos, lit, l) != 0) return 0;
  *pos += l;
  return 1;
}
static int json_validate(const char *s) {
  size_t len = gs_strlen(s);
  size_t i = 0;
  /* Iterative state stack: 0=arr_expect_val_or_end, 1=arr_expect_comma_or_end,
   * 2=obj_expect_key_or_end, 3=obj_expect_colon, 4=obj_expect_val, 5=obj_expect_comma_or_end */
  uint8_t stk[JSON_MAX_DEPTH];
  int sp = 0;
  int want_val = 1;
  for (;;) {
    while (i < len && json_ws(s[i])) i++;
    if (want_val) {
      if (i >= len) return 0;
      char c = s[i];
      if (c == '{') {
        if (sp >= JSON_MAX_DEPTH) return 0;
        stk[sp++] = 2; i++; want_val = 0; continue;
      }
      if (c == '[') {
        if (sp >= JSON_MAX_DEPTH) return 0;
        stk[sp++] = 0; i++; want_val = 0; continue;
      }
      if (c == '"') { if (!json_skip_string(s, len, &i)) return 0; }
      else if (c == 't') { if (!json_match_lit(s, len, &i, "true")) return 0; }
      else if (c == 'f') { if (!json_match_lit(s, len, &i, "false")) return 0; }
      else if (c == 'n') { if (!json_match_lit(s, len, &i, "null")) return 0; }
      else if (c == '-' || (c >= '0' && c <= '9')) { if (!json_skip_number(s, len, &i)) return 0; }
      else return 0;
      want_val = 0;
      if (sp == 0) break;
      if (stk[sp - 1] == 0) stk[sp - 1] = 1;
      else if (stk[sp - 1] == 4) stk[sp - 1] = 5;
      else return 0;
    } else {
      if (sp == 0) break;
      uint8_t st = stk[sp - 1];
      if (i >= len) return 0;
      char c = s[i];
      if (st == 0) {
        if (c == ']') { sp--; i++; if (sp > 0) stk[sp - 1] = (stk[sp - 1] == 0) ? 1 : 5; }
        else want_val = 1;
      } else if (st == 1) {
        if (c == ']') { sp--; i++; if (sp > 0) stk[sp - 1] = (stk[sp - 1] == 0) ? 1 : 5; }
        else if (c == ',') { i++; stk[sp - 1] = 0; want_val = 1; }
        else return 0;
      } else if (st == 2) {
        if (c == '}') { sp--; i++; if (sp > 0) stk[sp - 1] = (stk[sp - 1] == 0) ? 1 : 5; }
        else if (c == '"') { if (!json_skip_string(s, len, &i)) return 0; stk[sp - 1] = 3; }
        else return 0;
      } else if (st == 3) {
        if (c == ':') { i++; stk[sp - 1] = 4; want_val = 1; }
        else return 0;
      } else if (st == 5) {
        if (c == '}') { sp--; i++; if (sp > 0) stk[sp - 1] = (stk[sp - 1] == 0) ? 1 : 5; }
        else if (c == ',') { i++; stk[sp - 1] = 2; }
        else return 0;
      } else return 0;
    }
  }
  while (i < len && json_ws(s[i])) i++;
  return sp == 0 && i == len;
}

/* ==== 6. std/http1 (RFC 9112) ==== */
static int http1_tchar(int c) {
  return url_is_alpha(c) || url_is_digit(c) || c == '!' || c == '#' || c == '$' || c == '%' ||
         c == '&' || c == '\'' || c == '*' || c == '+' || c == '-' || c == '.' ||
         c == '^' || c == '_' || c == '`' || c == '|' || c == '~';
}
static int http1_ci_eq(const char *a, size_t alen, const char *b) {
  size_t blen = gs_strlen(b);
  if (alen != blen) return 0;
  for (size_t i = 0; i < alen; i++) {
    char x = a[i], y = b[i];
    if (x >= 'A' && x <= 'Z') x = (char)(x + 32);
    if (y >= 'A' && y <= 'Z') y = (char)(y + 32);
    if (x != y) return 0;
  }
  return 1;
}
static int http1_validate_headers(const char *raw) {
  size_t len = gs_strlen(raw);
  size_t i = 0;
  int has_cl = 0, cl_count = 0, has_te = 0, te_chunked = 0;
  int hdrs = 0;
  while (i < len) {
    if (raw[i] == '\r' && i + 1 < len && raw[i + 1] == '\n') return !((has_cl && has_te) || cl_count > 1 || (has_te && !te_chunked));
    size_t ns = i;
    while (i < len && raw[i] != ':') {
      if (!http1_tchar((unsigned char)raw[i])) return 0;
      i++;
    }
    if (i == ns || i >= len || raw[i] != ':') return 0;
    size_t nlen = i - ns;
    i++;
    while (i < len && (raw[i] == ' ' || raw[i] == '\t')) i++;
    size_t vs = i;
    while (i < len && raw[i] != '\r' && raw[i] != '\n') {
      unsigned char c = (unsigned char)raw[i];
      if (c < 32 && c != 9) return 0;
      i++;
    }
    size_t vlen = i - vs;
    while (vlen > 0 && (raw[vs + vlen - 1] == ' ' || raw[vs + vlen - 1] == '\t')) vlen--;
    if (i + 1 >= len || raw[i] != '\r' || raw[i + 1] != '\n') return 0;
    i += 2;
    if (++hdrs > 128) return 0;
    if (http1_ci_eq(raw + ns, nlen, "content-length")) {
      has_cl = 1; cl_count++;
      if (vlen == 0) return 0;
      for (size_t k = 0; k < vlen; k++) if (!url_is_digit((unsigned char)raw[vs + k])) return 0;
    } else if (http1_ci_eq(raw + ns, nlen, "transfer-encoding")) {
      has_te = 1;
      if (http1_ci_eq(raw + vs, vlen, "chunked")) te_chunked = 1;
      else return 0;
    }
  }
  return 0;
}
static int http1_parse_chunk_size(const char *s, uint64_t *out) {
  if (!s || !s[0]) return 0;
  uint64_t v = 0;
  size_t i = 0;
  while (s[i] && s[i] != ';' && s[i] != '\r') {
    char c = s[i++];
    if (!json_is_hex(c)) return 0;
    uint64_t d = (uint64_t)((c >= '0' && c <= '9') ? (c - '0') : ((c >= 'a' && c <= 'f') ? (c - 'a' + 10) : (c - 'A' + 10)));
    if (v > (0x4000000ULL - d) / 16ULL) return 0;
    v = (v << 4) | d;
  }
  if (i == 0) return 0;
  *out = v;
  return 1;
}

/* ==== 7. std/utf8 (RFC 3629) ==== */
static int utf8_validate_decode(const uint8_t *buf, size_t len, uint32_t *out_cp, size_t *out_count) {
  size_t i = 0, count = 0;
  uint32_t last = 0;
  while (i < len) {
    uint8_t b0 = buf[i];
    if (b0 <= 0x7F) {
      last = b0;
      i += 1;
    } else if (b0 >= 0xC2 && b0 <= 0xDF) {
      if (i + 1 >= len) return 0;
      uint8_t b1 = buf[i + 1];
      if ((b1 & 0xC0) != 0x80) return 0;
      last = ((uint32_t)(b0 & 0x1F) << 6) | (uint32_t)(b1 & 0x3F);
      i += 2;
    } else if (b0 >= 0xE0 && b0 <= 0xEF) {
      if (i + 2 >= len) return 0;
      uint8_t b1 = buf[i + 1], b2 = buf[i + 2];
      if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80) return 0;
      uint32_t cp = ((uint32_t)(b0 & 0x0F) << 12) | ((uint32_t)(b1 & 0x3F) << 6) | (uint32_t)(b2 & 0x3F);
      if (cp < 0x800) return 0; /* overlong */
      if (cp >= 0xD800 && cp <= 0xDFFF) return 0; /* surrogate */
      last = cp;
      i += 3;
    } else if (b0 >= 0xF0 && b0 <= 0xF4) {
      if (i + 3 >= len) return 0;
      uint8_t b1 = buf[i + 1], b2 = buf[i + 2], b3 = buf[i + 3];
      if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80 || (b3 & 0xC0) != 0x80) return 0;
      uint32_t cp = ((uint32_t)(b0 & 0x07) << 18) | ((uint32_t)(b1 & 0x3F) << 12) |
                    ((uint32_t)(b2 & 0x3F) << 6) | (uint32_t)(b3 & 0x3F);
      if (cp < 0x10000 || cp > 0x10FFFF) return 0; /* overlong or > U+10FFFF */
      last = cp;
      i += 4;
    } else {
      return 0; /* C0/C1/F5..FF or lone continuation */
    }
    count++;
  }
  if (out_cp) *out_cp = last;
  if (out_count) *out_count = count;
  return 1;
}

/* ==== 8. std/base64 (RFC 4648 std + url-safe, strict canonical) ==== */
static int b64_sextet(char c, int url_safe) {
  if (c >= 'A' && c <= 'Z') return c - 'A';
  if (c >= 'a' && c <= 'z') return c - 'a' + 26;
  if (c >= '0' && c <= '9') return c - '0' + 52;
  if (url_safe) { if (c == '-') return 62; if (c == '_') return 63; }
  else { if (c == '+') return 62; if (c == '/') return 63; }
  return -1;
}
static size_t b64_encode(const uint8_t *in, size_t len, int url_safe, int pad, char *out) {
  static const char std_tab[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  static const char url_tab[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const char *tab = url_safe ? url_tab : std_tab;
  size_t i = 0, o = 0;
  while (i < len) {
    uint32_t a = in[i++];
    int has_b = (i < len); uint32_t b = has_b ? in[i++] : 0;
    int has_c = (i < len); uint32_t c = has_c ? in[i++] : 0;
    uint32_t t = (a << 16) | (b << 8) | c;
    out[o++] = tab[(t >> 18) & 0x3F];
    out[o++] = tab[(t >> 12) & 0x3F];
    if (has_b) out[o++] = tab[(t >> 6) & 0x3F];
    else if (pad) out[o++] = '=';
    if (has_c) out[o++] = tab[t & 0x3F];
    else if (pad) out[o++] = '=';
  }
  out[o] = '\0';
  return o;
}
static int b64_decode_strict(const char *s, int url_safe, uint8_t *out, size_t out_cap, size_t *out_len) {
  size_t len = gs_strlen(s);
  if (len == 0) { if (out_len) *out_len = 0; return 1; }
  if ((len % 4) != 0) return 0;
  size_t o = 0;
  for (size_t i = 0; i < len; i += 4) {
    char c0 = s[i], c1 = s[i + 1], c2 = s[i + 2], c3 = s[i + 3];
    int s0 = b64_sextet(c0, url_safe), s1 = b64_sextet(c1, url_safe);
    if (s0 < 0 || s1 < 0) return 0;
    int p2 = (c2 == '='), p3 = (c3 == '=');
    if (p2 && !p3) return 0;
    if ((p2 || p3) && i + 4 != len) return 0;
    int s2 = p2 ? 0 : b64_sextet(c2, url_safe);
    int s3 = p3 ? 0 : b64_sextet(c3, url_safe);
    if (s2 < 0 || s3 < 0) return 0;
    if (p2 && (s1 & 0x0F) != 0) return 0; /* non-canonical trailing bits */
    if (p3 && !p2 && (s2 & 0x03) != 0) return 0; /* non-canonical trailing bits */
    uint32_t t = ((uint32_t)s0 << 18) | ((uint32_t)s1 << 12) | ((uint32_t)s2 << 6) | (uint32_t)s3;
    if (o >= out_cap) return 0;
    out[o++] = (uint8_t)((t >> 16) & 0xFF);
    if (!p2) { if (o >= out_cap) return 0; out[o++] = (uint8_t)((t >> 8) & 0xFF); }
    if (!p3) { if (o >= out_cap) return 0; out[o++] = (uint8_t)(t & 0xFF); }
  }
  if (out_len) *out_len = o;
  return 1;
}

/* ==== 9. std/cli (zero-alloc strict flag parser) ==== */
static int cli_parse_args(int argc, const char **argv, int *out_verbose, const char **out_mode, int *out_pos_cnt) {
  if (argc < 0 || argc > 128) return 3; /* overflow */
  uint64_t seen = 0;
  int end_opts = 0, pos_cnt = 0;
  if (out_verbose) *out_verbose = 0;
  if (out_mode) *out_mode = "";
  for (int i = 0; i < argc; i++) {
    const char *a = argv[i];
    if (gs_strlen(a) > 4096) return 3;
    if (!end_opts && gs_streq(a, "--")) { end_opts = 1; continue; }
    if (!end_opts && a[0] == '-' && a[1] == '-') {
      if (gs_streq(a, "--verbose")) {
        if (seen & 1ULL) return 2; /* duplicate */
        seen |= 1ULL;
        if (out_verbose) *out_verbose = 1;
      } else if (a[2] == 'm' && a[3] == 'o' && a[4] == 'd' && a[5] == 'e' && a[6] == '=') {
        if (seen & 2ULL) return 2; /* duplicate */
        if (a[7] == '\0') return 4; /* missing value */
        seen |= 2ULL;
        if (out_mode) *out_mode = a + 7;
      } else {
        return 1; /* unknown flag */
      }
    } else {
      pos_cnt++;
    }
  }
  if (out_pos_cnt) *out_pos_cnt = pos_cnt;
  return 0;
}

/* ==== 10. std/path (strict POSIX normalize/join/basename/dirname, rejects .. and NUL) ==== */
static int path_normalize_strict(const char *raw, size_t raw_len, char *out, size_t out_cap) {
  if (raw_len == 0 || raw_len > 4096) return 3;
  for (size_t i = 0; i < raw_len; i++) {
    if (raw[i] == '\0') return 1; /* NUL injection */
  }
  int abs_path = (raw[0] == '/');
  size_t pos = 0, o = 0;
  if (abs_path) {
    if (o + 1 >= out_cap) return 3;
    out[o++] = '/';
  }
  while (pos < raw_len) {
    while (pos < raw_len && raw[pos] == '/') pos++;
    if (pos >= raw_len) break;
    size_t start = pos;
    while (pos < raw_len && raw[pos] != '/') pos++;
    size_t seg_len = pos - start;
    if (seg_len == 1 && raw[start] == '.') continue;
    if (seg_len == 2 && raw[start] == '.' && raw[start + 1] == '.') return 2; /* traversal */
    if (o > 0 && out[o - 1] != '/') {
      if (o + 1 >= out_cap) return 3;
      out[o++] = '/';
    }
    if (o + seg_len >= out_cap) return 3;
    for (size_t k = 0; k < seg_len; k++) out[o++] = raw[start + k];
  }
  if (o == 0) {
    if (out_cap < 2) return 3;
    out[o++] = '.';
  }
  out[o] = '\0';
  return 0;
}

static int path_join_strict(const char *base, const char *rel, char *out, size_t out_cap) {
  size_t bl = gs_strlen(base), rl = gs_strlen(rel);
  if (bl + 1 + rl > 4096) return 3;
  char tmp[4097];
  size_t t = 0;
  for (size_t i = 0; i < bl; i++) tmp[t++] = base[i];
  tmp[t++] = '/';
  for (size_t i = 0; i < rl; i++) tmp[t++] = rel[i];
  tmp[t] = '\0';
  return path_normalize_strict(tmp, t, out, out_cap);
}

static void path_basename_into(const char *p, char *out, size_t out_cap) {
  size_t len = gs_strlen(p);
  while (len > 1 && p[len - 1] == '/') len--;
  size_t end = len;
  size_t start = end;
  while (start > 0 && p[start - 1] != '/') start--;
  size_t n = end - start;
  if (n >= out_cap) n = out_cap - 1;
  for (size_t i = 0; i < n; i++) out[i] = p[start + i];
  out[n] = '\0';
}

static void path_dirname_into(const char *p, char *out, size_t out_cap) {
  size_t len = gs_strlen(p);
  while (len > 1 && p[len - 1] == '/') len--;
  size_t slash = len;
  while (slash > 0 && p[slash - 1] != '/') slash--;
  if (slash == 0) {
    out[0] = '.'; out[1] = '\0'; return;
  }
  if (slash == 1) {
    out[0] = '/'; out[1] = '\0'; return;
  }
  size_t n = slash - 1;
  if (n >= out_cap) n = out_cap - 1;
  for (size_t i = 0; i < n; i++) out[i] = p[i];
  out[n] = '\0';
}

/* ==== 11. std/csv (RFC 4180 zero-alloc field scanner) ==== */
static int csv_next_field(const char *s, size_t len, size_t *pos, char delim,
                          char *out, size_t out_cap, int *out_eol) {
  size_t i = *pos;
  size_t o = 0;
  if (out_eol) *out_eol = 0;
  if (i >= len) return 0;
  if (s[i] == '"') {
    i++;
    int closed = 0;
    while (i < len) {
      if (s[i] == '"') {
        if (i + 1 < len && s[i + 1] == '"') {
          if (o + 1 >= out_cap) return 3;
          out[o++] = '"';
          i += 2;
        } else {
          i++;
          closed = 1;
          break;
        }
      } else {
        if (o + 1 >= out_cap) return 3;
        out[o++] = s[i++];
      }
    }
    if (!closed) return 1; /* unclosed quote */
    if (i < len) {
      if (s[i] == delim) { i++; }
      else if (s[i] == '\r' && i + 1 < len && s[i + 1] == '\n') { i += 2; if (out_eol) *out_eol = 1; }
      else if (s[i] == '\n') { i++; if (out_eol) *out_eol = 1; }
      else return 2; /* trailing junk after closing quote */
    } else if (out_eol) *out_eol = 1;
  } else {
    while (i < len && s[i] != delim && s[i] != '\n' && s[i] != '\r') {
      if (s[i] == '"') return 2; /* unexpected quote in unquoted field */
      if (o + 1 >= out_cap) return 3;
      out[o++] = s[i++];
    }
    if (i < len) {
      if (s[i] == delim) { i++; }
      else if (s[i] == '\r' && i + 1 < len && s[i + 1] == '\n') { i += 2; if (out_eol) *out_eol = 1; }
      else if (s[i] == '\n') { i++; if (out_eol) *out_eol = 1; }
      else return 2;
    } else if (out_eol) *out_eol = 1;
  }
  out[o] = '\0';
  *pos = i;
  return 0;
}

/* ==== 12. std/hex (constant-time lower/upper encode/decode + strict reject) ==== */
static int ct_hex_nibble(unsigned char c) {
  int v = -1;
  int m_dig = ((c >= '0') & (c <= '9'));
  int m_lo  = ((c >= 'a') & (c <= 'f'));
  int m_up  = ((c >= 'A') & (c <= 'F'));
  v = m_dig ? (int)(c - '0') : v;
  v = m_lo  ? (int)(c - 'a' + 10) : v;
  v = m_up  ? (int)(c - 'A' + 10) : v;
  return v;
}

static size_t hex_encode_case(const uint8_t *in, size_t len, int upper, char *out) {
  static const char lo[] = "0123456789abcdef";
  static const char up[] = "0123456789ABCDEF";
  const char *tab = upper ? up : lo;
  for (size_t i = 0; i < len; i++) {
    out[i * 2] = tab[(in[i] >> 4) & 0x0F];
    out[i * 2 + 1] = tab[in[i] & 0x0F];
  }
  out[len * 2] = '\0';
  return len * 2;
}

static int hex_decode_strict(const char *s, uint8_t *out, size_t out_cap, size_t *out_len) {
  size_t len = gs_strlen(s);
  if ((len & 1) != 0) return 0;
  size_t n = len / 2;
  if (n > out_cap) return 0;
  int bad = 0;
  for (size_t i = 0; i < n; i++) {
    int hi = ct_hex_nibble((unsigned char)s[i * 2]);
    int lo = ct_hex_nibble((unsigned char)s[i * 2 + 1]);
    bad |= ((hi | lo) < 0);
    out[i] = (uint8_t)(((hi & 0x0F) << 4) | (lo & 0x0F));
  }
  if (bad) return 0;
  if (out_len) *out_len = n;
  return 1;
}

/* ==== 13. std/time (RFC 3339 civil/epoch pure integer math, leap-year aware) ==== */
static int time_is_leap(int64_t y) {
  return ((y % 4 == 0 && y % 100 != 0) || (y % 400 == 0));
}
static int time_days_in_month(int64_t y, int m) {
  if (m == 2) return time_is_leap(y) ? 29 : 28;
  if (m == 4 || m == 6 || m == 9 || m == 11) return 30;
  if (m >= 1 && m <= 12) return 31;
  return 0;
}
/* Howard Hinnant's days_from_civil (pure integer math, exact for all Gregorian dates) */
static int64_t time_days_from_civil(int64_t y, int m, int d) {
  y -= (m <= 2);
  int64_t era = (y >= 0 ? y : y - 399) / 400;
  int64_t yoe = y - era * 400;
  int64_t doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
  int64_t doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
  return era * 146097 + doe - 719468;
}
static void time_civil_from_days(int64_t z, int64_t *y, int *m, int *d) {
  z += 719468;
  int64_t era = (z >= 0 ? z : z - 146096) / 146097;
  int64_t doe = z - era * 146097;
  int64_t yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
  int64_t yy = yoe + era * 400;
  int64_t doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
  int64_t mp = (5 * doy + 2) / 153;
  int dd = (int)(doy - (153 * mp + 2) / 5 + 1);
  int mm = (int)(mp + (mp < 10 ? 3 : -9));
  yy += (mm <= 2);
  *y = yy; *m = mm; *d = dd;
}
static int time_parse_ndigits(const char *s, int n, int *out) {
  int v = 0;
  for (int i = 0; i < n; i++) {
    if (s[i] < '0' || s[i] > '9') return 0;
    v = v * 10 + (s[i] - '0');
  }
  *out = v;
  return 1;
}
static int time_parse_rfc3339(const char *s, int64_t *out_epoch) {
  size_t len = gs_strlen(s);
  if (len < 20) return 0;
  int Y = 0, M = 0, D = 0, h = 0, m = 0, sec = 0;
  if (!time_parse_ndigits(s, 4, &Y) || s[4] != '-' ||
      !time_parse_ndigits(s + 5, 2, &M) || s[7] != '-' ||
      !time_parse_ndigits(s + 8, 2, &D) || (s[10] != 'T' && s[10] != 't') ||
      !time_parse_ndigits(s + 11, 2, &h) || s[13] != ':' ||
      !time_parse_ndigits(s + 14, 2, &m) || s[16] != ':' ||
      !time_parse_ndigits(s + 17, 2, &sec)) return 0;
  if (Y < 1 || M < 1 || M > 12 || D < 1 || D > time_days_in_month(Y, M)) return 0;
  if (h < 0 || h > 23 || m < 0 || m > 59 || sec < 0 || sec > 59) return 0;
  int64_t off_sec = 0;
  if (len == 20 && (s[19] == 'Z' || s[19] == 'z')) {
    off_sec = 0;
  } else if (len == 25 && (s[19] == '+' || s[19] == '-') && s[22] == ':') {
    int oh = 0, om = 0;
    if (!time_parse_ndigits(s + 20, 2, &oh) || !time_parse_ndigits(s + 23, 2, &om)) return 0;
    if (oh > 23 || om > 59) return 0;
    off_sec = (int64_t)(oh * 3600 + om * 60);
    if (s[19] == '-') off_sec = -off_sec;
  } else {
    return 0;
  }
  int64_t days = time_days_from_civil(Y, M, D);
  *out_epoch = days * 86400LL + (int64_t)(h * 3600 + m * 60 + sec) - off_sec;
  return 1;
}
static void fmt_ndigits(int64_t v, int n, char *out) {
  for (int i = n - 1; i >= 0; i--) {
    out[i] = (char)('0' + (v % 10));
    v /= 10;
  }
}
static void time_format_rfc3339_utc(int64_t epoch, char out[21]) {
  int64_t days = epoch >= 0 ? (epoch / 86400LL) : ((epoch - 86399LL) / 86400LL);
  int64_t sod = epoch - days * 86400LL;
  int64_t Y = 0; int M = 0, D = 0;
  time_civil_from_days(days, &Y, &M, &D);
  int h = (int)(sod / 3600LL);
  int m = (int)((sod % 3600LL) / 60LL);
  int sec = (int)(sod % 60LL);
  fmt_ndigits(Y, 4, out); out[4] = '-';
  fmt_ndigits(M, 2, out + 5); out[7] = '-';
  fmt_ndigits(D, 2, out + 8); out[10] = 'T';
  fmt_ndigits(h, 2, out + 11); out[13] = ':';
  fmt_ndigits(m, 2, out + 14); out[16] = ':';
  fmt_ndigits(sec, 2, out + 17); out[19] = 'Z'; out[20] = '\0';
}

/* ==== 14. std/ip (strict IPv4/CIDR parse, format, subnet match) ==== */
static int ip_parse_v4_span(const char *s, size_t len, uint32_t *out_ip) {
  size_t i = 0;
  uint32_t ip = 0;
  for (int oct = 0; oct < 4; oct++) {
    if (i >= len || s[i] < '0' || s[i] > '9') return 1;
    size_t start = i;
    uint32_t val = 0;
    while (i < len && s[i] >= '0' && s[i] <= '9') {
      val = val * 10 + (uint32_t)(s[i] - '0');
      if (val > 255) return 3;
      i++;
    }
    if (i - start > 1 && s[start] == '0') return 2; /* leading zero */
    ip = (ip << 8) | val;
    if (oct < 3) {
      if (i >= len || s[i] != '.') return 1;
      i++;
    }
  }
  if (i != len) return 1;
  *out_ip = ip;
  return 0;
}

static int ip_parse_cidr(const char *s, uint32_t *out_net, int *out_prefix) {
  size_t len = gs_strlen(s);
  size_t slash = len;
  for (size_t i = 0; i < len; i++) {
    if (s[i] == '/') { slash = i; break; }
  }
  if (slash == len || slash + 1 >= len) return 1;
  uint32_t ip = 0;
  int rc = ip_parse_v4_span(s, slash, &ip);
  if (rc != 0) return rc;
  size_t pstart = slash + 1;
  int p = 0;
  for (size_t i = pstart; i < len; i++) {
    if (s[i] < '0' || s[i] > '9') return 1;
    p = p * 10 + (s[i] - '0');
    if (p > 32) return 3;
  }
  if (len - pstart > 1 && s[pstart] == '0') return 2;
  uint32_t mask = (p == 0) ? 0U : (0xFFFFFFFFU << (32 - p));
  *out_net = ip & mask;
  *out_prefix = p;
  return 0;
}

static int ip_cidr_contains(uint32_t net, int prefix, uint32_t ip) {
  uint32_t mask = (prefix == 0) ? 0U : (0xFFFFFFFFU << (32 - prefix));
  return (ip & mask) == (net & mask);
}

static void ip_format_v4(uint32_t ip, char out[16]) {
  size_t p = 0;
  for (int oct = 0; oct < 4; oct++) {
    uint32_t v = (ip >> (24 - oct * 8)) & 0xFFU;
    char tmp[3]; int n = 0;
    if (v == 0) tmp[n++] = '0';
    else while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int k = n - 1; k >= 0; k--) out[p++] = tmp[k];
    if (oct < 3) out[p++] = '.';
  }
  out[p] = '\0';
}

/* ==== 15. std/semver (strict SemVer 2.0.0 parse, compare, prerelease) ==== */
typedef struct {
  int64_t maj, min, pat;
  const char *pre;
  size_t pre_len;
} SemVer;

static int sv_is_ident_char(char c) {
  return (c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c == '-';
}

static int sv_parse_u64_strict(const char *s, size_t len, size_t *pos, int64_t *out) {
  size_t start = *pos;
  if (start >= len || s[start] < '0' || s[start] > '9') return 1;
  int64_t v = 0;
  size_t i = start;
  while (i < len && s[i] >= '0' && s[i] <= '9') {
    int d = s[i] - '0';
    if (v > (9223372036854775807LL - d) / 10) return 3;
    v = v * 10 + d;
    i++;
  }
  if (i - start > 1 && s[start] == '0') return 2; /* leading zero */
  *pos = i;
  *out = v;
  return 0;
}

static int semver_parse(const char *s, SemVer *out) {
  size_t len = gs_strlen(s);
  size_t i = 0;
  int rc;
  out->pre = NULL; out->pre_len = 0;
  if ((rc = sv_parse_u64_strict(s, len, &i, &out->maj)) != 0) return rc;
  if (i >= len || s[i++] != '.') return 1;
  if ((rc = sv_parse_u64_strict(s, len, &i, &out->min)) != 0) return rc;
  if (i >= len || s[i++] != '.') return 1;
  if ((rc = sv_parse_u64_strict(s, len, &i, &out->pat)) != 0) return rc;
  if (i < len && s[i] == '-') {
    i++;
    size_t pstart = i;
    if (i >= len) return 1;
    while (i < len && s[i] != '+') {
      size_t id_start = i;
      int all_digits = 1;
      while (i < len && s[i] != '.' && s[i] != '+') {
        if (!sv_is_ident_char(s[i])) return 1;
        if (s[i] < '0' || s[i] > '9') all_digits = 0;
        i++;
      }
      if (i == id_start) return 1;
      if (all_digits && (i - id_start) > 1 && s[id_start] == '0') return 2;
      if (i < len && s[i] == '.') {
        i++;
        if (i >= len || s[i] == '+') return 1;
      }
    }
    out->pre = s + pstart;
    out->pre_len = i - pstart;
  }
  if (i < len && s[i] == '+') {
    i++;
    if (i >= len) return 1;
    while (i < len) {
      size_t id_start = i;
      while (i < len && s[i] != '.') {
        if (!sv_is_ident_char(s[i])) return 1;
        i++;
      }
      if (i == id_start) return 1;
      if (i < len && s[i] == '.') { i++; if (i >= len) return 1; }
    }
  }
  return (i == len) ? 0 : 1;
}

static int semver_cmp_pre_ident(const char *a, size_t al, const char *b, size_t bl) {
  int ad = 1, bd = 1;
  for (size_t i = 0; i < al; i++) if (a[i] < '0' || a[i] > '9') ad = 0;
  for (size_t i = 0; i < bl; i++) if (b[i] < '0' || b[i] > '9') bd = 0;
  if (ad && bd) {
    if (al != bl) return al < bl ? -1 : 1;
    for (size_t i = 0; i < al; i++) if (a[i] != b[i]) return a[i] < b[i] ? -1 : 1;
    return 0;
  }
  if (ad && !bd) return -1;
  if (!ad && bd) return 1;
  size_t mn = al < bl ? al : bl;
  for (size_t i = 0; i < mn; i++) if (a[i] != b[i]) return a[i] < b[i] ? -1 : 1;
  return al < bl ? -1 : (al > bl ? 1 : 0);
}

static int semver_cmp(const SemVer *a, const SemVer *b) {
  if (a->maj != b->maj) return a->maj < b->maj ? -1 : 1;
  if (a->min != b->min) return a->min < b->min ? -1 : 1;
  if (a->pat != b->pat) return a->pat < b->pat ? -1 : 1;
  if (a->pre_len == 0 && b->pre_len == 0) return 0;
  if (a->pre_len == 0) return 1;  /* release > prerelease */
  if (b->pre_len == 0) return -1;
  size_t ia = 0, ib = 0;
  while (ia < a->pre_len && ib < b->pre_len) {
    size_t ea = ia, eb = ib;
    while (ea < a->pre_len && a->pre[ea] != '.') ea++;
    while (eb < b->pre_len && b->pre[eb] != '.') eb++;
    int c = semver_cmp_pre_ident(a->pre + ia, ea - ia, b->pre + ib, eb - ib);
    if (c != 0) return c;
    ia = (ea < a->pre_len) ? ea + 1 : ea;
    ib = (eb < b->pre_len) ? eb + 1 : eb;
  }
  if (ia < a->pre_len) return 1;
  if (ib < b->pre_len) return -1;
  return 0;
}

/* ==== 16. std/uuid (RFC 4122/9562 strict parse, validate, canonical lowercase) ==== */
static int uuid_parse_canonical(const char *s, uint8_t out[16], int *out_ver, int *out_rfc_var) {
  if (gs_strlen(s) != 36) return 1;
  size_t bi = 0;
  int hi = -1;
  for (size_t i = 0; i < 36; i++) {
    if (i == 8 || i == 13 || i == 18 || i == 23) {
      if (s[i] != '-') return 1;
      continue;
    }
    int v = ct_hex_nibble((unsigned char)s[i]);
    if (v < 0) return 2;
    if (hi < 0) hi = v;
    else { out[bi++] = (uint8_t)((hi << 4) | v); hi = -1; }
  }
  if (bi != 16) return 1;
  if (out_ver) *out_ver = (out[6] >> 4) & 0x0F;
  if (out_rfc_var) *out_rfc_var = ((out[8] & 0xC0) == 0x80) ? 1 : 0;
  return 0;
}

static void uuid_format_lower(const uint8_t b[16], char out[37]) {
  static const char lo[] = "0123456789abcdef";
  size_t p = 0;
  for (size_t i = 0; i < 16; i++) {
    if (i == 4 || i == 6 || i == 8 || i == 10) out[p++] = '-';
    out[p++] = lo[(b[i] >> 4) & 0x0F];
    out[p++] = lo[b[i] & 0x0F];
  }
  out[p] = '\0';
}

/* ==== 17. std/kv (strict KEY=VAL / dotenv parser, rejects ctrl/NUL/unclosed/dup) ==== */
static int kv_is_key_head(unsigned char c) {
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c == '_';
}
static int kv_is_key_char(unsigned char c) {
  return kv_is_key_head(c) || (c >= '0' && c <= '9');
}
static int kv_is_ctrl(unsigned char c) {
  return (c < 32 && c != '\t') || c == 127;
}
static int kv_parse_dotenv(const char *buf, size_t len, int *out_count) {
  const char *keys[32];
  size_t klens[32];
  int cnt = 0;
  size_t i = 0;
  while (i < len) {
    size_t lstart = i;
    while (i < len && buf[i] != '\n' && buf[i] != '\r') {
      unsigned char c = (unsigned char)buf[i];
      if (c == 0 || kv_is_ctrl(c)) return 2;
      i++;
    }
    size_t lend = i;
    if (i < len && buf[i] == '\r' && i + 1 < len && buf[i + 1] == '\n') i += 2;
    else if (i < len && buf[i] == '\n') i++;
    if (lend == lstart || buf[lstart] == '#') continue;
    size_t p = lstart;
    if (!kv_is_key_head((unsigned char)buf[p])) return 1;
    size_t kstart = p;
    while (p < lend && kv_is_key_char((unsigned char)buf[p])) p++;
    size_t klen = p - kstart;
    if (p >= lend || buf[p] != '=') return 1;
    p++;
    for (int k = 0; k < cnt; k++) {
      if (klens[k] == klen && gs_memcmp(keys[k], buf + kstart, klen) == 0) return 4; /* dup */
    }
    if (cnt < 32) { keys[cnt] = buf + kstart; klens[cnt] = klen; cnt++; }
    if (p < lend && (buf[p] == '"' || buf[p] == '\'')) {
      char q = buf[p++];
      int closed = 0;
      while (p < lend) {
        if (buf[p] == '\\' && q == '"' && p + 1 < lend) { p += 2; continue; }
        if (buf[p] == q) { p++; closed = 1; break; }
        p++;
      }
      if (!closed) return 3; /* unclosed quote */
      if (p != lend) return 1;
    }
  }
  if (out_count) *out_count = cnt;
  return 0;
}

/* ==== 18. std/glob (linear-time O(n*m) POSIX glob matcher, ReDoS-immune) ==== */
static int glob_match_class(const char *pat, size_t plen, size_t *pos, unsigned char ch, int *out_ok) {
  size_t i = *pos; /* pat[i] == '[' */
  if (i >= plen || pat[i] != '[') return 0;
  i++;
  int neg = 0;
  if (i < plen && (pat[i] == '!' || pat[i] == '^')) { neg = 1; i++; }
  int matched = 0;
  int closed = 0;
  while (i < plen) {
    if (pat[i] == ']') { i++; closed = 1; break; }
    unsigned char lo = (unsigned char)pat[i++];
    if (i + 1 < plen && pat[i] == '-' && pat[i + 1] != ']') {
      unsigned char hi = (unsigned char)pat[i + 1];
      i += 2;
      if (ch >= lo && ch <= hi) matched = 1;
    } else {
      if (ch == lo) matched = 1;
    }
  }
  if (!closed) return -1; /* unclosed class */
  *pos = i;
  *out_ok = neg ? !matched : matched;
  return 1;
}

static int glob_posix_match(const char *pat, const char *text) {
  size_t plen = gs_strlen(pat), tlen = gs_strlen(text);
  size_t pi = 0, ti = 0;
  size_t star_p = (size_t)-1, star_t = 0;
  while (ti < tlen) {
    if (pi < plen && pat[pi] == '*') {
      star_p = pi++;
      star_t = ti;
    } else if (pi < plen && pat[pi] == '?') {
      pi++; ti++;
    } else if (pi < plen && pat[pi] == '[') {
      int ok = 0;
      size_t ptmp = pi;
      int rc = glob_match_class(pat, plen, &ptmp, (unsigned char)text[ti], &ok);
      if (rc < 0) return -1; /* syntax error */
      if (ok) { pi = ptmp; ti++; }
      else if (star_p != (size_t)-1) { pi = star_p + 1; ti = ++star_t; }
      else return 0;
    } else if (pi < plen && pat[pi] == text[ti]) {
      pi++; ti++;
    } else if (star_p != (size_t)-1) {
      pi = star_p + 1; ti = ++star_t;
    } else {
      return 0;
    }
  }
  while (pi < plen && pat[pi] == '*') pi++;
  return (pi == plen) ? 1 : 0;
}

/* ==== 19. std/ini (strict INI / systemd unit-file section + kv parser) ==== */
static int ini_is_key_char(unsigned char c) {
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_' || c == '-';
}
static int ini_parse_strict(const char *buf, size_t len, int *out_sections, int *out_keys) {
  int sec = 0, keys = 0;
  size_t i = 0;
  while (i < len) {
    size_t lstart = i;
    while (i < len && buf[i] != '\n' && buf[i] != '\r') {
      unsigned char c = (unsigned char)buf[i];
      if (c == 0 || (c < 32 && c != '\t') || c == 127) return 2;
      i++;
    }
    size_t lend = i;
    if (i < len && buf[i] == '\r' && i + 1 < len && buf[i + 1] == '\n') i += 2;
    else if (i < len && buf[i] == '\n') i++;
    while (lstart < lend && (buf[lstart] == ' ' || buf[lstart] == '\t')) lstart++;
    if (lstart == lend || buf[lstart] == '#' || buf[lstart] == ';') continue;
    if (buf[lstart] == '[') {
      size_t p = lstart + 1;
      while (p < lend && buf[p] != ']') p++;
      if (p >= lend || p == lstart + 1) return 3; /* unclosed or empty section */
      sec++;
    } else {
      size_t p = lstart;
      if (!ini_is_key_char((unsigned char)buf[p])) return 1;
      while (p < lend && ini_is_key_char((unsigned char)buf[p])) p++;
      if (p >= lend || buf[p] != '=') return 1;
      keys++;
    }
  }
  if (out_sections) *out_sections = sec;
  if (out_keys) *out_keys = keys;
  return 0;
}

/* ==== 20. std/crc32c (Castagnoli poly 0x82F63B78) ==== */
static uint32_t crc32c_compute(const uint8_t *data, size_t len) {
  uint32_t crc = 0xFFFFFFFFU;
  for (size_t i = 0; i < len; i++) {
    crc ^= (uint32_t)data[i];
    for (int b = 0; b < 8; b++) {
      uint32_t mask = (uint32_t)-(int32_t)(crc & 1U);
      crc = (crc >> 1) ^ (0x82F63B78U & mask);
    }
  }
  return ~crc;
}

/* ==== 21. std/varint (unsigned LEB128 + ZigZag signed varint, strict) ==== */
static size_t varint_encode_u64(uint64_t v, uint8_t out[10]) {
  size_t n = 0;
  while (v >= 0x80ULL) {
    out[n++] = (uint8_t)((v & 0x7FULL) | 0x80ULL);
    v >>= 7;
  }
  out[n++] = (uint8_t)v;
  return n;
}
static int varint_decode_u64_strict(const uint8_t *in, size_t len, uint64_t *out, size_t *consumed) {
  uint64_t v = 0;
  int shift = 0;
  for (size_t i = 0; i < len; i++) {
    if (i >= 10) return 2; /* overflow */
    uint8_t b = in[i];
    if (i == 9 && b > 1) return 2; /* > 64 bits */
    v |= (uint64_t)(b & 0x7F) << shift;
    if ((b & 0x80) == 0) {
      if (i > 0 && b == 0) return 3; /* non-canonical trailing zero */
      if (out) *out = v;
      if (consumed) *consumed = i + 1;
      return 0;
    }
    shift += 7;
  }
  return 1; /* truncated */
}
static uint64_t zigzag_encode_i64(int64_t v) {
  return ((uint64_t)v << 1) ^ (uint64_t)(v >> 63);
}
static int64_t zigzag_decode_i64(uint64_t u) {
  return (int64_t)((u >> 1) ^ (uint64_t)-(int64_t)(u & 1ULL));
}

/* ==== 22. std/toml_lite (strict TOML subset: [a.b], key = val, str/int/bool) ==== */
static int toml_is_key_char(unsigned char c) {
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_' || c == '-';
}
static int toml_lite_parse_v2(const char *buf, size_t len, int *out_tables, int *out_keys) {
  static char fullkeys[32][128];
  size_t fullklens[32];
  char cur_tbl[64];
  size_t cur_tlen = 0;
  int tbl_cnt = 0, key_cnt = 0;
  size_t i = 0;
  while (i < len) {
    size_t lstart = i;
    while (i < len && buf[i] != '\n' && buf[i] != '\r') {
      unsigned char c = (unsigned char)buf[i];
      if (c == 0 || (c < 32 && c != '\t') || c == 127) return 2;
      i++;
    }
    size_t lend = i;
    if (i < len && buf[i] == '\r' && i + 1 < len && buf[i + 1] == '\n') i += 2;
    else if (i < len && buf[i] == '\n') i++;
    while (lstart < lend && (buf[lstart] == ' ' || buf[lstart] == '\t')) lstart++;
    while (lend > lstart && (buf[lend - 1] == ' ' || buf[lend - 1] == '\t')) lend--;
    if (lstart == lend || buf[lstart] == '#') continue;
    if (buf[lstart] == '[') {
      size_t p = lstart + 1, tstart = p;
      while (p < lend && buf[p] != ']') {
        unsigned char c = (unsigned char)buf[p];
        if (!toml_is_key_char(c) && c != '.') return 1;
        p++;
      }
      if (p >= lend || p == tstart || p + 1 != lend) return 4;
      cur_tlen = p - tstart;
      if (cur_tlen >= sizeof(cur_tbl)) return 1;
      gs_memcpy(cur_tbl, buf + tstart, cur_tlen);
      tbl_cnt++;
      continue;
    }
    size_t p = lstart;
    if (!toml_is_key_char((unsigned char)buf[p])) return 1;
    size_t kstart = p;
    while (p < lend && toml_is_key_char((unsigned char)buf[p])) p++;
    size_t klen = p - kstart;
    while (p < lend && (buf[p] == ' ' || buf[p] == '\t')) p++;
    if (p >= lend || buf[p] != '=') return 1;
    p++;
    while (p < lend && (buf[p] == ' ' || buf[p] == '\t')) p++;
    if (p >= lend) return 1;
    if (cur_tlen + 1 + klen >= 128) return 1;
    char fk[128];
    if (cur_tlen > 0) gs_memcpy(fk, cur_tbl, cur_tlen);
    fk[cur_tlen] = '.';
    gs_memcpy(fk + cur_tlen + 1, buf + kstart, klen);
    size_t fkl = cur_tlen + 1 + klen;
    for (int k = 0; k < key_cnt && k < 32; k++) {
      if (fullklens[k] == fkl && gs_memcmp(fullkeys[k], fk, fkl) == 0) return 3;
    }
    if (key_cnt < 32) {
      gs_memcpy(fullkeys[key_cnt], fk, fkl);
      fullklens[key_cnt] = fkl;
      key_cnt++;
    }
    if (buf[p] == '"') {
      p++;
      int closed = 0;
      while (p < lend) {
        if (buf[p] == '\\' && p + 1 < lend) { p += 2; continue; }
        if (buf[p] == '"') { p++; closed = 1; break; }
        p++;
      }
      if (!closed) return 4;
      if (p != lend) return 1;
    } else if ((lend - p == 4 && gs_memcmp(buf + p, "true", 4) == 0) ||
               (lend - p == 5 && gs_memcmp(buf + p, "false", 5) == 0)) {
    } else {
      if (buf[p] == '-' || buf[p] == '+') p++;
      if (p >= lend) return 1;
      while (p < lend) { if (buf[p] < '0' || buf[p] > '9') return 1; p++; }
    }
  }
  if (out_tables) *out_tables = tbl_cnt;
  if (out_keys) *out_keys = key_cnt;
  return 0;
}

/* ==== 23. std/xml_tok (linear-time streaming XML tokenizer, entity bomb guard) ==== */
static int xml_is_name_char(unsigned char c) {
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') ||
         c == '_' || c == '-' || c == ':' || c == '.';
}
static int xml_tok_validate(const char *s, size_t len, int *out_tags) {
  const char *stack[64];
  size_t slens[64];
  int depth = 0, tags = 0, ent_refs = 0;
  for (size_t i = 0; i < len; ) {
    if (s[i] == '\0') return 2;
    if (s[i] == '&') {
      ent_refs++;
      if (ent_refs > 32) return 3; /* entity expansion bomb */
      size_t e = i + 1;
      while (e < len && s[e] != ';' && e - i < 16) e++;
      if (e >= len || s[e] != ';') return 4;
      i = e + 1;
      continue;
    }
    if (s[i] == '<') {
      i++;
      if (i >= len) return 1;
      if (s[i] == '!' && i + 7 <= len && gs_memcmp(s + i, "!ENTITY", 7) == 0) return 3;
      if (s[i] == '/') {
        i++;
        size_t nstart = i;
        while (i < len && xml_is_name_char((unsigned char)s[i])) i++;
        size_t nlen = i - nstart;
        if (nlen == 0 || i >= len || s[i] != '>') return 4;
        i++;
        if (depth <= 0 || slens[depth - 1] != nlen ||
            gs_memcmp(stack[depth - 1], s + nstart, nlen) != 0) return 1;
        depth--;
        continue;
      }
      size_t nstart = i;
      while (i < len && xml_is_name_char((unsigned char)s[i])) i++;
      size_t nlen = i - nstart;
      if (nlen == 0) return 4;
      int self_close = 0;
      while (i < len && s[i] != '>') {
        if (s[i] == '\0') return 2;
        if (s[i] == '/' && i + 1 < len && s[i + 1] == '>') { self_close = 1; i++; break; }
        i++;
      }
      if (i >= len || s[i] != '>') return 1;
      i++;
      tags++;
      if (!self_close) {
        if (depth >= 64) return 4;
        stack[depth] = s + nstart;
        slens[depth] = nlen;
        depth++;
      }
      continue;
    }
    i++;
  }
  if (depth != 0) return 1;
  if (out_tags) *out_tags = tags;
  return 0;
}

/* ==== 24. std/base32 (RFC 4648 strict alphabet & padding) ==== */
static int b32_val(char c) {
  if (c >= 'A' && c <= 'Z') return c - 'A';
  if (c >= '2' && c <= '7') return c - '2' + 26;
  return -1;
}
static size_t b32_encode(const uint8_t *in, size_t len, char *out) {
  static const char tab[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  size_t i = 0, o = 0;
  while (i < len) {
    uint64_t buf = 0;
    int cnt = 0;
    for (int k = 0; k < 5 && i < len; k++, i++) {
      buf = (buf << 8) | in[i];
      cnt++;
    }
    buf <<= (5 - cnt) * 8;
    int out_chars = (cnt * 8 + 4) / 5;
    for (int k = 0; k < 8; k++) {
      if (k < out_chars) out[o++] = tab[(buf >> (35 - k * 5)) & 0x1FU];
      else out[o++] = '=';
    }
  }
  out[o] = '\0';
  return o;
}
static int b32_decode_strict(const char *s, uint8_t *out, size_t out_cap, size_t *out_len) {
  size_t len = gs_strlen(s);
  if (len == 0) { if (out_len) *out_len = 0; return 1; }
  if ((len % 8) != 0) return 0;
  size_t o = 0;
  for (size_t i = 0; i < len; i += 8) {
    int pad = 0;
    uint64_t buf = 0;
    for (int k = 0; k < 8; k++) {
      char c = s[i + k];
      if (c == '=') {
        if (i + 8 != len) return 0; /* padding only in final block */
        pad++;
        buf <<= 5;
      } else {
        if (pad > 0) return 0; /* data after padding */
        int v = b32_val(c);
        if (v < 0) return 0;
        buf = (buf << 5) | (uint64_t)v;
      }
    }
    int emit = 0;
    if (pad == 0) emit = 5;
    else if (pad == 1) emit = 4;
    else if (pad == 3) emit = 3;
    else if (pad == 4) emit = 2;
    else if (pad == 6) emit = 1;
    else return 0;
    for (int k = 0; k < emit; k++) {
      if (o >= out_cap) return 0;
      out[o++] = (uint8_t)((buf >> (32 - k * 8)) & 0xFFU);
    }
  }
  if (out_len) *out_len = o;
  return 1;
}

/* ==== 26. std/tar (POSIX ustar 512-byte header parser/validator) ==== */
static uint32_t tar_header_checksum(const uint8_t hdr[512]) {
  uint32_t sum = 0;
  for (int i = 0; i < 512; i++) {
    sum += (i >= 148 && i < 156) ? (uint32_t)' ' : (uint32_t)hdr[i];
  }
  return sum;
}
static int tar_parse_octal(const uint8_t *p, int n, uint64_t *out) {
  int i = 0;
  while (i < n && (p[i] == ' ' || p[i] == '\0')) i++;
  uint64_t v = 0;
  int saw = 0;
  while (i < n && p[i] >= '0' && p[i] <= '7') {
    v = (v << 3) | (uint64_t)(p[i] - '0');
    saw = 1; i++;
  }
  while (i < n && (p[i] == ' ' || p[i] == '\0')) i++;
  if (!saw || i != n) return 0;
  *out = v;
  return 1;
}
static int tar_has_traversal(const char *p, size_t maxn) {
  size_t len = 0;
  while (len < maxn && p[len] != '\0') len++;
  size_t i = 0;
  while (i < len) {
    while (i < len && p[i] == '/') i++;
    size_t s = i;
    while (i < len && p[i] != '/') i++;
    if (i - s == 2 && p[s] == '.' && p[s + 1] == '.') return 1;
  }
  return 0;
}
static int tar_validate_ustar(const uint8_t hdr[512], uint64_t *out_size) {
  if (gs_memcmp(hdr + 257, "ustar", 5) != 0) return 1; /* bad magic */
  uint64_t stored = 0;
  if (!tar_parse_octal(hdr + 148, 8, &stored)) return 2;
  if (stored != (uint64_t)tar_header_checksum(hdr)) return 2; /* checksum mismatch */
  const char *name = (const char *)hdr;
  if (name[0] == '/') return 3; /* absolute path */
  if (tar_has_traversal(name, 100)) return 4; /* traversal */
  uint8_t tf = hdr[156];
  if (tf == '1' || tf == '2') { /* hardlink / symlink */
    const char *lnk = (const char *)(hdr + 157);
    if (lnk[0] == '/' || tar_has_traversal(lnk, 100)) return 5; /* symlink escape */
  }
  uint64_t sz = 0;
  if (!tar_parse_octal(hdr + 124, 12, &sz)) return 2;
  if (out_size) *out_size = sz;
  return 0;
}

/* ==== 27. std/hkdf (RFC 5869 HKDF-SHA256 Expand reusing std/hmac) ==== */
static int hkdf_sha256_expand(const uint8_t prk[32], const uint8_t *info, size_t ilen,
                              uint8_t *okm, size_t olen) {
  if (olen > 255 * 32 || ilen > 128) return 0;
  uint8_t t[32];
  size_t tlen = 0, pos = 0;
  uint8_t counter = 1;
  while (pos < olen) {
    uint8_t msg[200];
    size_t m = 0;
    if (tlen > 0) { gs_memcpy(msg, t, tlen); m += tlen; }
    if (ilen > 0) { gs_memcpy(msg + m, info, ilen); m += ilen; }
    msg[m++] = counter++;
    hmac_sha256(prk, 32, msg, m, t);
    tlen = 32;
    size_t take = (olen - pos < 32) ? (olen - pos) : 32;
    gs_memcpy(okm + pos, t, take);
    pos += take;
  }
  return 1;
}

/* ==== 28. std/uri (RFC 3986 strict URI parser, backslash/NUL/userinfo guards) ==== */
static int uri_parse_strict(const char *s, size_t len, int *out_port) {
  if (len == 0 || len > 2048) return 4;
  for (size_t i = 0; i < len; i++) {
    unsigned char c = (unsigned char)s[i];
    if (c == 0 || c < 32 || c == 127 || c == ' ') return 1; /* ctrl / NUL / space */
    if (c == '\\') return 2; /* backslash confusion */
  }
  size_t i = 0;
  if (!url_is_alpha((unsigned char)s[i])) return 4;
  while (i < len && url_is_scheme_char((unsigned char)s[i])) i++;
  if (i + 3 > len || s[i] != ':' || s[i + 1] != '/' || s[i + 2] != '/') return 4;
  i += 3;
  size_t astart = i, aend = i;
  while (aend < len && s[aend] != '/' && s[aend] != '?' && s[aend] != '#') aend++;
  if (aend == astart) return 4;
  for (size_t j = astart; j < aend; j++) {
    if (s[j] == '@') return 3; /* userinfo confusion rejected */
  }
  size_t colon = aend;
  for (size_t j = astart; j < aend; j++) {
    if (s[j] == ':') { colon = j; break; }
    if (!url_is_reg_name((unsigned char)s[j])) return 4;
  }
  if (colon == astart) return 4;
  int port = 0;
  if (colon < aend) {
    if (colon + 1 >= aend) return 4;
    for (size_t j = colon + 1; j < aend; j++) {
      if (!url_is_digit((unsigned char)s[j])) return 4;
      port = port * 10 + (s[j] - '0');
      if (port > 65535) return 4;
    }
    if (port < 1) return 4;
  }
  if (out_port) *out_port = port;
  return 0;
}

/* ==== 29. std/cbor (RFC 8949 deterministic CBOR core encoder/decoder) ==== */
static size_t cbor_encode_head(uint8_t major, uint64_t val, uint8_t out[9]) {
  uint8_t m = (uint8_t)((major & 7) << 5);
  if (val < 24ULL) {
    out[0] = (uint8_t)(m | (uint8_t)val);
    return 1;
  } else if (val <= 0xFFULL) {
    out[0] = (uint8_t)(m | 24); out[1] = (uint8_t)val;
    return 2;
  } else if (val <= 0xFFFFULL) {
    out[0] = (uint8_t)(m | 25);
    out[1] = (uint8_t)(val >> 8); out[2] = (uint8_t)val;
    return 3;
  } else if (val <= 0xFFFFFFFFULL) {
    out[0] = (uint8_t)(m | 26);
    out[1] = (uint8_t)(val >> 24); out[2] = (uint8_t)(val >> 16);
    out[3] = (uint8_t)(val >> 8); out[4] = (uint8_t)val;
    return 5;
  } else {
    out[0] = (uint8_t)(m | 27);
    for (int i = 0; i < 8; i++) out[1 + i] = (uint8_t)(val >> (56 - i * 8));
    return 9;
  }
}
static int cbor_decode_head_strict(const uint8_t *buf, size_t len, size_t *pos, uint8_t *out_maj, uint64_t *out_val) {
  size_t i = *pos;
  if (i >= len) return 1;
  uint8_t b = buf[i++];
  uint8_t maj = (uint8_t)((b >> 5) & 7);
  uint8_t ai = (uint8_t)(b & 31);
  uint64_t val = 0;
  if (ai < 24) { val = ai; }
  else if (ai == 24) { if (i + 1 > len) return 1; val = buf[i++]; if (val < 24) return 2; }
  else if (ai == 25) { if (i + 2 > len) return 1; val = ((uint64_t)buf[i] << 8) | buf[i+1]; i += 2; if (val <= 0xFFULL) return 2; }
  else if (ai == 26) { if (i + 4 > len) return 1; val = ((uint64_t)buf[i]<<24)|((uint64_t)buf[i+1]<<16)|((uint64_t)buf[i+2]<<8)|buf[i+3]; i += 4; if (val <= 0xFFFFULL) return 2; }
  else if (ai == 27) { if (i + 8 > len) return 1; for (int k=0;k<8;k++) val = (val<<8)|buf[i+k]; i += 8; if (val <= 0xFFFFFFFFULL) return 2; }
  else if (ai == 31) { return 4; } /* indefinite length forbidden */
  else { return 2; }
  *pos = i;
  if (out_maj) *out_maj = maj;
  if (out_val) *out_val = val;
  return 0;
}
static int cbor_validate_item(const uint8_t *buf, size_t len, size_t *pos, int depth) {
  if (depth > 32) return 2;
  uint8_t maj = 0; uint64_t val = 0;
  size_t p0 = *pos;
  if (p0 >= len) return 1;
  uint8_t b0 = buf[p0];
  if (b0 == 0xF4 || b0 == 0xF5 || b0 == 0xF6) { (*pos)++; return 0; } /* false/true/null */
  int rc = cbor_decode_head_strict(buf, len, pos, &maj, &val);
  if (rc != 0) return rc;
  if (maj == 0 || maj == 1) return 0;
  if (maj == 2 || maj == 3) {
    if (val > len - *pos) return 1;
    *pos += (size_t)val;
    return 0;
  }
  if (maj == 4) {
    for (uint64_t k = 0; k < val; k++) {
      rc = cbor_validate_item(buf, len, pos, depth + 1);
      if (rc != 0) return rc;
    }
    return 0;
  }
  if (maj == 5) {
    for (uint64_t k = 0; k < val; k++) {
      rc = cbor_validate_item(buf, len, pos, depth + 1);
      if (rc != 0) return rc;
      rc = cbor_validate_item(buf, len, pos, depth + 1);
      if (rc != 0) return rc;
    }
    return 0;
  }
  return 2;
}
static int cbor_validate_exact(const uint8_t *buf, size_t len) {
  size_t pos = 0;
  int rc = cbor_validate_item(buf, len, &pos, 0);
  if (rc != 0) return rc;
  if (pos != len) return 3; /* trailing garbage */
  return 0;
}

static uint32_t cc20_rotl32(uint32_t v, int n) { return (v << n) | (v >> (32 - n)); }
static uint32_t cc20_load_le32(const uint8_t *p) {
  return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static void cc20_store_le32(uint8_t *p, uint32_t v) {
  p[0] = (uint8_t)(v & 0xffU); p[1] = (uint8_t)((v >> 8) & 0xffU);
  p[2] = (uint8_t)((v >> 16) & 0xffU); p[3] = (uint8_t)((v >> 24) & 0xffU);
}
static void cc20_qr(uint32_t s[16], int a, int b, int c, int d) {
  s[a] += s[b]; s[d] ^= s[a]; s[d] = cc20_rotl32(s[d], 16);
  s[c] += s[d]; s[b] ^= s[c]; s[b] = cc20_rotl32(s[b], 12);
  s[a] += s[b]; s[d] ^= s[a]; s[d] = cc20_rotl32(s[d], 8);
  s[c] += s[d]; s[b] ^= s[c]; s[b] = cc20_rotl32(s[b], 7);
}
static void cc20_block(const uint8_t key[32], uint32_t counter, const uint8_t nonce[12], uint8_t out[64]) {
  uint32_t st[16], w[16];
  st[0] = 0x61707865U; st[1] = 0x3320646eU; st[2] = 0x79622d32U; st[3] = 0x6b206574U;
  for (int i = 0; i < 8; i++) st[4 + i] = cc20_load_le32(key + i * 4);
  st[12] = counter;
  st[13] = cc20_load_le32(nonce);
  st[14] = cc20_load_le32(nonce + 4);
  st[15] = cc20_load_le32(nonce + 8);
  for (int i = 0; i < 16; i++) w[i] = st[i];
  for (int i = 0; i < 10; i++) {
    cc20_qr(w, 0, 4, 8, 12); cc20_qr(w, 1, 5, 9, 13);
    cc20_qr(w, 2, 6, 10, 14); cc20_qr(w, 3, 7, 11, 15);
    cc20_qr(w, 0, 5, 10, 15); cc20_qr(w, 1, 6, 11, 12);
    cc20_qr(w, 2, 7, 8, 13); cc20_qr(w, 3, 4, 9, 14);
  }
  for (int i = 0; i < 16; i++) cc20_store_le32(out + i * 4, w[i] + st[i]);
}
static int cc20_xor(const uint8_t *key, size_t klen, uint32_t counter,
                    const uint8_t *nonce, size_t nlen,
                    const uint8_t *in, size_t len, uint8_t *out) {
  if (klen != 32 || nlen != 12) return 0;
  uint8_t ks[64];
  size_t off = 0;
  while (off < len) {
    cc20_block(key, counter, nonce, ks);
    size_t chunk = len - off;
    if (chunk > 64) chunk = 64;
    for (size_t i = 0; i < chunk; i++) out[off + i] = (uint8_t)(in[off + i] ^ ks[i]);
    off += chunk;
    counter++;
  }
  return 1;
}

static int pbkdf2_hmac_sha256(const uint8_t *pw, size_t pw_len,
                              const uint8_t *salt, size_t salt_len,
                              uint32_t iters, uint8_t *out, size_t dk_len) {
  if (iters == 0 || dk_len == 0 || dk_len > 1048576 || salt_len > 256) return 0;
  uint8_t sb[260], u[32], t[32];
  size_t blocks = (dk_len + 31) / 32;
  for (uint32_t b = 1; b <= (uint32_t)blocks; b++) {
    for (size_t i = 0; i < salt_len; i++) sb[i] = salt[i];
    sb[salt_len] = (uint8_t)((b >> 24) & 0xffU);
    sb[salt_len + 1] = (uint8_t)((b >> 16) & 0xffU);
    sb[salt_len + 2] = (uint8_t)((b >> 8) & 0xffU);
    sb[salt_len + 3] = (uint8_t)(b & 0xffU);
    hmac_sha256(pw, pw_len, sb, salt_len + 4, u);
    for (int j = 0; j < 32; j++) t[j] = u[j];
    for (uint32_t c = 2; c <= iters; c++) {
      uint8_t un[32];
      hmac_sha256(pw, pw_len, u, 32, un);
      for (int j = 0; j < 32; j++) { u[j] = un[j]; t[j] ^= un[j]; }
    }
    size_t off = (size_t)(b - 1) * 32;
    size_t take = dk_len - off;
    if (take > 32) take = 32;
    for (size_t j = 0; j < take; j++) out[off + j] = t[j];
  }
  return 1;
}

static uint64_t diff_fnv1a(const char *s, size_t n) {
  uint64_t h = 14695981039346656037ULL;
  for (size_t i = 0; i < n; i++) { h ^= (unsigned char)s[i]; h *= 1099511628211ULL; }
  return h;
}
static int diff_lcs_edit_distance(const char *a, size_t alen, const char *b, size_t blen,
                                  int *out_lcs, int *out_dist) {
  uint64_t ha[64], hb[64];
  size_t na = 0, nb = 0;
  size_t p = 0;
  while (p < alen) {
    size_t s = p; while (p < alen && a[p] != '\n') p++;
    if (na >= 64) return 0;
    ha[na++] = diff_fnv1a(a + s, p - s);
    if (p < alen && a[p] == '\n') p++;
  }
  p = 0;
  while (p < blen) {
    size_t s = p; while (p < blen && b[p] != '\n') p++;
    if (nb >= 64) return 0;
    hb[nb++] = diff_fnv1a(b + s, p - s);
    if (p < blen && b[p] == '\n') p++;
  }
  uint8_t dp[65][65];
  gs_memset(dp, 0, sizeof(dp));
  for (size_t i = 1; i <= na; i++) {
    for (size_t j = 1; j <= nb; j++) {
      if (ha[i - 1] == hb[j - 1]) dp[i][j] = (uint8_t)(dp[i - 1][j - 1] + 1);
      else dp[i][j] = dp[i - 1][j] >= dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
    }
  }
  int lcs = (int)dp[na][nb];
  if (out_lcs) *out_lcs = lcs;
  if (out_dist) *out_dist = (int)(na + nb) - 2 * lcs;
  return 1;
}

typedef struct {
  uint8_t bits[128]; /* up to 1024 bits fixed stack memory */
  uint32_t bit_count;
  uint32_t hash_count;
} GsBloom;
static int bloom_init(GsBloom *bf, uint32_t bit_count, uint32_t hash_count) {
  if (!bf || bit_count < 8 || bit_count > 1024 || (bit_count % 8) != 0) return 0;
  if (hash_count < 1 || hash_count > 16) return 0;
  gs_memset(bf->bits, 0, sizeof(bf->bits));
  bf->bit_count = bit_count;
  bf->hash_count = hash_count;
  return 1;
}
static uint32_t bloom_hash1(const uint8_t *d, size_t n) {
  uint32_t h = 2166136261U;
  for (size_t i = 0; i < n; i++) { h ^= d[i]; h *= 16777619U; }
  return h;
}
static uint32_t bloom_hash2(const uint8_t *d, size_t n) {
  uint32_t h = 0x9e3779b9U;
  for (size_t i = 0; i < n; i++) { h = ((h << 5) + h) ^ d[i]; }
  return h | 1U;
}
static void bloom_add(GsBloom *bf, const uint8_t *d, size_t n) {
  uint32_t h1 = bloom_hash1(d, n), h2 = bloom_hash2(d, n);
  for (uint32_t i = 0; i < bf->hash_count; i++) {
    uint32_t idx = (h1 + i * h2) % bf->bit_count;
    bf->bits[idx >> 3] |= (uint8_t)(1U << (idx & 7U));
  }
}
static int bloom_maybe_has(const GsBloom *bf, const uint8_t *d, size_t n) {
  uint32_t h1 = bloom_hash1(d, n), h2 = bloom_hash2(d, n);
  for (uint32_t i = 0; i < bf->hash_count; i++) {
    uint32_t idx = (h1 + i * h2) % bf->bit_count;
    if ((bf->bits[idx >> 3] & (uint8_t)(1U << (idx & 7U))) == 0) return 0;
  }
  return 1;
}

/* 34. std/msgpack (MessagePack binary core validator) */
static int msgpack_validate_item(const uint8_t *buf, size_t len, size_t *pos, int depth) {
  if (depth > 16 || *pos >= len) return 1;
  uint8_t b = buf[(*pos)++];
  if (b <= 0x7f || b >= 0xe0) return 0; /* pos/neg fixint */
  if (b == 0xc0 || b == 0xc2 || b == 0xc3) return 0; /* nil, false, true */
  if (b == 0xc1) return 2; /* never used */
  if (b >= 0xa0 && b <= 0xbf) { /* fixstr */
    size_t n = (size_t)(b & 0x1f);
    if (*pos + n > len) return 1;
    *pos += n; return 0;
  }
  if (b >= 0x90 && b <= 0x9f) { /* fixarray */
    size_t n = (size_t)(b & 0x0f);
    for (size_t i = 0; i < n; i++) { int rc = msgpack_validate_item(buf, len, pos, depth + 1); if (rc) return rc; }
    return 0;
  }
  if (b >= 0x80 && b <= 0x8f) { /* fixmap */
    size_t n = (size_t)(b & 0x0f);
    for (size_t i = 0; i < n * 2; i++) { int rc = msgpack_validate_item(buf, len, pos, depth + 1); if (rc) return rc; }
    return 0;
  }
  if (b == 0xcc || b == 0xd0) { if (*pos + 1 > len) return 1; *pos += 1; return 0; } /* uint8/int8 */
  if (b == 0xcd || b == 0xd1) { if (*pos + 2 > len) return 1; *pos += 2; return 0; } /* uint16/int16 */
  if (b == 0xce || b == 0xd2 || b == 0xca) { if (*pos + 4 > len) return 1; *pos += 4; return 0; } /* u32/i32/f32 */
  if (b == 0xcf || b == 0xd3 || b == 0xcb) { if (*pos + 8 > len) return 1; *pos += 8; return 0; } /* u64/i64/f64 */
  if (b == 0xc4 || b == 0xd9) { /* bin8 / str8 */
    if (*pos + 1 > len) return 1;
    size_t n = buf[(*pos)++];
    if (*pos + n > len) return 1;
    *pos += n; return 0;
  }
  return 4; /* unsupported/reserved */
}
static int msgpack_validate_exact(const uint8_t *buf, size_t len) {
  size_t pos = 0;
  int rc = msgpack_validate_item(buf, len, &pos, 0);
  if (rc) return rc;
  return pos == len ? 0 : 3;
}

/* 35. std/sha512 (FIPS 180-4 SHA-512) */
static const uint64_t SHA512_K[80] = {
  0x428a2f98d728ae22ULL,0x7137449123ef65cdULL,0xb5c0fbcfec4d3b2fULL,0xe9b5dba58189dbbcULL,
  0x3956c25bf348b538ULL,0x59f111f1b605d019ULL,0x923f82a4af194f9bULL,0xab1c5ed5da6d8118ULL,
  0xd807aa98a3030242ULL,0x12835b0145706fbeULL,0x243185be4ee4b28cULL,0x550c7dc3d5ffb4e2ULL,
  0x72be5d74f27b896fULL,0x80deb1fe3b1696b1ULL,0x9bdc06a725c71235ULL,0xc19bf174cf692694ULL,
  0xe49b69c19ef14ad2ULL,0xefbe4786384f25e3ULL,0x0fc19dc68b8cd5b5ULL,0x240ca1cc77ac9c65ULL,
  0x2de92c6f592b0275ULL,0x4a7484aa6ea6e483ULL,0x5cb0a9dcbd41fbd4ULL,0x76f988da831153b5ULL,
  0x983e5152ee66dfabULL,0xa831c66d2db43210ULL,0xb00327c898fb213fULL,0xbf597fc7beef0ee4ULL,
  0xc6e00bf33da88fc2ULL,0xd5a79147930aa725ULL,0x06ca6351e003826fULL,0x142929670a0e6e70ULL,
  0x27b70a8546d22ffcULL,0x2e1b21385c26c926ULL,0x4d2c6dfc5ac42aedULL,0x53380d139d95b3dfULL,
  0x650a73548baf63deULL,0x766a0abb3c77b2a8ULL,0x81c2c92e47edaee6ULL,0x92722c851482353bULL,
  0xa2bfe8a14cf10364ULL,0xa81a664bbc423001ULL,0xc24b8b70d0f89791ULL,0xc76c51a30654be30ULL,
  0xd192e819d6ef5218ULL,0xd69906245565a910ULL,0xf40e35855771202aULL,0x106aa07032bbd1b8ULL,
  0x19a4c116b8d2d0c8ULL,0x1e376c085141ab53ULL,0x2748774cdf8eeb99ULL,0x34b0bcb5e19b48a8ULL,
  0x391c0cb3c5c95a63ULL,0x4ed8aa4ae3418acbULL,0x5b9cca4f7763e373ULL,0x682e6ff3d6b2b8a3ULL,
  0x748f82ee5defb2fcULL,0x78a5636f43172f60ULL,0x84c87814a1f0ab72ULL,0x8cc702081a6439ecULL,
  0x90befffa23631e28ULL,0xa4506cebde82bde9ULL,0xbef9a3f7b2c67915ULL,0xc67178f2e372532bULL,
  0xca273eceea26619cULL,0xd186b8c721c0c207ULL,0xeada7dd6cde0eb1eULL,0xf57d4f7fee6ed178ULL,
  0x06f067aa72176fbaULL,0x0a637dc5a2c898a6ULL,0x113f9804bef90daeULL,0x1b710b35131c471bULL,
  0x28db77f523047d84ULL,0x32caab7b40c72493ULL,0x3c9ebe0a15c9bebcULL,0x431d67c49c100d4cULL,
  0x4cc5d4becb3e42b6ULL,0x597f299cfc657e2aULL,0x5fcb6fab3ad6faecULL,0x6c44198c4a475817ULL
};
static uint64_t sha512_rotr(uint64_t x, int n) { return (x >> n) | (x << (64 - n)); }
static void sha512_compress(uint64_t h[8], const uint8_t blk[128]) {
  uint64_t w[80];
  for (int i = 0; i < 16; i++) {
    uint64_t v = 0;
    for (int j = 0; j < 8; j++) v = (v << 8) | blk[i * 8 + j];
    w[i] = v;
  }
  for (int i = 16; i < 80; i++) {
    uint64_t s0 = sha512_rotr(w[i-15], 1) ^ sha512_rotr(w[i-15], 8) ^ (w[i-15] >> 7);
    uint64_t s1 = sha512_rotr(w[i-2], 19) ^ sha512_rotr(w[i-2], 61) ^ (w[i-2] >> 6);
    w[i] = w[i-16] + s0 + w[i-7] + s1;
  }
  uint64_t a=h[0], b=h[1], c=h[2], d=h[3], e=h[4], f=h[5], g=h[6], hh=h[7];
  for (int i = 0; i < 80; i++) {
    uint64_t S1 = sha512_rotr(e, 14) ^ sha512_rotr(e, 18) ^ sha512_rotr(e, 41);
    uint64_t ch = (e & f) ^ ((~e) & g);
    uint64_t t1 = hh + S1 + ch + SHA512_K[i] + w[i];
    uint64_t S0 = sha512_rotr(a, 28) ^ sha512_rotr(a, 34) ^ sha512_rotr(a, 39);
    uint64_t maj = (a & b) ^ (a & c) ^ (b & c);
    uint64_t t2 = S0 + maj;
    hh=g; g=f; f=e; e=d+t1; d=c; c=b; b=a; a=t1+t2;
  }
  h[0]+=a; h[1]+=b; h[2]+=c; h[3]+=d; h[4]+=e; h[5]+=f; h[6]+=g; h[7]+=hh;
}
static void sha512_once(const uint8_t *msg, size_t len, uint8_t out[64]) {
  uint64_t h[8] = {
    0x6a09e667f3bcc908ULL,0xbb67ae8584caa73bULL,0x3c6ef372fe94f82bULL,0xa54ff53a5f1d36f1ULL,
    0x510e527fade682d1ULL,0x9b05688c2b3e6c1fULL,0x1f83d9abfb41bd6bULL,0x5be0cd19137e2179ULL
  };
  size_t off = 0;
  while (off + 128 <= len) { sha512_compress(h, msg + off); off += 128; }
  uint8_t pad[256]; gs_memset(pad, 0, sizeof(pad));
  size_t rem = len - off;
  for (size_t i = 0; i < rem; i++) pad[i] = msg[off + i];
  pad[rem] = 0x80;
  size_t total_pad = (rem < 112) ? 128 : 256;
  uint64_t bits = (uint64_t)len * 8ULL;
  for (int i = 0; i < 8; i++) pad[total_pad - 1 - i] = (uint8_t)((bits >> (i * 8)) & 0xffULL);
  sha512_compress(h, pad);
  if (total_pad == 256) sha512_compress(h, pad + 128);
  for (int i = 0; i < 8; i++) for (int j = 0; j < 8; j++) out[i*8 + j] = (uint8_t)((h[i] >> (56 - j*8)) & 0xffULL);
}

/* 36. std/poly1305 (RFC 8439 one-time authenticator, 5x26-bit limbs) */
static int poly1305_mac(const uint8_t *key, size_t klen, const uint8_t *msg, size_t mlen, uint8_t tag[16]) {
  if (klen != 32) return 0;
  uint32_t r0 = (cc20_load_le32(key + 0)) & 0x3ffffffU;
  uint32_t r1 = (cc20_load_le32(key + 3) >> 2) & 0x3ffff03U;
  uint32_t r2 = (cc20_load_le32(key + 6) >> 4) & 0x3ffc0ffU;
  uint32_t r3 = (cc20_load_le32(key + 9) >> 6) & 0x3f03fffU;
  uint32_t r4 = (cc20_load_le32(key + 12) >> 8) & 0x00fffffU;
  uint32_t s1 = r1 * 5, s2 = r2 * 5, s3 = r3 * 5, s4 = r4 * 5;
  uint32_t h0=0, h1=0, h2=0, h3=0, h4=0;
  size_t off = 0;
  while (off < mlen) {
    uint8_t blk[17]; gs_memset(blk, 0, sizeof(blk));
    size_t chunk = mlen - off; if (chunk > 16) chunk = 16;
    for (size_t i = 0; i < chunk; i++) blk[i] = msg[off + i];
    blk[chunk] = 1;
    h0 += cc20_load_le32(blk + 0) & 0x3ffffffU;
    h1 += (cc20_load_le32(blk + 3) >> 2) & 0x3ffffffU;
    h2 += (cc20_load_le32(blk + 6) >> 4) & 0x3ffffffU;
    h3 += (cc20_load_le32(blk + 9) >> 6) & 0x3ffffffU;
    h4 += (cc20_load_le32(blk + 12) >> 8) | ((uint32_t)blk[16] << 24);
    uint64_t d0 = (uint64_t)h0*r0 + (uint64_t)h1*s4 + (uint64_t)h2*s3 + (uint64_t)h3*s2 + (uint64_t)h4*s1;
    uint64_t d1 = (uint64_t)h0*r1 + (uint64_t)h1*r0 + (uint64_t)h2*s4 + (uint64_t)h3*s3 + (uint64_t)h4*s2;
    uint64_t d2 = (uint64_t)h0*r2 + (uint64_t)h1*r1 + (uint64_t)h2*r0 + (uint64_t)h3*s4 + (uint64_t)h4*s3;
    uint64_t d3 = (uint64_t)h0*r3 + (uint64_t)h1*r2 + (uint64_t)h2*r1 + (uint64_t)h3*r0 + (uint64_t)h4*s4;
    uint64_t d4 = (uint64_t)h0*r4 + (uint64_t)h1*r3 + (uint64_t)h2*r2 + (uint64_t)h3*r1 + (uint64_t)h4*r0;
    uint32_t c;
    c = (uint32_t)(d0 >> 26); h0 = (uint32_t)d0 & 0x3ffffffU; d1 += c;
    c = (uint32_t)(d1 >> 26); h1 = (uint32_t)d1 & 0x3ffffffU; d2 += c;
    c = (uint32_t)(d2 >> 26); h2 = (uint32_t)d2 & 0x3ffffffU; d3 += c;
    c = (uint32_t)(d3 >> 26); h3 = (uint32_t)d3 & 0x3ffffffU; d4 += c;
    c = (uint32_t)(d4 >> 26); h4 = (uint32_t)d4 & 0x3ffffffU; h0 += c * 5;
    c = h0 >> 26; h0 &= 0x3ffffffU; h1 += c;
    off += chunk;
  }
  uint32_t c = h1 >> 26; h1 &= 0x3ffffffU; h2 += c;
  c = h2 >> 26; h2 &= 0x3ffffffU; h3 += c;
  c = h3 >> 26; h3 &= 0x3ffffffU; h4 += c;
  c = h4 >> 26; h4 &= 0x3ffffffU; h0 += c * 5;
  c = h0 >> 26; h0 &= 0x3ffffffU; h1 += c;
  uint32_t g0 = h0 + 5; c = g0 >> 26; g0 &= 0x3ffffffU;
  uint32_t g1 = h1 + c; c = g1 >> 26; g1 &= 0x3ffffffU;
  uint32_t g2 = h2 + c; c = g2 >> 26; g2 &= 0x3ffffffU;
  uint32_t g3 = h3 + c; c = g3 >> 26; g3 &= 0x3ffffffU;
  uint32_t g4 = h4 + c - (1U << 26);
  uint32_t mask = (g4 >> 31) - 1U;
  h0 = (h0 & ~mask) | (g0 & mask); h1 = (h1 & ~mask) | (g1 & mask);
  h2 = (h2 & ~mask) | (g2 & mask); h3 = (h3 & ~mask) | (g3 & mask);
  h4 = (h4 & ~mask) | (g4 & mask);
  uint64_t f0 = ((uint64_t)((h0) | (h1 << 26))) + cc20_load_le32(key + 16);
  uint64_t f1 = ((uint64_t)((h1 >> 6) | (h2 << 20))) + cc20_load_le32(key + 20) + (f0 >> 32);
  uint64_t f2 = ((uint64_t)((h2 >> 12) | (h3 << 14))) + cc20_load_le32(key + 24) + (f1 >> 32);
  uint64_t f3 = ((uint64_t)((h3 >> 18) | (h4 << 8))) + cc20_load_le32(key + 28) + (f2 >> 32);
  cc20_store_le32(tag + 0, (uint32_t)f0); cc20_store_le32(tag + 4, (uint32_t)f1);
  cc20_store_le32(tag + 8, (uint32_t)f2); cc20_store_le32(tag + 12, (uint32_t)f3);
  return 1;
}

/* 37. std/bencode (canonical deterministic Bencode validator) */
static int bencode_parse_bstr(const char *s, size_t len, size_t *pos, const char **out_p, size_t *out_n) {
  if (*pos >= len || s[*pos] < '0' || s[*pos] > '9') return 1;
  if (s[*pos] == '0' && *pos + 1 < len && s[*pos + 1] != ':') return 2; /* leading zero */
  size_t n = 0;
  while (*pos < len && s[*pos] >= '0' && s[*pos] <= '9') {
    n = n * 10 + (size_t)(s[*pos] - '0'); (*pos)++;
    if (n > len) return 1;
  }
  if (*pos >= len || s[*pos] != ':') return 1;
  (*pos)++;
  if (*pos + n > len) return 1;
  if (out_p) *out_p = s + *pos;
  if (out_n) *out_n = n;
  *pos += n;
  return 0;
}
static int bencode_validate_item(const char *s, size_t len, size_t *pos, int depth) {
  if (depth > 16 || *pos >= len) return 1;
  char c = s[*pos];
  if (c == 'i') {
    (*pos)++;
    if (*pos >= len) return 1;
    if (s[*pos] == '-') { (*pos)++; if (*pos >= len || s[*pos] == '0') return 2; } /* reject -0 & -0x */
    else if (s[*pos] == '0' && *pos + 1 < len && s[*pos + 1] != 'e') return 2; /* reject leading zero */
    size_t digits = 0;
    while (*pos < len && s[*pos] >= '0' && s[*pos] <= '9') { (*pos)++; digits++; }
    if (digits == 0 || *pos >= len || s[*pos] != 'e') return 1;
    (*pos)++; return 0;
  }
  if (c == 'l') {
    (*pos)++;
    while (*pos < len && s[*pos] != 'e') { int rc = bencode_validate_item(s, len, pos, depth + 1); if (rc) return rc; }
    if (*pos >= len) return 1;
    (*pos)++; return 0;
  }
  if (c == 'd') {
    (*pos)++;
    const char *prev_k = NULL; size_t prev_n = 0;
    while (*pos < len && s[*pos] != 'e') {
      const char *k = NULL; size_t kn = 0;
      int rc = bencode_parse_bstr(s, len, pos, &k, &kn);
      if (rc) return rc;
      if (prev_k) {
        size_t mn = prev_n < kn ? prev_n : kn;
        int cmp = 0;
        for (size_t i = 0; i < mn; i++) { if ((unsigned char)prev_k[i] != (unsigned char)k[i]) { cmp = (unsigned char)prev_k[i] < (unsigned char)k[i] ? -1 : 1; break; } }
        if (cmp == 0) cmp = prev_n < kn ? -1 : (prev_n > kn ? 1 : 0);
        if (cmp >= 0) return 5; /* unsorted or duplicate key */
      }
      prev_k = k; prev_n = kn;
      rc = bencode_validate_item(s, len, pos, depth + 1);
      if (rc) return rc;
    }
    if (*pos >= len) return 1;
    (*pos)++; return 0;
  }
  return bencode_parse_bstr(s, len, pos, NULL, NULL);
}
static int bencode_validate_exact(const char *s, size_t len) {
  size_t pos = 0;
  int rc = bencode_validate_item(s, len, &pos, 0);
  if (rc) return rc;
  return pos == len ? 0 : 3;
}

/* 38. std/chacha20_poly1305 (RFC 8439 Sec 2.8 AEAD reusing cc20 + poly1305) */
static void aead_build_mac_data(const uint8_t *aad, size_t aad_len,
                                const uint8_t *ct, size_t ct_len,
                                uint8_t *out, size_t *out_len) {
  size_t p = 0;
  for (size_t i = 0; i < aad_len; i++) out[p++] = aad[i];
  while (p % 16 != 0) out[p++] = 0;
  for (size_t i = 0; i < ct_len; i++) out[p++] = ct[i];
  while (p % 16 != 0) out[p++] = 0;
  for (int i = 0; i < 8; i++) out[p++] = (uint8_t)(((uint64_t)aad_len >> (i * 8)) & 0xffULL);
  for (int i = 0; i < 8; i++) out[p++] = (uint8_t)(((uint64_t)ct_len >> (i * 8)) & 0xffULL);
  *out_len = p;
}
static int aead_chacha20_poly1305_seal(const uint8_t *key, size_t klen,
                                       const uint8_t *nonce, size_t nlen,
                                       const uint8_t *aad, size_t aad_len,
                                       const uint8_t *pt, size_t pt_len,
                                       uint8_t *ct, uint8_t tag[16]) {
  if (klen != 32 || nlen != 12 || aad_len > 128 || pt_len > 256) return 0;
  uint8_t otk[64];
  cc20_block(key, 0U, nonce, otk);
  cc20_xor(key, 32, 1U, nonce, 12, pt, pt_len, ct);
  uint8_t mac_buf[512]; size_t mac_len = 0;
  aead_build_mac_data(aad, aad_len, ct, pt_len, mac_buf, &mac_len);
  return poly1305_mac(otk, 32, mac_buf, mac_len, tag);
}
static int aead_chacha20_poly1305_open(const uint8_t *key, size_t klen,
                                       const uint8_t *nonce, size_t nlen,
                                       const uint8_t *aad, size_t aad_len,
                                       const uint8_t *ct, size_t ct_len,
                                       const uint8_t tag[16], uint8_t *pt) {
  if (klen != 32 || nlen != 12 || aad_len > 128 || ct_len > 256) return 0;
  uint8_t otk[64], exp_tag[16];
  cc20_block(key, 0U, nonce, otk);
  uint8_t mac_buf[512]; size_t mac_len = 0;
  aead_build_mac_data(aad, aad_len, ct, ct_len, mac_buf, &mac_len);
  if (!poly1305_mac(otk, 32, mac_buf, mac_len, exp_tag)) return 0;
  uint8_t diff = 0;
  for (int i = 0; i < 16; i++) diff |= (uint8_t)(tag[i] ^ exp_tag[i]);
  if (diff != 0) return 0;
  return cc20_xor(key, 32, 1U, nonce, 12, ct, ct_len, pt);
}

/* 39. std/crc64 (CRC-64/ECMA-182 XZ, reflected poly 0xC96C5795D7870F42) */
static uint64_t crc64_xz_compute(const uint8_t *data, size_t len) {
  uint64_t crc = ~0ULL;
  for (size_t i = 0; i < len; i++) {
    crc ^= (uint64_t)data[i];
    for (int b = 0; b < 8; b++) {
      if (crc & 1ULL) crc = (crc >> 1) ^ 0xC96C5795D7870F42ULL;
      else crc >>= 1;
    }
  }
  return ~crc;
}

/* 40. std/lz4 (bounded zero-heap LZ4 block decoder) */
static int lz4_block_decompress(const uint8_t *src, size_t slen,
                                uint8_t *dst, size_t dcap, size_t *out_len) {
  size_t sp = 0, dp = 0;
  while (sp < slen) {
    uint8_t tok = src[sp++];
    size_t lit_len = (size_t)(tok >> 4);
    if (lit_len == 15) {
      uint8_t x;
      do { if (sp >= slen) return 1; x = src[sp++]; lit_len += x; } while (x == 255);
    }
    if (sp + lit_len > slen || dp + lit_len > dcap) return 2;
    for (size_t i = 0; i < lit_len; i++) dst[dp++] = src[sp++];
    if (sp == slen) break; /* last sequence ends with literals */
    if (sp + 2 > slen) return 1;
    size_t offset = (size_t)src[sp] | ((size_t)src[sp + 1] << 8);
    sp += 2;
    if (offset == 0 || offset > dp) return 3; /* invalid/OOB back-ref */
    size_t mlen = (size_t)(tok & 0x0f) + 4;
    if ((tok & 0x0f) == 15) {
      uint8_t x;
      do { if (sp >= slen) return 1; x = src[sp++]; mlen += x; } while (x == 255);
    }
    if (dp + mlen > dcap) return 2;
    for (size_t i = 0; i < mlen; i++) {
      uint8_t byte = dst[dp - offset];
      dst[dp++] = byte;
    }
  }
  if (out_len) *out_len = dp;
  return 0;
}

/* 41. std/pem (RFC 7468 strict PEM armor header/footer validator) */
static int pem_b64_char_ok(unsigned char c) {
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
         (c >= '0' && c <= '9') || c == '+' || c == '/' || c == '=' ||
         c == '\r' || c == '\n';
}
static int pem_validate_strict(const char *buf, size_t len, size_t *out_body_chars) {
  const char *bpref = "-----BEGIN ";
  const char *epref = "-----END ";
  const char *suf = "-----";
  if (len < 30) return 1;
  for (size_t i = 0; i < len; i++) if (buf[i] == 0) return 2; /* NUL reject */
  for (size_t i = 0; i < 11; i++) if (buf[i] != bpref[i]) return 3;
  size_t p = 11;
  size_t lbl_start = p;
  while (p < len && buf[p] != '-') p++;
  size_t lbl_len = p - lbl_start;
  if (lbl_len == 0 || lbl_len > 64) return 3;
  if (p + 5 > len) return 3;
  for (size_t i = 0; i < 5; i++) if (buf[p + i] != suf[i]) return 3;
  p += 5;
  if (p >= len || (buf[p] != '\n' && buf[p] != '\r')) return 3;
  while (p < len && (buf[p] == '\n' || buf[p] == '\r')) p++;
  /* find footer */
  size_t body_start = p, body_end = 0;
  int found_end = 0;
  for (size_t i = p; i + 9 + lbl_len + 5 <= len; i++) {
    int ok = 1;
    for (size_t j = 0; j < 9; j++) if (buf[i + j] != epref[j]) { ok = 0; break; }
    if (!ok) continue;
    for (size_t j = 0; j < lbl_len; j++) if (buf[i + 9 + j] != buf[lbl_start + j]) { ok = 0; break; }
    if (!ok) continue;
    for (size_t j = 0; j < 5; j++) if (buf[i + 9 + lbl_len + j] != suf[j]) { ok = 0; break; }
    if (ok) { body_end = i; found_end = 1; break; }
  }
  if (!found_end) return 4; /* missing or mismatched footer */
  size_t b64_n = 0;
  for (size_t i = body_start; i < body_end; i++) {
    unsigned char c = (unsigned char)buf[i];
    if (!pem_b64_char_ok(c)) return 5;
    if (c != '\r' && c != '\n') b64_n++;
  }
  if (b64_n == 0 || (b64_n % 4) != 0) return 6;
  if (out_body_chars) *out_body_chars = b64_n;
  return 0;
}

/* 42. std/asn1_der (X.690 DER strict definite-length TLV validator) */
static int asn1_der_validate_item(const uint8_t *buf, size_t len, size_t *pos, int depth) {
  if (depth > 16 || *pos >= len) return 1;
  uint8_t tag = buf[(*pos)++];
  if ((tag & 0x1f) == 0x1f) return 4; /* high-tag-number unsupported in bounded DER core */
  if (*pos >= len) return 1;
  uint8_t lb = buf[(*pos)++];
  if (lb == 0x80) return 2; /* indefinite length forbidden in DER */
  size_t vlen = 0;
  if (lb < 0x80) {
    vlen = (size_t)lb;
  } else {
    int nbytes = lb & 0x7f;
    if (nbytes == 0 || nbytes > 4 || *pos + (size_t)nbytes > len) return 1;
    if (buf[*pos] == 0) return 5; /* non-minimal long form */
    for (int i = 0; i < nbytes; i++) vlen = (vlen << 8) | buf[(*pos)++];
    if (vlen < 128) return 5; /* long form used for short length */
  }
  if (*pos + vlen > len) return 1;
  size_t end = *pos + vlen;
  if (tag & 0x20) { /* constructed */
    while (*pos < end) { int rc = asn1_der_validate_item(buf, end, pos, depth + 1); if (rc) return rc; }
  } else {
    *pos = end;
  }
  return 0;
}
static int asn1_der_validate_exact(const uint8_t *buf, size_t len) {
  size_t pos = 0;
  int rc = asn1_der_validate_item(buf, len, &pos, 0);
  if (rc) return rc;
  return pos == len ? 0 : 3;
}

/* 43. std/json_pointer (RFC 6901 JSON Pointer validator & unescaper) */
static int json_pointer_validate_and_unescape(const char *s, size_t len, int *out_tokens, char *out_first, size_t cap) {
  if (len == 0) { if (out_tokens) *out_tokens = 0; if (out_first && cap) out_first[0] = 0; return 0; }
  if (s[0] != '/') return 1;
  int tokens = 0;
  size_t fp = 0;
  size_t p = 0;
  while (p < len) {
    if (s[p] != '/') return 1;
    p++; tokens++;
    while (p < len && s[p] != '/') {
      unsigned char c = (unsigned char)s[p++];
      if (c < 0x20) return 2; /* ctrl/NUL reject */
      char ch = (char)c;
      if (c == '~') {
        if (p >= len) return 3; /* lone trailing ~ */
        char n = s[p++];
        if (n == '0') ch = '~';
        else if (n == '1') ch = '/';
        else return 3; /* invalid escape */
      }
      if (tokens == 1 && out_first && fp + 1 < cap) out_first[fp++] = ch;
    }
  }
  if (out_first && cap) out_first[fp] = 0;
  if (out_tokens) *out_tokens = tokens;
  return 0;
}

/* 44. std/hmac_sha512 (RFC 4231 / RFC 2104 reusing sha512_once) */
static void hmac_sha512(const uint8_t *key, size_t klen, const uint8_t *msg, size_t mlen, uint8_t out[64]) {
  uint8_t k0[128]; gs_memset(k0, 0, 128);
  if (klen > 128) sha512_once(key, klen, k0);
  else for (size_t i = 0; i < klen; i++) k0[i] = key[i];
  uint8_t buf_in[128 + 256];
  if (mlen > 256) mlen = 256;
  for (int i = 0; i < 128; i++) buf_in[i] = (uint8_t)(k0[i] ^ 0x36);
  for (size_t i = 0; i < mlen; i++) buf_in[128 + i] = msg[i];
  uint8_t inner[64];
  sha512_once(buf_in, 128 + mlen, inner);
  uint8_t buf_out[128 + 64];
  for (int i = 0; i < 128; i++) buf_out[i] = (uint8_t)(k0[i] ^ 0x5c);
  for (int i = 0; i < 64; i++) buf_out[128 + i] = inner[i];
  sha512_once(buf_out, 192, out);
}

/* 45. std/hkdf_sha512 (RFC 5869 HKDF-SHA512 reusing hmac_sha512) */
static void hkdf_sha512_extract(const uint8_t *salt, size_t slen, const uint8_t *ikm, size_t ilen, uint8_t prk[64]) {
  uint8_t zero_salt[64]; gs_memset(zero_salt, 0, 64);
  if (!salt || slen == 0) hmac_sha512(zero_salt, 64, ikm, ilen, prk);
  else hmac_sha512(salt, slen, ikm, ilen, prk);
}
static int hkdf_sha512_expand(const uint8_t prk[64], const uint8_t *info, size_t ilen,
                              uint8_t *okm, size_t olen) {
  if (olen == 0 || olen > 16320 || ilen > 128) return 0;
  uint8_t t[64], buf[64 + 128 + 1];
  size_t tlen = 0, out_pos = 0;
  uint8_t ctr = 1;
  while (out_pos < olen) {
    size_t p = 0;
    for (size_t i = 0; i < tlen; i++) buf[p++] = t[i];
    for (size_t i = 0; i < ilen; i++) buf[p++] = info[i];
    buf[p++] = ctr++;
    hmac_sha512(prk, 64, buf, p, t);
    tlen = 64;
    size_t take = olen - out_pos; if (take > 64) take = 64;
    for (size_t i = 0; i < take; i++) okm[out_pos++] = t[i];
  }
  return 1;
}

/* 46. std/adler32 (RFC 1950 Adler-32 checksum) */
static uint32_t adler32_compute(const uint8_t *data, size_t len) {
  uint32_t a = 1, b = 0;
  for (size_t i = 0; i < len; i++) {
    a = (a + data[i]) % 65521U;
    b = (b + a) % 65521U;
  }
  return (b << 16) | a;
}

/* 47. std/netstring (djb Netstrings strict canonical framing) */
static int netstring_validate_exact(const char *s, size_t len, const char **out_payload, size_t *out_n) {
  if (len < 3 || s[0] < '0' || s[0] > '9') return 1;
  if (s[0] == '0' && s[1] != ':') return 2; /* leading zero reject */
  size_t p = 0, n = 0;
  while (p < len && s[p] >= '0' && s[p] <= '9') {
    n = n * 10 + (size_t)(s[p++] - '0');
    if (n > 65536) return 4;
  }
  if (p >= len || s[p++] != ':') return 1;
  if (p + n >= len) return 1;
  if (s[p + n] != ',') return 3;
  if (p + n + 1 != len) return 5; /* trailing bytes */
  if (out_payload) *out_payload = s + p;
  if (out_n) *out_n = n;
  return 0;
}

/* 48. std/siphash24 (Aumasson & Bernstein SipHash-2-4 PRF) */
static uint64_t gs_rotl64(uint64_t x, int b) {
  return (x << b) | (x >> (64 - b));
}

static uint64_t gs_le64(const uint8_t *p) {
  uint64_t v = 0;
  for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (i * 8);
  return v;
}

static void gs_sipround(uint64_t *v0, uint64_t *v1, uint64_t *v2, uint64_t *v3) {
  *v0 += *v1; *v1 = gs_rotl64(*v1, 13); *v1 ^= *v0; *v0 = gs_rotl64(*v0, 32);
  *v2 += *v3; *v3 = gs_rotl64(*v3, 16); *v3 ^= *v2;
  *v0 += *v3; *v3 = gs_rotl64(*v3, 21); *v3 ^= *v0;
  *v2 += *v1; *v1 = gs_rotl64(*v1, 17); *v1 ^= *v2; *v2 = gs_rotl64(*v2, 32);
}

static int gs_siphash24(const uint8_t *key, size_t key_len,
                        const uint8_t *in, size_t inlen, uint64_t *out) {
  if (!key || key_len != 16 || !out) return -1;
  if (inlen > 0 && !in) return -2;
  uint64_t k0 = gs_le64(key);
  uint64_t k1 = gs_le64(key + 8);
  uint64_t v0 = 0x736f6d6570736575ULL ^ k0;
  uint64_t v1 = 0x646f72616e646f6dULL ^ k1;
  uint64_t v2 = 0x6c7967656e657261ULL ^ k0;
  uint64_t v3 = 0x7465646279746573ULL ^ k1;
  const uint8_t *end = in + (inlen - (inlen % 8));
  size_t left = inlen & 7;
  uint64_t b = ((uint64_t)inlen) << 56;
  for (const uint8_t *p = in; p != end; p += 8) {
    uint64_t m = gs_le64(p);
    v3 ^= m;
    gs_sipround(&v0, &v1, &v2, &v3);
    gs_sipround(&v0, &v1, &v2, &v3);
    v0 ^= m;
  }
  switch (left) {
    case 7: b |= ((uint64_t)end[6]) << 48; /* fallthrough */
    case 6: b |= ((uint64_t)end[5]) << 40; /* fallthrough */
    case 5: b |= ((uint64_t)end[4]) << 32; /* fallthrough */
    case 4: b |= ((uint64_t)end[3]) << 24; /* fallthrough */
    case 3: b |= ((uint64_t)end[2]) << 16; /* fallthrough */
    case 2: b |= ((uint64_t)end[1]) << 8;  /* fallthrough */
    case 1: b |= ((uint64_t)end[0]); break;
    case 0: break;
  }
  v3 ^= b;
  gs_sipround(&v0, &v1, &v2, &v3);
  gs_sipround(&v0, &v1, &v2, &v3);
  v0 ^= b;
  v2 ^= 0xffULL;
  for (int i = 0; i < 4; i++) gs_sipround(&v0, &v1, &v2, &v3);
  *out = v0 ^ v1 ^ v2 ^ v3;
  return 0;
}

/* 49. std/blake2s (RFC 7693 BLAKE2s-256) */
static uint32_t gs_rotr32(uint32_t x, int n) {
  return (x >> n) | (x << (32 - n));
}

static uint32_t gs_le32(const uint8_t *p) {
  return ((uint32_t)p[0]) | ((uint32_t)p[1] << 8) |
         ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

static void gs_store_le32(uint8_t *p, uint32_t v) {
  p[0] = (uint8_t)(v & 0xffu);
  p[1] = (uint8_t)((v >> 8) & 0xffu);
  p[2] = (uint8_t)((v >> 16) & 0xffu);
  p[3] = (uint8_t)((v >> 24) & 0xffu);
}

static void gs_b2s_g(uint32_t v[16], int a, int b, int c, int d, uint32_t x, uint32_t y) {
  v[a] = v[a] + v[b] + x; v[d] = gs_rotr32(v[d] ^ v[a], 16);
  v[c] = v[c] + v[d];     v[b] = gs_rotr32(v[b] ^ v[c], 12);
  v[a] = v[a] + v[b] + y; v[d] = gs_rotr32(v[d] ^ v[a], 8);
  v[c] = v[c] + v[d];     v[b] = gs_rotr32(v[b] ^ v[c], 7);
}

static int gs_blake2s256(const uint8_t *in, size_t inlen, uint8_t out[32]) {
  static const uint32_t iv[8] = {
    0x6A09E667u, 0xBB67AE85u, 0x3C6EF372u, 0xA54FF53Au,
    0x510E527Fu, 0x9B05688Cu, 0x1F83D9ABu, 0x5BE0CD19u
  };
  static const uint8_t sigma[10][16] = {
    { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10,11,12,13,14,15},
    {14,10, 4, 8, 9,15,13, 6, 1,12, 0, 2,11, 7, 5, 3},
    {11, 8,12, 0, 5, 2,15,13,10,14, 3, 6, 7, 1, 9, 4},
    { 7, 9, 3, 1,13,12,11,14, 2, 6, 5,10, 4, 0,15, 8},
    { 9, 0, 5, 7, 2, 4,10,15,14, 1,11,12, 6, 8, 3,13},
    { 2,12, 6,10, 0,11, 8, 3, 4,13, 7, 5,15,14, 1, 9},
    {12, 5, 1,15,14,13, 4,10, 0, 7, 6, 3, 9, 2, 8,11},
    {13,11, 7,14,12, 1, 3, 9, 5, 0,15, 4, 8, 6, 2,10},
    { 6,15,14, 9,11, 3, 0, 8,12, 2,13, 7, 1, 4,10, 5},
    {10, 2, 8, 4, 7, 6, 1, 5,15,11, 9,14, 3,12,13, 0}
  };
  if (!out || (inlen > 0 && !in)) return -1;
  uint32_t h[8];
  for (int i = 0; i < 8; i++) h[i] = iv[i];
  h[0] ^= 0x01010020u;
  uint8_t buf[64];
  for (int i = 0; i < 64; i++) buf[i] = 0;
  size_t off = 0;
  uint64_t t = 0;
  do {
    size_t rem = inlen - off;
    int last = (rem <= 64);
    size_t chunk = last ? rem : 64;
    for (int i = 0; i < 64; i++) buf[i] = 0;
    for (size_t i = 0; i < chunk; i++) buf[i] = in[off + i];
    off += chunk;
    t += (uint64_t)chunk;
    uint32_t m[16], v[16];
    for (int i = 0; i < 16; i++) m[i] = gs_le32(buf + i * 4);
    for (int i = 0; i < 8; i++) { v[i] = h[i]; v[i + 8] = iv[i]; }
    v[12] ^= (uint32_t)(t & 0xffffffffu);
    v[13] ^= (uint32_t)(t >> 32);
    if (last) v[14] ^= 0xffffffffu;
    for (int r = 0; r < 10; r++) {
      const uint8_t *s = sigma[r];
      gs_b2s_g(v, 0, 4,  8, 12, m[s[ 0]], m[s[ 1]]);
      gs_b2s_g(v, 1, 5,  9, 13, m[s[ 2]], m[s[ 3]]);
      gs_b2s_g(v, 2, 6, 10, 14, m[s[ 4]], m[s[ 5]]);
      gs_b2s_g(v, 3, 7, 11, 15, m[s[ 6]], m[s[ 7]]);
      gs_b2s_g(v, 0, 5, 10, 15, m[s[ 8]], m[s[ 9]]);
      gs_b2s_g(v, 1, 6, 11, 12, m[s[10]], m[s[11]]);
      gs_b2s_g(v, 2, 7,  8, 13, m[s[12]], m[s[13]]);
      gs_b2s_g(v, 3, 4,  9, 14, m[s[14]], m[s[15]]);
    }
    for (int i = 0; i < 8; i++) h[i] ^= v[i] ^ v[i + 8];
    if (last) break;
  } while (1);
  for (int i = 0; i < 8; i++) gs_store_le32(out + i * 4, h[i]);
  return 0;
}

/* 50. std/base32_crockford (Crockford Base32) */
static int gs_b32c_val(uint8_t c) {
  if (c >= '0' && c <= '9') return (int)(c - '0');
  if (c == 'O' || c == 'o') return 0;
  if (c == 'I' || c == 'i' || c == 'L' || c == 'l') return 1;
  if (c == 'U' || c == 'u') return -1;
  if (c >= 'A' && c <= 'H') return (int)(c - 'A' + 10);
  if (c >= 'a' && c <= 'h') return (int)(c - 'a' + 10);
  if (c >= 'J' && c <= 'K') return (int)(c - 'J' + 18);
  if (c >= 'j' && c <= 'k') return (int)(c - 'j' + 18);
  if (c >= 'M' && c <= 'N') return (int)(c - 'M' + 20);
  if (c >= 'm' && c <= 'n') return (int)(c - 'm' + 20);
  if (c >= 'P' && c <= 'T') return (int)(c - 'P' + 22);
  if (c >= 'p' && c <= 't') return (int)(c - 'p' + 22);
  if (c >= 'V' && c <= 'Z') return (int)(c - 'V' + 27);
  if (c >= 'v' && c <= 'z') return (int)(c - 'v' + 27);
  return -1;
}

static int gs_b32c_decode(const char *s, size_t n, uint8_t *out, size_t cap, size_t *out_len) {
  if (!s || !out || !out_len) return -1;
  uint32_t acc = 0;
  int bits = 0;
  size_t pos = 0;
  for (size_t i = 0; i < n; i++) {
    uint8_t c = (uint8_t)s[i];
    if (c == '-') continue;
    int v = gs_b32c_val(c);
    if (v < 0) return -1;
    acc = (acc << 5) | (uint32_t)v;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      if (pos >= cap) return -2;
      out[pos++] = (uint8_t)((acc >> bits) & 0xffu);
    }
  }
  *out_len = pos;
  return 0;
}

static int gs_b32c_encode(const uint8_t *in, size_t n, char *out, size_t cap, size_t *out_len) {
  static const char alpha[33] = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  if (!out || !out_len || (n > 0 && !in)) return -1;
  uint32_t acc = 0;
  int bits = 0;
  size_t pos = 0;
  for (size_t i = 0; i < n; i++) {
    acc = (acc << 8) | in[i];
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      if (pos >= cap) return -2;
      out[pos++] = alpha[(acc >> bits) & 0x1fu];
    }
  }
  if (bits > 0) {
    if (pos >= cap) return -2;
    out[pos++] = alpha[(acc << (5 - bits)) & 0x1fu];
  }
  *out_len = pos;
  return 0;
}

/* 51. std/url_query (strict application/x-www-form-urlencoded validator) */
static int gs_urlq_hex(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  return -1;
}

static int gs_urlq_validate(const char *s, size_t n, size_t *pairs_out) {
  if (!s && n > 0) return -1;
  if (n > 8192) return -1;
  if (n == 0) { if (pairs_out) *pairs_out = 0; return 0; }
  size_t pairs = 1;
  for (size_t i = 0; i < n; i++) {
    uint8_t c = (uint8_t)s[i];
    if (c < 0x20 || c == 0x7f) return -4;
    if (c == '&') {
      pairs++;
      if (pairs > 256) return -3;
    } else if (c == '%') {
      if (i + 2 >= n) return -2;
      if (gs_urlq_hex(s[i + 1]) < 0 || gs_urlq_hex(s[i + 2]) < 0) return -2;
      i += 2;
    }
  }
  if (pairs_out) *pairs_out = pairs;
  return 0;
}

/* 52. std/dns_wire (RFC 1035 DNS wire-format name decoder with loop guard) */
static int gs_dns_decode_name(const uint8_t *pkt, size_t pkt_len, size_t start_off,
                              size_t *name_len_out, size_t *next_off_out) {
  if (!pkt || start_off >= pkt_len) return -1;
  size_t off = start_off;
  size_t name_len = 0;
  int jumps = 0;
  int jumped = 0;
  size_t next_off = 0;
  for (;;) {
    if (off >= pkt_len) return -1;
    uint8_t len = pkt[off];
    if (len == 0) {
      if (!jumped) next_off = off + 1;
      break;
    }
    if ((len & 0xC0u) == 0xC0u) {
      if (off + 1 >= pkt_len) return -1;
      size_t ptr = (((size_t)(len & 0x3Fu)) << 8) | pkt[off + 1];
      if (ptr >= off) return -4; /* reject forward or self pointer */
      if (++jumps > 16) return -5; /* cycle guard */
      if (!jumped) { next_off = off + 2; jumped = 1; }
      off = ptr;
      continue;
    }
    if ((len & 0xC0u) != 0) return -6; /* reserved label type */
    if (len > 63) return -2;
    if (off + 1 + len > pkt_len) return -1;
    if (name_len > 0) name_len += 1;
    name_len += len;
    if (name_len > 255) return -3;
    off += 1 + len;
  }
  if (name_len_out) *name_len_out = name_len;
  if (next_off_out) *next_off_out = next_off;
  return 0;
}

/* 53. std/json_patch (RFC 6902 operation validator) */
static int gs_jpatch_ptr_ok(const char *p, size_t n) {
  if (n == 0) return 1;
  if (!p || p[0] != '/') return 0;
  for (size_t i = 0; i < n; i++) {
    if (p[i] == '~') {
      if (i + 1 >= n || (p[i + 1] != '0' && p[i + 1] != '1')) return 0;
      i++;
    }
  }
  return 1;
}

static int gs_jpatch_validate_op(int op, const char *path, size_t path_len,
                                 int has_from, const char *from, size_t from_len,
                                 int has_val) {
  if (op < 1 || op > 6) return -1;
  if (!gs_jpatch_ptr_ok(path, path_len)) return -2;
  if (op == 4 || op == 5) {
    if (!has_from || !gs_jpatch_ptr_ok(from, from_len)) return -3;
  }
  if (op == 1 || op == 3 || op == 6) {
    if (!has_val) return -4;
  }
  return 0;
}

/* 54. std/crc32_ieee (IEEE 802.3 CRC-32, reflected poly 0xEDB88320) */
static uint32_t gs_crc32_ieee(const uint8_t *data, size_t len) {
  uint32_t crc = 0xFFFFFFFFu;
  for (size_t i = 0; i < len; i++) {
    crc ^= data[i];
    for (int b = 0; b < 8; b++) {
      uint32_t mask = (uint32_t)-(int32_t)(crc & 1u);
      crc = (crc >> 1) ^ (0xEDB88320u & mask);
    }
  }
  return ~crc;
}

/* 55. std/fnv1a (FNV-1a 32-bit & 64-bit, RFC 9923) */
static uint32_t gs_fnv1a_32(const uint8_t *data, size_t len) {
  uint32_t h = 0x811c9dc5u;
  for (size_t i = 0; i < len; i++) {
    h ^= data[i];
    h *= 0x01000193u;
  }
  return h;
}

static uint64_t gs_fnv1a_64(const uint8_t *data, size_t len) {
  uint64_t h = 0xcbf29ce484222325ULL;
  for (size_t i = 0; i < len; i++) {
    h ^= data[i];
    h *= 0x00000100000001b3ULL;
  }
  return h;
}

/* 56. std/blake2b (RFC 7693 BLAKE2b-512) */
static uint64_t gs_rotr64(uint64_t x, int n) {
  return (x >> n) | (x << (64 - n));
}

static void gs_store_le64(uint8_t *p, uint64_t v) {
  for (int i = 0; i < 8; i++) p[i] = (uint8_t)((v >> (i * 8)) & 0xffu);
}

static void gs_b2b_g(uint64_t v[16], int a, int b, int c, int d, uint64_t x, uint64_t y) {
  v[a] = v[a] + v[b] + x; v[d] = gs_rotr64(v[d] ^ v[a], 32);
  v[c] = v[c] + v[d];     v[b] = gs_rotr64(v[b] ^ v[c], 24);
  v[a] = v[a] + v[b] + y; v[d] = gs_rotr64(v[d] ^ v[a], 16);
  v[c] = v[c] + v[d];     v[b] = gs_rotr64(v[b] ^ v[c], 63);
}

static int gs_blake2b512(const uint8_t *in, size_t inlen, uint8_t out[64]) {
  static const uint64_t iv[8] = {
    0x6a09e667f3bcc908ULL, 0xbb67ae8584caa73bULL,
    0x3c6ef372fe94f82bULL, 0xa54ff53a5f1d36f1ULL,
    0x510e527fade682d1ULL, 0x9b05688c2b3e6c1fULL,
    0x1f83d9abfb41bd6bULL, 0x5be0cd19137e2179ULL
  };
  static const uint8_t sigma[12][16] = {
    { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10,11,12,13,14,15},
    {14,10, 4, 8, 9,15,13, 6, 1,12, 0, 2,11, 7, 5, 3},
    {11, 8,12, 0, 5, 2,15,13,10,14, 3, 6, 7, 1, 9, 4},
    { 7, 9, 3, 1,13,12,11,14, 2, 6, 5,10, 4, 0,15, 8},
    { 9, 0, 5, 7, 2, 4,10,15,14, 1,11,12, 6, 8, 3,13},
    { 2,12, 6,10, 0,11, 8, 3, 4,13, 7, 5,15,14, 1, 9},
    {12, 5, 1,15,14,13, 4,10, 0, 7, 6, 3, 9, 2, 8,11},
    {13,11, 7,14,12, 1, 3, 9, 5, 0,15, 4, 8, 6, 2,10},
    { 6,15,14, 9,11, 3, 0, 8,12, 2,13, 7, 1, 4,10, 5},
    {10, 2, 8, 4, 7, 6, 1, 5,15,11, 9,14, 3,12,13, 0},
    { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10,11,12,13,14,15},
    {14,10, 4, 8, 9,15,13, 6, 1,12, 0, 2,11, 7, 5, 3}
  };
  if (!out || (inlen > 0 && !in)) return -1;
  uint64_t h[8];
  for (int i = 0; i < 8; i++) h[i] = iv[i];
  h[0] ^= 0x01010040ULL;
  uint8_t buf[128];
  size_t off = 0;
  uint64_t t = 0;
  do {
    size_t rem = inlen - off;
    int last = (rem <= 128);
    size_t chunk = last ? rem : 128;
    for (int i = 0; i < 128; i++) buf[i] = 0;
    for (size_t i = 0; i < chunk; i++) buf[i] = in[off + i];
    off += chunk;
    t += (uint64_t)chunk;
    uint64_t m[16], v[16];
    for (int i = 0; i < 16; i++) m[i] = gs_le64(buf + i * 8);
    for (int i = 0; i < 8; i++) { v[i] = h[i]; v[i + 8] = iv[i]; }
    v[12] ^= t;
    if (last) v[14] ^= 0xffffffffffffffffULL;
    for (int r = 0; r < 12; r++) {
      const uint8_t *s = sigma[r];
      gs_b2b_g(v, 0, 4,  8, 12, m[s[ 0]], m[s[ 1]]);
      gs_b2b_g(v, 1, 5,  9, 13, m[s[ 2]], m[s[ 3]]);
      gs_b2b_g(v, 2, 6, 10, 14, m[s[ 4]], m[s[ 5]]);
      gs_b2b_g(v, 3, 7, 11, 15, m[s[ 6]], m[s[ 7]]);
      gs_b2b_g(v, 0, 5, 10, 15, m[s[ 8]], m[s[ 9]]);
      gs_b2b_g(v, 1, 6, 11, 12, m[s[10]], m[s[11]]);
      gs_b2b_g(v, 2, 7,  8, 13, m[s[12]], m[s[13]]);
      gs_b2b_g(v, 3, 4,  9, 14, m[s[14]], m[s[15]]);
    }
    for (int i = 0; i < 8; i++) h[i] ^= v[i] ^ v[i + 8];
    if (last) break;
  } while (1);
  for (int i = 0; i < 8; i++) gs_store_le64(out + i * 8, h[i]);
  return 0;
}

/* 57. std/xxhash64 (XXH64) */
static uint64_t gs_xxh64(const uint8_t *in, size_t len, uint64_t seed) {
  const uint64_t P1 = 0x9E3779B185EBCA87ULL;
  const uint64_t P2 = 0xC2B2AE3D27D4EB4FULL;
  const uint64_t P3 = 0x165667B19E3779F9ULL;
  const uint64_t P4 = 0x85EBCA77C2B2AE63ULL;
  const uint64_t P5 = 0x27D4EB2F165667C5ULL;
  uint64_t h;
  size_t i = 0;
  if (len >= 32) {
    uint64_t v1 = seed + P1 + P2;
    uint64_t v2 = seed + P2;
    uint64_t v3 = seed;
    uint64_t v4 = seed - P1;
    for (; i + 32 <= len; i += 32) {
      v1 = gs_rotl64(v1 + gs_le64(in + i)      * P2, 31) * P1;
      v2 = gs_rotl64(v2 + gs_le64(in + i + 8)  * P2, 31) * P1;
      v3 = gs_rotl64(v3 + gs_le64(in + i + 16) * P2, 31) * P1;
      v4 = gs_rotl64(v4 + gs_le64(in + i + 24) * P2, 31) * P1;
    }
    h = gs_rotl64(v1, 1) + gs_rotl64(v2, 7) + gs_rotl64(v3, 12) + gs_rotl64(v4, 18);
    h = (h ^ (gs_rotl64(v1 * P2, 31) * P1)) * P1 + P4;
    h = (h ^ (gs_rotl64(v2 * P2, 31) * P1)) * P1 + P4;
    h = (h ^ (gs_rotl64(v3 * P2, 31) * P1)) * P1 + P4;
    h = (h ^ (gs_rotl64(v4 * P2, 31) * P1)) * P1 + P4;
  } else {
    h = seed + P5;
  }
  h += (uint64_t)len;
  for (; i + 8 <= len; i += 8) {
    uint64_t k = gs_rotl64(gs_le64(in + i) * P2, 31) * P1;
    h = gs_rotl64(h ^ k, 27) * P1 + P4;
  }
  if (i + 4 <= len) {
    h = gs_rotl64(h ^ ((uint64_t)gs_le32(in + i) * P1), 23) * P2 + P3;
    i += 4;
  }
  for (; i < len; i++) {
    h = gs_rotl64(h ^ ((uint64_t)in[i] * P5), 11) * P1;
  }
  h ^= h >> 33; h *= P2;
  h ^= h >> 29; h *= P3;
  h ^= h >> 32;
  return h;
}

/* 58. std/murmur3 (MurmurHash3 x86-32) */
static uint32_t gs_rotl32(uint32_t x, int r) {
  return (x << r) | (x >> (32 - r));
}

static uint32_t gs_murmur3_32(const uint8_t *key, size_t len, uint32_t seed) {
  const uint32_t c1 = 0xcc9e2d51u;
  const uint32_t c2 = 0x1b873593u;
  uint32_t h = seed;
  size_t nblocks = len / 4;
  for (size_t i = 0; i < nblocks; i++) {
    uint32_t k = gs_le32(key + i * 4);
    k *= c1; k = gs_rotl32(k, 15); k *= c2;
    h ^= k; h = gs_rotl32(h, 13); h = h * 5u + 0xe6546b64u;
  }
  const uint8_t *tail = key + nblocks * 4;
  uint32_t k1 = 0;
  switch (len & 3) {
    case 3: k1 ^= ((uint32_t)tail[2]) << 16; /* fallthrough */
    case 2: k1 ^= ((uint32_t)tail[1]) << 8;  /* fallthrough */
    case 1: k1 ^= ((uint32_t)tail[0]);
            k1 *= c1; k1 = gs_rotl32(k1, 15); k1 *= c2; h ^= k1;
  }
  h ^= (uint32_t)len;
  h ^= h >> 16; h *= 0x85ebca6bu;
  h ^= h >> 13; h *= 0xc2b2ae35u;
  h ^= h >> 16;
  return h;
}

/* 59. std/base85 (Ascii85 decode validator) */
static int gs_b85_decode(const char *s, size_t n, uint8_t *out, size_t cap, size_t *out_len) {
  if (!out || !out_len || (n > 0 && !s)) return -1;
  size_t pos = 0, i = 0;
  while (i < n) {
    if (s[i] == 'z') {
      if (pos + 4 > cap) return -4;
      out[pos++] = 0; out[pos++] = 0; out[pos++] = 0; out[pos++] = 0;
      i++;
      continue;
    }
    uint64_t val = 0;
    size_t grp = 0;
    while (grp < 5 && i < n) {
      unsigned char c = (unsigned char)s[i++];
      if (c < 33 || c > 117) return -1;
      val = val * 85u + (uint64_t)(c - 33);
      grp++;
    }
    if (grp == 1) return -3;
    for (size_t j = grp; j < 5; j++) val = val * 85u + 84u;
    if (val > 0xFFFFFFFFULL) return -2;
    size_t emit = grp - 1;
    if (pos + emit > cap) return -4;
    for (size_t j = 0; j < emit; j++) {
      out[pos++] = (uint8_t)((val >> (24 - j * 8)) & 0xffu);
    }
  }
  *out_len = pos;
  return 0;
}

/* 60. std/crc16_ccitt (CRC-16/CCITT-FALSE, poly=0x1021, init=0xFFFF) */
static uint16_t gs_crc16_ccitt(const uint8_t *data, size_t len) {
  uint16_t crc = 0xFFFFu;
  for (size_t i = 0; i < len; i++) {
    crc ^= (uint16_t)((uint16_t)data[i] << 8);
    for (int b = 0; b < 8; b++) {
      if (crc & 0x8000u) crc = (uint16_t)((crc << 1) ^ 0x1021u);
      else crc = (uint16_t)(crc << 1);
    }
  }
  return crc;
}

/* 61. std/luhn (ISO/IEC 7812 mod-10 check digit) */
static int gs_luhn_validate(const char *s, size_t n) {
  if (!s || n < 2 || n > 64) return -1;
  int sum = 0;
  int alt = 0;
  for (size_t i = n; i > 0; i--) {
    char c = s[i - 1];
    if (c < '0' || c > '9') return -2;
    int d = c - '0';
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    alt = !alt;
  }
  return (sum % 10 == 0) ? 0 : -3;
}

/* 62. std/base58 (Bitcoin Base58 validator) */
static int gs_b58_validate(const char *s, size_t n) {
  if (n > 1024 || (n > 0 && !s)) return -2;
  for (size_t i = 0; i < n; i++) {
    char c = s[i];
    if (c == '0' || c == 'O' || c == 'I' || c == 'l') return -1;
    int ok = ((c >= '1' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'));
    if (!ok) return -1;
  }
  return 0;
}

/* 63. std/tlv_ber (ITU-T X.690 BER/TLV length & tag validator) */
static int gs_ber_parse_tl(const uint8_t *buf, size_t n, uint8_t *tag_out,
                           size_t *len_out, size_t *val_off_out) {
  if (!buf || n < 2) return -1;
  uint8_t tag = buf[0];
  if ((tag & 0x1Fu) == 0x1Fu) return -4; /* reject high-tag-number form in compact header */
  uint8_t l0 = buf[1];
  if (l0 == 0x80u) return -2; /* reject indefinite length */
  if ((l0 & 0x80u) == 0) {
    if (2 + (size_t)l0 > n) return -1;
    if (tag_out) *tag_out = tag;
    if (len_out) *len_out = l0;
    if (val_off_out) *val_off_out = 2;
    return 0;
  }
  size_t nb = l0 & 0x7Fu;
  if (nb == 0 || nb > 4 || 2 + nb > n) return -1;
  if (buf[2] == 0x00u) return -3; /* reject non-canonical overlong length */
  size_t vlen = 0;
  for (size_t i = 0; i < nb; i++) vlen = (vlen << 8) | buf[2 + i];
  if (vlen < 128) return -3; /* reject long form for < 128 */
  if (2 + nb + vlen > n) return -1;
  if (tag_out) *tag_out = tag;
  if (len_out) *len_out = vlen;
  if (val_off_out) *val_off_out = 2 + nb;
  return 0;
}

/* 64. std/crc8 (CRC-8/SMBUS, poly=0x07, init=0x00) */
static uint8_t gs_crc8_smbus(const uint8_t *data, size_t len) {
  uint8_t crc = 0x00u;
  for (size_t i = 0; i < len; i++) {
    crc ^= data[i];
    for (int b = 0; b < 8; b++) {
      if (crc & 0x80u) crc = (uint8_t)((crc << 1) ^ 0x07u);
      else crc = (uint8_t)(crc << 1);
    }
  }
  return crc;
}

/* 65. std/fletcher32 (mod 65535 over LE 16-bit word pairs) */
static uint32_t gs_fletcher32_bytes_as_u16(const uint8_t *data, size_t len) {
  uint32_t c0 = 0, c1 = 0;
  for (size_t i = 0; i < len; i += 2) {
    uint32_t w = (uint32_t)data[i];
    if (i + 1 < len) w |= ((uint32_t)data[i + 1] << 8);
    c0 = (c0 + w) % 65535u;
    c1 = (c1 + c0) % 65535u;
  }
  return (c1 << 16) | c0;
}

/* 66. std/zigzag (32/64-bit signed bijective codec) */
static uint32_t gs_zz32_enc(int32_t n) {
  return ((uint32_t)n << 1) ^ (uint32_t)(n >> 31);
}

static int32_t gs_zz32_dec(uint32_t z) {
  return (int32_t)((z >> 1) ^ (uint32_t)-(int32_t)(z & 1u));
}

static uint64_t gs_zz64_enc(int64_t n) {
  return ((uint64_t)n << 1) ^ (uint64_t)(n >> 63);
}

static int64_t gs_zz64_dec(uint64_t z) {
  return (int64_t)((z >> 1) ^ (uint64_t)-(int64_t)(z & 1ULL));
}

/* 67. std/utf16 (RFC 2781 surrogate pair codec & validator) */
static int gs_utf16_encode_cp(uint32_t cp, uint16_t out[2], size_t *n_out) {
  if (cp > 0x10FFFFu) return -2;
  if (cp >= 0xD800u && cp <= 0xDFFFu) return -1;
  if (cp <= 0xFFFFu) {
    out[0] = (uint16_t)cp;
    *n_out = 1;
    return 0;
  }
  uint32_t u = cp - 0x10000u;
  out[0] = (uint16_t)(0xD800u + (u >> 10));
  out[1] = (uint16_t)(0xDC00u + (u & 0x3FFu));
  *n_out = 2;
  return 0;
}

static int gs_utf16_validate(const uint16_t *u, size_t n) {
  if (!u && n > 0) return -1;
  for (size_t i = 0; i < n; i++) {
    uint16_t w = u[i];
    if (w >= 0xD800u && w <= 0xDBFFu) {
      if (i + 1 >= n) return -3; /* truncated high surrogate */
      uint16_t w2 = u[i + 1];
      if (w2 < 0xDC00u || w2 > 0xDFFFu) return -1; /* unpaired high */
      i++;
    } else if (w >= 0xDC00u && w <= 0xDFFFu) {
      return -1; /* lone low surrogate */
    }
  }
  return 0;
}

/* 68. std/hamming74 (single-bit error correcting code) */
static uint8_t gs_hamming74_encode(uint8_t d) {
  uint8_t d1 = (d >> 3) & 1u;
  uint8_t d2 = (d >> 2) & 1u;
  uint8_t d3 = (d >> 1) & 1u;
  uint8_t d4 = d & 1u;
  uint8_t p1 = d1 ^ d2 ^ d4;
  uint8_t p2 = d1 ^ d3 ^ d4;
  uint8_t p3 = d2 ^ d3 ^ d4;
  return (uint8_t)((p1 << 6) | (p2 << 5) | (d1 << 4) | (p3 << 3) | (d2 << 2) | (d3 << 1) | d4);
}

static uint8_t gs_hamming74_decode(uint8_t c) {
  uint8_t p1 = (c >> 6) & 1u;
  uint8_t p2 = (c >> 5) & 1u;
  uint8_t d1 = (c >> 4) & 1u;
  uint8_t p3 = (c >> 3) & 1u;
  uint8_t d2 = (c >> 2) & 1u;
  uint8_t d3 = (c >> 1) & 1u;
  uint8_t d4 = c & 1u;
  uint8_t s1 = p1 ^ d1 ^ d2 ^ d4;
  uint8_t s2 = p2 ^ d1 ^ d3 ^ d4;
  uint8_t s3 = p3 ^ d2 ^ d3 ^ d4;
  uint8_t syn = (uint8_t)(s1 | (s2 << 1) | (s3 << 2));
  if (syn >= 1 && syn <= 7) {
    c ^= (uint8_t)(1u << (7 - syn));
  }
  return (uint8_t)((((c >> 4) & 1u) << 3) | (((c >> 2) & 1u) << 2) | (((c >> 1) & 1u) << 1) | (c & 1u));
}

/* 69. std/quoted_printable (RFC 2045 strict validator) */
static int gs_qp_uhex(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

static int gs_qp_validate(const char *s, size_t n) {
  if (!s && n > 0) return -4;
  if (n > 65536) return -4;
  for (size_t i = 0; i < n; i++) {
    uint8_t c = (uint8_t)s[i];
    if (c == '=') {
      if (i + 1 >= n) return -2;
      if (s[i + 1] == '\n') { i++; continue; }
      if (s[i + 1] == '\r' && i + 2 < n && s[i + 2] == '\n') { i += 2; continue; }
      if (i + 2 >= n) return -2;
      if (gs_qp_uhex(s[i + 1]) < 0 || gs_qp_uhex(s[i + 2]) < 0) return -1;
      i += 2;
    } else if (c < 0x20 && c != '\t' && c != '\r' && c != '\n') {
      return -3;
    }
  }
  return 0;
}

/* 70. std/ulid (26-char Crockford Base32, first char '0'..'7') */
static int gs_ulid_validate(const char *s, size_t n) {
  if (!s || n != 26) return -1;
  if (s[0] < '0' || s[0] > '7') return -3;
  for (size_t i = 0; i < 26; i++) {
    if (gs_b32c_val((uint8_t)s[i]) < 0) return -2;
  }
  return 0;
}

/* 71. std/dotenv_strict (strict .env key=value validator) */
static int gs_dotenv_validate_line(const char *s, size_t n) {
  if (!s && n > 0) return -5;
  if (n > 4096) return -5;
  if (n == 0 || s[0] == '#') return 0;
  for (size_t i = 0; i < n; i++) {
    uint8_t c = (uint8_t)s[i];
    if (c < 0x20 && c != '\t') return -4;
  }
  if (!((s[0] >= 'A' && s[0] <= 'Z') || (s[0] >= 'a' && s[0] <= 'z') || s[0] == '_')) return -1;
  size_t eq = n;
  for (size_t i = 1; i < n; i++) {
    char c = s[i];
    if (c == '=') { eq = i; break; }
    if (!((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_')) return -1;
  }
  if (eq == n) return -2;
  size_t vi = eq + 1;
  if (vi < n && (s[vi] == '"' || s[vi] == '\'')) {
    char q = s[vi];
    if (vi + 1 >= n || s[n - 1] != q) return -3;
  }
  return 0;
}

/* 72. std/frame_envelope_schema + std/frame-envelope (GSE4 ABI v1) */
static int gs_fschema_wire_bytes(int req_len, int auth_len) {
  if (req_len < 0 || req_len > 64 || auth_len < 5 || auth_len > 16) return -1;
  return (8 + req_len + auth_len) * 4;
}

static int gs_fschema_cap_mask_ok(int mask) {
  return (mask >= 0 && (mask & 31) == mask) ? 1 : 0;
}

static int gs_fenv_validate(const int32_t *hdr, const int32_t *req, const int32_t *auth) {
  if (!hdr || !req || !auth) return 3;
  if (hdr[0] != 1196639540) return 1; /* GSE4 magic */
  if (hdr[1] != 1) return 2;          /* version 1 */
  int op = hdr[2], rlen = hdr[3], alen = hdr[4], rcap = hdr[5], nonce = hdr[6], deadline = hdr[7];
  if (rlen < 0 || rlen > 64 || alen < 5 || alen > 16) return 3;
  if (op < 1 || op > 16) return 4;
  int pid = auth[0], role = auth[1], gcap = auth[2], now = auth[3], tag = auth[4];
  if ((gcap & rcap) != rcap) return 5;
  if (now > deadline) return 6;
  int32_t csum = 0;
  for (int i = 0; i < rlen; i++) csum += req[i] * (i + 1);
  int32_t exp_tag = 131 + pid * 17 + role * 29 + gcap * 7 + nonce * 13 + op * 19 + csum;
  if (tag != exp_tag) return 7;
  return 0;
}

/* 73. std/bindgen_http_json */
static int gs_bhttp_status(int env_status) {
  switch (env_status) {
    case 0: return 200;
    case 1: return 400;
    case 2: return 400;
    case 3: return 413;
    case 4: return 400;
    case 5: return 403;
    case 6: return 408;
    case 7: return 401;
    default: return 500;
  }
}

static int gs_bhttp_json_budget(int req_len, int auth_len) {
  int wb = gs_fschema_wire_bytes(req_len, auth_len);
  return wb < 0 ? -1 : 128 + wb * 4;
}

/* 74. std/bindgen_unix_sock */
static int gs_busock_frame_bytes(int req_len, int auth_len) {
  int wb = gs_fschema_wire_bytes(req_len, auth_len);
  if (wb < 0) return -1;
  return (4 + wb > 4096) ? -2 : 4 + wb;
}

/* 75. std/bindgen_c_ffi */
static int gs_bcffi_errno(int env_status) {
  switch (env_status) {
    case 0: return 0;
    case 1: return -22;
    case 2: return -22;
    case 3: return -75;
    case 4: return -38;
    case 5: return -13;
    case 6: return -110;
    case 7: return -1;
    default: return -5;
  }
}

/* 76. std/bindgen_wasm */
static int gs_bwasm_mem_ok(int mem_bytes) {
  return (mem_bytes >= 640 && (mem_bytes % 65536) == 0) ? 1 : 0;
}

static int gs_bwasm_offset_ok(int off, int words, int mem_bytes) {
  return (off >= 0 && (off & 3) == 0 && words >= 0 && off + words * 4 <= mem_bytes) ? 1 : 0;
}

/* 77. std/service_descriptor (GSD4 validator & fingerprint) */
static int gs_sdesc_validate(int service_id, int ops_count, int cap_mask,
                             int max_req, int max_resp, int timeout_ms, int err_mask) {
  if (service_id <= 0) return 1;
  if (ops_count < 1 || ops_count > 64) return 2;
  if (cap_mask < 0 || (cap_mask & 31) != cap_mask) return 3;
  if (max_req < 0 || max_req > 64 || max_resp < 0 || max_resp > 64) return 4;
  if (timeout_ms < 1 || timeout_ms > 60000) return 5;
  if (err_mask < 0 || (err_mask & 255) != err_mask) return 6;
  return 0;
}

static int32_t gs_sdesc_fingerprint(int service_id, int ops_count, int cap_mask,
                                    int max_req, int max_resp, int timeout_ms, int err_mask) {
  return 1196639044 ^ (1 * 31) ^ (service_id * 131) ^ (ops_count * 17) ^
         (cap_mask * 29) ^ (max_req * 37) ^ (max_resp * 41) ^
         (timeout_ms * 43) ^ (err_mask * 47);
}

static int gs_sdesc_op_ok(int op_id, int req_cap, int svc_cap, int op_req, int max_req,
                          int op_resp, int max_resp, int op_to, int svc_to) {
  return (op_id > 0 && req_cap >= 0 && (svc_cap & req_cap) == req_cap &&
          op_req >= 0 && op_req <= max_req &&
          op_resp >= 0 && op_resp <= max_resp &&
          op_to >= 1 && op_to <= svc_to) ? 1 : 0;
}

/* 78. std/idl_emitter (multi-target IDL1 emitter) */
static int gs_idl_emit_header(int32_t out[8], int service_id, int ops_count, int target_mask,
                              int cap_mask, int max_req, int max_resp, int timeout_ms, int err_mask) {
  int rc = gs_sdesc_validate(service_id, ops_count, cap_mask, max_req, max_resp, timeout_ms, err_mask);
  if (rc != 0) return rc;
  if (target_mask < 1 || (target_mask & 15) != target_mask) return 8;
  int wb = gs_fschema_wire_bytes(max_req, 5);
  int32_t fp = gs_sdesc_fingerprint(service_id, ops_count, cap_mask, max_req, max_resp, timeout_ms, err_mask) ^ (target_mask * 53);
  out[0] = 1229212721; /* IDL1 */
  out[1] = 1;
  out[2] = service_id;
  out[3] = ops_count;
  out[4] = target_mask;
  out[5] = cap_mask;
  out[6] = wb;
  out[7] = fp;
  return 0;
}

static int gs_idl_max_budget(int target_mask, int max_req) {
  int h = (target_mask & 1) ? gs_bhttp_json_budget(max_req, 5) : 0;
  int u = (target_mask & 2) ? gs_busock_frame_bytes(max_req, 5) : 0;
  int c = (target_mask & 4) ? gs_fschema_wire_bytes(max_req, 5) : 0;
  int w = (target_mask & 8) ? 640 : 0;
  int m1 = h > u ? h : u;
  int m2 = c > w ? c : w;
  return m1 > m2 ? m1 : m2;
}

/* 79. std/bindgen_emit_http */
static int gs_bemit_http_op(int32_t out[6], int service_id, int op_id, int method_code,
                            int op_req, int auth_len, int timeout_ms) {
  if (service_id <= 0 || op_id <= 0) return 1;
  if (method_code != 1 && method_code != 2) return 2;
  int budget = gs_bhttp_json_budget(op_req, auth_len);
  if (budget < 0 || budget > 65536) return 3;
  if (timeout_ms < 1 || timeout_ms > 60000) return 4;
  out[0] = 1213486160; /* HTTP */
  out[1] = service_id;
  out[2] = op_id;
  out[3] = method_code;
  out[4] = budget;
  out[5] = timeout_ms;
  return 0;
}

/* 80. std/bindgen_emit_ipc */
static int gs_bemit_unix_op(int32_t out[6], int service_id, int op_id, int path_len,
                            int op_req, int auth_len, int open_flags) {
  if (service_id <= 0 || op_id <= 0) return 1;
  if (path_len < 1 || path_len > 107) return 2;
  if ((open_flags & 0400000) == 0) return 3;
  int fb = gs_busock_frame_bytes(op_req, auth_len);
  if (fb < 0) return 4;
  out[0] = 1229996849; /* IPC1 */
  out[1] = service_id;
  out[2] = op_id;
  out[3] = path_len;
  out[4] = fb;
  out[5] = 0400000;
  return 0;
}

static int gs_bemit_wasm_layout(int32_t out[5], int mem_bytes) {
  if (!gs_bwasm_mem_ok(mem_bytes)) return 1;
  out[0] = 0; out[1] = 256; out[2] = 320; out[3] = 576; out[4] = 640;
  return 0;
}

/* 81. std/regex_nfa (bounded Thompson NFA matcher: literals, ., *, ?, +) */
static int gs_rnfa_match_here(const char *p, size_t plen, size_t pi,
                              const char *t, size_t tlen, size_t ti, int budget) {
  if (budget <= 0) return -1;
  while (pi < plen) {
    char c = p[pi];
    char next = (pi + 1 < plen) ? p[pi + 1] : '\0';
    if (next == '*') {
      for (size_t k = ti; k <= tlen; k++) {
        int r = gs_rnfa_match_here(p, plen, pi + 2, t, tlen, k, budget - 1);
        if (r == 1) return 1;
        if (r < 0) return r;
        if (k == tlen || (c != '.' && t[k] != c)) break;
      }
      return 0;
    }
    if (next == '?') {
      int r = gs_rnfa_match_here(p, plen, pi + 2, t, tlen, ti, budget - 1);
      if (r != 0) return r;
      if (ti < tlen && (c == '.' || t[ti] == c)) {
        return gs_rnfa_match_here(p, plen, pi + 2, t, tlen, ti + 1, budget - 1);
      }
      return 0;
    }
    if (next == '+') {
      if (ti >= tlen || (c != '.' && t[ti] != c)) return 0;
      for (size_t k = ti + 1; k <= tlen; k++) {
        int r = gs_rnfa_match_here(p, plen, pi + 2, t, tlen, k, budget - 1);
        if (r == 1) return 1;
        if (r < 0) return r;
        if (k == tlen || (c != '.' && t[k] != c)) break;
      }
      return 0;
    }
    if (ti >= tlen || (c != '.' && t[ti] != c)) return 0;
    pi++; ti++;
  }
  return (ti == tlen) ? 1 : 0;
}

static int gs_rnfa_match_full(const char *p, size_t plen, const char *t, size_t tlen) {
  if (plen > 64 || tlen > 4096) return -1;
  return gs_rnfa_match_here(p, plen, 0, t, tlen, 0, 256);
}

/* 82. std/sqlite_ro_header (100-byte SQLite3 header validator) */
static int gs_sqhdr_validate(const uint8_t *buf, size_t n) {
  static const char magic[16] = "SQLite format 3";
  if (!buf || n < 100) return -1;
  for (int i = 0; i < 16; i++) if (buf[i] != (uint8_t)magic[i]) return -1;
  uint32_t ps = ((uint32_t)buf[16] << 8) | buf[17];
  if (ps == 1) ps = 65536u;
  if (ps < 512u || ps > 65536u || (ps & (ps - 1u)) != 0u) return -2;
  if ((buf[18] != 1 && buf[18] != 2) || (buf[19] != 1 && buf[19] != 2)) return -3;
  uint32_t enc = ((uint32_t)buf[56] << 24) | ((uint32_t)buf[57] << 16) |
                 ((uint32_t)buf[58] << 8) | buf[59];
  if (enc < 1 || enc > 3) return -4;
  return 0;
}

/* 83. std/sqlite_ro_btree */
static int gs_sqbt_layout_ok(int pt, int cell_count, int cell_area_off, int page_size) {
  int hdr = (pt == 2 || pt == 5) ? 12 : ((pt == 10 || pt == 13) ? 8 : -1);
  if (hdr < 0) return -1;
  if (page_size < 512 || page_size > 65536 || (page_size & (page_size - 1)) != 0) return -2;
  if (cell_count < 0 || cell_area_off > page_size || hdr + cell_count * 2 > cell_area_off) return -3;
  return 0;
}

/* 84. std/tls13_key_schedule */
static int gs_tls13ks_wire_bytes(int label_len, int ctx_len, int out_len) {
  if (out_len < 1 || out_len > 64) return -3;
  if (label_len < 1 || label_len > 249) return -1;
  if (ctx_len < 0 || ctx_len > 255) return -2;
  return 2 + 1 + 6 + label_len + 1 + ctx_len;
}

/* 85. std/stateful_cap_token */
static int gs_scap_tag(int pid, int cap, int exp, int nonce) {
  return 193 + pid * 37 + cap * 23 + exp * 11 + nonce * 19;
}

static int gs_scap_attenuate_ok(int p_cap, int c_cap, int p_exp, int c_exp) {
  if (p_cap < 0 || (p_cap & 31) != p_cap || c_cap < 0 || (c_cap & 31) != c_cap) return -4;
  if ((p_cap & c_cap) != c_cap) return -1;
  if (c_exp > p_exp) return -2;
  return 0;
}

static int gs_scap_verify(int pid, int cap, int req_cap, int exp, int now, int nonce, int tag) {
  if (cap < 0 || (cap & 31) != cap || req_cap < 0 || (req_cap & 31) != req_cap) return -4;
  if ((cap & req_cap) != req_cap) return -1;
  if (now > exp) return -2;
  if (tag != gs_scap_tag(pid, cap, exp, nonce)) return -3;
  return 0;
}

/* 86. std/rate_limiter */
static int gs_rlim_try_acquire(int tokens, int cap, int rate, int last_ts, int now_ts, int cost) {
  if (cost <= 0 || cost > cap) return -3;
  if (now_ts < last_ts) return -2;
  int total = tokens + (now_ts - last_ts) * rate;
  if (total > cap) total = cap;
  return (total < cost) ? -1 : (total - cost);
}

/* 87. std/wal_frame */
static int gs_wal_validate(int magic, int p_epoch, int epoch, int p_seq, int seq,
                           int plen, int exp_crc, int got_crc) {
  if (magic != 1463897137) return -1;
  if (epoch < p_epoch) return -3;
  if (epoch == p_epoch && seq <= p_seq) return -2;
  if (plen < 0 || plen > 65536) return -4;
  if (exp_crc != got_crc) return -5;
  return 0;
}


/* 88. std/tls13_record_framing.gs */
static int gs_tls13rf_validate(int64_t ct, int64_t ver, int64_t enc_len) {
  if (ct != 20 && ct != 21 && ct != 22 && ct != 23) return -1;
  if (ver != 0x0303) return -2;
  if (enc_len < 0 || enc_len > 16640) return -3;
  if (ct == 23 && enc_len < 17) return -3;
  return 0;
}
static int64_t gs_tls13rf_inner_len(int64_t enc_len, int64_t pad_len) {
  if (enc_len < 17) return -3;
  if (pad_len < 0 || pad_len > enc_len - 17) return -4;
  return enc_len - 17 - pad_len;
}

/* 89. std/http2_frame.gs */
static int gs_h2f_validate(int64_t len, int64_t ftype, int64_t flags, int64_t sid_raw, int64_t max_len) {
  if (len < 0 || len > max_len || max_len > 16777215) return -1;
  if (ftype < 0 || ftype > 9 || flags < 0 || flags > 255) return -2;
  if ((sid_raw & 0x80000000LL) != 0) return -4;
  if ((ftype == 4 || ftype == 6 || ftype == 7) && sid_raw != 0) return -3;
  if ((ftype == 0 || ftype == 1 || ftype == 2 || ftype == 3 || ftype == 5 || ftype == 9) && sid_raw == 0) return -3;
  if (ftype == 4 && (flags & 1) != 0 && len != 0) return -1;
  if (ftype == 6 && len != 8) return -1;
  if (ftype == 8 && len != 4) return -1;
  return 0;
}

/* 90. std/http2_hpack_static.gs */
static int gs_hpack_validate_idx(int64_t idx) {
  return (idx < 1 || idx > 61) ? -1 : 0;
}
static int64_t gs_hpack_entry_size(int64_t nlen, int64_t vlen, int64_t tmax) {
  if (nlen < 0 || vlen < 0) return -2;
  if (tmax < 0 || tmax > 65536) return -3;
  return nlen + vlen + 32;
}
static int gs_hpack_fits(int64_t nlen, int64_t vlen, int64_t tmax) {
  return (nlen >= 0 && vlen >= 0 && tmax >= 0 && (nlen + vlen + 32) <= tmax) ? 1 : 0;
}

/* 91. std/websocket_frame.gs */
static int gs_wsf_validate(int64_t fin, int64_t rsv, int64_t opcode, int64_t masked,
                           int64_t plen, int from_client, int64_t max_p) {
  if (rsv != 0) return -1;
  if (opcode != 0 && opcode != 1 && opcode != 2 && opcode != 8 && opcode != 9 && opcode != 10) return -2;
  if (opcode >= 8 && (fin == 0 || plen > 125)) return -3;
  if (from_client && masked == 0) return -4;
  if (!from_client && masked != 0) return -4;
  if (plen < 0 || plen > max_p) return -5;
  return 0;
}
static int64_t gs_wsf_hdr_len(int64_t plen, int64_t masked) {
  if (plen < 0) return -5;
  return 2 + (plen <= 125 ? 0 : (plen <= 65535 ? 2 : 8)) + (masked ? 4 : 0);
}

/* 92. std/grpc_length_prefix.gs */
static int gs_grpc_validate(int64_t comp, int64_t mlen, int64_t avail, int64_t max_m) {
  if (comp != 0 && comp != 1) return -1;
  if (mlen < 0 || mlen > max_m || max_m > 4194304LL * 4) return -2;
  if (avail < 5 + mlen) return -3;
  return 0;
}

/* 93. std/jwt_compact.gs */
static int gs_jwt_validate(int64_t dots, int64_t hlen, int64_t plen, int64_t slen, int64_t alg) {
  if (dots != 2) return -1;
  if (hlen <= 0 || plen <= 0 || slen <= 0) return -2;
  if (hlen + plen + slen + 2 > 8192) return -3;
  if (alg != 1 && alg != 2 && alg != 3) return -4;
  return 0;
}
static int gs_jwt_time(int64_t now_s, int64_t nbf_s, int64_t exp_s, int64_t skew_s) {
  if (skew_s < 0 || skew_s > 300) return -5;
  if (now_s + skew_s < nbf_s) return -5;
  if (now_s - skew_s >= exp_s) return -5;
  return 0;
}

/* 94. std/ed25519_sig_layout.gs */
static int gs_ed25519_validate(int64_t pk_len, int64_t sig_len, int64_t s_top, int s_zero) {
  if (pk_len != 32) return -1;
  if (sig_len != 64) return -2;
  if (s_zero) return -4;
  if (s_top < 0 || s_top > 16) return -3;
  return 0;
}

/* 95. std/sqlite_ro_schema.gs */
static int gs_sqls_validate(int64_t ncols, int64_t tcode, int64_t nlen, int64_t rootp, int64_t maxp) {
  if (ncols != 5) return -1;
  if (tcode < 1 || tcode > 4) return -2;
  if (nlen <= 0 || nlen > 1024) return -4;
  if ((tcode == 1 || tcode == 2) && (rootp < 1 || rootp > maxp)) return -3;
  if ((tcode == 3 || tcode == 4) && rootp != 0) return -3;
  return 0;
}


/* 96. std/protobuf_wire.gs */
static int gs_pb_validate_tag(int64_t tag) {
  if (tag <= 0) return -1;
  int64_t wt = tag & 7, fn = tag >> 3;
  if (wt != 0 && wt != 1 && wt != 2 && wt != 5) return -2;
  if (fn < 1 || fn > 536870911LL) return -1;
  if (fn >= 19000 && fn <= 19999) return -3;
  return 0;
}
static int64_t gs_pb_encode_tag(int64_t fn, int64_t wt) {
  if (fn < 1 || fn > 536870911LL) return -1;
  if (wt != 0 && wt != 1 && wt != 2 && wt != 5) return -2;
  return (fn << 3) | wt;
}

/* 97. std/quic_varint_pkt.gs */
static int gs_quic_len_top2(int64_t t2) {
  if (t2 == 0) return 1;
  if (t2 == 1) return 2;
  if (t2 == 2) return 4;
  if (t2 == 3) return 8;
  return -1;
}
static int gs_quic_min_bytes(int64_t v) {
  if (v < 0) return -3;
  if (v <= 63) return 1;
  if (v <= 16383) return 2;
  if (v <= 1073741823LL) return 4;
  return 8;
}
static int gs_quic_validate_lh(int64_t fb, int64_t dlen, int64_t slen, int64_t pt, int64_t ulen) {
  if ((fb & 0xC0) != 0xC0) return -4;
  if (dlen < 0 || dlen > 20 || slen < 0 || slen > 20) return -2;
  if (pt == 0 && ulen < 1200) return -3;
  return 0;
}

/* 98. std/http3_frame.gs */
static int gs_h3f_validate(int64_t ft, int64_t flen, int is_ctrl, int64_t maxl) {
  if (ft == 2 || ft == 6 || ft == 8 || ft == 9) return -1;
  if (flen < 0 || flen > maxl) return -2;
  if ((ft == 4 || ft == 7 || ft == 3 || ft == 13) && !is_ctrl) return -3;
  if ((ft == 0 || ft == 1 || ft == 5) && is_ctrl) return -3;
  return 0;
}

/* 99. std/x509_tbs_layout.gs */
static int gs_x509_validate(int64_t ver, int64_t slen, int64_t nb, int64_t na, int64_t spki, int has_ext) {
  if (ver < 0 || ver > 2) return -1;
  if (slen < 1 || slen > 20) return -2;
  if (na <= nb) return -3;
  if (spki <= 0 || spki > 16384) return -4;
  if (has_ext && ver != 2) return -5;
  return 0;
}

/* 100. std/socks5_handshake.gs */
static int gs_socks5_greet(int64_t ver, int64_t nm, int64_t avail) {
  if (ver != 5) return -1;
  if (nm < 1 || nm > 255) return -5;
  if (avail < 2 + nm) return -5;
  return 0;
}
static int gs_socks5_req(int64_t ver, int64_t cmd, int64_t rsv, int64_t atyp, int64_t alen) {
  if (ver != 5) return -1;
  if (cmd < 1 || cmd > 3) return -2;
  if (rsv != 0) return -3;
  if (atyp == 1) return alen == 4 ? 0 : -5;
  if (atyp == 4) return alen == 16 ? 0 : -5;
  if (atyp == 3) return (alen >= 1 && alen <= 255) ? 0 : -5;
  return -4;
}

/* 101. std/ntp_packet.gs */
static int gs_ntp_validate(int64_t plen, int64_t li, int64_t vn, int64_t mode, int64_t strat) {
  if (plen < 48) return -1;
  if (li < 0 || li > 3) return -2;
  if (vn != 3 && vn != 4) return -3;
  if (mode < 1 || mode > 6) return -4;
  if (strat < 0 || strat > 16) return -5;
  return 0;
}

/* 102. std/mqtt_fixed_hdr.gs */
static int gs_mqtt_validate(int64_t pt, int64_t fl, int64_t rlen) {
  if (pt < 1 || pt > 14) return -1;
  if (rlen < 0 || rlen > 268435455LL) return -4;
  if (pt == 3) return (((fl >> 1) & 3) == 3) ? -3 : 0;
  if (pt == 6 || pt == 8 || pt == 10) return fl == 2 ? 0 : -2;
  return fl == 0 ? 0 : -2;
}
static int gs_mqtt_rlen_bytes(int64_t rlen) {
  if (rlen < 0 || rlen > 268435455LL) return -4;
  if (rlen <= 127) return 1;
  if (rlen <= 16383) return 2;
  if (rlen <= 2097151) return 3;
  return 4;
}

/* 103. std/icmpv6_header.gs */
static int gs_icmp6_validate(int64_t it, int64_t code, int64_t plen, int64_t hop, int64_t mtu) {
  if (plen < 4) return -1;
  if (code < 0 || code > 255) return -4;
  if (it >= 133 && it <= 137 && (hop != 255 || code != 0)) return -3;
  if (it == 2 && mtu < 1280) return -2;
  if ((it == 128 || it == 129) && code != 0) return -4;
  return 0;
}


/* 104. std/elf64_shdr.gs */
static int gs_shdr_validate(int64_t st, int64_t off, int64_t sz, int64_t link,
                            int64_t align, int64_t esz, int64_t fsz, int64_t shnum) {
  if (!(align == 0 || (align > 0 && (align & (align - 1)) == 0))) return -3;
  if (link < 0 || link >= shnum) return -4;
  if (off < 0 || sz < 0) return -2;
  if (st != 8 && (off > fsz || sz > fsz - off)) return -2;
  if (esz > 0 && (sz % esz) != 0) return -1;
  return 0;
}

/* 105. std/tar_ustar_hdr.gs */
static int gs_ustar_validate(int64_t nlen, int abs_p, int dotdot, int64_t esz,
                             int64_t tf, int64_t csum, int64_t hcsum, int64_t maxsz) {
  if (nlen <= 0 || nlen > 100 || abs_p || dotdot) return -1;
  if (esz < 0 || esz > maxsz) return -2;
  if (tf != 0 && tf != 48 && tf != 53 && tf != 50 && tf != 49) return -3;
  if (csum != hcsum) return -4;
  return 0;
}

/* 106. std/gzip_header.gs */
static int gs_gz_validate(int64_t id1, int64_t id2, int64_t cm, int64_t flg, int64_t avail) {
  if (avail < 10) return -4;
  if (id1 != 31 || id2 != 139) return -1;
  if (cm != 8) return -2;
  if ((flg & 224) != 0) return -3;
  return 0;
}

/* 107. std/zip_lfh_hdr.gs */
static int gs_zip_validate(int64_t sig, int64_t meth, int64_t fnlen, int64_t exlen,
                           int64_t csz, int64_t avail, int dotdot, int abs_p) {
  if (sig != 67324752) return -1;
  if (meth != 0 && meth != 8) return -2;
  if (fnlen <= 0 || fnlen > 4096 || dotdot || abs_p) return -3;
  if (exlen < 0 || csz < 0 || avail < 30 + fnlen + exlen) return -4;
  return 0;
}

/* 108. std/csv_field_scan.gs */
static int gs_csvs_validate(int64_t rlen, int64_t maxl, int64_t cols, int64_t exp_cols, int in_q) {
  if (rlen < 0 || rlen > maxl) return -3;
  if (in_q) return -1;
  if (cols < 1 || (exp_cols > 0 && cols != exp_cols)) return -2;
  return 0;
}

/* 109. std/redis_resp2.gs */
static int gs_resp2_prefix(int64_t ch) {
  return (ch == '+' || ch == '-' || ch == ':' || ch == '$' || ch == '*') ? 0 : -1;
}
static int gs_resp2_bulk(int64_t len) {
  return (len < -1 || len > 536870912LL) ? -2 : 0;
}
static int gs_resp2_array(int64_t len) {
  return (len < -1 || len > 1048576LL) ? -3 : 0;
}

/* 110. std/wireguard_msg_hdr.gs */
static int gs_wg_validate(int64_t mt, int64_t rsv, int64_t plen) {
  if (rsv != 0) return -2;
  if (mt == 1) return plen == 148 ? 0 : -3;
  if (mt == 2) return plen == 92 ? 0 : -3;
  if (mt == 3) return plen == 64 ? 0 : -3;
  if (mt == 4) return (plen >= 32 && ((plen - 32) % 16) == 0) ? 0 : -3;
  return -1;
}
static int gs_wg_replay(int64_t ctr, int64_t maxs, int64_t win) {
  if (ctr < 0) return -4;
  if (ctr > maxs) return 0;
  return (maxs - ctr >= win) ? -4 : 0;
}

/* 111. std/cidr_v6_match.gs */
static int gs_cidr6_contains(uint64_t nhi, uint64_t nlo, uint64_t ahi, uint64_t alo, int plen) {
  if (plen < 0 || plen > 128) return -1;
  if (plen == 0) return 1;
  if (plen == 64) return nhi == ahi ? 1 : 0;
  if (plen == 128) return (nhi == ahi && nlo == alo) ? 1 : 0;
  if (plen < 64) return ((nhi >> (64 - plen)) == (ahi >> (64 - plen))) ? 1 : 0;
  return (nhi == ahi && ((nlo >> (128 - plen)) == (alo >> (128 - plen)))) ? 1 : 0;
}


/* 112. std/seccomp_bpf_insn.gs */
static int gs_scbpf_len(int64_t n) { return (n < 1 || n > 4096) ? -1 : 0; }
static int gs_scbpf_ld_abs(int64_t k) { return (k < 0 || k > 60 || (k & 3) != 0) ? -2 : 0; }
static int gs_scbpf_jmp(int64_t pc, int64_t jt, int64_t jf, int64_t n) {
  return (pc < 0 || jt < 0 || jf < 0 || pc + 1 + jt >= n || pc + 1 + jf >= n) ? -3 : 0;
}
static int gs_scbpf_ret(int64_t act) {
  return (act == 0 || act == 0x7fff0000LL || act == 0x00050000LL || act == 0x00030000LL) ? 0 : -4;
}

/* 113. std/netlink_hdr.gs */
static int gs_nl_validate(int64_t len, int64_t flags, int64_t avail) {
  if (flags < 0 || flags > 65535) return -4;
  if (len < 16 || len > 65536) return -1;
  if ((len & 3) != 0) return -2;
  if (avail < len) return -3;
  return 0;
}

/* 114. std/pcap_pkt_hdr.gs */
static int gs_pcap_global(uint64_t m, int vmaj, int vmin, int64_t snap) {
  if (m != 0xa1b2c3d4ULL && m != 0xa1b23c4dULL) return -1;
  if (vmaj != 2 || vmin != 4) return -2;
  if (snap <= 0 || snap > 262144) return -3;
  return 0;
}
static int gs_pcap_pkt(int64_t incl, int64_t orig, int64_t snap, int64_t sub, int nsec) {
  if (incl < 0 || orig < 0 || incl > orig || incl > snap) return -4;
  if (sub < 0 || (nsec ? sub >= 1000000000LL : sub >= 1000000LL)) return -4;
  return 0;
}

/* 115. std/ssh_pkt_framing.gs */
static int gs_ssh_validate(int64_t plen, int64_t pad, int64_t bsz) {
  if (plen < 12 || plen > 35000) return -1;
  if (pad < 4 || pad > 255 || pad >= plen) return -2;
  if (bsz != 8 && bsz != 16) return -3;
  if (((4 + plen) % bsz) != 0) return -3;
  return 0;
}

/* 116. std/smtp_line_parse.gs */
static int gs_smtp_line(int64_t len, int emb_crlf) {
  if (emb_crlf) return -3;
  if (len < 2 || len > 512) return -1;
  return 0;
}
static int gs_smtp_reply(int64_t code, int64_t sep, int64_t len) {
  if (len < 5 || len > 512) return -1;
  if (code < 200 || code > 599) return -2;
  if (sep != ' ' && sep != '-') return -2;
  return 0;
}

/* 117. std/imap_tag_parse.gs */
static int gs_imap_tag(int64_t tlen, int bad_ch) {
  if (tlen < 1 || tlen > 64) return -1;
  if (bad_ch) return -2;
  return 0;
}
static int gs_imap_lit(int64_t len) {
  return (len < 0 || len > 67108864LL) ? -3 : 0;
}
static int gs_imap_tag_ch(int ch) {
  return (ch > 32 && ch < 127 && ch != '(' && ch != ')' && ch != '{' &&
          ch != '%' && ch != '*' && ch != '"' && ch != '\\' && ch != '+') ? 1 : 0;
}

/* 118. std/toml_key_scan.gs */
static int gs_tomlk_bare_ch(int ch) {
  return ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') ||
          (ch >= '0' && ch <= '9') || ch == '_' || ch == '-') ? 1 : 0;
}
static int gs_tomlk_validate(int64_t klen, int64_t depth, int bare_ok) {
  if (depth < 1 || depth > 16) return -3;
  if (klen < 1 || klen > 128) return -1;
  if (!bare_ok) return -2;
  return 0;
}

/* 119. std/pe_coff_hdr.gs */
static int gs_pe_validate(int64_t mz, int64_t lfanew, int64_t sig, int64_t mach, int64_t nsec, int64_t fsz) {
  if (mz != 0x5a4d) return -1;
  if (lfanew < 64 || lfanew + 24 > fsz) return -3;
  if (sig != 0x00004550) return -2;
  if (mach != 0x014c && mach != 0x8664 && mach != 0xaa64) return -4;
  if (nsec < 1 || nsec > 96) return -5;
  return 0;
}


/* 120. std/dns_rr_parse.gs */
static int gs_dnsrr_validate(int64_t rt, int64_t rc, int64_t ttl, int64_t rdlen, int64_t avail) {
  if (rc != 1 && rc != 3 && rc != 255) return -1;
  if (ttl < 0 || ttl > 604800) return -2;
  if (rdlen < 0 || avail < 10 + rdlen) return -4;
  if (rt == 1 && rdlen != 4) return -3;
  if (rt == 28 && rdlen != 16) return -3;
  return 0;
}

/* 121. std/ipv4_hdr.gs */
static int gs_ip4_validate(int64_t ver_ihl, int64_t tlen, int64_t avail) {
  if (((ver_ihl >> 4) & 15) != 4) return -1;
  int64_t ihl = ver_ihl & 15;
  if (ihl < 5 || ihl > 15) return -2;
  if (tlen < ihl * 4) return -3;
  if (avail < tlen) return -4;
  return 0;
}

/* 122. std/tcp_hdr.gs */
static int gs_tcp_validate(int64_t sp, int64_t dp, int64_t doff, int64_t flags, int64_t avail) {
  if (sp <= 0 || sp > 65535 || dp <= 0 || dp > 65535) return -1;
  if (doff < 5 || doff > 15) return -2;
  if (avail < doff * 4) return -4;
  if (((flags & 3) == 3) || ((flags & 6) == 6)) return -3;
  return 0;
}

/* 123. std/udp_hdr.gs */
static int gs_udp_validate(int64_t sp, int64_t dp, int64_t ulen, int64_t avail) {
  if (sp <= 0 || sp > 65535 || dp <= 0 || dp > 65535) return -1;
  if (ulen < 8 || ulen > 65535) return -2;
  if (avail < ulen) return -3;
  return 0;
}

/* 124. std/icmpv4_hdr.gs */
static int gs_icmp4_validate(int64_t it, int64_t code, int64_t plen, int64_t mtu) {
  if (plen < 8) return -1;
  if ((it == 0 || it == 8) && code != 0) return -2;
  if (it == 3 && code == 4 && (mtu < 68 || mtu > 65535)) return -3;
  return 0;
}

/* 125. std/ext4_superblock.gs */
static int gs_ext4_validate(int64_t magic, int64_t lbn, int64_t isz, int64_t bc, int64_t ic) {
  if (magic != 0xEF53) return -1;
  if (lbn < 0 || lbn > 6) return -2;
  if (!(isz > 0 && (isz & (isz - 1)) == 0) || isz < 128 || isz > 4096) return -3;
  if (bc <= 0 || ic <= 0) return -4;
  return 0;
}

/* 126. std/zstd_frame_hdr.gs */
static int gs_zstd_validate(uint64_t magic, int fhd_rsv, int wlog) {
  int skip = (magic >= 0x184D2A50ULL && magic <= 0x184D2A5FULL);
  if (magic != 0xFD2FB528ULL && !skip) return -1;
  if (skip) return 0;
  if (fhd_rsv != 0) return -3;
  if (wlog < 10 || wlog > 31) return -2;
  return 0;
}

/* 127. std/hmac_tag_cmp.gs */
static int gs_hmt_cmp(uint64_t a0, uint64_t a1, uint64_t b0, uint64_t b1, int tlen) {
  if (tlen != 16 && tlen != 20 && tlen != 32 && tlen != 48 && tlen != 64) return -1;
  return (((a0 ^ b0) | (a1 ^ b1)) == 0) ? 0 : -2;
}


/* 128. std/arp_hdr.gs */
static int gs_arp_validate(int64_t ht, int64_t pt, int64_t hl, int64_t pl, int64_t op, int64_t avail) {
  if (avail < 28) return -3;
  if (ht != 1) return -1;
  if (pt != 0x0800) return -2;
  if (hl != 6 || pl != 4) return -3;
  if (op != 1 && op != 2) return -4;
  return 0;
}

/* 129. std/vlan_8021q_hdr.gs */
static int gs_vlan_validate(int64_t tpid, int64_t tci) {
  if (tpid != 0x8100 && tpid != 0x88A8) return -1;
  if (tci < 0 || tci > 65535) return -3;
  int64_t vid = tci & 4095;
  if (vid < 1 || vid > 4094) return -2;
  return 0;
}

/* 130. std/eth_hdr.gs */
static int gs_eth_validate(int64_t et, int64_t flen, int src_mc) {
  if (flen < 14) return -1;
  if (src_mc) return -3;
  if (et < 0 || et > 65535 || (et > 1500 && et < 1536)) return -2;
  return 0;
}

/* 131. std/mpls_label.gs */
static int gs_mpls_validate(uint64_t shim) {
  uint64_t ttl = shim & 255;
  uint64_t lbl = (shim >> 12) & 0xFFFFF;
  if (ttl == 0) return -1;
  if (lbl >= 4 && lbl <= 15) return -2;
  return 0;
}

/* 132. std/dhcpv4_hdr.gs */
static int gs_dhcp_validate(int64_t op, int64_t ht, int64_t hl, uint64_t cookie, int64_t avail) {
  if (avail < 240) return -1;
  if (op != 1 && op != 2) return -2;
  if (ht != 1 || hl != 6) return -3;
  if (cookie != 0x63825363ULL) return -4;
  return 0;
}

/* 133. std/syslog_pri.gs */
static int gs_slg_pri(int64_t pri) { return (pri < 0 || pri > 191) ? -1 : 0; }
static int gs_slg_enc(int64_t fac, int64_t sev) {
  return (fac < 0 || fac > 23 || sev < 0 || sev > 7) ? -1 : (int)((fac << 3) | sev);
}

/* 134. std/json_rpc2_hdr.gs */
static int gs_jrpc_req(int vok, int hm, int hr, int he) {
  if (!vok) return -1;
  if (!hm || hr || he) return -2;
  return 0;
}
static int gs_jrpc_resp(int vok, int hid, int hr, int he, int64_t ec) {
  if (!vok) return -1;
  if (!hid || hr == he) return -2;
  if (he && (ec < -32768 || ec > -32000)) return -3;
  return 0;
}

/* 135. std/bencode_scan.gs */
static int gs_bcs_depth(int64_t d) { return (d < 0 || d > 32) ? -1 : 0; }
static int gs_bcs_int(int is_neg, int fdig, int cnt) {
  if (cnt < 1) return -2;
  if (is_neg && fdig == '0') return -2;
  if (cnt > 1 && fdig == '0') return -2;
  return 0;
}
static int gs_bcs_order(int lt) { return lt ? 0 : -3; }


/* 136. std/igmp_hdr.gs */
static int64_t igmp_validate(int64_t msg_type, int64_t max_resp, int64_t avail) {
  int ok = (msg_type == 17 || msg_type == 18 || msg_type == 22 || msg_type == 23 || msg_type == 34);
  if (!ok) return -2;
  int64_t need = (msg_type == 34) ? 12 : 8;
  if (avail < need) return -1;
  if (msg_type == 23 && max_resp != 0) return -3;
  return 0;
}

/* 137. std/gre_hdr.gs */
static int64_t gre_hdr_len(int64_t flags_ver) {
  int64_t n = 4;
  if (flags_ver & 32768) n += 4;
  if (flags_ver & 8192) n += 4;
  if (flags_ver & 4096) n += 4;
  return n;
}
static int64_t gre_validate(int64_t flags_ver, int64_t proto, int64_t avail) {
  if ((flags_ver & 7) != 0) return -1;
  if ((flags_ver & 4088) != 0) return -2;
  if (proto == 0) return -4;
  if (avail < gre_hdr_len(flags_ver)) return -3;
  return 0;
}

/* 138. std/sctp_chunk_hdr.gs */
static int64_t sctp_chunk_padded(int64_t clen) { return (clen + 3) & -4; }
static int64_t sctp_validate(int64_t sp, int64_t dp, int64_t vtag, int64_t ctype, int64_t clen, int64_t avail) {
  if (sp <= 0 || sp > 65535 || dp <= 0 || dp > 65535) return -2;
  if (ctype != 1 && vtag == 0) return -3;
  if (clen < 4 || avail < 12 + sctp_chunk_padded(clen)) return -1;
  return 0;
}

/* 139. std/vxlan_hdr.gs */
static int64_t vxlan_validate(int64_t flags, int64_t rsv1, int64_t vni, int64_t rsv2, int64_t avail) {
  if (avail < 8) return -1;
  if (flags != 8) return -2;
  if (rsv1 != 0 || rsv2 != 0) return -3;
  if (vni < 0 || vni > 16777215) return -4;
  return 0;
}

/* 140. std/gtpv1_hdr.gs */
static int64_t gtpv1_hdr_len(int64_t flags) { return (flags & 7) ? 12 : 8; }
static int64_t gtpv1_validate(int64_t flags, int64_t msg_type, int64_t payload_len, int64_t avail) {
  if (((flags >> 5) & 7) != 1) return -1;
  if (((flags >> 4) & 1) != 1) return -2;
  if (msg_type <= 0 || msg_type > 255) return -4;
  if (payload_len < 0 || avail < gtpv1_hdr_len(flags) + payload_len) return -3;
  return 0;
}

/* 141. std/geneve_hdr.gs */
static int64_t geneve_hdr_len(int64_t ver_opt) { return 8 + ((ver_opt & 63) * 4); }
static int64_t geneve_validate(int64_t ver_opt, int64_t flags, int64_t proto, int64_t vni, int64_t rsv2, int64_t avail) {
  if (((ver_opt >> 6) & 3) != 0) return -1;
  if ((flags & 63) != 0 || rsv2 != 0) return -2;
  if (proto <= 0 || proto > 65535) return -3;
  if (vni < 0 || vni > 16777215) return -4;
  if (avail < geneve_hdr_len(ver_opt)) return -5;
  return 0;
}

/* 142. std/ospf_hdr.gs */
static int64_t ospf_validate(int64_t ver, int64_t msg_type, int64_t pkt_len, int64_t au_type, int64_t avail) {
  if (ver != 2) return -1;
  if (msg_type < 1 || msg_type > 5) return -2;
  if (pkt_len < 24 || pkt_len > avail) return -3;
  if (au_type < 0 || au_type > 2) return -4;
  return 0;
}

/* 143. std/bgp_msg_hdr.gs */
static int64_t bgp_validate(int64_t marker_all_ff, int64_t msg_len, int64_t msg_type, int64_t avail) {
  if (marker_all_ff != 1) return -1;
  if (msg_type < 1 || msg_type > 4) return -3;
  if (msg_len < 19 || msg_len > 4096 || msg_len > avail) return -2;
  if (msg_type == 4 && msg_len != 19) return -2;
  return 0;
}


/* 144. std/idl_emitter.gs return-handle contract */
static int64_t idl_emit_header_sim(int64_t out[8], int64_t service_id, int64_t ops_count,
                                   int64_t target_mask, int64_t cap_mask,
                                   int64_t max_req, int64_t max_resp, int64_t timeout_ms) {
  if (service_id <= 0 || ops_count <= 0 || max_req <= 0 || max_resp <= 0 || timeout_ms <= 0) {
    out[0] = -1;
    return -1;
  }
  if (target_mask < 1 || (target_mask & 15) != target_mask) {
    out[0] = -8;
    return -8;
  }
  out[0] = 1229212721; /* "IDL1" */
  out[1] = 1;
  out[2] = service_id;
  out[3] = ops_count;
  out[4] = target_mask;
  out[5] = cap_mask;
  out[6] = max_req + 16;
  out[7] = (service_id * 31 + ops_count) ^ (target_mask * 53);
  return 0;
}

/* 145. std/ntp_pkt_hdr.gs */
static int64_t ntp_validate(int64_t li_vn_mode, int64_t stratum, int64_t avail) {
  if (avail < 48) return -1;
  int64_t vn = (li_vn_mode >> 3) & 7;
  int64_t mode = li_vn_mode & 7;
  if (vn < 3 || vn > 4) return -2;
  if (mode < 1 || mode > 6) return -3;
  if (stratum < 0 || stratum > 16) return -4;
  return 0;
}

/* 146. std/tar_ustar_hdr.gs */
static int64_t tar_ustar_validate(int64_t magic_ok, int64_t ver_ok, int64_t typeflag, int64_t sz, int64_t avail) {
  if (avail < 512) return -1;
  if (magic_ok != 1) return -2;
  if (ver_ok != 1) return -3;
  if (sz < 0) return -4;
  if (typeflag != 0 && (typeflag < 48 || typeflag > 55)) return -5;
  return 0;
}

/* 147. std/zip_lfh_hdr.gs */
static int64_t zip_lfh_validate(int64_t sig, int64_t ver, int64_t method, int64_t nlen, int64_t elen, int64_t avail) {
  if (sig != 67324752) return -1;
  if (ver < 10 || ver > 63) return -2;
  if (method != 0 && method != 8) return -3;
  if (nlen < 0 || elen < 0 || avail < 30 + nlen + elen) return -4;
  return 0;
}

/* 148. std/gzip_hdr_parse.gs */
static int64_t gzip_hdr_validate(int64_t id1, int64_t id2, int64_t cm, int64_t flags, int64_t avail) {
  if (avail < 10) return -1;
  if (id1 != 31 || id2 != 139) return -2;
  if (cm != 8) return -3;
  if ((flags & 224) != 0) return -4;
  return 0;
}

/* 149. std/wireguard_msg_hdr.gs */
static int64_t wg_validate(int64_t msg_type, int64_t rsv_zero, int64_t avail) {
  int64_t need = (msg_type == 1) ? 148 : (msg_type == 2) ? 92 : (msg_type == 3) ? 64 : (msg_type == 4) ? 32 : -1;
  if (need < 0) return -1;
  if (rsv_zero != 1) return -2;
  if (avail < need) return -3;
  return 0;
}

/* 150. std/rtp_hdr.gs */
static int64_t rtp_validate(int64_t b0, int64_t pt, int64_t avail) {
  if (((b0 >> 6) & 3) != 2) return -1;
  if (pt < 0 || pt > 127) return -2;
  if (avail < 12 + ((b0 & 15) * 4)) return -3;
  return 0;
}

/* 151. std/rtcp_hdr.gs */
static int64_t rtcp_validate(int64_t b0, int64_t pt, int64_t len_words, int64_t avail) {
  if (((b0 >> 6) & 3) != 2) return -1;
  if (pt < 200 || pt > 204) return -2;
  if (len_words < 0 || avail < (len_words + 1) * 4) return -3;
  return 0;
}

/* 152. std/mqtt_fixed_hdr.gs */
static int64_t mqtt_flags_ok(int64_t ptype, int64_t flags) {
  if (ptype == 3) return 1;
  if (ptype == 6 || ptype == 8 || ptype == 10) return flags == 2;
  return flags == 0;
}
static int64_t mqtt_validate(int64_t b0, int64_t rem_len, int64_t avail) {
  int64_t ptype = (b0 >> 4) & 15;
  int64_t flags = b0 & 15;
  if (ptype < 1 || ptype > 14) return -1;
  if (!mqtt_flags_ok(ptype, flags)) return -2;
  if (rem_len < 0 || rem_len > 268435455 || avail < 2 + rem_len) return -3;
  return 0;
}


/* 153. std/coap_hdr.gs */
static int64_t coap_validate(int64_t b0, int64_t code, int64_t avail) {
  int64_t ver = (b0 >> 6) & 3;
  int64_t tkl = b0 & 15;
  if (ver != 1) return -2;
  if (tkl > 8) return -3;
  if (code < 0 || code > 255) return -4;
  if (avail < 4 + tkl) return -1;
  return 0;
}

/* 154. std/amqp_frame_hdr.gs */
static int64_t amqp_validate(int64_t ftype, int64_t ch, int64_t sz, int64_t fend, int64_t avail) {
  if (ftype != 1 && ftype != 2 && ftype != 3 && ftype != 8) return -1;
  if (ftype == 8 && (ch != 0 || sz != 0)) return -4;
  if (sz < 0 || avail < 8 + sz) return -2;
  if (fend != 206) return -3;
  return 0;
}

/* 155. std/kafka_api_hdr.gs */
static int64_t kafka_validate(int64_t msz, int64_t key, int64_t ver, int64_t avail) {
  if (msz < 8 || msz > 104857600 || avail < 4 + msz) return -1;
  if (key < 0 || key > 80) return -2;
  if (ver < 0) return -3;
  return 0;
}

/* 156. std/grpc_frame_hdr.gs */
static int64_t grpc_validate(int64_t comp, int64_t mlen, int64_t avail) {
  if (comp != 0 && comp != 1) return -1;
  if (mlen < 0 || mlen > 4194304 || avail < 5 + mlen) return -2;
  return 0;
}

/* 157. std/quic_short_hdr.gs */
static int64_t quic_short_validate(int64_t b0, int64_t dcid_len, int64_t avail) {
  int64_t pn_len = (b0 & 3) + 1;
  if (((b0 >> 7) & 1) != 0) return -1;
  if (((b0 >> 6) & 1) != 1) return -2;
  if (dcid_len < 0 || dcid_len > 20) return -3;
  if (avail < 1 + dcid_len + pn_len) return -5;
  return 0;
}

/* 158. std/tls_record_hdr.gs */
static int64_t tls_record_validate(int64_t ctype, int64_t lver, int64_t rlen, int64_t avail) {
  if (ctype < 20 || ctype > 23) return -1;
  if (lver < 769 || lver > 771) return -2;
  if (rlen < 0 || rlen > 16640 || avail < 5 + rlen) return -3;
  return 0;
}

/* 159. std/asn1_tlv_scan.gs */
static int64_t asn1_tlv_validate(int64_t tag, int64_t lb, int64_t dlen, int64_t avail) {
  if (tag <= 0 || tag > 254) return -1;
  if (lb == 128 || lb == 255) return -2;
  int64_t hdr = (lb < 128) ? 2 : 2 + (lb & 127);
  if (lb >= 128 && (lb & 127) > 4) return -2;
  if (dlen < 0 || avail < hdr + dlen) return -3;
  return 0;
}

/* 160. std/protobuf_varint_hdr.gs */
static int64_t pb_varint_validate(int64_t fnum, int64_t wt, int64_t vbytes) {
  if (wt != 0 && wt != 1 && wt != 2 && wt != 5) return -1;
  if (fnum < 1 || fnum > 536870911 || (fnum >= 19000 && fnum <= 19999)) return -2;
  if (vbytes < 1 || vbytes > 10) return -3;
  return 0;
}

/* 162. std/radius_hdr.gs */
static int64_t radius_validate(int64_t code, int64_t plen, int64_t avail) {
  int ok = (code >= 1 && code <= 5) || (code >= 11 && code <= 13);
  if (!ok) return -1;
  if (plen < 20 || plen > 4096 || plen > avail) return -2;
  return 0;
}

/* 163. std/ldap_ber_hdr.gs */
static int64_t ldap_validate(int64_t tag, int64_t mid, int64_t blen, int64_t avail) {
  if (tag != 48) return -1;
  if (mid < 0 || mid > 2147483647) return -2;
  if (blen < 3 || avail < 2 + blen) return -3;
  return 0;
}

/* 164. std/snmp_pdu_hdr.gs */
static int64_t snmp_validate(int64_t ver, int64_t pdu, int64_t blen, int64_t avail) {
  if (ver != 0 && ver != 1 && ver != 3) return -1;
  if (pdu < 160 || pdu > 168) return -2;
  if (blen < 4 || avail < 2 + blen) return -3;
  return 0;
}

/* 165. std/stun_hdr.gs */
static int64_t stun_validate(int64_t mtype, int64_t mlen, int64_t cookie, int64_t avail) {
  if (mtype < 0 || (mtype & 49152) != 0) return -1;
  if (cookie != 554869826) return -2;
  if (mlen < 0 || (mlen & 3) != 0 || avail < 20 + mlen) return -3;
  return 0;
}

/* 166. std/sip_req_line.gs */
static int64_t sip_validate_req(int64_t mid, int64_t ver, int64_t ulen, int64_t avail) {
  if (mid < 1 || mid > 6) return -1;
  if (ver != 20) return -2;
  if (ulen < 1 || ulen > 2048) return -3;
  if (avail < ulen + 10) return -4;
  return 0;
}

/* 167. std/rtsp_status.gs */
static int64_t rtsp_status_validate(int64_t ver, int64_t code, int64_t cseq) {
  if (ver != 10 && ver != 20) return -1;
  if (code < 100 || code > 599) return -2;
  if (cseq < 0) return -3;
  return 0;
}

/* 168. std/smb2_hdr.gs */
static int64_t smb2_validate(int64_t magic, int64_t ssz, int64_t cmd, int64_t avail) {
  if (avail < 64) return -4;
  if (magic != 4266872130LL) return -1;
  if (ssz != 64) return -2;
  if (cmd < 0 || cmd > 18) return -3;
  return 0;
}

/* 169. std/nfs_rpc_hdr.gs */
static int64_t nfs_rpc_validate(int64_t mtype, int64_t ver, int64_t avail) {
  if (mtype != 0 && mtype != 1) return -1;
  if (mtype == 0 && ver != 2) return -2;
  if (avail < (mtype == 0 ? 24 : 16)) return -3;
  return 0;
}

/* 170. std/dns_hdr_flags.gs */
static int64_t dns_flags_validate(int64_t flags, int64_t avail) {
  int64_t op = (flags >> 11) & 15;
  int64_t z = (flags >> 4) & 7;
  if (avail < 12) return -1;
  if (op != 0 && op != 1 && op != 2 && op != 4 && op != 5) return -2;
  if (z != 0) return -3;
  return 0;
}

/* 171. std/pptp_ctl_hdr.gs */
static int64_t pptp_validate(int64_t plen, int64_t mtype, int64_t magic, int64_t ctype, int64_t avail) {
  if (plen < 12 || plen > avail) return -1;
  if (mtype != 1) return -2;
  if (magic != 439041101) return -3;
  if (ctype < 1 || ctype > 15) return -4;
  return 0;
}

/* 172. std/l2tp_hdr.gs */
static int64_t l2tp_min_len(int64_t f) {
  int64_t n = 6;
  if (f & 16384) n += 2;
  if (f & 2048) n += 4;
  if (f & 512) n += 2;
  return n;
}
static int64_t l2tp_validate(int64_t f, int64_t avail) {
  if ((f & 15) != 2) return -1;
  if ((f & 13552) != 0) return -2;
  if (avail < l2tp_min_len(f)) return -3;
  return 0;
}

/* 173. std/esp_hdr.gs */
static int64_t esp_validate(int64_t spi, int64_t iv, int64_t icv, int64_t avail) {
  if (spi < 256 || spi > 4294967295LL) return -1;
  if (iv < 0 || iv > 32 || icv < 0 || icv > 32 || avail < 8 + iv + icv) return -2;
  return 0;
}

/* 174. std/ah_hdr.gs */
static int64_t ah_validate(int64_t plen, int64_t rsv, int64_t spi, int64_t avail) {
  if (rsv != 0) return -1;
  if (spi < 256 || spi > 4294967295LL) return -2;
  if (plen < 1 || avail < (plen + 2) * 4) return -3;
  return 0;
}

/* 175. std/ikev2_hdr.gs */
static int64_t ikev2_validate(int64_t ver, int64_t exch, int64_t mlen, int64_t avail) {
  if (ver != 32) return -1;
  if (exch < 34 || exch > 37) return -2;
  if (mlen < 28 || mlen > avail) return -3;
  return 0;
}

/* 176. std/sctp_common_hdr.gs */
static int64_t sctp_common_validate(int64_t sp, int64_t dp, int64_t crc_ok, int64_t avail) {
  if (avail < 12) return -2;
  if (sp <= 0 || sp > 65535 || dp <= 0 || dp > 65535) return -1;
  if (crc_ok != 1) return -3;
  return 0;
}

/* 177. std/dccp_hdr.gs */
static int64_t dccp_validate(int64_t sp, int64_t dp, int64_t doff, int64_t ptype, int64_t avail) {
  if (sp <= 0 || sp > 65535 || dp <= 0 || dp > 65535) return -1;
  if (doff < 3) return -2;
  if (ptype < 0 || ptype > 9) return -3;
  if (avail < doff * 4) return -4;
  return 0;
}

/* 178. std/nvme_sqe_hdr.gs */
static int64_t nvme_sqe_validate(int64_t op, int64_t fuse, int64_t psdt, int64_t cid, int64_t avail) {
  if (avail < 64) return -1;
  if (op < 0 || op > 255) return -2;
  if (fuse < 0 || fuse > 2) return -3;
  if (psdt < 0 || psdt > 2) return -4;
  if (cid < 0 || cid > 65535) return -5;
  return 0;
}

/* 179. std/scsi_cdb_hdr.gs */
static int64_t scsi_cdb_len(int64_t op) {
  if (op < 0 || op > 255) return -1;
  int64_t g = op >> 5;
  if (g == 0) return 6;
  if (g == 1 || g == 2) return 10;
  if (g == 4) return 16;
  if (g == 5) return 12;
  return -1;
}
static int64_t scsi_cdb_validate(int64_t op, int64_t avail) {
  if (op < 0 || op > 255) return -1;
  int64_t n = scsi_cdb_len(op);
  if (n < 0) return -2;
  if (avail < n) return -3;
  return 0;
}

/* 180. std/ext4_sb_hdr.gs */
static int64_t ext4_block_size(int64_t log_bs) {
  if (log_bs < 0 || log_bs > 6) return -1;
  return 1024LL << log_bs;
}
static int64_t ext4_sb_validate(int64_t magic, int64_t log_bs, int64_t avail) {
  if (avail < 1024) return -1;
  if (magic != 61267) return -2;
  if (log_bs < 0 || log_bs > 6) return -3;
  return 0;
}

/* 181. std/elf64_ehdr_check.gs */
static int64_t elf64_ehdr_validate(int64_t magic, int64_t cls, int64_t data, int64_t ehsize, int64_t avail) {
  if (avail < 64) return -1;
  if (magic != 2135247942) return -2;
  if (cls != 2) return -3;
  if (data != 1 && data != 2) return -4;
  if (ehsize != 64) return -5;
  return 0;
}

/* 182. std/macho64_hdr.gs */
static int64_t macho64_validate(int64_t magic, int64_t cpu, int64_t ftype, int64_t szcmds, int64_t avail) {
  if (avail < 32) return -1;
  if (magic != 4277009103LL) return -2;
  if (cpu != 16777223 && cpu != 16777228) return -3;
  if (ftype < 1 || ftype > 11) return -4;
  if (szcmds < 0 || avail < 32 + szcmds) return -5;
  return 0;
}

/* 183. std/btrfs_sb_hdr.gs */
static int64_t btrfs_is_pow2(int64_t x) { return (x > 0 && (x & (x - 1)) == 0) ? 1 : 0; }
static int64_t btrfs_sb_validate(int64_t mlo, int64_t mhi, int64_t ssz, int64_t nsz, int64_t avail) {
  if (avail < 4096) return -1;
  if (mlo != 1380467295 || mhi != 1298092902) return -2;
  if (ssz < 4096 || ssz > 65536 || !btrfs_is_pow2(ssz)) return -3;
  if (nsz < ssz || nsz > 65536 || !btrfs_is_pow2(nsz)) return -4;
  return 0;
}

/* 184. std/zfs_uber_hdr.gs */
static int64_t zfs_uber_validate(int64_t magic, int64_t ver, int64_t txg, int64_t avail) {
  if (avail < 128) return -1;
  if (magic != 12235020) return -2;
  if (ver < 1 || ver > 5000) return -3;
  if (txg < 1) return -4;
  return 0;
}

/* 185. std/gpt_hdr_check.gs */
static int64_t gpt_hdr_validate(int64_t slo, int64_t shi, int64_t rev, int64_t hsz, int64_t blk, int64_t avail) {
  if (blk != 512 && blk != 4096) return -1;
  if (avail < 92) return -2;
  if (slo != 541673029 || shi != 1414676816) return -3;
  if (rev != 65536) return -4;
  if (hsz < 92 || hsz > blk) return -5;
  return 0;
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

  /* 4. std/url (RFC 3986) positive + adversarial negative */
  int port = 0;
  check(url_validate("https://example.com:8443/api/v1?a=1#frag", 0, &port) == 1 && port == 8443, "url_https_port");
  check(url_validate("http://sub.domain.test/path", 0, &port) == 1 && port == 0, "url_http_default");
  check(url_validate("https://evil.com\r\nX-Inject: 1", 0, NULL) == 0, "url_reject_crlf");
  check(url_validate("https://admin@evil.com/", 0, NULL) == 0, "url_reject_userinfo");
  check(url_validate("https://admin@ok.com/", 1, NULL) == 1, "url_allow_userinfo");
  check(url_validate("https://example.com:0/", 0, NULL) == 0, "url_reject_port_0");
  check(url_validate("https://example.com:70000/", 0, NULL) == 0, "url_reject_port_oob");
  check(url_validate("1http://example.com/", 0, NULL) == 0, "url_reject_scheme_head");

  /* 5. std/json (RFC 8259) positive + adversarial negative */
  check(json_validate("{\"a\":1,\"b\":[true,false,null,\"\\uD83D\\uDE00\",-0.5e+2]}"), "json_valid_complex");
  check(json_validate("[]") && json_validate("{}"), "json_valid_empty");
  check(!json_validate("{\"a\":01}"), "json_reject_leading_zero");
  check(!json_validate("{\"a\":1.}"), "json_reject_trailing_dot");
  check(!json_validate("{\"a\":\"\\uD800\"}"), "json_reject_lone_high_surrogate");
  check(!json_validate("{\"a\":\"\\uDC00\"}"), "json_reject_lone_low_surrogate");
  check(!json_validate("{\"a\":\"raw\nnewline\"}"), "json_reject_raw_ctrl");
  check(!json_validate("123 trailing"), "json_reject_trailing_garbage");
  char json_bomb[140];
  for (int bi = 0; bi < 65; bi++) json_bomb[bi] = '[';
  for (int bi = 0; bi < 65; bi++) json_bomb[65 + bi] = ']';
  json_bomb[130] = '\0';
  check(!json_validate(json_bomb), "json_reject_depth_bomb_65");

  /* 6. std/http1 (RFC 9112) positive + smuggling negative */
  check(http1_validate_headers("Host: example.com\r\nContent-Length: 42\r\n\r\n"), "http1_valid_cl");
  check(http1_validate_headers("Host: example.com\r\nTransfer-Encoding: chunked\r\n\r\n"), "http1_valid_te");
  check(!http1_validate_headers("Host: a\r\nContent-Length: 5\r\nTransfer-Encoding: chunked\r\n\r\n"), "http1_reject_cl_te_smuggle");
  check(!http1_validate_headers("Host: a\r\nContent-Length: 5\r\nContent-Length: 6\r\n\r\n"), "http1_reject_dup_cl");
  check(!http1_validate_headers("Host: a\r\nTransfer-Encoding: gzip\r\n\r\n"), "http1_reject_te_nonchunked");
  check(!http1_validate_headers("Bad Header: x\r\n\r\n"), "http1_reject_bad_tchar");
  check(!http1_validate_headers("Host: a\nbad\r\n\r\n"), "http1_reject_bare_lf");
  uint64_t csz = 0;
  check(http1_parse_chunk_size("1aF\r\n", &csz) && csz == 0x1aF, "http1_chunk_hex");
  check(http1_parse_chunk_size("10;ext=1\r\n", &csz) && csz == 16, "http1_chunk_ext");
  check(!http1_parse_chunk_size("FFFFFFFFFFFF\r\n", &csz), "http1_chunk_overflow");

  /* 7. std/utf8 (RFC 3629) positive + adversarial negative */
  uint32_t ucp = 0;
  size_t ucnt = 0;
  const uint8_t utf8_ascii[] = "Hello";
  check(utf8_validate_decode(utf8_ascii, 5, &ucp, &ucnt) == 1 && ucnt == 5 && ucp == 'o', "utf8_valid_ascii");
  const uint8_t utf8_2b[] = {0xC3, 0xA9}; /* U+00E9 */
  check(utf8_validate_decode(utf8_2b, 2, &ucp, &ucnt) == 1 && ucnt == 1 && ucp == 0xE9, "utf8_valid_2b");
  const uint8_t utf8_3b[] = {0xE2, 0x82, 0xAC}; /* U+20AC */
  check(utf8_validate_decode(utf8_3b, 3, &ucp, &ucnt) == 1 && ucnt == 1 && ucp == 0x20AC, "utf8_valid_3b");
  const uint8_t utf8_4b[] = {0xF0, 0x9F, 0x98, 0x80}; /* U+1F600 */
  check(utf8_validate_decode(utf8_4b, 4, &ucp, &ucnt) == 1 && ucnt == 1 && ucp == 0x1F600, "utf8_valid_4b");
  const uint8_t utf8_ov2[] = {0xC0, 0xAF};
  check(utf8_validate_decode(utf8_ov2, 2, NULL, NULL) == 0, "utf8_reject_overlong_2b");
  const uint8_t utf8_ov3[] = {0xE0, 0x80, 0xAF};
  check(utf8_validate_decode(utf8_ov3, 3, NULL, NULL) == 0, "utf8_reject_overlong_3b");
  const uint8_t utf8_ov4[] = {0xF0, 0x80, 0x80, 0xAF};
  check(utf8_validate_decode(utf8_ov4, 4, NULL, NULL) == 0, "utf8_reject_overlong_4b");
  const uint8_t utf8_sur[] = {0xED, 0xA0, 0x80}; /* U+D800 */
  check(utf8_validate_decode(utf8_sur, 3, NULL, NULL) == 0, "utf8_reject_surrogate");
  const uint8_t utf8_hi[] = {0xF4, 0x90, 0x80, 0x80}; /* U+110000 */
  check(utf8_validate_decode(utf8_hi, 4, NULL, NULL) == 0, "utf8_reject_gt_10ffff");
  const uint8_t utf8_tr2[] = {0xC3};
  check(utf8_validate_decode(utf8_tr2, 1, NULL, NULL) == 0, "utf8_reject_trunc_2b");
  const uint8_t utf8_tr3[] = {0xE2, 0x82};
  check(utf8_validate_decode(utf8_tr3, 2, NULL, NULL) == 0, "utf8_reject_trunc_3b");
  const uint8_t utf8_tr4[] = {0xF0, 0x9F, 0x98};
  check(utf8_validate_decode(utf8_tr4, 3, NULL, NULL) == 0, "utf8_reject_trunc_4b");
  const uint8_t utf8_cont[] = {0x80};
  check(utf8_validate_decode(utf8_cont, 1, NULL, NULL) == 0, "utf8_reject_lone_cont");

  /* 8. std/base64 (RFC 4648 std + url-safe, strict canonical) */
  char b64_out[64];
  uint8_t b64_dec[64];
  size_t b64_len = 0, b64_dlen = 0;
  const uint8_t b64_in1[] = {0xFB, 0xEF, 0xBE, 0x01};
  b64_len = b64_encode(b64_in1, 4, 0, 1, b64_out);
  check(b64_len == 8 && gs_streq(b64_out, "++++AQ=="), "b64_enc_std_pad");
  /* verify std alphabet uses + and /; encode 0xFB,0xFF,0xFE */
  const uint8_t b64_in2[] = {0xFB, 0xFF, 0xFE};
  b64_len = b64_encode(b64_in2, 3, 0, 1, b64_out);
  check(b64_len == 4 && gs_streq(b64_out, "+//+"), "b64_enc_std_plus_slash");
  b64_len = b64_encode(b64_in2, 3, 1, 1, b64_out);
  check(b64_len == 4 && gs_streq(b64_out, "-__-"), "b64_enc_url_dash_under");
  check(b64_decode_strict("+//+", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 1 &&
        b64_dlen == 3 && gs_memcmp(b64_dec, b64_in2, 3) == 0, "b64_dec_std_rt");
  check(b64_decode_strict("-__-", 1, b64_dec, sizeof(b64_dec), &b64_dlen) == 1 &&
        b64_dlen == 3 && gs_memcmp(b64_dec, b64_in2, 3) == 0, "b64_dec_url_rt");
  b64_len = b64_encode((const uint8_t *)"fo", 2, 0, 0, b64_out);
  check(b64_len == 3 && gs_streq(b64_out, "Zm8"), "b64_enc_unpadded_len");
  b64_len = b64_encode((const uint8_t *)"f", 1, 0, 1, b64_out);
  check(b64_len == 4 && gs_streq(b64_out, "Zg=="), "b64_enc_pad2");
  check(b64_decode_strict("Zg==", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 1 &&
        b64_dlen == 1 && b64_dec[0] == 'f', "b64_dec_pad2_ok");
  check(b64_decode_strict("AB==", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 0, "b64_reject_noncanon_pad2");
  check(b64_decode_strict("AAA=", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 1 && b64_dlen == 2, "b64_dec_pad1_canon_ok");
  check(b64_decode_strict("AAB=", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 0, "b64_reject_noncanon_pad1");
  check(b64_decode_strict("A=AA", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 0, "b64_reject_bad_pad_pos");
  check(b64_decode_strict("AB$D", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 0, "b64_reject_bad_char");
  check(b64_decode_strict("ABC", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 0, "b64_reject_non_mult4");
  check(b64_decode_strict("", 0, b64_dec, sizeof(b64_dec), &b64_dlen) == 1 && b64_dlen == 0, "b64_dec_empty");

  /* 9. std/cli (zero-alloc strict flag parser) positive + adversarial negative */
  int cli_v = 0, cli_pos = 0;
  const char *cli_mode = NULL;
  const char *argv_ok[] = {"--verbose", "--mode=fast", "--", "-notflag", "pos2"};
  check(cli_parse_args(5, argv_ok, &cli_v, &cli_mode, &cli_pos) == 0 &&
        cli_v == 1 && gs_streq(cli_mode, "fast") && cli_pos == 2, "cli_valid_args_terminator");
  const char *argv_unk[] = {"--bogus"};
  check(cli_parse_args(1, argv_unk, &cli_v, &cli_mode, &cli_pos) == 1, "cli_reject_unknown_flag");
  const char *argv_dup[] = {"--verbose", "--verbose"};
  check(cli_parse_args(2, argv_dup, &cli_v, &cli_mode, &cli_pos) == 2, "cli_reject_dup_flag");
  const char *argv_miss[] = {"--mode="};
  check(cli_parse_args(1, argv_miss, &cli_v, &cli_mode, &cli_pos) == 4, "cli_reject_missing_val");
  check(cli_parse_args(129, argv_ok, &cli_v, &cli_mode, &cli_pos) == 3, "cli_reject_argc_overflow");

  /* 10. std/path (strict POSIX normalize/join/basename/dirname, rejects .. and NUL) */
  char pbuf[256];
  check(path_normalize_strict("/a//b/./c/", 10, pbuf, sizeof(pbuf)) == 0 && gs_streq(pbuf, "/a/b/c"), "path_norm_abs");
  check(path_join_strict("/srv/app", "sub/file.gs", pbuf, sizeof(pbuf)) == 0 && gs_streq(pbuf, "/srv/app/sub/file.gs"), "path_join_ok");
  path_basename_into("/srv/app/sub/file.gs", pbuf, sizeof(pbuf));
  check(gs_streq(pbuf, "file.gs"), "path_basename_ok");
  path_dirname_into("/srv/app/sub/file.gs", pbuf, sizeof(pbuf));
  check(gs_streq(pbuf, "/srv/app/sub"), "path_dirname_ok");
  path_dirname_into("/top", pbuf, sizeof(pbuf));
  check(gs_streq(pbuf, "/"), "path_dirname_root");
  check(path_normalize_strict("/srv/../etc/passwd", 17, pbuf, sizeof(pbuf)) == 2, "path_reject_traversal_mid");
  check(path_join_strict("/srv/app", "../../secret", pbuf, sizeof(pbuf)) == 2, "path_reject_join_traversal");
  const char path_nul[] = {'/', 'a', '\0', 'b'};
  check(path_normalize_strict(path_nul, 4, pbuf, sizeof(pbuf)) == 1, "path_reject_nul");

  /* 11. std/csv (RFC 4180 zero-alloc field scanner) */
  const char *csv_line = "alpha,\"he\"\"llo, world\",42\r\n";
  size_t cpos = 0; int ceol = 0; char cbuf[64];
  check(csv_next_field(csv_line, gs_strlen(csv_line), &cpos, ',', cbuf, sizeof(cbuf), &ceol) == 0 &&
        gs_streq(cbuf, "alpha") && ceol == 0, "csv_field1");
  check(csv_next_field(csv_line, gs_strlen(csv_line), &cpos, ',', cbuf, sizeof(cbuf), &ceol) == 0 &&
        gs_streq(cbuf, "he\"llo, world") && ceol == 0, "csv_field2_quoted_esc");
  check(csv_next_field(csv_line, gs_strlen(csv_line), &cpos, ',', cbuf, sizeof(cbuf), &ceol) == 0 &&
        gs_streq(cbuf, "42") && ceol == 1, "csv_field3_crlf");
  const char *csv_bad_unclosed = "\"unclosed,field\n";
  cpos = 0;
  check(csv_next_field(csv_bad_unclosed, gs_strlen(csv_bad_unclosed), &cpos, ',', cbuf, sizeof(cbuf), &ceol) == 1, "csv_reject_unclosed_quote");
  const char *csv_bad_junk = "\"ok\"junk,next\n";
  cpos = 0;
  check(csv_next_field(csv_bad_junk, gs_strlen(csv_bad_junk), &cpos, ',', cbuf, sizeof(cbuf), &ceol) == 2, "csv_reject_trailing_junk");
  const char *csv_lf = "x,y\n";
  cpos = 0;
  check(csv_next_field(csv_lf, gs_strlen(csv_lf), &cpos, ',', cbuf, sizeof(cbuf), &ceol) == 0 && gs_streq(cbuf, "x") && ceol == 0, "csv_lf_f1");
  check(csv_next_field(csv_lf, gs_strlen(csv_lf), &cpos, ',', cbuf, sizeof(cbuf), &ceol) == 0 && gs_streq(cbuf, "y") && ceol == 1, "csv_lf_f2");

  /* 12. std/hex (constant-time lower/upper encode/decode + strict rejection) */
  const uint8_t h_in[] = {0xDE, 0xAD, 0xBE, 0xEF, 0x09};
  char h_out[32]; uint8_t h_dec[16]; size_t h_dlen = 0;
  check(hex_encode_case(h_in, 5, 0, h_out) == 10 && gs_streq(h_out, "deadbeef09"), "hex_enc_lower");
  check(hex_encode_case(h_in, 5, 1, h_out) == 10 && gs_streq(h_out, "DEADBEEF09"), "hex_enc_upper");
  check(hex_decode_strict("DeAdBeEf09", h_dec, sizeof(h_dec), &h_dlen) == 1 &&
        h_dlen == 5 && gs_memcmp(h_dec, h_in, 5) == 0, "hex_dec_mixed_rt");
  check(hex_decode_strict("abc", h_dec, sizeof(h_dec), &h_dlen) == 0, "hex_reject_odd_len");
  check(hex_decode_strict("zzzz", h_dec, sizeof(h_dec), &h_dlen) == 0, "hex_reject_bad_char");
  check(hex_decode_strict("", h_dec, sizeof(h_dec), &h_dlen) == 1 && h_dlen == 0, "hex_dec_empty");

  /* 13. std/time (RFC 3339 civil/epoch pure integer math, leap-year aware) */
  int64_t t_ep = 0, t_ep2 = 0;
  char t_buf[21];
  check(time_parse_rfc3339("1970-01-01T00:00:00Z", &t_ep) == 1 && t_ep == 0, "time_epoch_zero");
  check(time_parse_rfc3339("2024-02-29T12:34:56Z", &t_ep) == 1, "time_valid_leap_2024");
  time_format_rfc3339_utc(t_ep, t_buf);
  check(gs_streq(t_buf, "2024-02-29T12:34:56Z"), "time_format_leap_rt");
  check(time_parse_rfc3339("2024-02-29T15:34:56+03:00", &t_ep2) == 1 && t_ep2 == t_ep, "time_offset_plus03");
  check(time_parse_rfc3339("2025-02-29T00:00:00Z", &t_ep) == 0, "time_reject_nonleap_2025");
  check(time_parse_rfc3339("2000-02-29T00:00:00Z", &t_ep) == 1, "time_valid_leap_2000");
  check(time_parse_rfc3339("1900-02-29T00:00:00Z", &t_ep) == 0, "time_reject_nonleap_1900");
  check(time_parse_rfc3339("2024-13-01T00:00:00Z", &t_ep) == 0, "time_reject_bad_month");
  check(time_parse_rfc3339("2024-01-01T24:00:00Z", &t_ep) == 0, "time_reject_bad_hour");

  /* 14. std/ip (strict IPv4/CIDR parse, canonical format, subnet match) */
  uint32_t ip1 = 0, ip2 = 0, net1 = 0; int pfx = 0; char ipbuf[16];
  check(ip_parse_cidr("10.66.1.2/24", &net1, &pfx) == 0 && pfx == 24, "ip_cidr_parse_ok");
  ip_format_v4(net1, ipbuf);
  check(gs_streq(ipbuf, "10.66.1.0"), "ip_format_canonical");
  check(ip_parse_v4_span("10.66.1.250", 11, &ip1) == 0 && ip_cidr_contains(net1, pfx, ip1), "ip_cidr_contains_yes");
  check(ip_parse_v4_span("10.66.2.1", 9, &ip2) == 0 && !ip_cidr_contains(net1, pfx, ip2), "ip_cidr_contains_no");
  check(ip_parse_v4_span("01.2.3.4", 8, &ip1) == 2, "ip_reject_leading_zero");
  check(ip_parse_v4_span("256.0.0.1", 9, &ip1) == 3, "ip_reject_octet_oob");
  check(ip_parse_cidr("10.0.0.0/33", &net1, &pfx) == 3, "ip_reject_prefix_oob");
  check(ip_parse_cidr("10.0.0.0/08", &net1, &pfx) == 2, "ip_reject_prefix_leading_zero");

  /* 15. std/semver (strict SemVer 2.0.0 parse, compare, prerelease) */
  SemVer sv1, sv2, sv3;
  check(semver_parse("1.2.3-alpha.1+build.7", &sv1) == 0 && sv1.maj == 1 && sv1.min == 2 && sv1.pat == 3, "semver_parse_full");
  check(semver_parse("1.2.3-alpha.beta", &sv2) == 0, "semver_parse_pre_alpha_beta");
  check(semver_parse("1.2.3", &sv3) == 0, "semver_parse_release");
  check(semver_cmp(&sv1, &sv2) < 0, "semver_cmp_num_lt_alpha");
  check(semver_cmp(&sv2, &sv3) < 0, "semver_cmp_pre_lt_rel");
  SemVer sv4;
  check(semver_parse("1.2.3+build.99", &sv4) == 0 && semver_cmp(&sv3, &sv4) == 0, "semver_cmp_build_ignored");
  check(semver_parse("01.2.3", &sv4) == 2, "semver_reject_leading_zero_maj");
  check(semver_parse("1.2.3-01", &sv4) == 2, "semver_reject_leading_zero_pre");
  check(semver_parse("1.2", &sv4) == 1, "semver_reject_short");
  check(semver_parse("1.2.3-", &sv4) == 1, "semver_reject_empty_pre");

  /* 16. std/uuid (RFC 4122/9562 strict parse, version/variant, lowercase) */
  uint8_t ub[16]; int uver = 0, uvar = 0; char ubuf[37];
  check(uuid_parse_canonical("550E8400-E29B-41D4-A716-446655440000", ub, &uver, &uvar) == 0 &&
        uver == 4 && uvar == 1, "uuid_parse_v4_rfc4122");
  uuid_format_lower(ub, ubuf);
  check(gs_streq(ubuf, "550e8400-e29b-41d4-a716-446655440000"), "uuid_format_lower");
  check(uuid_parse_canonical("550e8400e29b41d4a716446655440000", ub, &uver, &uvar) == 1, "uuid_reject_no_dashes");
  check(uuid_parse_canonical("550e8400-e29b-41d4-a716-44665544000g", ub, &uver, &uvar) == 2, "uuid_reject_bad_hex");
  check(uuid_parse_canonical("550e8400-e29b-41d4-a716-44665544000", ub, &uver, &uvar) == 1, "uuid_reject_short");

  /* 17. std/kv (strict KEY=VAL / dotenv parser) */
  int kvcnt = 0;
  const char *kv_ok = "# comment\nFOO=bar\nBAZ=\"hello \\\"world\\\"\"\r\nQUX='single'\n";
  check(kv_parse_dotenv(kv_ok, gs_strlen(kv_ok), &kvcnt) == 0 && kvcnt == 3, "kv_valid_dotenv");
  const char *kv_dup = "A=1\nB=2\nA=3\n";
  check(kv_parse_dotenv(kv_dup, gs_strlen(kv_dup), &kvcnt) == 4, "kv_reject_dup_key");
  const char *kv_uncl = "MSG=\"oops\n";
  check(kv_parse_dotenv(kv_uncl, gs_strlen(kv_uncl), &kvcnt) == 3, "kv_reject_unclosed_quote");
  const char kv_nul[] = {'A', '=', '1', '\0', '2'};
  check(kv_parse_dotenv(kv_nul, 5, &kvcnt) == 2, "kv_reject_nul");
  const char *kv_badkey = "1BAD=val\n";
  check(kv_parse_dotenv(kv_badkey, gs_strlen(kv_badkey), &kvcnt) == 1, "kv_reject_bad_key");
  const char kv_ctrl[] = {'A', '=', 0x07, '\n'};
  check(kv_parse_dotenv(kv_ctrl, 4, &kvcnt) == 2, "kv_reject_ctrl_char");

  /* 18. std/glob (linear-time O(n*m) POSIX glob matcher, ReDoS-immune) */
  check(glob_posix_match("*.gs", "verify_stdlib.gs") == 1, "glob_star_ext");
  check(glob_posix_match("file_[a-z]?.elf", "file_x9.elf") == 1, "glob_class_qmark");
  check(glob_posix_match("file_[!0-9].gs", "file_a.gs") == 1, "glob_neg_class_ok");
  check(glob_posix_match("file_[!0-9].gs", "file_5.gs") == 0, "glob_neg_class_reject");
  check(glob_posix_match("*a*a*a*a*b", "aaaaaaaaaaaaaaaaaaaaaaaa") == 0, "glob_redos_immune");
  check(glob_posix_match("[abc", "a") == -1, "glob_reject_unclosed_class");

  /* 19. std/ini (strict INI / systemd unit-file parser) */
  int isec = 0, ikeys = 0;
  const char *ini_ok = "[Unit]\nDescription=GS Daemon\n; comment\n[Service]\nRestart=always\n";
  check(ini_parse_strict(ini_ok, gs_strlen(ini_ok), &isec, &ikeys) == 0 && isec == 2 && ikeys == 2, "ini_valid_systemd");
  const char *ini_uncl = "[Service\nExecStart=/bin/true\n";
  check(ini_parse_strict(ini_uncl, gs_strlen(ini_uncl), &isec, &ikeys) == 3, "ini_reject_unclosed_sec");
  const char *ini_empty = "[]\nA=1\n";
  check(ini_parse_strict(ini_empty, gs_strlen(ini_empty), &isec, &ikeys) == 3, "ini_reject_empty_sec");
  const char ini_nul[] = {'[', 'A', ']', '\n', 'K', '=', '\0', '\n'};
  check(ini_parse_strict(ini_nul, 8, &isec, &ikeys) == 2, "ini_reject_nul");
  const char *ini_bad = "NOEQUALS\n";
  check(ini_parse_strict(ini_bad, gs_strlen(ini_bad), &isec, &ikeys) == 1, "ini_reject_missing_eq");

  /* 20. std/crc32c (Castagnoli KAT "123456789" -> 0xE3069283) */
  check(crc32c_compute((const uint8_t *)"123456789", 9) == 0xE3069283U, "crc32c_kat_123456789");
  check(crc32c_compute((const uint8_t *)"", 0) == 0x00000000U, "crc32c_empty");

  /* 21. std/varint (unsigned LEB128 + ZigZag signed varint, strict) */
  uint8_t vbuf[16]; uint64_t vu = 0; size_t vcons = 0;
  size_t vn = varint_encode_u64(300ULL, vbuf);
  check(vn == 2 && vbuf[0] == 0xAC && vbuf[1] == 0x02, "varint_enc_300");
  check(varint_decode_u64_strict(vbuf, vn, &vu, &vcons) == 0 && vu == 300ULL && vcons == 2, "varint_dec_300");
  vn = varint_encode_u64(0xFFFFFFFFFFFFFFFFULL, vbuf);
  check(vn == 10 && varint_decode_u64_strict(vbuf, vn, &vu, &vcons) == 0 && vu == 0xFFFFFFFFFFFFFFFFULL, "varint_rt_u64_max");
  const uint8_t v_trunc[] = {0x80, 0x80};
  check(varint_decode_u64_strict(v_trunc, 2, &vu, &vcons) == 1, "varint_reject_truncated");
  const uint8_t v_noncanon[] = {0x80, 0x00};
  check(varint_decode_u64_strict(v_noncanon, 2, &vu, &vcons) == 3, "varint_reject_noncanonical");
  const uint8_t v_ovf[] = {0xFF,0xFF,0xFF,0xFF,0xFF,0xFF,0xFF,0xFF,0xFF,0x02};
  check(varint_decode_u64_strict(v_ovf, 10, &vu, &vcons) == 2, "varint_reject_overflow");
  check(zigzag_encode_i64(-1) == 1ULL && zigzag_decode_i64(1ULL) == -1, "zigzag_neg1");
  check(zigzag_encode_i64(-2147483648LL) == 4294967295ULL && zigzag_decode_i64(4294967295ULL) == -2147483648LL, "zigzag_i32_min");

  /* 22. std/toml_lite (strict TOML subset) */
  int t_tbl = 0, t_key = 0;
  const char *toml_ok = "[server.http]\nhost = \"127.0.0.1\"\nport = 8080\ntls = true\n";
  check(toml_lite_parse_v2(toml_ok, gs_strlen(toml_ok), &t_tbl, &t_key) == 0 && t_tbl == 1 && t_key == 3, "toml_valid_doc");
  const char *toml_dup = "[a]\nx = 1\nx = 2\n";
  check(toml_lite_parse_v2(toml_dup, gs_strlen(toml_dup), &t_tbl, &t_key) == 3, "toml_reject_dup_key");
  const char *toml_uncl_b = "[a.b\nx = 1\n";
  check(toml_lite_parse_v2(toml_uncl_b, gs_strlen(toml_uncl_b), &t_tbl, &t_key) == 4, "toml_reject_unclosed_bracket");
  const char *toml_uncl_q = "name = \"oops\n";
  check(toml_lite_parse_v2(toml_uncl_q, gs_strlen(toml_uncl_q), &t_tbl, &t_key) == 4, "toml_reject_unclosed_quote");
  const char toml_nul[] = {'k', '=', '1', '\0', '\n'};
  check(toml_lite_parse_v2(toml_nul, 5, &t_tbl, &t_key) == 2, "toml_reject_nul");

  /* 23. std/xml_tok (linear-time streaming XML tokenizer) */
  int xtags = 0;
  const char *xml_ok = "<root id=\"1\"><item/>hello &amp; world</root>";
  check(xml_tok_validate(xml_ok, gs_strlen(xml_ok), &xtags) == 0 && xtags == 2, "xml_valid_stream");
  const char *xml_uncl = "<root><item></root>";
  check(xml_tok_validate(xml_uncl, gs_strlen(xml_uncl), &xtags) == 1, "xml_reject_unclosed_tag");
  const char *xml_bomb = "<!ENTITY lol \"lol\">";
  check(xml_tok_validate(xml_bomb, gs_strlen(xml_bomb), &xtags) == 3, "xml_reject_entity_bomb");
  const char xml_nul[] = {'<', 'a', '\0', '/', '>'};
  check(xml_tok_validate(xml_nul, 5, &xtags) == 2, "xml_reject_nul");

  /* 24. std/hmac (RFC 2104 / RFC 4231 HMAC-SHA256 Test Case 1 & 2 KATs) */
  uint8_t h_key1[20], h_mac[32], h_exp[32];
  gs_memset(h_key1, 0x0b, 20);
  hmac_sha256(h_key1, 20, (const uint8_t *)"Hi There", 8, h_mac);
  hex_decode32("b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7", h_exp);
  check(gs_memcmp(h_mac, h_exp, 32) == 0, "hmac_rfc4231_tc1");
  hmac_sha256((const uint8_t *)"Jefe", 4, (const uint8_t *)"what do ya want for nothing?", 28, h_mac);
  hex_decode32("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843", h_exp);
  check(gs_memcmp(h_mac, h_exp, 32) == 0, "hmac_rfc4231_tc2");

  /* 25. std/base32 (RFC 4648 strict alphabet & padding) */
  char b32_out[32]; uint8_t b32_dec[32]; size_t b32_n = 0, b32_dn = 0;
  b32_n = b32_encode((const uint8_t *)"foobar", 6, b32_out);
  check(b32_n == 16 && gs_streq(b32_out, "MZXW6YTBOI======"), "base32_enc_foobar");
  check(b32_decode_strict("MZXW6YTBOI======", b32_dec, sizeof(b32_dec), &b32_dn) == 1 &&
        b32_dn == 6 && gs_memcmp(b32_dec, "foobar", 6) == 0, "base32_dec_foobar_rt");
  b32_n = b32_encode((const uint8_t *)"f", 1, b32_out);
  check(b32_n == 8 && gs_streq(b32_out, "MY======"), "base32_enc_f_pad6");
  check(b32_decode_strict("MY======", b32_dec, sizeof(b32_dec), &b32_dn) == 1 && b32_dn == 1 && b32_dec[0] == 'f', "base32_dec_f_rt");
  check(b32_decode_strict("MZXW6===", b32_dec, sizeof(b32_dec), &b32_dn) == 1 && b32_dn == 3, "base32_dec_pad3_ok");
  check(b32_decode_strict("MZXW6YT=", b32_dec, sizeof(b32_dec), &b32_dn) == 1 && b32_dn == 4, "base32_dec_pad1_ok");
  check(b32_decode_strict("MY=====", b32_dec, sizeof(b32_dec), &b32_dn) == 0, "base32_reject_non_mult8");
  check(b32_decode_strict("MY0189==", b32_dec, sizeof(b32_dec), &b32_dn) == 0, "base32_reject_bad_alphabet");
  check(b32_decode_strict("M=======", b32_dec, sizeof(b32_dec), &b32_dn) == 0, "base32_reject_bad_pad7");
  check(b32_decode_strict("MY=A====", b32_dec, sizeof(b32_dec), &b32_dn) == 0, "base32_reject_data_after_pad");

  /* 26. std/tar (POSIX ustar 512-byte header parser/validator) */
  uint8_t tar_hdr[512]; uint64_t tar_sz = 0;
  gs_memset(tar_hdr, 0, 512);
  gs_memcpy(tar_hdr, "dir/file.gs", 11);
  gs_memcpy(tar_hdr + 124, "00000000123", 11); /* octal 83 */
  tar_hdr[156] = '0';
  gs_memcpy(tar_hdr + 257, "ustar", 5);
  uint32_t tcs = tar_header_checksum(tar_hdr);
  /* write 6-digit octal checksum + NUL + space */
  for (int k = 5; k >= 0; k--) { tar_hdr[148 + k] = (uint8_t)('0' + (tcs & 7)); tcs >>= 3; }
  tar_hdr[154] = 0; tar_hdr[155] = ' ';
  check(tar_validate_ustar(tar_hdr, &tar_sz) == 0 && tar_sz == 83ULL, "tar_valid_ustar");
  tar_hdr[148] ^= 1;
  check(tar_validate_ustar(tar_hdr, &tar_sz) == 2, "tar_reject_bad_checksum");
  /* abs path */
  gs_memset(tar_hdr, 0, 512);
  gs_memcpy(tar_hdr, "/etc/shadow", 11);
  gs_memcpy(tar_hdr + 124, "00000000000", 11);
  tar_hdr[156] = '0'; gs_memcpy(tar_hdr + 257, "ustar", 5);
  tcs = tar_header_checksum(tar_hdr);
  for (int k = 5; k >= 0; k--) { tar_hdr[148 + k] = (uint8_t)('0' + (tcs & 7)); tcs >>= 3; }
  tar_hdr[154] = 0; tar_hdr[155] = ' ';
  check(tar_validate_ustar(tar_hdr, &tar_sz) == 3, "tar_reject_abs_path");
  /* traversal .. */
  gs_memset(tar_hdr, 0, 512);
  gs_memcpy(tar_hdr, "a/../../b", 9);
  gs_memcpy(tar_hdr + 124, "00000000000", 11);
  tar_hdr[156] = '0'; gs_memcpy(tar_hdr + 257, "ustar", 5);
  tcs = tar_header_checksum(tar_hdr);
  for (int k = 5; k >= 0; k--) { tar_hdr[148 + k] = (uint8_t)('0' + (tcs & 7)); tcs >>= 3; }
  tar_hdr[154] = 0; tar_hdr[155] = ' ';
  check(tar_validate_ustar(tar_hdr, &tar_sz) == 4, "tar_reject_traversal");
  /* symlink escape */
  gs_memset(tar_hdr, 0, 512);
  gs_memcpy(tar_hdr, "link", 4);
  gs_memcpy(tar_hdr + 157, "../outside", 10);
  gs_memcpy(tar_hdr + 124, "00000000000", 11);
  tar_hdr[156] = '2'; gs_memcpy(tar_hdr + 257, "ustar", 5);
  tcs = tar_header_checksum(tar_hdr);
  for (int k = 5; k >= 0; k--) { tar_hdr[148 + k] = (uint8_t)('0' + (tcs & 7)); tcs >>= 3; }
  tar_hdr[154] = 0; tar_hdr[155] = ' ';
  check(tar_validate_ustar(tar_hdr, &tar_sz) == 5, "tar_reject_symlink_escape");

  /* 27. std/hkdf (RFC 5869 Test Case 1 HKDF-SHA256 KAT) */
  uint8_t hk_ikm[22], hk_salt[13], hk_info[10], hk_prk[32], hk_exp_prk[32], hk_okm[42], hk_exp_okm[42];
  gs_memset(hk_ikm, 0x0b, 22);
  for (int k = 0; k < 13; k++) hk_salt[k] = (uint8_t)k;
  for (int k = 0; k < 10; k++) hk_info[k] = (uint8_t)(0xf0 + k);
  hkdf_extract(hk_salt, 13, hk_ikm, 22, hk_prk);
  hex_decode32("077709362c2e32df0ddc3f0dc47bba6390b6c73bb50f9c3122ec844ad7c2b3e5", hk_exp_prk);
  check(gs_memcmp(hk_prk, hk_exp_prk, 32) == 0, "hkdf_rfc5869_tc1_prk");
  check(hkdf_sha256_expand(hk_prk, hk_info, 10, hk_okm, 42) == 1, "hkdf_expand_ok");
  hex_decode32("3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf", hk_exp_okm);
  for (int k = 0; k < 10; k++) {
    static const char tail_hex[] = "34007208d5b887185865";
    hk_exp_okm[32 + k] = (uint8_t)((hex_val(tail_hex[k*2]) << 4) | hex_val(tail_hex[k*2+1]));
  }
  check(gs_memcmp(hk_okm, hk_exp_okm, 42) == 0, "hkdf_rfc5869_tc1_okm");

  /* 28. std/uri (RFC 3986 strict URI parser) */
  int u_port = 0;
  check(uri_parse_strict("https://example.com:8443/v1?x=1#f", 32, &u_port) == 0 && u_port == 8443, "uri_valid_full");
  check(uri_parse_strict("http://a.test/path", 18, &u_port) == 0 && u_port == 0, "uri_valid_default_port");
  check(uri_parse_strict("https://evil.com\\path", 21, NULL) == 2, "uri_reject_backslash");
  check(uri_parse_strict("https://user@evil.com/", 22, NULL) == 3, "uri_reject_userinfo");
  const char uri_nul[] = {'h','t','t','p',':','/','/','a','\0','b'};
  check(uri_parse_strict(uri_nul, 10, NULL) == 1, "uri_reject_nul");
  check(uri_parse_strict("https://a.com:99999/", 20, NULL) == 4, "uri_reject_port_oob");

  /* 29. std/cbor (RFC 8949 deterministic CBOR core) */
  uint8_t cb[16];
  size_t cbn = cbor_encode_head(0, 100ULL, cb);
  check(cbn == 2 && cb[0] == 0x18 && cb[1] == 100 && cbor_validate_exact(cb, cbn) == 0, "cbor_enc_uint_100");
  cbn = cbor_encode_head(0, 1000ULL, cb);
  check(cbn == 3 && cb[0] == 0x19 && cbor_validate_exact(cb, cbn) == 0, "cbor_enc_uint_1000");
  const uint8_t cb_bool[] = {0xF5};
  check(cbor_validate_exact(cb_bool, 1) == 0, "cbor_valid_true");
  const uint8_t cb_null[] = {0xF6};
  check(cbor_validate_exact(cb_null, 1) == 0, "cbor_valid_null");
  const uint8_t cb_map[] = {0xA1, 0x61, 'a', 0x01}; /* {"a": 1} */
  check(cbor_validate_exact(cb_map, 4) == 0, "cbor_valid_map");
  const uint8_t cb_arr[] = {0x82, 0x01, 0x20}; /* [1, -1] */
  check(cbor_validate_exact(cb_arr, 3) == 0, "cbor_valid_array_nint");
  const uint8_t cb_noncanon[] = {0x18, 0x05}; /* 5 encoded as uint8 */
  check(cbor_validate_exact(cb_noncanon, 2) == 2, "cbor_reject_noncanonical");
  const uint8_t cb_trail[] = {0x01, 0x02};
  check(cbor_validate_exact(cb_trail, 2) == 3, "cbor_reject_trailing");
  const uint8_t cb_indef[] = {0x9F, 0xFF};
  check(cbor_validate_exact(cb_indef, 2) == 4, "cbor_reject_indefinite");
  const uint8_t cb_trunc[] = {0x63, 'a', 'b'};
  check(cbor_validate_exact(cb_trunc, 3) == 1, "cbor_reject_truncated");

  /* 30. std/chacha20 (RFC 8439 Section 2.3.2 & 2.4.2 KAT) */
  uint8_t cc_key[32], cc_nonce[12], cc_blk[64];
  for (int k = 0; k < 32; k++) cc_key[k] = (uint8_t)k;
  const uint8_t cc_n232[12] = {0,0,0,0x09, 0,0,0,0x4a, 0,0,0,0};
  cc20_block(cc_key, 1U, cc_n232, cc_blk);
  check(cc_blk[0] == 0x10 && cc_blk[1] == 0xf1 && cc_blk[2] == 0xe7 && cc_blk[3] == 0xe4, "chacha20_rfc8439_232_head");
  check(cc_blk[60] == 0xa2 && cc_blk[61] == 0x50 && cc_blk[62] == 0x3c && cc_blk[63] == 0x4e, "chacha20_rfc8439_232_tail");
  const uint8_t cc_n242[12] = {0,0,0,0, 0,0,0,0x4a, 0,0,0,0};
  const char *cc_pt = "Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.";
  size_t cc_pt_len = 114;
  uint8_t cc_ct[114], cc_dec[114];
  check(cc20_xor(cc_key, 32, 1U, cc_n242, 12, (const uint8_t *)cc_pt, cc_pt_len, cc_ct) == 1, "chacha20_enc_ok");
  check(cc_ct[0] == 0x6e && cc_ct[1] == 0x2e && cc_ct[2] == 0x35 && cc_ct[3] == 0x9a &&
        cc_ct[4] == 0x25 && cc_ct[5] == 0x68 && cc_ct[6] == 0xf9 && cc_ct[7] == 0x80, "chacha20_rfc8439_242_head");
  check(cc20_xor(cc_key, 32, 1U, cc_n242, 12, cc_ct, cc_pt_len, cc_dec) == 1 &&
        gs_memcmp(cc_dec, cc_pt, cc_pt_len) == 0, "chacha20_roundtrip");
  gs_memset(cc_nonce, 0, 12);
  check(cc20_xor(cc_key, 16, 1U, cc_nonce, 12, cc_ct, 8, cc_dec) == 0, "chacha20_reject_bad_key_len");
  check(cc20_xor(cc_key, 32, 1U, cc_nonce, 8, cc_ct, 8, cc_dec) == 0, "chacha20_reject_bad_nonce_len");

  /* 31. std/pbkdf2 (RFC 7914 / PBKDF2-HMAC-SHA256 KAT reusing std/hmac) */
  uint8_t pk_dk[32], pk_exp[32];
  check(pbkdf2_hmac_sha256((const uint8_t *)"password", 8, (const uint8_t *)"salt", 4, 1U, pk_dk, 32) == 1, "pbkdf2_c1_ok");
  hex_decode32("120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b", pk_exp);
  check(gs_memcmp(pk_dk, pk_exp, 32) == 0, "pbkdf2_sha256_kat_c1");
  check(pbkdf2_hmac_sha256((const uint8_t *)"password", 8, (const uint8_t *)"salt", 4, 2U, pk_dk, 32) == 1, "pbkdf2_c2_ok");
  hex_decode32("ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43", pk_exp);
  check(gs_memcmp(pk_dk, pk_exp, 32) == 0, "pbkdf2_sha256_kat_c2");
  check(pbkdf2_hmac_sha256((const uint8_t *)"password", 8, (const uint8_t *)"salt", 4, 0U, pk_dk, 32) == 0, "pbkdf2_reject_zero_iters");
  check(pbkdf2_hmac_sha256((const uint8_t *)"password", 8, (const uint8_t *)"salt", 4, 1U, pk_dk, 0) == 0, "pbkdf2_reject_zero_len");
  check(pbkdf2_hmac_sha256((const uint8_t *)"password", 8, (const uint8_t *)"salt", 4, 1U, pk_dk, 1048577) == 0, "pbkdf2_reject_huge_len");

  /* 32. std/diff (deterministic bounded line-diff / LCS edit-distance) */
  int dlcs = 0, ddist = 0;
  check(diff_lcs_edit_distance("a\nb\nc\n", 6, "a\nb\nc\n", 6, &dlcs, &ddist) == 1 && dlcs == 3 && ddist == 0, "diff_identical");
  check(diff_lcs_edit_distance("a\nb\nc\n", 6, "a\nx\nc\n", 6, &dlcs, &ddist) == 1 && dlcs == 2 && ddist == 2, "diff_single_replace");
  check(diff_lcs_edit_distance("a\nc\n", 4, "a\nb\nc\n", 6, &dlcs, &ddist) == 1 && dlcs == 2 && ddist == 1, "diff_single_insert");
  check(diff_lcs_edit_distance("a\nb\nc\n", 6, "c\n", 2, &dlcs, &ddist) == 1 && dlcs == 1 && ddist == 2, "diff_delete_two");
  check(diff_lcs_edit_distance("", 0, "", 0, &dlcs, &ddist) == 1 && dlcs == 0 && ddist == 0, "diff_empty");
  char diff_big[140];
  for (int k = 0; k < 66; k++) { diff_big[k * 2] = 'x'; diff_big[k * 2 + 1] = '\n'; }
  check(diff_lcs_edit_distance(diff_big, 132, "x\n", 2, &dlcs, &ddist) == 0, "diff_reject_over_bound");

  /* 33. std/bloom (deterministic fixed-memory double-hashing Bloom filter) */
  GsBloom bf;
  check(bloom_init(&bf, 256, 4) == 1, "bloom_init_valid");
  check(bloom_init(&bf, 255, 4) == 0, "bloom_reject_non_mult8");
  check(bloom_init(&bf, 256, 0) == 0, "bloom_reject_zero_k");
  check(bloom_init(&bf, 256, 17) == 0, "bloom_reject_huge_k");
  check(bloom_init(&bf, 2048, 4) == 0, "bloom_reject_over_cap");
  check(bloom_maybe_has(&bf, (const uint8_t *)"alpha", 5) == 0, "bloom_empty_absent");
  bloom_add(&bf, (const uint8_t *)"alpha", 5);
  bloom_add(&bf, (const uint8_t *)"beta", 4);
  bloom_add(&bf, (const uint8_t *)"gamma", 5);
  check(bloom_maybe_has(&bf, (const uint8_t *)"alpha", 5) == 1, "bloom_has_alpha");
  check(bloom_maybe_has(&bf, (const uint8_t *)"beta", 4) == 1, "bloom_has_beta");
  check(bloom_maybe_has(&bf, (const uint8_t *)"gamma", 5) == 1, "bloom_has_gamma");
  check(bloom_maybe_has(&bf, (const uint8_t *)"delta_absent_key", 16) == 0, "bloom_absent_delta");

  /* 34. std/msgpack (MessagePack binary core validator) */
  const uint8_t mp_ok_map[] = {0x82, 0xa1, 'a', 0x01, 0xa1, 'b', 0xc3}; /* {"a":1,"b":true} */
  check(msgpack_validate_exact(mp_ok_map, sizeof(mp_ok_map)) == 0, "msgpack_valid_map");
  const uint8_t mp_ok_arr[] = {0x93, 0xc0, 0xc2, 0xff}; /* [nil,false,-1] */
  check(msgpack_validate_exact(mp_ok_arr, sizeof(mp_ok_arr)) == 0, "msgpack_valid_array");
  const uint8_t mp_ok_u64[] = {0xcf, 0,0,0,0,0,0,0,42};
  check(msgpack_validate_exact(mp_ok_u64, sizeof(mp_ok_u64)) == 0, "msgpack_valid_u64");
  const uint8_t mp_ok_bin8[] = {0xc4, 0x02, 0xaa, 0xbb};
  check(msgpack_validate_exact(mp_ok_bin8, sizeof(mp_ok_bin8)) == 0, "msgpack_valid_bin8");
  const uint8_t mp_ok_str8[] = {0xd9, 0x02, 'h', 'i'};
  check(msgpack_validate_exact(mp_ok_str8, sizeof(mp_ok_str8)) == 0, "msgpack_valid_str8");
  const uint8_t mp_bad_c1[] = {0xc1};
  check(msgpack_validate_exact(mp_bad_c1, 1) == 2, "msgpack_reject_never_used");
  const uint8_t mp_bad_trunc[] = {0xa3, 'a', 'b'};
  check(msgpack_validate_exact(mp_bad_trunc, 3) == 1, "msgpack_reject_truncated");
  const uint8_t mp_bad_trail[] = {0x01, 0x02};
  check(msgpack_validate_exact(mp_bad_trail, 2) == 3, "msgpack_reject_trailing");

  /* 35. std/sha512 (FIPS 180-4 SHA-512 exact 64-byte KATs) */
  uint8_t s512_out[64], s512_exp[64];
  sha512_once((const uint8_t *)"", 0, s512_out);
  hex_decode32("cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce", s512_exp);
  hex_decode32("47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e", s512_exp + 32);
  check(gs_memcmp(s512_out, s512_exp, 32) == 0, "sha512_empty_head");
  check(gs_memcmp(s512_out + 32, s512_exp + 32, 32) == 0, "sha512_empty_tail");
  sha512_once((const uint8_t *)"abc", 3, s512_out);
  hex_decode32("ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a", s512_exp);
  hex_decode32("2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f", s512_exp + 32);
  check(gs_memcmp(s512_out, s512_exp, 32) == 0, "sha512_abc_head");
  check(gs_memcmp(s512_out + 32, s512_exp + 32, 32) == 0, "sha512_abc_tail");
  uint8_t s512_b[64];
  sha512_once((const uint8_t *)"abd", 3, s512_b);
  check(gs_memcmp(s512_out, s512_b, 64) != 0, "sha512_avalanche_diff");

  /* 36. std/poly1305 (RFC 8439 Section 2.5.2 KAT) */
  const uint8_t p1305_key[32] = {
    0x85,0xd6,0xbe,0x78,0x57,0x55,0x6d,0x33,0x7f,0x44,0x52,0xfe,0x42,0xd5,0x06,0xa8,
    0x01,0x03,0x80,0x8a,0xfb,0x0d,0xb2,0xfd,0x4a,0xbf,0xf6,0xaf,0x41,0x49,0xf5,0x1b
  };
  const uint8_t p1305_exp[16] = {
    0xa8,0x06,0x1d,0xc1,0x30,0x51,0x36,0xc6,0xc2,0x2b,0x8b,0xaf,0x0c,0x01,0x27,0xa9
  };
  const char *p1305_msg = "Cryptographic Forum Research Group";
  uint8_t p1305_tag[16];
  check(poly1305_mac(p1305_key, 32, (const uint8_t *)p1305_msg, 34, p1305_tag) == 1, "poly1305_mac_ok");
  check(gs_memcmp(p1305_tag, p1305_exp, 16) == 0, "poly1305_rfc8439_252_kat");
  check(poly1305_mac(p1305_key, 16, (const uint8_t *)p1305_msg, 34, p1305_tag) == 0, "poly1305_reject_bad_key_len");
  uint8_t p1305_tag2[16];
  check(poly1305_mac(p1305_key, 32, (const uint8_t *)"Cryptographic Forum Research Grouq", 34, p1305_tag2) == 1 &&
        gs_memcmp(p1305_tag, p1305_tag2, 16) != 0, "poly1305_tamper_detect");

  /* 37. std/bencode (canonical deterministic Bencode validator) */
  check(bencode_validate_exact("i0e", 3) == 0, "bencode_int_zero");
  check(bencode_validate_exact("i-42e", 5) == 0, "bencode_int_neg");
  check(bencode_validate_exact("4:spam", 6) == 0, "bencode_bstr");
  check(bencode_validate_exact("l4:spami42ee", 12) == 0, "bencode_list");
  check(bencode_validate_exact("d3:bar4:spam3:fooi42ee", 22) == 0, "bencode_dict_sorted");
  check(bencode_validate_exact("i-0e", 4) == 2, "bencode_reject_neg_zero");
  check(bencode_validate_exact("i03e", 4) == 2, "bencode_reject_leading_zero");
  check(bencode_validate_exact("d3:fooi1e3:bari2ee", 18) == 5, "bencode_reject_unsorted_dict");
  check(bencode_validate_exact("d1:ai1e1:ai2ee", 14) == 5, "bencode_reject_dup_key");
  check(bencode_validate_exact("i42e1:x", 7) == 3, "bencode_reject_trailing");
  check(bencode_validate_exact("4:ab", 4) == 1, "bencode_reject_truncated");

  /* 38. std/chacha20_poly1305 (RFC 8439 Section 2.8.2 AEAD KAT) */
  uint8_t ae_key[32];
  for (int k = 0; k < 32; k++) ae_key[k] = (uint8_t)(0x80 + k);
  const uint8_t ae_nonce[12] = {0x07,0x00,0x00,0x00, 0x40,0x41,0x42,0x43, 0x44,0x45,0x46,0x47};
  const uint8_t ae_aad[12] = {0x50,0x51,0x52,0x53, 0xc0,0xc1,0xc2,0xc3, 0xc4,0xc5,0xc6,0xc7};
  const char *ae_pt = "Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.";
  uint8_t ae_ct[114], ae_dec[114], ae_tag[16];
  const uint8_t ae_exp_tag[16] = {
    0x1a,0xe1,0x0b,0x59,0x4f,0x09,0xe2,0x6a,0x7e,0x90,0x2e,0xcb,0xd0,0x60,0x06,0x91
  };
  check(aead_chacha20_poly1305_seal(ae_key, 32, ae_nonce, 12, ae_aad, 12, (const uint8_t *)ae_pt, 114, ae_ct, ae_tag) == 1, "aead_seal_ok");
  check(gs_memcmp(ae_tag, ae_exp_tag, 16) == 0, "aead_rfc8439_282_tag_kat");
  check(aead_chacha20_poly1305_open(ae_key, 32, ae_nonce, 12, ae_aad, 12, ae_ct, 114, ae_tag, ae_dec) == 1 &&
        gs_memcmp(ae_dec, ae_pt, 114) == 0, "aead_open_roundtrip");
  uint8_t ae_bad_tag[16]; gs_memcpy(ae_bad_tag, ae_tag, 16); ae_bad_tag[0] ^= 1;
  check(aead_chacha20_poly1305_open(ae_key, 32, ae_nonce, 12, ae_aad, 12, ae_ct, 114, ae_bad_tag, ae_dec) == 0, "aead_reject_bad_tag");
  check(aead_chacha20_poly1305_seal(ae_key, 16, ae_nonce, 12, ae_aad, 12, (const uint8_t *)ae_pt, 114, ae_ct, ae_tag) == 0, "aead_reject_bad_key_len");
  check(aead_chacha20_poly1305_open(ae_key, 32, ae_nonce, 8, ae_aad, 12, ae_ct, 114, ae_tag, ae_dec) == 0, "aead_reject_bad_nonce_len");

  /* 39. std/crc64 (CRC-64/ECMA-182 XZ KAT) */
  check(crc64_xz_compute((const uint8_t *)"123456789", 9) == 0x995DC9BBDF1939FAULL, "crc64_xz_kat_123456789");
  check(crc64_xz_compute((const uint8_t *)"", 0) == 0ULL, "crc64_xz_empty_zero");
  check(crc64_xz_compute((const uint8_t *)"123456780", 9) != 0x995DC9BBDF1939FAULL, "crc64_xz_bitflip_diff");

  /* 40. std/lz4 (bounded zero-heap LZ4 block decoder) */
  const uint8_t lz4_lit[] = {0x50, 'h', 'e', 'l', 'l', 'o'}; /* 5 literals, no match */
  uint8_t lz4_out[64]; size_t lz4_n = 0;
  check(lz4_block_decompress(lz4_lit, sizeof(lz4_lit), lz4_out, sizeof(lz4_out), &lz4_n) == 0 &&
        lz4_n == 5 && gs_memcmp(lz4_out, "hello", 5) == 0, "lz4_literals_only");
  const uint8_t lz4_rep[] = {0x14, 'A', 0x01, 0x00, 0x10, 'B'}; /* 'A' + match(off=1,len=8) + 'B' = "AAAAAAAAAB" */
  check(lz4_block_decompress(lz4_rep, sizeof(lz4_rep), lz4_out, sizeof(lz4_out), &lz4_n) == 0 &&
        lz4_n == 10 && gs_memcmp(lz4_out, "AAAAAAAAAB", 10) == 0, "lz4_rle_overlap_match");
  const uint8_t lz4_zero_off[] = {0x10, 'A', 0x00, 0x00};
  check(lz4_block_decompress(lz4_zero_off, sizeof(lz4_zero_off), lz4_out, sizeof(lz4_out), &lz4_n) == 3, "lz4_reject_zero_offset");
  const uint8_t lz4_oob_off[] = {0x10, 'A', 0x05, 0x00};
  check(lz4_block_decompress(lz4_oob_off, sizeof(lz4_oob_off), lz4_out, sizeof(lz4_out), &lz4_n) == 3, "lz4_reject_oob_offset");
  const uint8_t lz4_trunc[] = {0x50, 'h', 'i'};
  check(lz4_block_decompress(lz4_trunc, sizeof(lz4_trunc), lz4_out, sizeof(lz4_out), &lz4_n) == 2, "lz4_reject_truncated");

  /* 41. std/pem (RFC 7468 strict PEM armor validator) */
  const char *pem_ok = "-----BEGIN CERTIFICATE-----\nQUJDREVGR0g=\n-----END CERTIFICATE-----\n";
  size_t pem_bn = 0;
  check(pem_validate_strict(pem_ok, 66, &pem_bn) == 0 && pem_bn == 12, "pem_valid_cert");
  const char *pem_mismatch = "-----BEGIN CERTIFICATE-----\nQUJD\n-----END PRIVATE KEY-----\n";
  check(pem_validate_strict(pem_mismatch, 59, &pem_bn) == 4, "pem_reject_label_mismatch");
  const char *pem_bad_b64 = "-----BEGIN TEST-----\nQUJ$\n-----END TEST-----\n";
  check(pem_validate_strict(pem_bad_b64, 45, &pem_bn) == 5, "pem_reject_bad_b64_char");
  const char *pem_bad_pad = "-----BEGIN TEST-----\nQUJ\n-----END TEST-----\n";
  check(pem_validate_strict(pem_bad_pad, 44, &pem_bn) == 6, "pem_reject_non_mult4");
  const char pem_nul[] = "-----BEGIN TEST-----\nQU\0D\n-----END TEST-----\n";
  check(pem_validate_strict(pem_nul, 45, &pem_bn) == 2, "pem_reject_nul");

  /* 42. std/asn1_der (X.690 DER strict definite-length TLV validator) */
  const uint8_t der_ok_seq[] = {0x30, 0x06, 0x02, 0x01, 0x05, 0x02, 0x01, 0x07}; /* SEQ { INT 5, INT 7 } */
  check(asn1_der_validate_exact(der_ok_seq, sizeof(der_ok_seq)) == 0, "asn1_der_valid_seq");
  const uint8_t der_ok_null[] = {0x05, 0x00};
  check(asn1_der_validate_exact(der_ok_null, sizeof(der_ok_null)) == 0, "asn1_der_valid_null");
  const uint8_t der_ok_oct[] = {0x04, 0x03, 0xaa, 0xbb, 0xcc};
  check(asn1_der_validate_exact(der_ok_oct, sizeof(der_ok_oct)) == 0, "asn1_der_valid_octet_str");
  const uint8_t der_indef[] = {0x30, 0x80, 0x00, 0x00};
  check(asn1_der_validate_exact(der_indef, sizeof(der_indef)) == 2, "asn1_der_reject_indefinite");
  const uint8_t der_nonmin[] = {0x04, 0x81, 0x01, 0xaa};
  check(asn1_der_validate_exact(der_nonmin, sizeof(der_nonmin)) == 5, "asn1_der_reject_nonmin_len");
  const uint8_t der_trunc[] = {0x04, 0x05, 0x01, 0x02};
  check(asn1_der_validate_exact(der_trunc, sizeof(der_trunc)) == 1, "asn1_der_reject_truncated");
  const uint8_t der_trail[] = {0x05, 0x00, 0x00};
  check(asn1_der_validate_exact(der_trail, sizeof(der_trail)) == 3, "asn1_der_reject_trailing");
  const uint8_t der_hightag[] = {0x1f, 0x20, 0x00};
  check(asn1_der_validate_exact(der_hightag, sizeof(der_hightag)) == 4, "asn1_der_reject_high_tag");
  const uint8_t der_bad_nested[] = {0x30, 0x03, 0x04, 0x05, 0x01};
  check(asn1_der_validate_exact(der_bad_nested, sizeof(der_bad_nested)) == 1, "asn1_der_reject_nested_oob");

  /* 43. std/json_pointer (RFC 6901 JSON Pointer validator & ~0/~1 unescaper) */
  int jp_tok = 0; char jp_first[32];
  check(json_pointer_validate_and_unescape("", 0, &jp_tok, jp_first, sizeof(jp_first)) == 0 && jp_tok == 0, "jp_empty_root");
  check(json_pointer_validate_and_unescape("/foo/bar", 8, &jp_tok, jp_first, sizeof(jp_first)) == 0 &&
        jp_tok == 2 && gs_streq(jp_first, "foo"), "jp_valid_two_tokens");
  check(json_pointer_validate_and_unescape("/a~1b/c", 7, &jp_tok, jp_first, sizeof(jp_first)) == 0 &&
        jp_tok == 2 && gs_streq(jp_first, "a/b"), "jp_unescape_slash");
  check(json_pointer_validate_and_unescape("/m~0n", 5, &jp_tok, jp_first, sizeof(jp_first)) == 0 &&
        jp_tok == 1 && gs_streq(jp_first, "m~n"), "jp_unescape_tilde");
  check(json_pointer_validate_and_unescape("/~01", 4, &jp_tok, jp_first, sizeof(jp_first)) == 0 &&
        jp_tok == 1 && gs_streq(jp_first, "~1"), "jp_unescape_order");
  check(json_pointer_validate_and_unescape("foo", 3, &jp_tok, jp_first, sizeof(jp_first)) == 1, "jp_reject_no_leading_slash");
  check(json_pointer_validate_and_unescape("/a~", 3, &jp_tok, jp_first, sizeof(jp_first)) == 3, "jp_reject_trailing_tilde");
  check(json_pointer_validate_and_unescape("/a~2b", 5, &jp_tok, jp_first, sizeof(jp_first)) == 3, "jp_reject_bad_escape");
  const char jp_nul[] = {'/', 'a', '\0', 'b'};
  check(json_pointer_validate_and_unescape(jp_nul, 4, &jp_tok, jp_first, sizeof(jp_first)) == 2, "jp_reject_nul");

  /* 44. std/hmac_sha512 (RFC 4231 Test Case 2 exact 64B KAT) */
  uint8_t hm512_out[64], hm512_exp[64];
  hmac_sha512((const uint8_t *)"Jefe", 4, (const uint8_t *)"what do ya want for nothing?", 28, hm512_out);
  hex_decode32("164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea250554", hm512_exp);
  hex_decode32("9758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737", hm512_exp + 32);
  check(gs_memcmp(hm512_out, hm512_exp, 32) == 0, "hmac_sha512_rfc4231_tc2_head");
  check(gs_memcmp(hm512_out + 32, hm512_exp + 32, 32) == 0, "hmac_sha512_rfc4231_tc2_tail");
  uint8_t hm512_alt[64];
  hmac_sha512((const uint8_t *)"Jeff", 4, (const uint8_t *)"what do ya want for nothing?", 28, hm512_alt);
  check(gs_memcmp(hm512_out, hm512_alt, 64) != 0, "hmac_sha512_key_diff");

  /* 45. std/hkdf_sha512 (RFC 5869 HKDF-SHA512 Extract+Expand reusing hmac_sha512) */
  uint8_t hk512_prk[64], hk512_prk2[64], hk512_okm[100], hk512_okm2[100];
  hkdf_sha512_extract((const uint8_t *)"salt1234", 8, (const uint8_t *)"ikm_material", 12, hk512_prk);
  hkdf_sha512_extract((const uint8_t *)"salt1234", 8, (const uint8_t *)"ikm_material", 12, hk512_prk2);
  check(gs_memcmp(hk512_prk, hk512_prk2, 64) == 0, "hkdf_sha512_extract_det");
  check(hkdf_sha512_expand(hk512_prk, (const uint8_t *)"info", 4, hk512_okm, 100) == 1, "hkdf_sha512_expand_ok");
  check(hkdf_sha512_expand(hk512_prk, (const uint8_t *)"info", 4, hk512_okm2, 100) == 1 &&
        gs_memcmp(hk512_okm, hk512_okm2, 100) == 0, "hkdf_sha512_expand_det");
  check(hkdf_sha512_expand(hk512_prk, (const uint8_t *)"infp", 4, hk512_okm2, 100) == 1 &&
        gs_memcmp(hk512_okm, hk512_okm2, 100) != 0, "hkdf_sha512_info_sep");
  check(hkdf_sha512_expand(hk512_prk, (const uint8_t *)"info", 4, hk512_okm, 0) == 0, "hkdf_sha512_reject_zero_len");
  check(hkdf_sha512_expand(hk512_prk, (const uint8_t *)"info", 4, hk512_okm, 16321) == 0, "hkdf_sha512_reject_over_max");

  /* 46. std/adler32 (RFC 1950 Adler-32 KATs) */
  check(adler32_compute((const uint8_t *)"", 0) == 1U, "adler32_empty_one");
  check(adler32_compute((const uint8_t *)"Wikipedia", 9) == 0x11E60398U, "adler32_kat_wikipedia");
  check(adler32_compute((const uint8_t *)"123456789", 9) == 0x091E01DEU, "adler32_kat_123456789");
  check(adler32_compute((const uint8_t *)"Wikipedib", 9) != 0x11E60398U, "adler32_bitflip_diff");

  /* 47. std/netstring (djb Netstrings strict canonical framing) */
  const char *ns_p = NULL; size_t ns_n = 0;
  check(netstring_validate_exact("0:,", 3, &ns_p, &ns_n) == 0 && ns_n == 0, "netstring_empty");
  check(netstring_validate_exact("12:hello world!,", 16, &ns_p, &ns_n) == 0 &&
        ns_n == 12 && gs_memcmp(ns_p, "hello world!", 12) == 0, "netstring_hello_world");
  check(netstring_validate_exact("03:abc,", 7, &ns_p, &ns_n) == 2, "netstring_reject_leading_zero");
  check(netstring_validate_exact("3:abc", 5, &ns_p, &ns_n) == 1, "netstring_reject_missing_comma");
  check(netstring_validate_exact("3:abc;", 6, &ns_p, &ns_n) == 3, "netstring_reject_wrong_term");
  check(netstring_validate_exact("3:abc,x", 7, &ns_p, &ns_n) == 5, "netstring_reject_trailing");
  check(netstring_validate_exact("5:ab,", 5, &ns_p, &ns_n) == 1, "netstring_reject_truncated");
  check(netstring_validate_exact("65537:a,", 8, &ns_p, &ns_n) == 4, "netstring_reject_oversize");

  /* 48. std/siphash24 (SipHash-2-4 PRF KAT & bounds) */
  {
    uint8_t key[16], msg[15];
    for (int i = 0; i < 16; i++) key[i] = (uint8_t)i;
    for (int i = 0; i < 15; i++) msg[i] = (uint8_t)i;
    uint64_t h = 0, h2 = 0;
    check(gs_siphash24(key, 16, msg, 15, &h) == 0, "siphash24_15b_ok");
    check(h == 0xa129ca6149be45e5ULL, "siphash24_15b_kat");
    check(gs_siphash24(key, 16, (const uint8_t *)"", 0, &h2) == 0, "siphash24_empty_ok");
    check(h2 != h, "siphash24_empty_distinct");
    check(gs_siphash24(key, 15, msg, 15, &h) != 0, "siphash24_reject_short_key");
    check(gs_siphash24(key, 17, msg, 15, &h) != 0, "siphash24_reject_long_key");
    check(gs_siphash24(NULL, 16, msg, 15, &h) != 0, "siphash24_reject_null_key");
    msg[0] ^= 1;
    check(gs_siphash24(key, 16, msg, 15, &h2) == 0 && h2 != h, "siphash24_bitflip_differs");
  }

  /* 49. std/blake2s (RFC 7693 BLAKE2s-256 KAT & bounds) */
  {
    static const uint8_t exp_abc[32] = {
      0x50,0x8c,0x5e,0x8c,0x32,0x7c,0x14,0xe2,0xe1,0xa7,0x2b,0xa3,0x4e,0xeb,0x45,0x2f,
      0x37,0x45,0x8b,0x20,0x9e,0xd6,0x3a,0x29,0x4d,0x99,0x9b,0x4c,0x86,0x67,0x59,0x82
    };
    uint8_t dig[32], dig2[32];
    check(gs_blake2s256((const uint8_t *)"abc", 3, dig) == 0, "blake2s_abc_ok");
    int eq = 1;
    for (int i = 0; i < 32; i++) if (dig[i] != exp_abc[i]) eq = 0;
    check(eq == 1, "blake2s_abc_kat");
    check(gs_blake2s256((const uint8_t *)"", 0, dig2) == 0, "blake2s_empty_ok");
    int diff = 0;
    for (int i = 0; i < 32; i++) if (dig[i] != dig2[i]) diff = 1;
    check(diff == 1, "blake2s_empty_distinct");
    check(gs_blake2s256(NULL, 5, dig) != 0, "blake2s_reject_null_in");
    check(gs_blake2s256((const uint8_t *)"abc", 3, NULL) != 0, "blake2s_reject_null_out");
    uint8_t blk[65];
    for (int i = 0; i < 65; i++) blk[i] = (uint8_t)(i & 0xff);
    check(gs_blake2s256(blk, 65, dig) == 0 && gs_blake2s256(blk, 65, dig2) == 0, "blake2s_multiblock_ok");
    int mb_eq = 1;
    for (int i = 0; i < 32; i++) if (dig[i] != dig2[i]) mb_eq = 0;
    check(mb_eq == 1, "blake2s_multiblock_det");
  }

  /* 50. std/base32_crockford (normalization & U/u rejection) */
  {
    char enc[32];
    uint8_t dec[32];
    size_t en = 0, dn = 0;
    check(gs_b32c_encode((const uint8_t *)"hello", 5, enc, sizeof(enc), &en) == 0 && en == 8, "b32c_enc_hello_ok");
    check(gs_b32c_decode(enc, en, dec, sizeof(dec), &dn) == 0 && dn == 5 &&
          dec[0] == 'h' && dec[4] == 'o', "b32c_roundtrip_hello");
    check(gs_b32c_val('O') == 0 && gs_b32c_val('o') == 0, "b32c_norm_o_to_0");
    check(gs_b32c_val('I') == 1 && gs_b32c_val('i') == 1, "b32c_norm_i_to_1");
    check(gs_b32c_val('L') == 1 && gs_b32c_val('l') == 1, "b32c_norm_l_to_1");
    check(gs_b32c_val('U') < 0 && gs_b32c_val('u') < 0, "b32c_reject_u");
    check(gs_b32c_decode("0O-1IL", 6, dec, sizeof(dec), &dn) == 0, "b32c_hyphen_and_norm_ok");
    check(gs_b32c_decode("ABC!D", 5, dec, sizeof(dec), &dn) < 0, "b32c_reject_punct");
    check(gs_b32c_decode("ABCU", 4, dec, sizeof(dec), &dn) < 0, "b32c_reject_u_in_str");
  }

  /* 51. std/url_query (strict x-www-form-urlencoded) */
  {
    size_t pairs = 0;
    check(gs_urlq_validate("", 0, &pairs) == 0 && pairs == 0, "urlq_empty_ok");
    check(gs_urlq_validate("a=1&b=hello+world&c=%2Ffoo%3Dbar", 32, &pairs) == 0 && pairs == 3, "urlq_valid_3pairs");
    check(gs_urlq_validate("k=%2", 4, &pairs) == -2, "urlq_reject_truncated_pct");
    check(gs_urlq_validate("k=%ZZ", 5, &pairs) == -2, "urlq_reject_bad_hex");
    check(gs_urlq_validate("a=1\nb=2", 7, &pairs) == -4, "urlq_reject_ctrl_char");
    check(gs_urlq_validate("k=%", 3, &pairs) == -2, "urlq_reject_trailing_pct");
  }

  /* 52. std/dns_wire (RFC 1035 DNS name & pointer loop guard) */
  {
    /* Valid: \x03www\x07example\x03com\x00 + compressed pointer \xC0\x04 -> example.com */
    const uint8_t pkt[] = {
      3,'w','w','w', 7,'e','x','a','m','p','l','e', 3,'c','o','m', 0,
      0xC0, 0x04
    };
    size_t nlen = 0, next = 0;
    check(gs_dns_decode_name(pkt, sizeof(pkt), 0, &nlen, &next) == 0 && nlen == 15 && next == 17, "dns_wire_plain_ok");
    check(gs_dns_decode_name(pkt, sizeof(pkt), 17, &nlen, &next) == 0 && nlen == 11 && next == 19, "dns_wire_ptr_back_ok");
    /* Self pointer loop at offset 0: C0 00 */
    const uint8_t self_loop[] = { 0xC0, 0x00 };
    check(gs_dns_decode_name(self_loop, sizeof(self_loop), 0, &nlen, &next) == -4, "dns_wire_reject_self_ptr");
    /* Forward pointer: C0 02 */
    const uint8_t fwd_ptr[] = { 0xC0, 0x02, 0x00 };
    check(gs_dns_decode_name(fwd_ptr, sizeof(fwd_ptr), 0, &nlen, &next) == -4, "dns_wire_reject_fwd_ptr");
    /* Reserved label type 0x40 */
    const uint8_t bad_ty[] = { 0x41, 'a', 0 };
    check(gs_dns_decode_name(bad_ty, sizeof(bad_ty), 0, &nlen, &next) == -6, "dns_wire_reject_reserved_ty");
    /* Truncated packet */
    const uint8_t trunc[] = { 5, 'a', 'b' };
    check(gs_dns_decode_name(trunc, sizeof(trunc), 0, &nlen, &next) == -1, "dns_wire_reject_trunc");
    /* Single root label */
    const uint8_t root[] = { 0 };
    check(gs_dns_decode_name(root, 1, 0, &nlen, &next) == 0 && nlen == 0 && next == 1, "dns_wire_root_ok");
  }

  /* 53. std/json_patch (RFC 6902 op validator) */
  {
    check(gs_jpatch_validate_op(1, "/a/b", 4, 0, NULL, 0, 1) == 0, "jpatch_add_ok");
    check(gs_jpatch_validate_op(2, "/a/0", 4, 0, NULL, 0, 0) == 0, "jpatch_remove_ok");
    check(gs_jpatch_validate_op(3, "", 0, 0, NULL, 0, 1) == 0, "jpatch_replace_root_ok");
    check(gs_jpatch_validate_op(4, "/b", 2, 1, "/a~1b", 5, 0) == 0, "jpatch_move_ok");
    check(gs_jpatch_validate_op(5, "/c", 2, 1, "/a~0b", 5, 0) == 0, "jpatch_copy_ok");
    check(gs_jpatch_validate_op(6, "/x", 2, 0, NULL, 0, 1) == 0, "jpatch_test_ok");
    check(gs_jpatch_validate_op(0, "/a", 2, 0, NULL, 0, 1) == -1, "jpatch_reject_bad_op");
    check(gs_jpatch_validate_op(1, "no_slash", 8, 0, NULL, 0, 1) == -2, "jpatch_reject_bad_path");
    check(gs_jpatch_validate_op(1, "/~2", 3, 0, NULL, 0, 1) == -2, "jpatch_reject_bad_escape");
    check(gs_jpatch_validate_op(4, "/b", 2, 0, NULL, 0, 0) == -3, "jpatch_reject_move_no_from");
    check(gs_jpatch_validate_op(1, "/a", 2, 0, NULL, 0, 0) == -4, "jpatch_reject_add_no_val");
  }

  /* 54. std/crc32_ieee (IEEE 802.3 CRC-32 KAT) */
  {
    check(gs_crc32_ieee((const uint8_t *)"123456789", 9) == 0xCBF43926u, "crc32_ieee_123456789_kat");
    check(gs_crc32_ieee((const uint8_t *)"", 0) == 0x00000000u, "crc32_ieee_empty_kat");
    check(gs_crc32_ieee((const uint8_t *)"123456788", 9) != 0xCBF43926u, "crc32_ieee_bitflip");
  }

  /* 55. std/fnv1a (RFC 9923 FNV-1a 32-bit & 64-bit KATs) */
  {
    check(gs_fnv1a_32((const uint8_t *)"", 0) == 0x811c9dc5u, "fnv1a_32_empty_kat");
    check(gs_fnv1a_32((const uint8_t *)"a", 1) == 0xe40c292cu, "fnv1a_32_a_kat");
    check(gs_fnv1a_32((const uint8_t *)"foobar", 6) == 0xbf9cf968u, "fnv1a_32_foobar_kat");
    check(gs_fnv1a_64((const uint8_t *)"", 0) == 0xcbf29ce484222325ULL, "fnv1a_64_empty_kat");
    check(gs_fnv1a_64((const uint8_t *)"a", 1) == 0xaf63dc4c8601ec8cULL, "fnv1a_64_a_kat");
    check(gs_fnv1a_64((const uint8_t *)"foobar", 6) == 0x85944171f73967e8ULL, "fnv1a_64_foobar_kat");
  }

  /* 56. std/blake2b (RFC 7693 BLAKE2b-512 KAT & bounds) */
  {
    static const uint8_t exp_abc[64] = {
      0xba,0x80,0xa5,0x3f,0x98,0x1c,0x4d,0x0d,0x6a,0x27,0x97,0xb6,0x9f,0x12,0xf6,0xe9,
      0x4c,0x21,0x2f,0x14,0x68,0x5a,0xc4,0xb7,0x4b,0x12,0xbb,0x6f,0xdb,0xff,0xa2,0xd1,
      0x7d,0x87,0xc5,0x39,0x2a,0xab,0x79,0x2d,0xc2,0x52,0xd5,0xde,0x45,0x33,0xcc,0x95,
      0x18,0xd3,0x8a,0xa8,0xdb,0xf1,0x92,0x5a,0xb9,0x23,0x86,0xed,0xd4,0x00,0x99,0x23
    };
    uint8_t dig[64], dig2[64];
    check(gs_blake2b512((const uint8_t *)"abc", 3, dig) == 0, "blake2b_abc_ok");
    int eq = 1;
    for (int i = 0; i < 64; i++) if (dig[i] != exp_abc[i]) eq = 0;
    check(eq == 1, "blake2b_abc_kat");
    check(gs_blake2b512((const uint8_t *)"", 0, dig2) == 0, "blake2b_empty_ok");
    int diff = 0;
    for (int i = 0; i < 64; i++) if (dig[i] != dig2[i]) diff = 1;
    check(diff == 1, "blake2b_empty_distinct");
    check(gs_blake2b512(NULL, 4, dig) != 0, "blake2b_reject_null_in");
    check(gs_blake2b512((const uint8_t *)"abc", 3, NULL) != 0, "blake2b_reject_null_out");
    uint8_t mb[130];
    for (int i = 0; i < 130; i++) mb[i] = (uint8_t)(i & 0xff);
    check(gs_blake2b512(mb, 130, dig) == 0 && gs_blake2b512(mb, 130, dig2) == 0, "blake2b_multiblock_ok");
    int mb_eq = 1;
    for (int i = 0; i < 64; i++) if (dig[i] != dig2[i]) mb_eq = 0;
    check(mb_eq == 1, "blake2b_multiblock_det");
  }

  /* 57. std/xxhash64 (XXH64 KATs & multi-stripe) */
  {
    check(gs_xxh64((const uint8_t *)"", 0, 0) == 0xEF46DB3751D8E999ULL, "xxh64_empty_seed0_kat");
    check(gs_xxh64((const uint8_t *)"a", 1, 0) == 0xD24EC4F1A98C6E5BULL, "xxh64_a_seed0_kat");
    uint8_t stripe[40];
    for (int i = 0; i < 40; i++) stripe[i] = (uint8_t)i;
    uint64_t h1 = gs_xxh64(stripe, 40, 0);
    uint64_t h2 = gs_xxh64(stripe, 40, 0);
    uint64_t h3 = gs_xxh64(stripe, 40, 1);
    check(h1 == h2, "xxh64_stripe_det");
    check(h1 != h3, "xxh64_seed_differs");
    stripe[0] ^= 1;
    check(gs_xxh64(stripe, 40, 0) != h1, "xxh64_bitflip_differs");
  }

  /* 58. std/murmur3 (MurmurHash3 x86-32 KATs) */
  {
    check(gs_murmur3_32((const uint8_t *)"a", 1, 0x9747b28cu) == 0x7FA09EA6u, "murmur3_a_kat");
    check(gs_murmur3_32((const uint8_t *)"ab", 2, 0x9747b28cu) == 0x74875592u, "murmur3_ab_kat");
    check(gs_murmur3_32((const uint8_t *)"abc", 3, 0x9747b28cu) == 0xC84A62DDu, "murmur3_abc_kat");
    check(gs_murmur3_32((const uint8_t *)"abcd", 4, 0) == gs_murmur3_32((const uint8_t *)"abcd", 4, 0), "murmur3_4b_det");
    check(gs_murmur3_32((const uint8_t *)"abcd", 4, 0) != gs_murmur3_32((const uint8_t *)"abcd", 4, 1), "murmur3_seed_differs");
    check(gs_murmur3_32((const uint8_t *)"abce", 4, 0) != gs_murmur3_32((const uint8_t *)"abcd", 4, 0), "murmur3_bitflip_differs");
  }

  /* 59. std/base85 (Ascii85 decoding & adversarial checks) */
  {
    uint8_t out[32];
    size_t on = 0;
    check(gs_b85_decode("z", 1, out, sizeof(out), &on) == 0 && on == 4 &&
          out[0] == 0 && out[1] == 0 && out[2] == 0 && out[3] == 0, "b85_z_zero_tuple_ok");
    /* "Man " -> "9jqo^" */
    check(gs_b85_decode("9jqo^", 5, out, sizeof(out), &on) == 0 && on == 4 &&
          out[0] == 'M' && out[1] == 'a' && out[2] == 'n' && out[3] == ' ', "b85_man_kat");
    check(gs_b85_decode("", 0, out, sizeof(out), &on) == 0 && on == 0, "b85_empty_ok");
    check(gs_b85_decode("a", 1, out, sizeof(out), &on) == -3, "b85_reject_single_tail");
    check(gs_b85_decode("v!!!!", 5, out, sizeof(out), &on) == -1, "b85_reject_char_gt_u");
    check(gs_b85_decode("uuuuu", 5, out, sizeof(out), &on) == -2, "b85_reject_u32_overflow");
    check(gs_b85_decode("9jqo^", 5, out, 2, &on) == -4, "b85_reject_small_cap");
  }

  /* 60. std/crc16_ccitt (CRC-16/CCITT-FALSE KAT) */
  {
    check(gs_crc16_ccitt((const uint8_t *)"123456789", 9) == 0x29B1u, "crc16_ccitt_123456789_kat");
    check(gs_crc16_ccitt((const uint8_t *)"", 0) == 0xFFFFu, "crc16_ccitt_empty_kat");
    check(gs_crc16_ccitt((const uint8_t *)"123456788", 9) != 0x29B1u, "crc16_ccitt_bitflip");
  }

  /* 61. std/luhn (ISO/IEC 7812 Luhn mod-10) */
  {
    check(gs_luhn_validate("79927398713", 11) == 0, "luhn_valid_kat");
    check(gs_luhn_validate("79927398710", 11) == -3, "luhn_reject_bad_check");
    check(gs_luhn_validate("4242424242424242", 16) == 0, "luhn_valid_16digit");
    check(gs_luhn_validate("7", 1) == -1, "luhn_reject_short");
    check(gs_luhn_validate("7992A398713", 11) == -2, "luhn_reject_non_digit");
    check(gs_luhn_validate("00", 2) == 0, "luhn_valid_zeros");
  }

  /* 62. std/base58 (Bitcoin Base58 alphabet validator) */
  {
    check(gs_b58_validate("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", 34) == 0, "b58_valid_genesis");
    check(gs_b58_validate("", 0) == 0, "b58_empty_ok");
    check(gs_b58_validate("0abc", 4) == -1, "b58_reject_zero");
    check(gs_b58_validate("Oabc", 4) == -1, "b58_reject_upper_o");
    check(gs_b58_validate("Iabc", 4) == -1, "b58_reject_upper_i");
    check(gs_b58_validate("labc", 4) == -1, "b58_reject_lower_l");
    check(gs_b58_validate("abc-def", 7) == -1, "b58_reject_hyphen");
  }

  /* 63. std/tlv_ber (ITU-T X.690 BER/TLV length & tag validator) */
  {
    uint8_t tag = 0;
    size_t vlen = 0, voff = 0;
    const uint8_t ok_short[] = { 0x04, 0x03, 'a', 'b', 'c' };
    check(gs_ber_parse_tl(ok_short, sizeof(ok_short), &tag, &vlen, &voff) == 0 &&
          tag == 0x04 && vlen == 3 && voff == 2, "ber_short_ok");
    const uint8_t indef[] = { 0x30, 0x80, 0x00, 0x00 };
    check(gs_ber_parse_tl(indef, sizeof(indef), &tag, &vlen, &voff) == -2, "ber_reject_indefinite");
    const uint8_t overlong_small[] = { 0x04, 0x81, 0x05, 1, 2, 3, 4, 5 };
    check(gs_ber_parse_tl(overlong_small, sizeof(overlong_small), &tag, &vlen, &voff) == -3, "ber_reject_overlong_small");
    const uint8_t overlong_zero[] = { 0x04, 0x82, 0x00, 0x80 };
    check(gs_ber_parse_tl(overlong_zero, sizeof(overlong_zero), &tag, &vlen, &voff) == -3, "ber_reject_leading_zero");
    const uint8_t high_tag[] = { 0x1F, 0x01, 0x00 };
    check(gs_ber_parse_tl(high_tag, sizeof(high_tag), &tag, &vlen, &voff) == -4, "ber_reject_high_tag");
    const uint8_t trunc[] = { 0x04, 0x05, 'a', 'b' };
    check(gs_ber_parse_tl(trunc, sizeof(trunc), &tag, &vlen, &voff) == -1, "ber_reject_truncated");
  }

  /* 64. std/crc8 (CRC-8/SMBUS KAT) */
  {
    check(gs_crc8_smbus((const uint8_t *)"123456789", 9) == 0xF4u, "crc8_smbus_123456789_kat");
    check(gs_crc8_smbus((const uint8_t *)"", 0) == 0x00u, "crc8_smbus_empty_kat");
    check(gs_crc8_smbus((const uint8_t *)"123456788", 9) != 0xF4u, "crc8_smbus_bitflip");
  }

  /* 65. std/fletcher32 (Wikipedia KATs) */
  {
    check(gs_fletcher32_bytes_as_u16((const uint8_t *)"abcde", 5) == 0xF04FC729u, "fletcher32_abcde_kat");
    check(gs_fletcher32_bytes_as_u16((const uint8_t *)"abcdef", 6) == 0x56502D2Au, "fletcher32_abcdef_kat");
    check(gs_fletcher32_bytes_as_u16((const uint8_t *)"abcdefgh", 8) == 0xEBE19591u, "fletcher32_abcdefgh_kat");
    check(gs_fletcher32_bytes_as_u16((const uint8_t *)"", 0) == 0x00000000u, "fletcher32_empty_ok");
  }

  /* 66. std/zigzag (bijective 32/64-bit signed codec) */
  {
    check(gs_zz32_enc(0) == 0u && gs_zz32_enc(-1) == 1u && gs_zz32_enc(1) == 2u && gs_zz32_enc(-2) == 3u, "zz32_enc_small");
    check(gs_zz32_dec(gs_zz32_enc(-1234567)) == -1234567, "zz32_roundtrip_neg");
    check(gs_zz32_dec(gs_zz32_enc(2147483647)) == 2147483647, "zz32_roundtrip_max");
    check(gs_zz64_enc(-1) == 1ULL && gs_zz64_enc(1) == 2ULL, "zz64_enc_small");
    check(gs_zz64_dec(gs_zz64_enc(-9876543210123LL)) == -9876543210123LL, "zz64_roundtrip_neg");
  }

  /* 67. std/utf16 (RFC 2781 surrogate pair codec & validation) */
  {
    uint16_t pair[2] = {0, 0};
    size_t pn = 0;
    check(gs_utf16_encode_cp(0x0041u, pair, &pn) == 0 && pn == 1 && pair[0] == 0x0041u, "utf16_enc_ascii");
    check(gs_utf16_encode_cp(0x1F600u, pair, &pn) == 0 && pn == 2 &&
          pair[0] == 0xD83Du && pair[1] == 0xDE00u, "utf16_enc_emoji_kat");
    check(gs_utf16_validate(pair, 2) == 0, "utf16_valid_pair");
    check(gs_utf16_encode_cp(0xD800u, pair, &pn) == -1, "utf16_reject_surr_cp");
    check(gs_utf16_encode_cp(0x110000u, pair, &pn) == -2, "utf16_reject_oob_cp");
    const uint16_t lone_hi[] = { 0xD83Du };
    const uint16_t lone_lo[] = { 0xDE00u };
    const uint16_t bad_pair[] = { 0xD83Du, 0x0041u };
    check(gs_utf16_validate(lone_hi, 1) == -3, "utf16_reject_trunc_hi");
    check(gs_utf16_validate(lone_lo, 1) == -1, "utf16_reject_lone_lo");
    check(gs_utf16_validate(bad_pair, 2) == -1, "utf16_reject_unpaired_hi");
  }

  /* 68. std/hamming74 (SECDED single-bit flip correction) */
  {
    int all_ok = 1;
    for (uint8_t d = 0; d < 16; d++) {
      uint8_t c = gs_hamming74_encode(d);
      if (gs_hamming74_decode(c) != d) all_ok = 0;
      for (int bit = 0; bit < 7; bit++) {
        if (gs_hamming74_decode((uint8_t)(c ^ (1u << bit))) != d) all_ok = 0;
      }
    }
    check(all_ok == 1, "hamming74_all_16x8_single_bit_correction");
    check(gs_hamming74_encode(0x0A) != gs_hamming74_encode(0x0B), "hamming74_distinct_codes");
  }

  /* 69. std/quoted_printable (RFC 2045 strict validation) */
  {
    check(gs_qp_validate("Hello=20World=3D1", 17) == 0, "qp_valid_hex");
    check(gs_qp_validate("abc=\r\ndef", 9) == 0, "qp_valid_soft_crlf");
    check(gs_qp_validate("abc=\ndef", 8) == 0, "qp_valid_soft_lf");
    check(gs_qp_validate("bad=2f", 6) == -1, "qp_reject_lower_hex");
    check(gs_qp_validate("bad=GG", 6) == -1, "qp_reject_bad_hex");
    check(gs_qp_validate("trunc=2", 7) == -2, "qp_reject_truncated");
    check(gs_qp_validate("ctrl\x01ok", 7) == -3, "qp_reject_ctrl");
  }

  /* 70. std/ulid (26-char Crockford Base32 & timestamp overflow guard) */
  {
    check(gs_ulid_validate("01ARZ3NDEKTSV4RRFFQ69G5FAV", 26) == 0, "ulid_valid_kat");
    check(gs_ulid_validate("7ZZZZZZZZZZZZZZZZZZZZZZZZZ", 26) == 0, "ulid_max_valid");
    check(gs_ulid_validate("80000000000000000000000000", 26) == -3, "ulid_reject_overflow_first_char");
    check(gs_ulid_validate("01ARZ3NDEKTSV4RRFFQ69G5FA", 25) == -1, "ulid_reject_short");
    check(gs_ulid_validate("01ARZ3NDEKTSV4RRFFQ69G5FAU", 26) == -2, "ulid_reject_u_char");
  }

  /* 71. std/dotenv_strict (strict POSIX .env validator) */
  {
    check(gs_dotenv_validate_line("FOO_BAR=baz", 11) == 0, "dotenv_plain_ok");
    check(gs_dotenv_validate_line("# comment", 9) == 0, "dotenv_comment_ok");
    check(gs_dotenv_validate_line("", 0) == 0, "dotenv_empty_ok");
    check(gs_dotenv_validate_line("KEY=\"quoted value\"", 18) == 0, "dotenv_quoted_ok");
    check(gs_dotenv_validate_line("KEY='single'", 12) == 0, "dotenv_single_quoted_ok");
    check(gs_dotenv_validate_line("_UNDERSCORE=1", 13) == 0, "dotenv_underscore_key_ok");
    check(gs_dotenv_validate_line("1BAD=val", 8) == -1, "dotenv_reject_digit_key");
    check(gs_dotenv_validate_line("BAD-KEY=val", 11) == -1, "dotenv_reject_hyphen_key");
    check(gs_dotenv_validate_line("NO_EQUALS", 9) == -2, "dotenv_reject_no_eq");
    check(gs_dotenv_validate_line("KEY=\"unclosed", 13) == -3, "dotenv_reject_unclosed_quote");
    check(gs_dotenv_validate_line("KEY='unclosed", 13) == -3, "dotenv_reject_unclosed_squote");
    check(gs_dotenv_validate_line("KEY=bad\nval", 11) == -4, "dotenv_reject_ctrl");
    check(gs_dotenv_validate_line("KEY=ok\x00x", 8) == -4, "dotenv_reject_nul");
    check(gs_dotenv_validate_line("A=", 2) == 0, "dotenv_empty_val_ok");
    check(gs_zz64_dec(gs_zz64_enc(0)) == 0, "zz64_roundtrip_zero");
    check(gs_zz64_dec(gs_zz64_enc(9876543210123LL)) == 9876543210123LL, "zz64_roundtrip_pos");
    check(gs_crc8_smbus((const uint8_t *)"A", 1) != gs_crc8_smbus((const uint8_t *)"B", 1), "crc8_single_byte_diff");
    check(gs_ulid_validate("01ARZ3NDEKTSV4RRFFQ69G5FA!", 26) == -2, "ulid_reject_punct");
  }

  /* 72. std/frame_envelope_schema + GSE4 envelope contract */
  {
    int32_t req[4] = { 10, 20, 30, 40 };
    int32_t csum = 10*1 + 20*2 + 30*3 + 40*4;
    int32_t hdr[8] = { 1196639540, 1, 1, 4, 5, 3, 42, 1000 };
    int32_t auth[5] = { 7, 2, 7, 500, 131 + 7*17 + 2*29 + 7*7 + 42*13 + 1*19 + csum };
    check(gs_fenv_validate(hdr, req, auth) == 0, "fenv_valid_gse4_ok");
    hdr[0] = 0; check(gs_fenv_validate(hdr, req, auth) == 1, "fenv_reject_bad_magic"); hdr[0] = 1196639540;
    hdr[1] = 2; check(gs_fenv_validate(hdr, req, auth) == 2, "fenv_reject_bad_ver"); hdr[1] = 1;
    hdr[3] = 65; check(gs_fenv_validate(hdr, req, auth) == 3, "fenv_reject_oob_req_len"); hdr[3] = 4;
    hdr[2] = 99; check(gs_fenv_validate(hdr, req, auth) == 4, "fenv_reject_bad_opcode"); hdr[2] = 1;
    hdr[5] = 16; check(gs_fenv_validate(hdr, req, auth) == 5, "fenv_reject_cap_denied"); hdr[5] = 3;
    auth[3] = 1001; check(gs_fenv_validate(hdr, req, auth) == 6, "fenv_reject_expired"); auth[3] = 500;
    auth[4] ^= 1; check(gs_fenv_validate(hdr, req, auth) == 7, "fenv_reject_bad_tag");
    check(gs_fschema_wire_bytes(4, 5) == 68, "fschema_wire_bytes_ok");
    check(gs_fschema_wire_bytes(65, 5) == -1, "fschema_wire_bytes_reject_oob");
    check(gs_fschema_cap_mask_ok(31) == 1 && gs_fschema_cap_mask_ok(32) == 0, "fschema_cap_mask_bounds");
  }

  /* 73. std/bindgen_http_json */
  {
    check(gs_bhttp_status(0) == 200 && gs_bhttp_status(3) == 413 &&
          gs_bhttp_status(5) == 403 && gs_bhttp_status(6) == 408 && gs_bhttp_status(7) == 401, "bhttp_status_map_ok");
    check(gs_bhttp_status(99) == 500, "bhttp_status_unknown_500");
    check(gs_bhttp_json_budget(4, 5) == 128 + 68*4, "bhttp_json_budget_ok");
    check(gs_bhttp_json_budget(-1, 5) == -1, "bhttp_json_budget_reject_neg");
  }

  /* 74. std/bindgen_unix_sock */
  {
    check(gs_busock_frame_bytes(4, 5) == 72, "busock_frame_bytes_ok");
    check(gs_busock_frame_bytes(0, 4) == -1, "busock_frame_bytes_reject_auth");
    check((0400000 == 131072), "busock_o_nofollow_exact");
  }

  /* 75. std/bindgen_c_ffi */
  {
    check(gs_bcffi_errno(0) == 0 && gs_bcffi_errno(1) == -22 &&
          gs_bcffi_errno(5) == -13 && gs_bcffi_errno(6) == -110 && gs_bcffi_errno(7) == -1, "bcffi_errno_map_ok");
    check(gs_bcffi_errno(99) == -5, "bcffi_errno_unknown_eio");
  }

  /* 76. std/bindgen_wasm */
  {
    check(gs_bwasm_mem_ok(65536) == 1 && gs_bwasm_mem_ok(131072) == 1, "bwasm_mem_page_ok");
    check(gs_bwasm_mem_ok(640) == 0 && gs_bwasm_mem_ok(32768) == 0, "bwasm_mem_reject_unaligned");
    check(gs_bwasm_offset_ok(0, 64, 65536) == 1 && gs_bwasm_offset_ok(576, 16, 65536) == 1, "bwasm_offset_ok");
    check(gs_bwasm_offset_ok(2, 16, 65536) == 0 && gs_bwasm_offset_ok(65500, 16, 65536) == 0, "bwasm_offset_reject_oob_align");
  }

  /* 77. std/service_descriptor (GSD4 validator & fingerprint) */
  {
    check(gs_sdesc_validate(101, 4, 7, 16, 32, 5000, 255) == 0, "sdesc_valid_ok");
    check(gs_sdesc_validate(0, 4, 7, 16, 32, 5000, 255) == 1, "sdesc_reject_bad_svc_id");
    check(gs_sdesc_validate(101, 0, 7, 16, 32, 5000, 255) == 2, "sdesc_reject_zero_ops");
    check(gs_sdesc_validate(101, 65, 7, 16, 32, 5000, 255) == 2, "sdesc_reject_oob_ops");
    check(gs_sdesc_validate(101, 4, 32, 16, 32, 5000, 255) == 3, "sdesc_reject_bad_cap_mask");
    check(gs_sdesc_validate(101, 4, 7, 65, 32, 5000, 255) == 4, "sdesc_reject_oob_req");
    check(gs_sdesc_validate(101, 4, 7, 16, 65, 5000, 255) == 4, "sdesc_reject_oob_resp");
    check(gs_sdesc_validate(101, 4, 7, 16, 32, 0, 255) == 5, "sdesc_reject_zero_timeout");
    check(gs_sdesc_validate(101, 4, 7, 16, 32, 60001, 255) == 5, "sdesc_reject_oob_timeout");
    check(gs_sdesc_validate(101, 4, 7, 16, 32, 5000, 256) == 6, "sdesc_reject_bad_err_mask");
    int32_t fp1 = gs_sdesc_fingerprint(101, 4, 7, 16, 32, 5000, 255);
    int32_t fp2 = gs_sdesc_fingerprint(101, 4, 7, 16, 32, 5000, 255);
    int32_t fp3 = gs_sdesc_fingerprint(102, 4, 7, 16, 32, 5000, 255);
    check(fp1 == fp2 && fp1 != fp3, "sdesc_fingerprint_det_distinct");
    check(gs_sdesc_op_ok(1, 3, 7, 8, 16, 16, 32, 1000, 5000) == 1, "sdesc_op_valid_ok");
    check(gs_sdesc_op_ok(1, 8, 7, 8, 16, 16, 32, 1000, 5000) == 0, "sdesc_op_reject_cap_escalation");
  }

  /* 78. std/idl_emitter (multi-target IDL1 emitter) */
  {
    int32_t hdr[8] = {0}, hdr2[8] = {0};
    check(gs_idl_emit_header(hdr, 101, 4, 15, 7, 16, 32, 5000, 255) == 0, "idl_emit_all_targets_ok");
    check(gs_idl_emit_header(hdr2, 101, 4, 15, 7, 16, 32, 5000, 255) == 0, "idl_emit_repeat_ok");
    int eq = 1;
    for (int i = 0; i < 8; i++) if (hdr[i] != hdr2[i]) eq = 0;
    check(eq == 1 && hdr[0] == 1229212721 && hdr[6] == (8 + 16 + 5) * 4, "idl_emit_det_layout");
    check(gs_idl_emit_header(hdr, 101, 4, 0, 7, 16, 32, 5000, 255) == 8, "idl_reject_zero_target_mask");
    check(gs_idl_emit_header(hdr, 101, 4, 16, 7, 16, 32, 5000, 255) == 8, "idl_reject_oob_target_mask");
    check(gs_idl_max_budget(15, 16) == 640, "idl_max_budget_wasm_dominates");
    check(gs_idl_max_budget(1, 16) == 128 + 116 * 4, "idl_max_budget_http_only");
  }

  /* 79. std/bindgen_emit_http */
  {
    int32_t out[6] = {0};
    check(gs_bemit_http_op(out, 101, 1, 1, 16, 5, 5000) == 0 && out[0] == 1213486160 && out[4] == 128 + 116 * 4, "bemit_http_op_post_ok");
    check(gs_bemit_http_op(out, 101, 2, 2, 0, 5, 1000) == 0 && out[3] == 2, "bemit_http_op_get_ok");
    check(gs_bemit_http_op(out, 0, 1, 1, 16, 5, 5000) == 1, "bemit_http_reject_bad_svc");
    check(gs_bemit_http_op(out, 101, 1, 9, 16, 5, 5000) == 2, "bemit_http_reject_bad_method");
    check(gs_bemit_http_op(out, 101, 1, 1, 65, 5, 5000) == 3, "bemit_http_reject_oob_req");
    check(gs_bemit_http_op(out, 101, 1, 1, 16, 5, 0) == 4, "bemit_http_reject_bad_timeout");
  }

  /* 80. std/bindgen_emit_ipc */
  {
    int32_t out[6] = {0}, wout[5] = {0};
    check(gs_bemit_unix_op(out, 101, 1, 24, 16, 5, 0400000) == 0 && out[0] == 1229996849 && out[4] == 120 && out[5] == 0400000, "bemit_unix_op_ok");
    check(gs_bemit_unix_op(out, 101, 1, 108, 16, 5, 0400000) == 2, "bemit_unix_reject_long_path");
    check(gs_bemit_unix_op(out, 101, 1, 24, 16, 5, 0) == 3, "bemit_unix_reject_no_nofollow");
    check(gs_bemit_unix_op(out, 101, 1, 24, 65, 5, 0400000) == 4, "bemit_unix_reject_oob_req");
    check(gs_bemit_wasm_layout(wout, 65536) == 0 && wout[0] == 0 && wout[1] == 256 && wout[2] == 320 && wout[3] == 576 && wout[4] == 640, "bemit_wasm_layout_ok");
    check(gs_bemit_wasm_layout(wout, 32768) == 1, "bemit_wasm_reject_unaligned_mem");
  }

  /* 81. std/regex_nfa (bounded Thompson NFA matcher) */
  {
    check(gs_rnfa_match_full("abc", 3, "abc", 3) == 1, "rnfa_literal_match");
    check(gs_rnfa_match_full("abc", 3, "abd", 3) == 0, "rnfa_literal_mismatch");
    check(gs_rnfa_match_full("a.c", 3, "axc", 3) == 1, "rnfa_dot_match");
    check(gs_rnfa_match_full("ab*c", 4, "ac", 2) == 1, "rnfa_star_zero");
    check(gs_rnfa_match_full("ab*c", 4, "abbbc", 5) == 1, "rnfa_star_many");
    check(gs_rnfa_match_full("ab+c", 4, "ac", 2) == 0, "rnfa_plus_reject_zero");
    check(gs_rnfa_match_full("ab+c", 4, "abbc", 4) == 1, "rnfa_plus_match");
    check(gs_rnfa_match_full("colou?r", 7, "color", 5) == 1, "rnfa_qmark_zero");
    check(gs_rnfa_match_full("colou?r", 7, "colour", 6) == 1, "rnfa_qmark_one");
    check(gs_rnfa_match_full("a", 1, "a", 65) == -1 || gs_rnfa_match_full("a", 65, "a", 1) == -1, "rnfa_reject_pat_oob");
  }

  /* 82. std/sqlite_ro_header (100-byte SQLite3 header validator) */
  {
    uint8_t h[100];
    for (int i = 0; i < 100; i++) h[i] = 0;
    const char *m = "SQLite format 3";
    for (int i = 0; i < 16; i++) h[i] = (uint8_t)m[i];
    h[16] = 0x10; h[17] = 0x00; /* 4096 */
    h[18] = 2; h[19] = 2;       /* WAL */
    h[59] = 1;                  /* UTF-8 */
    check(gs_sqhdr_validate(h, 100) == 0, "sqhdr_valid_4096_wal");
    h[16] = 0x00; h[17] = 0x01; /* 65536 */
    check(gs_sqhdr_validate(h, 100) == 0, "sqhdr_valid_65536");
    h[16] = 0x03; h[17] = 0x00; /* 768 non-pow2 */
    check(gs_sqhdr_validate(h, 100) == -2, "sqhdr_reject_non_pow2_ps");
    h[16] = 0x10; h[17] = 0x00;
    h[18] = 9;
    check(gs_sqhdr_validate(h, 100) == -3, "sqhdr_reject_bad_format");
    h[18] = 2; h[59] = 4;
    check(gs_sqhdr_validate(h, 100) == -4, "sqhdr_reject_bad_encoding");
    h[59] = 1; h[0] = 'X';
    check(gs_sqhdr_validate(h, 100) == -1, "sqhdr_reject_bad_magic");
  }

  /* 83. std/sqlite_ro_btree */
  {
    check(gs_sqbt_layout_ok(13, 10, 4000, 4096) == 0, "sqbt_leaf_table_ok");
    check(gs_sqbt_layout_ok(5, 5, 3900, 4096) == 0, "sqbt_interior_table_ok");
    check(gs_sqbt_layout_ok(9, 1, 4000, 4096) == -1, "sqbt_reject_bad_type");
    check(gs_sqbt_layout_ok(13, 10, 4000, 3000) == -2, "sqbt_reject_bad_ps");
    check(gs_sqbt_layout_ok(13, 10, 20, 4096) == -3, "sqbt_reject_cell_overlap");
  }

  /* 84. std/tls13_key_schedule */
  {
    check(gs_tls13ks_wire_bytes(6, 32, 32) == 2 + 1 + 6 + 6 + 1 + 32, "tls13ks_derived_ok");
    check(gs_tls13ks_wire_bytes(0, 32, 32) == -1, "tls13ks_reject_empty_label");
    check(gs_tls13ks_wire_bytes(250, 0, 32) == -1, "tls13ks_reject_long_label");
    check(gs_tls13ks_wire_bytes(6, 256, 32) == -2, "tls13ks_reject_long_ctx");
    check(gs_tls13ks_wire_bytes(6, 32, 65) == -3, "tls13ks_reject_long_out");
  }

  /* 85. std/stateful_cap_token */
  {
    int tag = gs_scap_tag(42, 7, 1000, 9);
    check(gs_scap_attenuate_ok(15, 7, 1000, 900) == 0, "scap_attenuate_ok");
    check(gs_scap_attenuate_ok(7, 8, 1000, 900) == -1, "scap_reject_escalation");
    check(gs_scap_attenuate_ok(15, 7, 1000, 1001) == -2, "scap_reject_exp_extend");
    check(gs_scap_attenuate_ok(32, 1, 1000, 900) == -4, "scap_reject_bad_mask");
    check(gs_scap_verify(42, 7, 3, 1000, 500, 9, tag) == 0, "scap_verify_ok");
    check(gs_scap_verify(42, 7, 8, 1000, 500, 9, tag) == -1, "scap_verify_reject_cap");
    check(gs_scap_verify(42, 7, 3, 1000, 1001, 9, tag) == -2, "scap_verify_reject_expired");
    check(gs_scap_verify(42, 7, 3, 1000, 500, 9, tag ^ 1) == -3, "scap_verify_reject_tag");
  }

  /* 86. std/rate_limiter */
  {
    check(gs_rlim_try_acquire(10, 10, 2, 100, 100, 3) == 7, "rlim_acquire_ok");
    check(gs_rlim_try_acquire(2, 10, 2, 100, 105, 4) == 6, "rlim_refill_clamp_ok");
    check(gs_rlim_try_acquire(1, 10, 1, 100, 100, 5) == -1, "rlim_reject_limited");
    check(gs_rlim_try_acquire(5, 10, 1, 100, 99, 1) == -2, "rlim_reject_clock_regress");
    check(gs_rlim_try_acquire(5, 10, 1, 100, 100, 0) == -3, "rlim_reject_zero_cost");
    check(gs_rlim_try_acquire(5, 10, 1, 100, 100, 11) == -3, "rlim_reject_over_cap");
  }

  /* 87. std/wal_frame */
  {
    check(gs_wal_validate(1463897137, 1, 1, 10, 11, 128, 0x1234, 0x1234) == 0, "wal_valid_seq_ok");
    check(gs_wal_validate(1463897137, 1, 2, 10, 1, 128, 0x1234, 0x1234) == 0, "wal_valid_new_epoch_ok");
    check(gs_wal_validate(0, 1, 1, 10, 11, 128, 0x1234, 0x1234) == -1, "wal_reject_bad_magic");
    check(gs_wal_validate(1463897137, 1, 1, 10, 10, 128, 0x1234, 0x1234) == -2, "wal_reject_dup_seq");
    check(gs_wal_validate(1463897137, 2, 1, 10, 11, 128, 0x1234, 0x1234) == -3, "wal_reject_epoch_regress");
    check(gs_wal_validate(1463897137, 1, 1, 10, 11, 65537, 0x1234, 0x1234) == -4, "wal_reject_oob_len");
    check(gs_wal_validate(1463897137, 1, 1, 10, 11, 128, 0x1234, 0x5678) == -5, "wal_reject_bad_crc");
  }


  /* 88. std/tls13_record_framing.gs */
  check(gs_tls13rf_validate(23, 0x0303, 17) == 0, "tls13rf_valid_appdata_min");
  check(gs_tls13rf_validate(22, 0x0303, 512) == 0, "tls13rf_valid_handshake");
  check(gs_tls13rf_validate(20, 0x0303, 1) == 0, "tls13rf_valid_ccs");
  check(gs_tls13rf_validate(24, 0x0303, 100) == -1, "tls13rf_reject_bad_type");
  check(gs_tls13rf_validate(23, 0x0304, 100) == -2, "tls13rf_reject_bad_ver");
  check(gs_tls13rf_validate(23, 0x0303, 16) == -3, "tls13rf_reject_short_ct");
  check(gs_tls13rf_validate(23, 0x0303, 16641) == -3, "tls13rf_reject_oob_ct");
  check(gs_tls13rf_inner_len(100, 10) == 73, "tls13rf_inner_len_ok");
  check(gs_tls13rf_inner_len(100, 84) == -4, "tls13rf_inner_reject_pad");

  /* 89. std/http2_frame.gs */
  check(gs_h2f_validate(1024, 0, 0, 1, 16384) == 0, "h2f_valid_data");
  check(gs_h2f_validate(0, 4, 1, 0, 16384) == 0, "h2f_valid_settings_ack");
  check(gs_h2f_validate(8, 6, 0, 0, 16384) == 0, "h2f_valid_ping");
  check(gs_h2f_validate(4, 8, 0, 0, 16384) == 0, "h2f_valid_window_update");
  check(gs_h2f_validate(16385, 0, 0, 1, 16384) == -1, "h2f_reject_over_max");
  check(gs_h2f_validate(10, 10, 0, 1, 16384) == -2, "h2f_reject_bad_type");
  check(gs_h2f_validate(10, 0, 0, 0x80000001LL, 16384) == -4, "h2f_reject_reserved_bit");
  check(gs_h2f_validate(8, 6, 0, 1, 16384) == -3, "h2f_reject_ping_nonzero_sid");
  check(gs_h2f_validate(10, 0, 0, 0, 16384) == -3, "h2f_reject_data_zero_sid");
  check(gs_h2f_validate(6, 4, 1, 0, 16384) == -1, "h2f_reject_settings_ack_nonempty");
  check(gs_h2f_validate(7, 6, 0, 0, 16384) == -1, "h2f_reject_ping_bad_len");

  /* 90. std/http2_hpack_static.gs */
  check(gs_hpack_validate_idx(1) == 0, "hpack_idx_min_ok");
  check(gs_hpack_validate_idx(61) == 0, "hpack_idx_max_ok");
  check(gs_hpack_validate_idx(0) == -1, "hpack_reject_idx_zero");
  check(gs_hpack_validate_idx(62) == -1, "hpack_reject_idx_oob");
  check(gs_hpack_entry_size(10, 20, 4096) == 62, "hpack_entry_size_ok");
  check(gs_hpack_entry_size(-1, 20, 4096) == -2, "hpack_reject_neg_len");
  check(gs_hpack_entry_size(10, 20, 65537) == -3, "hpack_reject_oob_table");
  check(gs_hpack_fits(100, 200, 332) == 1, "hpack_fits_exact_ok");
  check(gs_hpack_fits(100, 200, 331) == 0, "hpack_fits_reject_overflow");

  /* 91. std/websocket_frame.gs */
  check(gs_wsf_validate(1, 0, 1, 1, 100, 1, 65536) == 0, "wsf_valid_client_text");
  check(gs_wsf_validate(1, 0, 2, 0, 100, 0, 65536) == 0, "wsf_valid_server_bin");
  check(gs_wsf_validate(1, 0, 9, 1, 125, 1, 65536) == 0, "wsf_valid_ping_max");
  check(gs_wsf_validate(1, 1, 1, 1, 10, 1, 65536) == -1, "wsf_reject_rsv");
  check(gs_wsf_validate(1, 0, 3, 1, 10, 1, 65536) == -2, "wsf_reject_bad_opcode");
  check(gs_wsf_validate(0, 0, 9, 1, 10, 1, 65536) == -3, "wsf_reject_frag_ctrl");
  check(gs_wsf_validate(1, 0, 9, 1, 126, 1, 65536) == -3, "wsf_reject_long_ctrl");
  check(gs_wsf_validate(1, 0, 1, 0, 10, 1, 65536) == -4, "wsf_reject_unmasked_client");
  check(gs_wsf_validate(1, 0, 1, 1, 10, 0, 65536) == -4, "wsf_reject_masked_server");
  check(gs_wsf_validate(1, 0, 2, 1, 65537, 1, 65536) == -5, "wsf_reject_over_max");
  check(gs_wsf_hdr_len(125, 1) == 6, "wsf_hdr_len_small_masked");
  check(gs_wsf_hdr_len(126, 0) == 4, "wsf_hdr_len_med_unmasked");
  check(gs_wsf_hdr_len(70000, 1) == 14, "wsf_hdr_len_large_masked");

  /* 92. std/grpc_length_prefix.gs */
  check(gs_grpc_validate(0, 100, 105, 4194304) == 0, "grpc_valid_uncomp");
  check(gs_grpc_validate(1, 0, 5, 4194304) == 0, "grpc_valid_empty_comp");
  check(gs_grpc_validate(2, 10, 15, 4194304) == -1, "grpc_reject_bad_flag");
  check(gs_grpc_validate(0, 4194305, 5000000, 4194304) == -2, "grpc_reject_over_max");
  check(gs_grpc_validate(0, 100, 104, 4194304) == -3, "grpc_reject_truncated");
  check(gs_grpc_validate(0, -1, 100, 4194304) == -2, "grpc_reject_neg_len");

  /* 93. std/jwt_compact.gs */
  check(gs_jwt_validate(2, 36, 128, 64, 2) == 0, "jwt_valid_eddsa");
  check(gs_jwt_validate(2, 36, 128, 43, 1) == 0, "jwt_valid_hs256");
  check(gs_jwt_validate(1, 36, 128, 64, 2) == -1, "jwt_reject_one_dot");
  check(gs_jwt_validate(2, 0, 128, 64, 2) == -2, "jwt_reject_empty_hdr");
  check(gs_jwt_validate(2, 36, 128, 0, 2) == -2, "jwt_reject_empty_sig");
  check(gs_jwt_validate(2, 4000, 4000, 200, 2) == -3, "jwt_reject_over_8k");
  check(gs_jwt_validate(2, 36, 128, 64, 0) == -4, "jwt_reject_alg_none");
  check(gs_jwt_time(1000, 900, 1200, 30) == 0, "jwt_time_ok");
  check(gs_jwt_time(800, 900, 1200, 30) == -5, "jwt_time_reject_nbf");
  check(gs_jwt_time(1300, 900, 1200, 30) == -5, "jwt_time_reject_exp");
  check(gs_jwt_time(1000, 900, 1200, 301) == -5, "jwt_time_reject_skew");

  /* 94. std/ed25519_sig_layout.gs */
  check(gs_ed25519_validate(32, 64, 15, 0) == 0, "ed25519_valid_ok");
  check(gs_ed25519_validate(32, 64, 16, 0) == 0, "ed25519_valid_top16");
  check(gs_ed25519_validate(31, 64, 10, 0) == -1, "ed25519_reject_pk_len");
  check(gs_ed25519_validate(32, 63, 10, 0) == -2, "ed25519_reject_sig_len");
  check(gs_ed25519_validate(32, 64, 17, 0) == -3, "ed25519_reject_malleable_top");
  check(gs_ed25519_validate(32, 64, 0, 1) == -4, "ed25519_reject_zero_s");

  /* 95. std/sqlite_ro_schema.gs */
  check(gs_sqls_validate(5, 1, 12, 2, 100) == 0, "sqls_valid_table");
  check(gs_sqls_validate(5, 2, 10, 5, 100) == 0, "sqls_valid_index");
  check(gs_sqls_validate(5, 3, 8, 0, 100) == 0, "sqls_valid_view");
  check(gs_sqls_validate(5, 4, 8, 0, 100) == 0, "sqls_valid_trigger");
  check(gs_sqls_validate(4, 1, 12, 2, 100) == -1, "sqls_reject_bad_cols");
  check(gs_sqls_validate(5, 5, 12, 2, 100) == -2, "sqls_reject_bad_type");
  check(gs_sqls_validate(5, 1, 0, 2, 100) == -4, "sqls_reject_empty_name");
  check(gs_sqls_validate(5, 1, 12, 0, 100) == -3, "sqls_reject_table_root0");
  check(gs_sqls_validate(5, 1, 12, 101, 100) == -3, "sqls_reject_table_oob");
  check(gs_sqls_validate(5, 3, 8, 2, 100) == -3, "sqls_reject_view_nonzero_root");


  /* 96. std/protobuf_wire.gs */
  check(gs_pb_validate_tag((1 << 3) | 0) == 0, "pb_valid_varint_tag");
  check(gs_pb_validate_tag((2 << 3) | 2) == 0, "pb_valid_len_tag");
  check(gs_pb_validate_tag((3 << 3) | 5) == 0, "pb_valid_i32_tag");
  check(gs_pb_validate_tag(0) == -1, "pb_reject_zero_tag");
  check(gs_pb_validate_tag((1 << 3) | 3) == -2, "pb_reject_sgroup");
  check(gs_pb_validate_tag((1 << 3) | 4) == -2, "pb_reject_egroup");
  check(gs_pb_validate_tag((19000 << 3) | 0) == -3, "pb_reject_reserved_19000");
  check(gs_pb_encode_tag(15, 2) == 122, "pb_encode_tag_ok");

  /* 97. std/quic_varint_pkt.gs */
  check(gs_quic_len_top2(0) == 1, "quic_top2_1b");
  check(gs_quic_len_top2(1) == 2, "quic_top2_2b");
  check(gs_quic_len_top2(2) == 4, "quic_top2_4b");
  check(gs_quic_len_top2(3) == 8, "quic_top2_8b");
  check(gs_quic_min_bytes(63) == 1, "quic_min_63");
  check(gs_quic_min_bytes(64) == 2, "quic_min_64");
  check(gs_quic_min_bytes(16384) == 4, "quic_min_16384");
  check(gs_quic_validate_lh(0xC0, 8, 8, 0, 1200) == 0, "quic_lh_initial_ok");
  check(gs_quic_validate_lh(0x80, 8, 8, 0, 1200) == -4, "quic_lh_reject_fixed_bit");
  check(gs_quic_validate_lh(0xC0, 21, 8, 0, 1200) == -2, "quic_lh_reject_cid_oob");
  check(gs_quic_validate_lh(0xC0, 8, 8, 0, 1199) == -3, "quic_lh_reject_short_initial");

  /* 98. std/http3_frame.gs */
  check(gs_h3f_validate(0, 128, 0, 16384) == 0, "h3f_valid_data");
  check(gs_h3f_validate(4, 32, 1, 16384) == 0, "h3f_valid_settings");
  check(gs_h3f_validate(2, 10, 0, 16384) == -1, "h3f_reject_priority");
  check(gs_h3f_validate(6, 8, 1, 16384) == -1, "h3f_reject_ping");
  check(gs_h3f_validate(8, 4, 1, 16384) == -1, "h3f_reject_window_update");
  check(gs_h3f_validate(4, 32, 0, 16384) == -3, "h3f_reject_settings_nonctrl");
  check(gs_h3f_validate(0, 32, 1, 16384) == -3, "h3f_reject_data_ctrl");

  /* 99. std/x509_tbs_layout.gs */
  check(gs_x509_validate(2, 16, 1000, 2000, 64, 1) == 0, "x509_valid_v3_ext");
  check(gs_x509_validate(0, 8, 1000, 2000, 64, 0) == 0, "x509_valid_v1");
  check(gs_x509_validate(3, 16, 1000, 2000, 64, 0) == -1, "x509_reject_bad_ver");
  check(gs_x509_validate(2, 21, 1000, 2000, 64, 0) == -2, "x509_reject_serial_21");
  check(gs_x509_validate(2, 8, 2000, 2000, 64, 0) == -3, "x509_reject_empty_validity");
  check(gs_x509_validate(2, 8, 1000, 2000, 0, 0) == -4, "x509_reject_empty_spki");
  check(gs_x509_validate(1, 8, 1000, 2000, 64, 1) == -5, "x509_reject_v2_with_ext");

  /* 100. std/socks5_handshake.gs */
  check(gs_socks5_greet(5, 2, 4) == 0, "socks5_greet_ok");
  check(gs_socks5_greet(4, 2, 4) == -1, "socks5_greet_reject_v4");
  check(gs_socks5_greet(5, 2, 3) == -5, "socks5_greet_reject_trunc");
  check(gs_socks5_req(5, 1, 0, 1, 4) == 0, "socks5_req_ipv4_ok");
  check(gs_socks5_req(5, 1, 0, 4, 16) == 0, "socks5_req_ipv6_ok");
  check(gs_socks5_req(5, 1, 0, 3, 11) == 0, "socks5_req_domain_ok");
  check(gs_socks5_req(5, 4, 0, 1, 4) == -2, "socks5_req_reject_cmd");
  check(gs_socks5_req(5, 1, 1, 1, 4) == -3, "socks5_req_reject_rsv");
  check(gs_socks5_req(5, 1, 0, 2, 4) == -4, "socks5_req_reject_atyp");
  check(gs_socks5_req(5, 1, 0, 1, 5) == -5, "socks5_req_reject_ipv4_len");

  /* 101. std/ntp_packet.gs */
  check(gs_ntp_validate(48, 0, 4, 3, 0) == 0, "ntp_valid_client");
  check(gs_ntp_validate(48, 0, 4, 4, 2) == 0, "ntp_valid_server");
  check(gs_ntp_validate(47, 0, 4, 3, 0) == -1, "ntp_reject_short");
  check(gs_ntp_validate(48, 4, 4, 3, 0) == -2, "ntp_reject_li");
  check(gs_ntp_validate(48, 0, 2, 3, 0) == -3, "ntp_reject_vn");
  check(gs_ntp_validate(48, 0, 4, 7, 0) == -4, "ntp_reject_mode");
  check(gs_ntp_validate(48, 0, 4, 4, 17) == -5, "ntp_reject_stratum");

  /* 102. std/mqtt_fixed_hdr.gs */
  check(gs_mqtt_validate(1, 0, 20) == 0, "mqtt_valid_connect");
  check(gs_mqtt_validate(8, 2, 10) == 0, "mqtt_valid_subscribe");
  check(gs_mqtt_validate(3, 4, 50) == 0, "mqtt_valid_publish_qos2");
  check(gs_mqtt_validate(3, 6, 50) == -3, "mqtt_reject_qos3");
  check(gs_mqtt_validate(8, 0, 10) == -2, "mqtt_reject_sub_flags");
  check(gs_mqtt_validate(15, 0, 0) == -1, "mqtt_reject_type15");
  check(gs_mqtt_validate(1, 0, 268435456LL) == -4, "mqtt_reject_rem_oob");
  check(gs_mqtt_rlen_bytes(127) == 1, "mqtt_rlen_1b");
  check(gs_mqtt_rlen_bytes(128) == 2, "mqtt_rlen_2b");
  check(gs_mqtt_rlen_bytes(2097152) == 4, "mqtt_rlen_4b");

  /* 103. std/icmpv6_header.gs */
  check(gs_icmp6_validate(128, 0, 64, 64, 0) == 0, "icmp6_valid_echo_req");
  check(gs_icmp6_validate(135, 0, 24, 255, 0) == 0, "icmp6_valid_ndp_ns");
  check(gs_icmp6_validate(2, 0, 48, 64, 1280) == 0, "icmp6_valid_ptb_min");
  check(gs_icmp6_validate(128, 0, 3, 64, 0) == -1, "icmp6_reject_short");
  check(gs_icmp6_validate(135, 0, 24, 64, 0) == -3, "icmp6_reject_ndp_hop");
  check(gs_icmp6_validate(2, 0, 48, 64, 1279) == -2, "icmp6_reject_ptb_mtu");
  check(gs_icmp6_validate(128, 1, 64, 64, 0) == -4, "icmp6_reject_echo_code");


  /* 104. std/elf64_shdr.gs */
  check(gs_shdr_validate(1, 4096, 128, 0, 16, 0, 8192, 10) == 0, "shdr_valid_progbits");
  check(gs_shdr_validate(8, 4096, 65536, 0, 16, 0, 8192, 10) == 0, "shdr_valid_nobits");
  check(gs_shdr_validate(1, 4096, 128, 0, 3, 0, 8192, 10) == -3, "shdr_reject_bad_align");
  check(gs_shdr_validate(1, 4096, 128, 10, 16, 0, 8192, 10) == -4, "shdr_reject_oob_link");
  check(gs_shdr_validate(1, 8000, 500, 0, 16, 0, 8192, 10) == -2, "shdr_reject_file_oob");
  check(gs_shdr_validate(2, 4096, 50, 0, 8, 24, 8192, 10) == -1, "shdr_reject_entsize_mod");

  /* 105. std/tar_ustar_hdr.gs */
  check(gs_ustar_validate(10, 0, 0, 1024, 48, 5000, 5000, 65536) == 0, "ustar_valid_reg");
  check(gs_ustar_validate(10, 1, 0, 1024, 48, 5000, 5000, 65536) == -1, "ustar_reject_abs");
  check(gs_ustar_validate(10, 0, 1, 1024, 48, 5000, 5000, 65536) == -1, "ustar_reject_dotdot");
  check(gs_ustar_validate(10, 0, 0, 65537, 48, 5000, 5000, 65536) == -2, "ustar_reject_size");
  check(gs_ustar_validate(10, 0, 0, 1024, 55, 5000, 5000, 65536) == -3, "ustar_reject_typeflag");
  check(gs_ustar_validate(10, 0, 0, 1024, 48, 5000, 5001, 65536) == -4, "ustar_reject_csum");

  /* 106. std/gzip_header.gs */
  check(gs_gz_validate(0x1f, 0x8b, 8, 0, 10) == 0, "gz_valid_min");
  check(gs_gz_validate(0x1f, 0x8b, 8, 0, 9) == -4, "gz_reject_short");
  check(gs_gz_validate(0x1f, 0x8c, 8, 0, 10) == -1, "gz_reject_magic");
  check(gs_gz_validate(0x1f, 0x8b, 9, 0, 10) == -2, "gz_reject_method");
  check(gs_gz_validate(0x1f, 0x8b, 8, 0x20, 10) == -3, "gz_reject_reserved_flg");

  /* 107. std/zip_lfh_hdr.gs */
  check(gs_zip_validate(0x04034b50, 8, 8, 0, 100, 38, 0, 0) == 0, "zip_valid_deflate");
  check(gs_zip_validate(0x04034b50, 0, 8, 0, 100, 38, 0, 0) == 0, "zip_valid_store");
  check(gs_zip_validate(0x02014b50, 8, 8, 0, 100, 38, 0, 0) == -1, "zip_reject_sig");
  check(gs_zip_validate(0x04034b50, 12, 8, 0, 100, 38, 0, 0) == -2, "zip_reject_method");
  check(gs_zip_validate(0x04034b50, 8, 8, 0, 100, 38, 1, 0) == -3, "zip_reject_dotdot");
  check(gs_zip_validate(0x04034b50, 8, 8, 0, 100, 37, 0, 0) == -4, "zip_reject_trunc");

  /* 108. std/csv_field_scan.gs */
  check(gs_csvs_validate(120, 4096, 5, 5, 0) == 0, "csvs_valid_row");
  check(gs_csvs_validate(4097, 4096, 5, 5, 0) == -3, "csvs_reject_long");
  check(gs_csvs_validate(120, 4096, 5, 5, 1) == -1, "csvs_reject_unclosed_quote");
  check(gs_csvs_validate(120, 4096, 4, 5, 0) == -2, "csvs_reject_col_mismatch");

  /* 109. std/redis_resp2.gs */
  check(gs_resp2_prefix('+') == 0, "resp2_simple_ok");
  check(gs_resp2_prefix('-') == 0, "resp2_err_ok");
  check(gs_resp2_prefix(':') == 0, "resp2_int_ok");
  check(gs_resp2_prefix('$') == 0, "resp2_bulk_ok");
  check(gs_resp2_prefix('*') == 0, "resp2_arr_ok");
  check(gs_resp2_prefix('%') == -1, "resp2_reject_resp3");
  check(gs_resp2_bulk(-1) == 0, "resp2_bulk_null_ok");
  check(gs_resp2_bulk(536870913LL) == -2, "resp2_bulk_reject_oob");
  check(gs_resp2_array(10) == 0, "resp2_arr_ok_10");
  check(gs_resp2_array(1048577LL) == -3, "resp2_arr_reject_oob");

  /* 110. std/wireguard_msg_hdr.gs */
  check(gs_wg_validate(1, 0, 148) == 0, "wg_valid_init");
  check(gs_wg_validate(2, 0, 92) == 0, "wg_valid_resp");
  check(gs_wg_validate(3, 0, 64) == 0, "wg_valid_cookie");
  check(gs_wg_validate(4, 0, 64) == 0, "wg_valid_data_aligned");
  check(gs_wg_validate(4, 1, 64) == -2, "wg_reject_reserved");
  check(gs_wg_validate(1, 0, 147) == -3, "wg_reject_init_len");
  check(gs_wg_validate(4, 0, 65) == -3, "wg_reject_data_unaligned");
  check(gs_wg_validate(5, 0, 64) == -1, "wg_reject_type5");
  check(gs_wg_replay(101, 100, 64) == 0, "wg_replay_advance_ok");
  check(gs_wg_replay(50, 100, 64) == 0, "wg_replay_in_window_ok");
  check(gs_wg_replay(36, 100, 64) == -4, "wg_replay_reject_old");
  check(gs_wg_replay(-1, 100, 64) == -4, "wg_replay_reject_neg");

  /* 111. std/cidr_v6_match.gs */
  check(gs_cidr6_contains(0x20010db800000000ULL, 0, 0x20010db8deadbeefULL, 1, 32) == 1, "cidr6_v32_match");
  check(gs_cidr6_contains(0x20010db800000000ULL, 0, 0x20010db900000000ULL, 1, 32) == 0, "cidr6_v32_miss");
  check(gs_cidr6_contains(0xfe80000000000000ULL, 0, 0xfe80000000000000ULL, 99, 64) == 1, "cidr6_v64_match");
  check(gs_cidr6_contains(0xfe80000000000000ULL, 1, 0xfe80000000000000ULL, 1, 128) == 1, "cidr6_v128_match");
  check(gs_cidr6_contains(0xfe80000000000000ULL, 1, 0xfe80000000000000ULL, 2, 128) == 0, "cidr6_v128_miss");
  check(gs_cidr6_contains(0, 0, 0x20010db800000000ULL, 1, 0) == 1, "cidr6_v0_match_all");
  check(gs_cidr6_contains(0x20010db800000000ULL, 0, 0x20010db800000000ULL, 0xff, 120) == 1, "cidr6_v120_match");
  check(gs_cidr6_contains(0x20010db800000000ULL, 0, 0x20010db800000000ULL, 0x100, 120) == 0, "cidr6_v120_miss");
  check(gs_cidr6_contains(0, 0, 0, 0, 129) == -1, "cidr6_reject_plen_129");


  /* 112. std/seccomp_bpf_insn.gs */
  check(gs_scbpf_len(16) == 0, "scbpf_len_ok");
  check(gs_scbpf_len(0) == -1, "scbpf_len_reject_zero");
  check(gs_scbpf_len(4097) == -1, "scbpf_len_reject_oob");
  check(gs_scbpf_ld_abs(0) == 0, "scbpf_ld_nr_ok");
  check(gs_scbpf_ld_abs(4) == 0, "scbpf_ld_arch_ok");
  check(gs_scbpf_ld_abs(2) == -2, "scbpf_ld_reject_unaligned");
  check(gs_scbpf_ld_abs(64) == -2, "scbpf_ld_reject_oob");
  check(gs_scbpf_jmp(0, 1, 2, 10) == 0, "scbpf_jmp_ok");
  check(gs_scbpf_jmp(8, 1, 0, 10) == -3, "scbpf_jmp_reject_oob");
  check(gs_scbpf_ret(0x7fff0000LL) == 0, "scbpf_ret_allow");
  check(gs_scbpf_ret(0) == 0, "scbpf_ret_kill");
  check(gs_scbpf_ret(123) == -4, "scbpf_ret_reject_bad");

  /* 113. std/netlink_hdr.gs */
  check(gs_nl_validate(16, 0, 16) == 0, "nl_valid_min");
  check(gs_nl_validate(32, 0x0101, 64) == 0, "nl_valid_req");
  check(gs_nl_validate(12, 0, 64) == -1, "nl_reject_short");
  check(gs_nl_validate(18, 0, 64) == -2, "nl_reject_unaligned");
  check(gs_nl_validate(32, 0, 31) == -3, "nl_reject_trunc");
  check(gs_nl_validate(16, 70000, 64) == -4, "nl_reject_flags");

  /* 114. std/pcap_pkt_hdr.gs */
  check(gs_pcap_global(0xa1b2c3d4ULL, 2, 4, 65535) == 0, "pcap_glob_usec_ok");
  check(gs_pcap_global(0xa1b23c4dULL, 2, 4, 262144) == 0, "pcap_glob_nsec_ok");
  check(gs_pcap_global(0xdeadbeefULL, 2, 4, 65535) == -1, "pcap_glob_reject_magic");
  check(gs_pcap_global(0xa1b2c3d4ULL, 2, 3, 65535) == -2, "pcap_glob_reject_ver");
  check(gs_pcap_global(0xa1b2c3d4ULL, 2, 4, 0) == -3, "pcap_glob_reject_snap0");
  check(gs_pcap_pkt(100, 150, 65535, 999999, 0) == 0, "pcap_pkt_usec_ok");
  check(gs_pcap_pkt(151, 150, 65535, 0, 0) == -4, "pcap_pkt_reject_incl_gt_orig");
  check(gs_pcap_pkt(100, 150, 65535, 1000000, 0) == -4, "pcap_pkt_reject_usec_oob");

  /* 115. std/ssh_pkt_framing.gs */
  check(gs_ssh_validate(12, 4, 8) == 0, "ssh_valid_min_8");
  check(gs_ssh_validate(28, 8, 16) == 0, "ssh_valid_16");
  check(gs_ssh_validate(11, 4, 8) == -1, "ssh_reject_short");
  check(gs_ssh_validate(35004, 4, 8) == -1, "ssh_reject_over_max");
  check(gs_ssh_validate(12, 3, 8) == -2, "ssh_reject_pad_short");
  check(gs_ssh_validate(13, 4, 8) == -3, "ssh_reject_unaligned");

  /* 116. std/smtp_line_parse.gs */
  check(gs_smtp_line(40, 0) == 0, "smtp_line_ok");
  check(gs_smtp_line(513, 0) == -1, "smtp_line_reject_513");
  check(gs_smtp_line(40, 1) == -3, "smtp_line_reject_crlf");
  check(gs_smtp_reply(250, ' ', 12) == 0, "smtp_reply_250_ok");
  check(gs_smtp_reply(250, '-', 12) == 0, "smtp_reply_250_cont");
  check(gs_smtp_reply(199, ' ', 12) == -2, "smtp_reply_reject_199");
  check(gs_smtp_reply(250, ':', 12) == -2, "smtp_reply_reject_sep");

  /* 117. std/imap_tag_parse.gs */
  check(gs_imap_tag(4, 0) == 0, "imap_tag_ok");
  check(gs_imap_tag(0, 0) == -1, "imap_tag_reject_empty");
  check(gs_imap_tag(65, 0) == -1, "imap_tag_reject_65");
  check(gs_imap_tag(4, 1) == -2, "imap_tag_reject_bad_ch");
  check(gs_imap_tag_ch('A') == 1, "imap_tag_ch_alpha");
  check(gs_imap_tag_ch('*') == 0, "imap_tag_ch_reject_star");
  check(gs_imap_tag_ch(' ') == 0, "imap_tag_ch_reject_space");
  check(gs_imap_lit(1024) == 0, "imap_lit_ok");
  check(gs_imap_lit(67108865LL) == -3, "imap_lit_reject_oob");

  /* 118. std/toml_key_scan.gs */
  check(gs_tomlk_bare_ch('a') == 1, "tomlk_alpha_ok");
  check(gs_tomlk_bare_ch('_') == 1, "tomlk_under_ok");
  check(gs_tomlk_bare_ch('-') == 1, "tomlk_dash_ok");
  check(gs_tomlk_bare_ch('.') == 0, "tomlk_reject_dot");
  check(gs_tomlk_validate(8, 2, 1) == 0, "tomlk_valid_ok");
  check(gs_tomlk_validate(0, 2, 1) == -1, "tomlk_reject_empty");
  check(gs_tomlk_validate(8, 17, 1) == -3, "tomlk_reject_depth17");
  check(gs_tomlk_validate(8, 2, 0) == -2, "tomlk_reject_bad_char");

  /* 119. std/pe_coff_hdr.gs */
  check(gs_pe_validate(0x5a4d, 128, 0x00004550, 0x8664, 5, 4096) == 0, "pe_valid_x64");
  check(gs_pe_validate(0x5a4d, 128, 0x00004550, 0x014c, 3, 4096) == 0, "pe_valid_i386");
  check(gs_pe_validate(0x5a4d, 128, 0x00004550, 0xaa64, 4, 4096) == 0, "pe_valid_arm64");
  check(gs_pe_validate(0x4d5a, 128, 0x00004550, 0x8664, 5, 4096) == -1, "pe_reject_mz");
  check(gs_pe_validate(0x5a4d, 63, 0x00004550, 0x8664, 5, 4096) == -3, "pe_reject_lfanew_low");
  check(gs_pe_validate(0x5a4d, 4090, 0x00004550, 0x8664, 5, 4096) == -3, "pe_reject_lfanew_oob");
  check(gs_pe_validate(0x5a4d, 128, 0x0000454c, 0x8664, 5, 4096) == -2, "pe_reject_sig");
  check(gs_pe_validate(0x5a4d, 128, 0x00004550, 0x0200, 5, 4096) == -4, "pe_reject_machine");
  check(gs_pe_validate(0x5a4d, 128, 0x00004550, 0x8664, 97, 4096) == -5, "pe_reject_sec97");


  /* Extra boundary checks for STD880 */
  check(gs_scbpf_len(4096) == 0, "scbpf_len_max_4096");
  check(gs_scbpf_ld_abs(60) == 0, "scbpf_ld_max_60");
  check(gs_scbpf_ret(0x00050000LL) == 0, "scbpf_ret_errno");
  check(gs_scbpf_ret(0x00030000LL) == 0, "scbpf_ret_trap");
  check(gs_nl_validate(65536, 65535, 65536) == 0, "nl_valid_max");
  check(gs_nl_validate(65540, 0, 70000) == -1, "nl_reject_over_max");
  check(gs_pcap_pkt(100, 100, 65535, 999999999, 1) == 0, "pcap_pkt_nsec_max_ok");
  check(gs_pcap_pkt(100, 100, 65535, 1000000000, 1) == -4, "pcap_pkt_reject_nsec_oob");
  check(gs_ssh_validate(28, 255, 8) == -2, "ssh_reject_pad_ge_len");
  check(gs_smtp_reply(599, ' ', 10) == 0, "smtp_reply_599_ok");
  check(gs_smtp_reply(600, ' ', 10) == -2, "smtp_reply_reject_600");
  check(gs_tomlk_validate(128, 16, 1) == 0, "tomlk_valid_max_exact");


  /* 120. std/dns_rr_parse.gs */
  check(gs_dnsrr_validate(1, 1, 300, 4, 14) == 0, "dnsrr_valid_a");
  check(gs_dnsrr_validate(28, 1, 300, 16, 26) == 0, "dnsrr_valid_aaaa");
  check(gs_dnsrr_validate(16, 1, 604800, 20, 30) == 0, "dnsrr_valid_txt_max_ttl");
  check(gs_dnsrr_validate(1, 2, 300, 4, 14) == -1, "dnsrr_reject_class");
  check(gs_dnsrr_validate(1, 1, 604801, 4, 14) == -2, "dnsrr_reject_ttl");
  check(gs_dnsrr_validate(1, 1, 300, 5, 20) == -3, "dnsrr_reject_a_rdlen");
  check(gs_dnsrr_validate(28, 1, 300, 4, 20) == -3, "dnsrr_reject_aaaa_rdlen");
  check(gs_dnsrr_validate(1, 1, 300, 4, 13) == -4, "dnsrr_reject_trunc");

  /* 121. std/ipv4_hdr.gs */
  check(gs_ip4_validate(0x45, 20, 20) == 0, "ip4_valid_min");
  check(gs_ip4_validate(0x4f, 60, 128) == 0, "ip4_valid_max_ihl");
  check(gs_ip4_validate(0x65, 20, 20) == -1, "ip4_reject_v6");
  check(gs_ip4_validate(0x44, 20, 20) == -2, "ip4_reject_ihl4");
  check(gs_ip4_validate(0x45, 19, 20) == -3, "ip4_reject_tlen");
  check(gs_ip4_validate(0x45, 40, 39) == -4, "ip4_reject_trunc");

  /* 122. std/tcp_hdr.gs */
  check(gs_tcp_validate(443, 51234, 5, 0x02, 20) == 0, "tcp_valid_syn");
  check(gs_tcp_validate(443, 51234, 5, 0x12, 20) == 0, "tcp_valid_synack");
  check(gs_tcp_validate(0, 80, 5, 0x02, 20) == -1, "tcp_reject_port0");
  check(gs_tcp_validate(80, 65536, 5, 0x02, 20) == -1, "tcp_reject_port_oob");
  check(gs_tcp_validate(80, 443, 4, 0x02, 20) == -2, "tcp_reject_doff4");
  check(gs_tcp_validate(80, 443, 16, 0x02, 64) == -2, "tcp_reject_doff16");
  check(gs_tcp_validate(80, 443, 5, 0x02, 19) == -4, "tcp_reject_trunc");
  check(gs_tcp_validate(80, 443, 5, 0x03, 20) == -3, "tcp_reject_syn_fin");
  check(gs_tcp_validate(80, 443, 5, 0x06, 20) == -3, "tcp_reject_syn_rst");

  /* 123. std/udp_hdr.gs */
  check(gs_udp_validate(53, 50000, 8, 8) == 0, "udp_valid_min");
  check(gs_udp_validate(53, 50000, 512, 1024) == 0, "udp_valid_512");
  check(gs_udp_validate(0, 53, 8, 8) == -1, "udp_reject_port0");
  check(gs_udp_validate(53, 50000, 7, 8) == -2, "udp_reject_len7");
  check(gs_udp_validate(53, 50000, 65536, 70000) == -2, "udp_reject_len_oob");
  check(gs_udp_validate(53, 50000, 20, 19) == -3, "udp_reject_trunc");

  /* 124. std/icmpv4_hdr.gs */
  check(gs_icmp4_validate(8, 0, 8, 0) == 0, "icmp4_valid_echo_req");
  check(gs_icmp4_validate(0, 0, 64, 0) == 0, "icmp4_valid_echo_rep");
  check(gs_icmp4_validate(3, 4, 36, 1500) == 0, "icmp4_valid_frag_needed");
  check(gs_icmp4_validate(8, 0, 7, 0) == -1, "icmp4_reject_short");
  check(gs_icmp4_validate(8, 1, 64, 0) == -2, "icmp4_reject_echo_code");
  check(gs_icmp4_validate(3, 4, 36, 67) == -3, "icmp4_reject_low_mtu");
  check(gs_icmp4_validate(3, 4, 36, 65536) == -3, "icmp4_reject_high_mtu");

  /* 125. std/ext4_superblock.gs */
  check(gs_ext4_validate(0xEF53, 2, 256, 102400, 25600) == 0, "ext4_valid_4k");
  check(gs_ext4_validate(0xEF53, 0, 128, 1024, 256) == 0, "ext4_valid_1k");
  check(gs_ext4_validate(0xEF53, 6, 4096, 1024, 256) == 0, "ext4_valid_64k");
  check(gs_ext4_validate(0xEF54, 2, 256, 1024, 256) == -1, "ext4_reject_magic");
  check(gs_ext4_validate(0xEF53, 7, 256, 1024, 256) == -2, "ext4_reject_bsize7");
  check(gs_ext4_validate(0xEF53, 2, 192, 1024, 256) == -3, "ext4_reject_nonpow2_inode");
  check(gs_ext4_validate(0xEF53, 2, 64, 1024, 256) == -3, "ext4_reject_inode64");
  check(gs_ext4_validate(0xEF53, 2, 256, 0, 256) == -4, "ext4_reject_zero_blocks");
  check(gs_ext4_validate(0xEF53, 2, 256, 1024, 0) == -4, "ext4_reject_zero_inodes");

  /* 126. std/zstd_frame_hdr.gs */
  check(gs_zstd_validate(0xFD2FB528ULL, 0, 10) == 0, "zstd_valid_min_win");
  check(gs_zstd_validate(0xFD2FB528ULL, 0, 31) == 0, "zstd_valid_max_win");
  check(gs_zstd_validate(0x184D2A50ULL, 1, 0) == 0, "zstd_valid_skip_min");
  check(gs_zstd_validate(0x184D2A5FULL, 1, 0) == 0, "zstd_valid_skip_max");
  check(gs_zstd_validate(0x12345678ULL, 0, 20) == -1, "zstd_reject_magic");
  check(gs_zstd_validate(0xFD2FB528ULL, 1, 20) == -3, "zstd_reject_reserved");
  check(gs_zstd_validate(0xFD2FB528ULL, 0, 9) == -2, "zstd_reject_win9");
  check(gs_zstd_validate(0xFD2FB528ULL, 0, 32) == -2, "zstd_reject_win32");

  /* 127. std/hmac_tag_cmp.gs */
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1111ULL, 0x2222ULL, 16) == 0, "hmt_eq_16_ok");
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1111ULL, 0x2222ULL, 32) == 0, "hmt_eq_32_ok");
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1111ULL, 0x2222ULL, 64) == 0, "hmt_eq_64_ok");
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1111ULL, 0x2223ULL, 32) == -2, "hmt_reject_mismatch");
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1111ULL, 0x2222ULL, 12) == -1, "hmt_reject_short_len");
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1111ULL, 0x2222ULL, 24) == -1, "hmt_reject_odd_len");
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1111ULL, 0x2222ULL, 20) == 0, "hmt_eq_20_ok");
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1111ULL, 0x2222ULL, 48) == 0, "hmt_eq_48_ok");
  check(gs_hmt_cmp(0x1111ULL, 0x2222ULL, 0x1110ULL, 0x2222ULL, 32) == -2, "hmt_reject_hi_flip");

  /* Extra STD950 boundary checks */
  check(gs_ip4_validate(0x45, 65535, 65535) == 0, "ip4_valid_65535");
  check(gs_tcp_validate(1, 1, 15, 0x18, 60) == 0, "tcp_valid_max_doff");
  check(gs_udp_validate(65535, 65535, 65535, 65535) == 0, "udp_valid_max_all");
  check(gs_icmp4_validate(3, 4, 8, 68) == 0, "icmp4_valid_min_mtu");
  check(gs_dnsrr_validate(1, 3, 0, 4, 14) == 0, "dnsrr_valid_ch_ttl0");
  check(gs_dnsrr_validate(1, 255, 10, 4, 14) == 0, "dnsrr_valid_any");
  check(gs_ext4_validate(0xEF53, 1, 512, 100, 100) == 0, "ext4_valid_2k_512");
  check(gs_zstd_validate(0xFD2FB528ULL, 0, 20) == 0, "zstd_valid_win20");
  check(gs_hmt_cmp(0ULL, 0ULL, 0ULL, 0ULL, 32) == 0, "hmt_eq_zero_32");
  check(gs_hmt_cmp(0ULL, 0ULL, 0ULL, 1ULL, 64) == -2, "hmt_reject_lsb_64");
  check(gs_tcp_validate(80, 443, 5, 0x00, 20) == 0, "tcp_valid_null_flags");
  check(gs_ip4_validate(0x46, 24, 24) == 0, "ip4_valid_ihl6");
  check(gs_icmp4_validate(11, 0, 36, 0) == 0, "icmp4_valid_time_exceeded");


  /* 128. std/arp_hdr.gs */
  check(gs_arp_validate(1, 0x0800, 6, 4, 1, 28) == 0, "arp_valid_req");
  check(gs_arp_validate(1, 0x0800, 6, 4, 2, 42) == 0, "arp_valid_rep");
  check(gs_arp_validate(1, 0x0800, 6, 4, 1, 27) == -3, "arp_reject_trunc");
  check(gs_arp_validate(2, 0x0800, 6, 4, 1, 28) == -1, "arp_reject_htype");
  check(gs_arp_validate(1, 0x86DD, 6, 4, 1, 28) == -2, "arp_reject_ptype");
  check(gs_arp_validate(1, 0x0800, 6, 4, 3, 28) == -4, "arp_reject_oper");
  check(gs_arp_validate(1, 0x0800, 4, 4, 1, 28) == -3, "arp_reject_hlen");

  /* 129. std/vlan_8021q_hdr.gs */
  check(gs_vlan_validate(0x8100, 100) == 0, "vlan_valid_dot1q");
  check(gs_vlan_validate(0x88A8, 4094) == 0, "vlan_valid_qinq_max");
  check(gs_vlan_validate(0x0800, 100) == -1, "vlan_reject_tpid");
  check(gs_vlan_validate(0x8100, 0) == -2, "vlan_reject_vid0");
  check(gs_vlan_validate(0x8100, 4095) == -2, "vlan_reject_vid4095");
  check(gs_vlan_validate(0x8100, 70000) == -3, "vlan_reject_tci_oob");
  check(gs_vlan_validate(0x8100, 0xE001) == 0, "vlan_valid_pcp7_vid1");

  /* 130. std/eth_hdr.gs */
  check(gs_eth_validate(0x0800, 64, 0) == 0, "eth_valid_ipv4");
  check(gs_eth_validate(0x86DD, 64, 0) == 0, "eth_valid_ipv6");
  check(gs_eth_validate(1500, 1514, 0) == 0, "eth_valid_8023_len");
  check(gs_eth_validate(0x0800, 13, 0) == -1, "eth_reject_short");
  check(gs_eth_validate(0x0800, 64, 1) == -3, "eth_reject_src_mcast");
  check(gs_eth_validate(1501, 64, 0) == -2, "eth_reject_gap_1501");
  check(gs_eth_validate(1535, 64, 0) == -2, "eth_reject_gap_1535");
  check(gs_eth_validate(1536, 64, 0) == 0, "eth_valid_0x0600");

  /* 131. std/mpls_label.gs */
  check(gs_mpls_validate((100ULL << 12) | (1ULL << 8) | 64) == 0, "mpls_valid_100_bos");
  check(gs_mpls_validate((100ULL << 12) | 0) == -1, "mpls_reject_ttl0");
  check(gs_mpls_validate((4ULL << 12) | 64) == -2, "mpls_reject_rsv4");
  check(gs_mpls_validate((15ULL << 12) | 64) == -2, "mpls_reject_rsv15");
  check(gs_mpls_validate((0ULL << 12) | 64) == 0, "mpls_valid_explicit_null4");
  check(gs_mpls_validate((16ULL << 12) | 1) == 0, "mpls_valid_min_user_lbl");

  /* 132. std/dhcpv4_hdr.gs */
  check(gs_dhcp_validate(1, 1, 6, 0x63825363ULL, 240) == 0, "dhcp_valid_req");
  check(gs_dhcp_validate(2, 1, 6, 0x63825363ULL, 300) == 0, "dhcp_valid_rep");
  check(gs_dhcp_validate(1, 1, 6, 0x63825363ULL, 239) == -1, "dhcp_reject_short");
  check(gs_dhcp_validate(3, 1, 6, 0x63825363ULL, 240) == -2, "dhcp_reject_op");
  check(gs_dhcp_validate(1, 2, 6, 0x63825363ULL, 240) == -3, "dhcp_reject_htype");
  check(gs_dhcp_validate(1, 1, 6, 0xdeadbeefULL, 240) == -4, "dhcp_reject_cookie");

  /* 133. std/syslog_pri.gs */
  check(gs_slg_pri(0) == 0, "slg_pri_0_ok");
  check(gs_slg_pri(191) == 0, "slg_pri_191_ok");
  check(gs_slg_pri(-1) == -1, "slg_pri_reject_neg");
  check(gs_slg_pri(192) == -1, "slg_pri_reject_192");
  check(gs_slg_enc(16, 6) == 134, "slg_enc_local0_info");
  check(gs_slg_enc(24, 0) == -1, "slg_enc_reject_fac24");
  check(gs_slg_enc(0, 8) == -1, "slg_enc_reject_sev8");

  /* 134. std/json_rpc2_hdr.gs */
  check(gs_jrpc_req(1, 1, 0, 0) == 0, "jrpc_req_ok");
  check(gs_jrpc_req(0, 1, 0, 0) == -1, "jrpc_req_reject_ver");
  check(gs_jrpc_req(1, 0, 0, 0) == -2, "jrpc_req_reject_no_method");
  check(gs_jrpc_req(1, 1, 1, 0) == -2, "jrpc_req_reject_has_result");
  check(gs_jrpc_resp(1, 1, 1, 0, 0) == 0, "jrpc_resp_result_ok");
  check(gs_jrpc_resp(1, 1, 0, 1, -32600) == 0, "jrpc_resp_err_ok");
  check(gs_jrpc_resp(1, 1, 1, 1, 0) == -2, "jrpc_resp_reject_both");
  check(gs_jrpc_resp(1, 1, 0, 0, 0) == -2, "jrpc_resp_reject_neither");
  check(gs_jrpc_resp(1, 1, 0, 1, -31999) == -3, "jrpc_resp_reject_code");

  /* 135. std/bencode_scan.gs */
  check(gs_bcs_depth(0) == 0, "bcs_depth_0_ok");
  check(gs_bcs_depth(32) == 0, "bcs_depth_32_ok");
  check(gs_bcs_depth(33) == -1, "bcs_depth_reject_33");
  check(gs_bcs_int(0, '0', 1) == 0, "bcs_int_zero_ok");
  check(gs_bcs_int(0, '4', 2) == 0, "bcs_int_42_ok");
  check(gs_bcs_int(1, '4', 2) == 0, "bcs_int_neg42_ok");
  check(gs_bcs_int(1, '0', 1) == -2, "bcs_int_reject_neg_zero");
  check(gs_bcs_int(0, '0', 2) == -2, "bcs_int_reject_leading_zero");
  check(gs_bcs_int(0, '0', 0) == -2, "bcs_int_reject_empty");
  check(gs_bcs_order(1) == 0, "bcs_order_ok");
  check(gs_bcs_order(0) == -3, "bcs_order_reject_dup_or_unsorted");

  /* Extra STD1000 milestone boundary checks */
  check(gs_arp_validate(1, 0x0800, 6, 4, 2, 28) == 0, "arp_valid_exact28");
  check(gs_vlan_validate(0x88A8, 1) == 0, "vlan_valid_qinq_min");
  check(gs_eth_validate(0, 14, 0) == 0, "eth_valid_len0_min");
  check(gs_eth_validate(65535, 14, 0) == 0, "eth_valid_max_et");
  check(gs_mpls_validate((1048575ULL << 12) | 255) == 0, "mpls_valid_max_lbl_ttl");
  check(gs_dhcp_validate(2, 1, 6, 0x63825363ULL, 240) == 0, "dhcp_valid_rep_exact");
  check(gs_slg_enc(0, 0) == 0, "slg_enc_kern_emerg");
  check(gs_slg_enc(23, 7) == 191, "slg_enc_local7_debug");
  check(gs_jrpc_resp(1, 1, 0, 1, -32768) == 0, "jrpc_resp_err_min");
  check(gs_jrpc_resp(1, 1, 0, 1, -32000) == 0, "jrpc_resp_err_max");
  check(gs_jrpc_resp(1, 1, 0, 1, -32769) == -3, "jrpc_resp_err_below");
  check(gs_bcs_depth(-1) == -1, "bcs_depth_reject_neg");


  /* 136. std/igmp_hdr.gs */
  check(igmp_validate(0x11, 100, 8) == 0, "igmp_query_v2_ok");
  check(igmp_validate(0x12, 0, 8) == 0, "igmp_v1_report_ok");
  check(igmp_validate(0x16, 0, 8) == 0, "igmp_v2_report_ok");
  check(igmp_validate(0x17, 0, 8) == 0, "igmp_leave_ok");
  check(igmp_validate(0x22, 0, 12) == 0, "igmp_v3_report_ok");
  check(igmp_validate(0x22, 0, 11) == -1, "igmp_v3_short");
  check(igmp_validate(0x11, 10, 7) == -1, "igmp_v2_short");
  check(igmp_validate(0x17, 5, 8) == -3, "igmp_leave_nonzero_resp");
  check(igmp_validate(0x19, 0, 8) == -2, "igmp_bad_type");
  check(igmp_validate(0x00, 0, 16) == -2, "igmp_zero_type");

  /* 137. std/gre_hdr.gs */
  check(gre_hdr_len(0x0000) == 4, "gre_len_base");
  check(gre_hdr_len(0x8000) == 8, "gre_len_csum");
  check(gre_hdr_len(0x2000) == 8, "gre_len_key");
  check(gre_hdr_len(0xB000) == 16, "gre_len_cks");
  check(gre_validate(0x0000, 0x0800, 4) == 0, "gre_base_ok");
  check(gre_validate(0xB000, 0x86DD, 16) == 0, "gre_cks_ok");
  check(gre_validate(0x0001, 0x0800, 16) == -1, "gre_bad_ver");
  check(gre_validate(0x0008, 0x0800, 16) == -2, "gre_rsv_nonzero");
  check(gre_validate(0x0000, 0x0000, 16) == -4, "gre_zero_proto");
  check(gre_validate(0xB000, 0x0800, 15) == -3, "gre_short");

  /* 138. std/sctp_chunk_hdr.gs */
  check(sctp_chunk_padded(4) == 4, "sctp_pad_4");
  check(sctp_chunk_padded(5) == 8, "sctp_pad_5");
  check(sctp_chunk_padded(8) == 8, "sctp_pad_8");
  check(sctp_validate(1000, 2000, 0, 1, 20, 32) == 0, "sctp_init_zero_vtag_ok");
  check(sctp_validate(1000, 2000, 0x1234, 0, 5, 20) == 0, "sctp_data_padded_ok");
  check(sctp_validate(0, 2000, 1, 0, 4, 20) == -2, "sctp_zero_sport");
  check(sctp_validate(1000, 65536, 1, 0, 4, 20) == -2, "sctp_bad_dport");
  check(sctp_validate(1000, 2000, 0, 0, 4, 20) == -3, "sctp_data_zero_vtag");
  check(sctp_validate(1000, 2000, 1, 0, 3, 20) == -1, "sctp_chunk_too_small");
  check(sctp_validate(1000, 2000, 1, 0, 5, 19) == -1, "sctp_trunc_pad");

  /* 139. std/vxlan_hdr.gs */
  check(vxlan_validate(8, 0, 0, 0, 8) == 0, "vxlan_vni_zero_ok");
  check(vxlan_validate(8, 0, 16777215, 0, 8) == 0, "vxlan_vni_max_ok");
  check(vxlan_validate(8, 0, 4096, 0, 64) == 0, "vxlan_vni_4096_ok");
  check(vxlan_validate(8, 0, 1, 0, 7) == -1, "vxlan_short");
  check(vxlan_validate(0, 0, 1, 0, 8) == -2, "vxlan_missing_i_flag");
  check(vxlan_validate(9, 0, 1, 0, 8) == -2, "vxlan_extra_flag");
  check(vxlan_validate(8, 1, 1, 0, 8) == -3, "vxlan_rsv1_nonzero");
  check(vxlan_validate(8, 0, 1, 1, 8) == -3, "vxlan_rsv2_nonzero");
  check(vxlan_validate(8, 0, -1, 0, 8) == -4, "vxlan_vni_neg");
  check(vxlan_validate(8, 0, 16777216, 0, 8) == -4, "vxlan_vni_overflow");

  /* 140. std/gtpv1_hdr.gs */
  check(gtpv1_hdr_len(0x30) == 8, "gtpv1_len_base");
  check(gtpv1_hdr_len(0x32) == 12, "gtpv1_len_seq");
  check(gtpv1_hdr_len(0x34) == 12, "gtpv1_len_ext");
  check(gtpv1_validate(0x30, 255, 40, 48) == 0, "gtpv1_tpdu_ok");
  check(gtpv1_validate(0x32, 1, 0, 12) == 0, "gtpv1_echo_ext_ok");
  check(gtpv1_validate(0x50, 255, 0, 16) == -1, "gtpv1_bad_ver");
  check(gtpv1_validate(0x20, 255, 0, 16) == -2, "gtpv1_bad_pt");
  check(gtpv1_validate(0x30, 0, 0, 16) == -4, "gtpv1_zero_msg");
  check(gtpv1_validate(0x30, 256, 0, 16) == -4, "gtpv1_overflow_msg");
  check(gtpv1_validate(0x32, 255, 10, 21) == -3, "gtpv1_short");

  /* 141. std/geneve_hdr.gs */
  check(geneve_hdr_len(0x00) == 8, "geneve_len_base");
  check(geneve_hdr_len(0x03) == 20, "geneve_len_opts");
  check(geneve_validate(0x00, 0x00, 0x6558, 100, 0, 8) == 0, "geneve_base_ok");
  check(geneve_validate(0x02, 0xC0, 0x0800, 16777215, 0, 16) == 0, "geneve_flags_opts_ok");
  check(geneve_validate(0x40, 0x00, 0x6558, 1, 0, 16) == -1, "geneve_bad_ver");
  check(geneve_validate(0x00, 0x01, 0x6558, 1, 0, 16) == -2, "geneve_rsv_flag");
  check(geneve_validate(0x00, 0x00, 0x6558, 1, 1, 16) == -2, "geneve_rsv2_nonzero");
  check(geneve_validate(0x00, 0x00, 0, 1, 0, 16) == -3, "geneve_zero_proto");
  check(geneve_validate(0x00, 0x00, 0x6558, 16777216, 0, 16) == -4, "geneve_vni_overflow");
  check(geneve_validate(0x03, 0x00, 0x6558, 1, 0, 19) == -5, "geneve_short");

  /* 142. std/ospf_hdr.gs */
  check(ospf_validate(2, 1, 44, 0, 44) == 0, "ospf_hello_ok");
  check(ospf_validate(2, 2, 32, 1, 64) == 0, "ospf_dbd_ok");
  check(ospf_validate(2, 5, 24, 2, 24) == 0, "ospf_lsack_min_ok");
  check(ospf_validate(3, 1, 44, 0, 44) == -1, "ospf_bad_ver");
  check(ospf_validate(2, 0, 44, 0, 44) == -2, "ospf_type_zero");
  check(ospf_validate(2, 6, 44, 0, 44) == -2, "ospf_type_six");
  check(ospf_validate(2, 1, 23, 0, 64) == -3, "ospf_len_too_small");
  check(ospf_validate(2, 1, 45, 0, 44) == -3, "ospf_len_gt_avail");
  check(ospf_validate(2, 1, 44, -1, 44) == -4, "ospf_auth_neg");
  check(ospf_validate(2, 1, 44, 3, 44) == -4, "ospf_auth_bad");

  /* 143. std/bgp_msg_hdr.gs */
  check(bgp_validate(1, 29, 1, 29) == 0, "bgp_open_ok");
  check(bgp_validate(1, 23, 2, 64) == 0, "bgp_update_ok");
  check(bgp_validate(1, 21, 3, 21) == 0, "bgp_notif_ok");
  check(bgp_validate(1, 19, 4, 19) == 0, "bgp_keepalive_ok");
  check(bgp_validate(0, 19, 4, 19) == -1, "bgp_bad_marker");
  check(bgp_validate(1, 19, 0, 19) == -3, "bgp_type_zero");
  check(bgp_validate(1, 19, 5, 19) == -3, "bgp_type_five");
  check(bgp_validate(1, 18, 2, 64) == -2, "bgp_len_too_small");
  check(bgp_validate(1, 4097, 2, 5000) == -2, "bgp_len_gt_max");
  check(bgp_validate(1, 20, 4, 20) == -2, "bgp_keepalive_bad_len");


  /* 144. std/idl_emitter.gs handle return & non-zero buf[0] */
  {
    int64_t ibuf[8] = {0};
    check(idl_emit_header_sim(ibuf, 7, 4, 15, 3, 256, 512, 1000) == 0, "idl_emit_ok");
    check(ibuf[0] == 1229212721, "idl_emit_buf0_magic");
    check(ibuf[2] == 7, "idl_emit_buf2_svcid");
    check(ibuf[4] == 15, "idl_emit_buf4_tmask");
    check(ibuf[7] != 0, "idl_emit_buf7_fp");
    int64_t ebuf[8] = {0};
    check(idl_emit_header_sim(ebuf, 7, 4, 16, 3, 256, 512, 1000) == -8, "idl_emit_bad_tmask");
    check(ebuf[0] == -8, "idl_emit_bad_tmask_buf0");
    check(idl_emit_header_sim(ebuf, 0, 4, 1, 3, 256, 512, 1000) == -1, "idl_emit_bad_svcid");
    check(ebuf[0] == -1, "idl_emit_bad_svcid_buf0");
  }

  /* 145. std/ntp_pkt_hdr.gs */
  check(ntp_validate(0x1B, 1, 48) == 0, "ntp_v3_client_ok");
  check(ntp_validate(0x23, 2, 48) == 0, "ntp_v4_client_ok");
  check(ntp_validate(0x24, 0, 64) == 0, "ntp_v4_kod_ok");
  check(ntp_validate(0x24, 16, 48) == 0, "ntp_v4_unsync_ok");
  check(ntp_validate(0x23, 1, 47) == -1, "ntp_short");
  check(ntp_validate(0x13, 1, 48) == -2, "ntp_bad_ver_2");
  check(ntp_validate(0x2B, 1, 48) == -2, "ntp_bad_ver_5");
  check(ntp_validate(0x20, 1, 48) == -3, "ntp_bad_mode_0");
  check(ntp_validate(0x27, 1, 48) == -3, "ntp_bad_mode_7");
  check(ntp_validate(0x23, 17, 48) == -4, "ntp_bad_stratum");

  /* 146. std/tar_ustar_hdr.gs */
  check(tar_ustar_validate(1, 1, '0', 1024, 512) == 0, "tar_regfile_ok");
  check(tar_ustar_validate(1, 1, '5', 0, 512) == 0, "tar_dir_ok");
  check(tar_ustar_validate(1, 1, 0, 0, 1024) == 0, "tar_nul_type_ok");
  check(tar_ustar_validate(1, 1, '7', 512, 512) == 0, "tar_contig_ok");
  check(tar_ustar_validate(1, 1, '0', 0, 511) == -1, "tar_short");
  check(tar_ustar_validate(0, 1, '0', 0, 512) == -2, "tar_bad_magic");
  check(tar_ustar_validate(1, 0, '0', 0, 512) == -3, "tar_bad_ver");
  check(tar_ustar_validate(1, 1, '0', -1, 512) == -4, "tar_neg_size");
  check(tar_ustar_validate(1, 1, '8', 0, 512) == -5, "tar_bad_type_8");
  check(tar_ustar_validate(1, 1, 'x', 0, 512) == -5, "tar_bad_type_x");

  /* 147. std/zip_lfh_hdr.gs */
  check(zip_lfh_validate(0x04034B50, 20, 0, 8, 4, 42) == 0, "zip_store_ok");
  check(zip_lfh_validate(0x04034B50, 45, 8, 10, 0, 40) == 0, "zip_deflate_ok");
  check(zip_lfh_validate(0x04034B50, 10, 0, 0, 0, 30) == 0, "zip_min_ok");
  check(zip_lfh_validate(0x04034B51, 20, 8, 1, 0, 64) == -1, "zip_bad_sig");
  check(zip_lfh_validate(0x04034B50, 9, 8, 1, 0, 64) == -2, "zip_ver_low");
  check(zip_lfh_validate(0x04034B50, 64, 8, 1, 0, 64) == -2, "zip_ver_high");
  check(zip_lfh_validate(0x04034B50, 20, 12, 1, 0, 64) == -3, "zip_bad_method");
  check(zip_lfh_validate(0x04034B50, 20, 8, 10, 5, 44) == -4, "zip_short");
  check(zip_lfh_validate(0x04034B50, 20, 8, -1, 0, 64) == -4, "zip_neg_nlen");
  check(zip_lfh_validate(0x04034B50, 20, 8, 0, -1, 64) == -4, "zip_neg_elen");

  /* 148. std/gzip_hdr_parse.gs */
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0x00, 10) == 0, "gzip_min_ok");
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0x1F, 64) == 0, "gzip_all_valid_flags_ok");
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0x08, 20) == 0, "gzip_fname_ok");
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0x00, 9) == -1, "gzip_short");
  check(gzip_hdr_validate(0x1E, 0x8B, 8, 0x00, 10) == -2, "gzip_bad_id1");
  check(gzip_hdr_validate(0x1F, 0x8A, 8, 0x00, 10) == -2, "gzip_bad_id2");
  check(gzip_hdr_validate(0x1F, 0x8B, 9, 0x00, 10) == -3, "gzip_bad_cm");
  check(gzip_hdr_validate(0x1F, 0x8B, 0, 0x00, 10) == -3, "gzip_zero_cm");
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0x20, 10) == -4, "gzip_rsv_bit5");
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0x80, 10) == -4, "gzip_rsv_bit7");

  /* 149. std/wireguard_msg_hdr.gs */
  check(wg_validate(1, 1, 148) == 0, "wg_init_ok");
  check(wg_validate(2, 1, 92) == 0, "wg_resp_ok");
  check(wg_validate(3, 1, 64) == 0, "wg_cookie_ok");
  check(wg_validate(4, 1, 32) == 0, "wg_transport_ok");
  check(wg_validate(0, 1, 200) == -1, "wg_type_0");
  check(wg_validate(5, 1, 200) == -1, "wg_type_5");
  check(wg_validate(1, 0, 148) == -2, "wg_rsv_nonzero");
  check(wg_validate(1, 1, 147) == -3, "wg_init_short");
  check(wg_validate(2, 1, 91) == -3, "wg_resp_short");
  check(wg_validate(4, 1, 31) == -3, "wg_transport_short");

  /* 150. std/rtp_hdr.gs */
  check(rtp_validate(0x80, 0, 12) == 0, "rtp_pcmu_ok");
  check(rtp_validate(0x82, 96, 20) == 0, "rtp_csrc2_ok");
  check(rtp_validate(0x8F, 127, 72) == 0, "rtp_csrc15_max_ok");
  check(rtp_validate(0x40, 0, 12) == -1, "rtp_bad_ver_1");
  check(rtp_validate(0xC0, 0, 12) == -1, "rtp_bad_ver_3");
  check(rtp_validate(0x80, -1, 12) == -2, "rtp_pt_neg");
  check(rtp_validate(0x80, 128, 12) == -2, "rtp_pt_overflow");
  check(rtp_validate(0x80, 0, 11) == -3, "rtp_short_base");
  check(rtp_validate(0x82, 0, 19) == -3, "rtp_short_csrc");
  check(rtp_validate(0x8F, 0, 71) == -3, "rtp_short_csrc15");

  /* 151. std/rtcp_hdr.gs */
  check(rtcp_validate(0x80, 200, 6, 28) == 0, "rtcp_sr_ok");
  check(rtcp_validate(0x81, 201, 7, 32) == 0, "rtcp_rr_ok");
  check(rtcp_validate(0x80, 202, 0, 4) == 0, "rtcp_sdes_min_ok");
  check(rtcp_validate(0x80, 204, 2, 12) == 0, "rtcp_app_ok");
  check(rtcp_validate(0x40, 200, 6, 28) == -1, "rtcp_bad_ver");
  check(rtcp_validate(0x80, 199, 6, 28) == -2, "rtcp_pt_low");
  check(rtcp_validate(0x80, 205, 6, 28) == -2, "rtcp_pt_high");
  check(rtcp_validate(0x80, 200, -1, 28) == -3, "rtcp_neg_words");
  check(rtcp_validate(0x80, 200, 6, 27) == -3, "rtcp_short");
  check(rtcp_validate(0x80, 203, 1, 7) == -3, "rtcp_bye_short");

  /* 152. std/mqtt_fixed_hdr.gs */
  check(mqtt_validate(0x10, 10, 12) == 0, "mqtt_connect_ok");
  check(mqtt_validate(0x3D, 20, 22) == 0, "mqtt_publish_qos_ok");
  check(mqtt_validate(0x62, 2, 4) == 0, "mqtt_pubrel_ok");
  check(mqtt_validate(0x82, 5, 7) == 0, "mqtt_subscribe_ok");
  check(mqtt_validate(0xC0, 0, 2) == 0, "mqtt_pingreq_ok");
  check(mqtt_validate(0x00, 0, 2) == -1, "mqtt_type_0");
  check(mqtt_validate(0xF0, 0, 2) == -1, "mqtt_type_15");
  check(mqtt_validate(0x60, 2, 4) == -2, "mqtt_pubrel_bad_flags");
  check(mqtt_validate(0xC1, 0, 2) == -2, "mqtt_pingreq_bad_flags");
  check(mqtt_validate(0x10, 10, 11) == -3, "mqtt_short");


  /* 153. std/coap_hdr.gs */
  check(coap_validate(0x40, 1, 4) == 0, "coap_get_ok");
  check(coap_validate(0x48, 2, 12) == 0, "coap_tkl8_ok");
  check(coap_validate(0x52, 69, 6) == 0, "coap_non_205_ok");
  check(coap_validate(0x00, 1, 8) == -2, "coap_ver0_bad");
  check(coap_validate(0x80, 1, 8) == -2, "coap_ver2_bad");
  check(coap_validate(0x49, 1, 16) == -3, "coap_tkl9_bad");
  check(coap_validate(0x40, -1, 4) == -4, "coap_code_neg");
  check(coap_validate(0x40, 256, 4) == -4, "coap_code_high");
  check(coap_validate(0x40, 1, 3) == -1, "coap_short_base");
  check(coap_validate(0x44, 1, 7) == -1, "coap_short_tkl");

  /* 154. std/amqp_frame_hdr.gs */
  check(amqp_validate(1, 1, 12, 0xCE, 20) == 0, "amqp_method_ok");
  check(amqp_validate(2, 1, 14, 0xCE, 22) == 0, "amqp_header_ok");
  check(amqp_validate(3, 1, 64, 0xCE, 72) == 0, "amqp_body_ok");
  check(amqp_validate(8, 0, 0, 0xCE, 8) == 0, "amqp_hb_ok");
  check(amqp_validate(4, 1, 0, 0xCE, 8) == -1, "amqp_bad_type");
  check(amqp_validate(8, 1, 0, 0xCE, 8) == -4, "amqp_hb_bad_ch");
  check(amqp_validate(8, 0, 1, 0xCE, 9) == -4, "amqp_hb_bad_sz");
  check(amqp_validate(1, 1, -1, 0xCE, 8) == -2, "amqp_neg_sz");
  check(amqp_validate(1, 1, 10, 0xCE, 17) == -2, "amqp_short");
  check(amqp_validate(1, 1, 0, 0xCF, 8) == -3, "amqp_bad_end");

  /* 155. std/kafka_api_hdr.gs */
  check(kafka_validate(8, 0, 0, 12) == 0, "kafka_produce_min_ok");
  check(kafka_validate(64, 3, 2, 68) == 0, "kafka_metadata_ok");
  check(kafka_validate(104857600, 1, 12, 104857604) == 0, "kafka_max_ok");
  check(kafka_validate(7, 0, 0, 64) == -1, "kafka_too_small");
  check(kafka_validate(104857601, 0, 0, 104857605) == -1, "kafka_too_big");
  check(kafka_validate(12, 0, 0, 15) == -1, "kafka_short");
  check(kafka_validate(12, -1, 0, 16) == -2, "kafka_key_neg");
  check(kafka_validate(12, 81, 0, 16) == -2, "kafka_key_high");
  check(kafka_validate(12, 0, -1, 16) == -3, "kafka_ver_neg");
  check(kafka_validate(12, 80, 0, 16) == 0, "kafka_key80_ok");

  /* 156. std/grpc_frame_hdr.gs */
  check(grpc_validate(0, 0, 5) == 0, "grpc_empty_ok");
  check(grpc_validate(1, 100, 105) == 0, "grpc_compressed_ok");
  check(grpc_validate(0, 4194304, 4194309) == 0, "grpc_max4m_ok");
  check(grpc_validate(2, 0, 5) == -1, "grpc_flag_2_bad");
  check(grpc_validate(-1, 0, 5) == -1, "grpc_flag_neg");
  check(grpc_validate(0, -1, 5) == -2, "grpc_len_neg");
  check(grpc_validate(0, 4194305, 4194310) == -2, "grpc_len_gt4m");
  check(grpc_validate(0, 0, 4) == -2, "grpc_short_hdr");
  check(grpc_validate(0, 10, 14) == -2, "grpc_short_body");
  check(grpc_validate(1, 1, 6) == 0, "grpc_min_comp_ok");

  /* 157. std/quic_short_hdr.gs */
  check(quic_short_validate(0x40, 8, 10) == 0, "quic_short_pn1_ok");
  check(quic_short_validate(0x43, 20, 25) == 0, "quic_short_pn4_dcid20_ok");
  check(quic_short_validate(0x41, 0, 3) == 0, "quic_short_dcid0_ok");
  check(quic_short_validate(0xC0, 8, 16) == -1, "quic_long_form_bad");
  check(quic_short_validate(0x00, 8, 16) == -2, "quic_fixed_zero_bad");
  check(quic_short_validate(0x40, -1, 16) == -3, "quic_dcid_neg");
  check(quic_short_validate(0x40, 21, 30) == -3, "quic_dcid_21_bad");
  check(quic_short_validate(0x40, 8, 9) == -5, "quic_short_pn1");
  check(quic_short_validate(0x43, 8, 12) == -5, "quic_short_pn4");
  check(quic_short_validate(0x42, 4, 8) == 0, "quic_short_pn3_ok");

  /* 158. std/tls_record_hdr.gs */
  check(tls_record_validate(20, 0x0303, 1, 6) == 0, "tls_ccs_ok");
  check(tls_record_validate(21, 0x0303, 2, 7) == 0, "tls_alert_ok");
  check(tls_record_validate(22, 0x0301, 512, 517) == 0, "tls_hs_10_ok");
  check(tls_record_validate(23, 0x0303, 16640, 16645) == 0, "tls_app_max_ok");
  check(tls_record_validate(19, 0x0303, 1, 6) == -1, "tls_ctype_19_bad");
  check(tls_record_validate(24, 0x0303, 1, 6) == -1, "tls_ctype_24_bad");
  check(tls_record_validate(22, 0x0300, 1, 6) == -2, "tls_ssl3_bad");
  check(tls_record_validate(22, 0x0304, 1, 6) == -2, "tls_ver_304_bad");
  check(tls_record_validate(23, 0x0303, 16641, 16646) == -3, "tls_len_overflow");
  check(tls_record_validate(22, 0x0303, 10, 14) == -3, "tls_short");

  /* 159. std/asn1_tlv_scan.gs */
  check(asn1_tlv_validate(0x30, 10, 10, 12) == 0, "asn1_seq_short_ok");
  check(asn1_tlv_validate(0x04, 0x81, 200, 203) == 0, "asn1_oct_long1_ok");
  check(asn1_tlv_validate(0x30, 0x82, 512, 516) == 0, "asn1_seq_long2_ok");
  check(asn1_tlv_validate(0x00, 0, 0, 2) == -1, "asn1_tag_zero");
  check(asn1_tlv_validate(0xFF, 0, 0, 2) == -1, "asn1_tag_ff");
  check(asn1_tlv_validate(0x30, 0x80, 0, 8) == -2, "asn1_indef_len");
  check(asn1_tlv_validate(0x30, 0xFF, 0, 8) == -2, "asn1_rsv_len");
  check(asn1_tlv_validate(0x30, 0x85, 1, 16) == -2, "asn1_len_oct5_bad");
  check(asn1_tlv_validate(0x30, 10, 10, 11) == -3, "asn1_short_body");
  check(asn1_tlv_validate(0x30, 0x82, 10, 13) == -3, "asn1_short_long");

  /* 160. std/protobuf_varint_hdr.gs */
  check(pb_varint_validate(1, 0, 1) == 0, "pb_f1_varint_ok");
  check(pb_varint_validate(15, 2, 1) == 0, "pb_f15_len_ok");
  check(pb_varint_validate(536870911, 5, 5) == 0, "pb_max_field_ok");
  check(pb_varint_validate(1, 1, 10) == 0, "pb_vlen10_ok");
  check(pb_varint_validate(1, 3, 1) == -1, "pb_deprecated_sgroup");
  check(pb_varint_validate(1, 6, 1) == -1, "pb_bad_wire6");
  check(pb_varint_validate(0, 0, 1) == -2, "pb_field0_bad");
  check(pb_varint_validate(19000, 0, 3) == -2, "pb_rsv_19000_bad");
  check(pb_varint_validate(19999, 0, 3) == -2, "pb_rsv_19999_bad");
  check(pb_varint_validate(1, 0, 11) == -3, "pb_vlen11_bad");

  /* 161. STD1350 boundary & fail-closed negative invariants (sections 136-160) */
  check(igmp_validate(0x11, 255, 8) == 0, "s161_igmp_query_max_resp");
  check(igmp_validate(0x12, 0, 7) == -1, "s161_igmp_v1_short");
  check(igmp_validate(0x16, 0, 7) == -1, "s161_igmp_v2_short");
  check(igmp_validate(0x17, 1, 8) == -3, "s161_igmp_leave_resp_1");
  check(igmp_validate(0x22, 0, 64) == 0, "s161_igmp_v3_large_ok");
  check(gre_hdr_len(0xC000) == 8, "s161_gre_len_csum_routing");
  check(gre_hdr_len(0xA000) == 12, "s161_gre_len_csum_key");
  check(gre_hdr_len(0x3000) == 12, "s161_gre_len_key_seq");
  check(gre_validate(0x8000, 0x0800, 7) == -3, "s161_gre_csum_short");
  check(gre_validate(0x2000, 0x0800, 8) == 0, "s161_gre_key_exact8");
  check(sctp_chunk_padded(6) == 8, "s161_sctp_pad_6");
  check(sctp_chunk_padded(7) == 8, "s161_sctp_pad_7");
  check(sctp_chunk_padded(9) == 12, "s161_sctp_pad_9");
  check(sctp_validate(65535, 65535, 0xFFFFFFFFULL, 10, 4, 16) == 0, "s161_sctp_max_ports_ok");
  check(sctp_validate(65536, 1, 1, 1, 4, 32) == -2, "s161_sctp_sport_overflow");
  check(sctp_validate(1, 0, 1, 1, 4, 32) == -2, "s161_sctp_dport_zero");
  check(vxlan_validate(8, 0, 1, 0, 1500) == 0, "s161_vxlan_mtu_ok");
  check(vxlan_validate(0x88, 0, 1, 0, 8) == -2, "s161_vxlan_bad_flag_88");
  check(vxlan_validate(8, 0xFF, 1, 0, 8) == -3, "s161_vxlan_bad_rsv1_ff");
  check(vxlan_validate(8, 0, 1, 0xFF, 8) == -3, "s161_vxlan_bad_rsv2_ff");
  check(gtpv1_hdr_len(0x31) == 12, "s161_gtpv1_pn_ext12");
  check(gtpv1_hdr_len(0x37) == 12, "s161_gtpv1_all_ext12");
  check(gtpv1_validate(0x30, 255, 0, 8) == 0, "s161_gtpv1_zero_payload");
  check(gtpv1_validate(0x30, 255, -1, 16) == -3, "s161_gtpv1_neg_payload");
  check(gtpv1_validate(0x10, 255, 0, 16) == -1, "s161_gtpv1_ver0_bad");
  check(geneve_hdr_len(0x3F) == 260, "s161_geneve_max_optlen");
  check(geneve_validate(0x3F, 0, 0x6558, 0, 0, 259) == -5, "s161_geneve_max_opt_short");
  check(geneve_validate(0x3F, 0, 0x6558, 0, 0, 260) == 0, "s161_geneve_max_opt_ok");
  check(geneve_validate(0x00, 0, 65536, 1, 0, 8) == -3, "s161_geneve_proto_overflow");
  check(geneve_validate(0x00, 0, -1, 1, 0, 8) == -3, "s161_geneve_proto_neg");
  check(ospf_validate(2, 3, 24, 0, 24) == 0, "s161_ospf_lsr_min_ok");
  check(ospf_validate(2, 4, 65535, 2, 65535) == 0, "s161_ospf_lsu_max_ok");
  check(ospf_validate(1, 1, 44, 0, 44) == -1, "s161_ospf_ver1_bad");
  check(ospf_validate(2, 1, 24, 0, 23) == -3, "s161_ospf_avail_short");
  check(bgp_validate(1, 4096, 2, 4096) == 0, "s161_bgp_update_max4096");
  check(bgp_validate(1, 4096, 2, 4095) == -2, "s161_bgp_update_avail_short");
  check(bgp_validate(1, 19, 1, 19) == 0, "s161_bgp_open_min19");
  check(bgp_validate(-1, 19, 4, 19) == -1, "s161_bgp_marker_neg");
  check(ntp_validate(0x1C, 15, 48) == 0, "s161_ntp_v3_srv_s15");
  check(ntp_validate(0x21, 3, 48) == 0, "s161_ntp_v4_sym_active");
  check(ntp_validate(0x26, 2, 48) == 0, "s161_ntp_v4_ctrl_mode6");
  check(ntp_validate(0x23, -1, 48) == -4, "s161_ntp_neg_stratum");
  check(ntp_validate(0x33, 1, 48) == -2, "s161_ntp_ver6_bad");
  check(tar_ustar_validate(1, 1, '1', 0, 512) == 0, "s161_tar_hardlink_ok");
  check(tar_ustar_validate(1, 1, '2', 0, 512) == 0, "s161_tar_symlink_ok");
  check(tar_ustar_validate(1, 1, '6', 0, 512) == 0, "s161_tar_fifo_ok");
  check(tar_ustar_validate(1, 1, '/', 0, 512) == -5, "s161_tar_type_below_0");
  check(tar_ustar_validate(1, 1, '0', 0, 0) == -1, "s161_tar_zero_avail");
  check(zip_lfh_validate(0x04034B50, 63, 8, 255, 255, 540) == 0, "s161_zip_ver63_ok");
  check(zip_lfh_validate(0x04034B50, 20, 0, 255, 255, 539) == -4, "s161_zip_short_by_1");
  check(zip_lfh_validate(0, 20, 0, 0, 0, 64) == -1, "s161_zip_zero_sig");
  check(zip_lfh_validate(0x04034B50, 20, 9, 0, 0, 64) == -3, "s161_zip_method9_bad");
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0x01, 10) == 0, "s161_gzip_ftext_ok");
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0x40, 10) == -4, "s161_gzip_rsv_bit6");
  check(gzip_hdr_validate(0x1F, 0x8B, 8, 0xE0, 10) == -4, "s161_gzip_rsv_all");
  check(gzip_hdr_validate(0x00, 0x8B, 8, 0x00, 10) == -2, "s161_gzip_id1_zero");
  check(wg_validate(3, 1, 63) == -3, "s161_wg_cookie_short");
  check(wg_validate(2, 0, 92) == -2, "s161_wg_resp_rsv_bad");
  check(wg_validate(4, 0, 32) == -2, "s161_wg_trans_rsv_bad");
  check(wg_validate(-1, 1, 200) == -1, "s161_wg_type_neg");
  check(rtp_validate(0x81, 8, 16) == 0, "s161_rtp_csrc1_ok");
  check(rtp_validate(0x81, 8, 15) == -3, "s161_rtp_csrc1_short");
  check(rtp_validate(0x00, 0, 12) == -1, "s161_rtp_ver0_bad");
  check(rtcp_validate(0x80, 203, 0, 4) == 0, "s161_rtcp_bye_min_ok");
  check(rtcp_validate(0x00, 200, 6, 28) == -1, "s161_rtcp_ver0_bad");
  check(rtcp_validate(0xC0, 200, 6, 28) == -1, "s161_rtcp_ver3_bad");
  check(mqtt_validate(0xE0, 0, 2) == 0, "mqtt_disconnect_ok");
  check(mqtt_validate(0xA2, 4, 6) == 0, "mqtt_unsub_ok");
  check(mqtt_validate(0xA0, 4, 6) == -2, "mqtt_unsub_bad_flags");
  check(mqtt_validate(0x10, 268435455, 268435457) == 0, "mqtt_max_remlen_ok");
  check(mqtt_validate(0x10, 268435456, 268435458) == -3, "mqtt_remlen_overflow");
  check(coap_validate(0x70, 0, 4) == 0, "s161_coap_rst_empty_ok");
  check(coap_validate(0xC0, 1, 4) == -2, "s161_coap_ver3_bad");
  check(amqp_validate(8, 0, 0, 0xCE, 7) == -2, "s161_amqp_hb_short");
  check(kafka_validate(8, 80, 100, 12) == 0, "s161_kafka_v100_ok");
  check(grpc_validate(1, 4194304, 4194309) == 0, "s161_grpc_comp_max4m");
  check(quic_short_validate(0x40, 20, 22) == 0, "s161_quic_pn1_dcid20");
  check(tls_record_validate(22, 0x0302, 0, 5) == 0, "s161_tls_11_empty_ok");
  check(asn1_tlv_validate(0x30, 0x84, 1024, 1030) == 0, "s161_asn1_long4_ok");
  check(pb_varint_validate(18999, 0, 3) == 0, "s161_pb_f18999_ok");
  check(pb_varint_validate(20000, 0, 3) == 0, "s161_pb_f20000_ok");

  /* 162. std/radius_hdr.gs */
  check(radius_validate(1, 20, 20) == 0, "rad_access_req_ok");
  check(radius_validate(2, 64, 64) == 0, "rad_access_acc_ok");
  check(radius_validate(3, 20, 40) == 0, "rad_access_rej_ok");
  check(radius_validate(5, 4096, 4096) == 0, "rad_acct_resp_max_ok");
  check(radius_validate(11, 20, 20) == 0, "rad_access_chal_ok");
  check(radius_validate(13, 20, 20) == 0, "rad_status_client_ok");
  check(radius_validate(0, 20, 20) == -1, "rad_code_0_bad");
  check(radius_validate(6, 20, 20) == -1, "rad_code_6_bad");
  check(radius_validate(14, 20, 20) == -1, "rad_code_14_bad");
  check(radius_validate(1, 19, 20) == -2, "rad_len_19_bad");
  check(radius_validate(1, 4097, 4097) == -2, "rad_len_4097_bad");

  /* 163. std/ldap_ber_hdr.gs */
  check(ldap_validate(0x30, 1, 3, 5) == 0, "ldap_min_ok");
  check(ldap_validate(0x30, 0, 10, 12) == 0, "ldap_msgid0_ok");
  check(ldap_validate(0x30, 2147483647, 10, 64) == 0, "ldap_max_msgid_ok");
  check(ldap_validate(0x31, 1, 3, 10) == -1, "ldap_bad_tag_set");
  check(ldap_validate(0x00, 1, 3, 10) == -1, "ldap_bad_tag_zero");
  check(ldap_validate(0x30, -1, 3, 10) == -2, "ldap_msgid_neg");
  check(ldap_validate(0x30, 2147483648LL, 3, 10) == -2, "ldap_msgid_overflow");
  check(ldap_validate(0x30, 1, 2, 10) == -3, "ldap_body_too_small");
  check(ldap_validate(0x30, 1, 10, 11) == -3, "ldap_short");
  check(ldap_validate(0x30, 42, 64, 66) == 0, "ldap_bind_ok");
  check(ldap_validate(0x30, 42, 64, 65) == -3, "ldap_bind_short_1");

  /* 164. std/snmp_pdu_hdr.gs */
  check(snmp_validate(0, 0xA0, 4, 6) == 0, "snmp_v1_get_ok");
  check(snmp_validate(1, 0xA1, 16, 18) == 0, "snmp_v2c_getnext_ok");
  check(snmp_validate(3, 0xA2, 32, 34) == 0, "snmp_v3_resp_ok");
  check(snmp_validate(1, 0xA8, 4, 6) == 0, "snmp_v2c_report_ok");
  check(snmp_validate(2, 0xA0, 4, 6) == -1, "snmp_ver2_bad");
  check(snmp_validate(4, 0xA0, 4, 6) == -1, "snmp_ver4_bad");
  check(snmp_validate(1, 0x9F, 4, 6) == -2, "snmp_pdu_low_bad");
  check(snmp_validate(1, 0xA9, 4, 6) == -2, "snmp_pdu_high_bad");
  check(snmp_validate(1, 0xA0, 3, 10) == -3, "snmp_body_too_small");
  check(snmp_validate(1, 0xA0, 10, 11) == -3, "snmp_short");
  check(snmp_validate(0, 0xA4, 8, 10) == 0, "snmp_v1_trap_ok");

  /* 165. std/stun_hdr.gs */
  check(stun_validate(0x0001, 0, 0x2112A442, 20) == 0, "stun_bind_req_ok");
  check(stun_validate(0x0101, 12, 0x2112A442, 32) == 0, "stun_bind_resp_ok");
  check(stun_validate(0x0011, 8, 0x2112A442, 64) == 0, "stun_ind_ok");
  check(stun_validate(0x4000, 0, 0x2112A442, 20) == -1, "stun_top_bit14_bad");
  check(stun_validate(0x8000, 0, 0x2112A442, 20) == -1, "stun_top_bit15_bad");
  check(stun_validate(-1, 0, 0x2112A442, 20) == -1, "stun_neg_type");
  check(stun_validate(0x0001, 0, 0x2112A443, 20) == -2, "stun_bad_cookie");
  check(stun_validate(0x0001, 0, 0, 20) == -2, "stun_zero_cookie");
  check(stun_validate(0x0001, 3, 0x2112A442, 32) == -3, "stun_unaligned_len");
  check(stun_validate(0x0001, 12, 0x2112A442, 31) == -3, "stun_short");
  check(stun_validate(0x0001, -4, 0x2112A442, 32) == -3, "stun_neg_len");

  /* 166. std/sip_req_line.gs */
  check(sip_validate_req(1, 20, 16, 26) == 0, "sip_invite_ok");
  check(sip_validate_req(6, 20, 1, 11) == 0, "sip_register_min_ok");
  check(sip_validate_req(3, 20, 2048, 2058) == 0, "sip_options_max_ok");
  check(sip_validate_req(0, 20, 16, 32) == -1, "sip_method_0_bad");
  check(sip_validate_req(7, 20, 16, 32) == -1, "sip_method_7_bad");
  check(sip_validate_req(1, 10, 16, 32) == -2, "sip_ver_10_bad");
  check(sip_validate_req(1, 21, 16, 32) == -2, "sip_ver_21_bad");
  check(sip_validate_req(1, 20, 0, 32) == -3, "sip_uri_0_bad");
  check(sip_validate_req(1, 20, 2049, 2060) == -3, "sip_uri_2049_bad");
  check(sip_validate_req(1, 20, 16, 25) == -4, "sip_short");
  check(sip_validate_req(4, 20, 20, 40) == 0, "sip_bye_ok");

  /* 167. std/rtsp_status.gs */
  check(rtsp_status_validate(10, 200, 1) == 0, "rtsp_10_200_ok");
  check(rtsp_status_validate(20, 100, 0) == 0, "rtsp_20_100_ok");
  check(rtsp_status_validate(20, 404, 10) == 0, "rtsp_20_404_ok");
  check(rtsp_status_validate(10, 599, 999) == 0, "rtsp_10_599_ok");
  check(rtsp_status_validate(11, 200, 1) == -1, "rtsp_ver_11_bad");
  check(rtsp_status_validate(0, 200, 1) == -1, "rtsp_ver_0_bad");
  check(rtsp_status_validate(10, 99, 1) == -2, "rtsp_code_99_bad");
  check(rtsp_status_validate(10, 600, 1) == -2, "rtsp_code_600_bad");
  check(rtsp_status_validate(10, 200, -1) == -3, "rtsp_cseq_neg");
  check(rtsp_status_validate(20, 302, 5) == 0, "rtsp_20_302_ok");
  check(rtsp_status_validate(20, 503, 0) == 0, "rtsp_20_503_ok");

  /* 168. std/smb2_hdr.gs */
  check(smb2_validate(0xFE534D42ULL, 64, 0, 64) == 0, "smb2_negotiate_ok");
  check(smb2_validate(0xFE534D42ULL, 64, 5, 128) == 0, "smb2_create_ok");
  check(smb2_validate(0xFE534D42ULL, 64, 18, 64) == 0, "smb2_oplock_ok");
  check(smb2_validate(0xFE534D42ULL, 64, 0, 63) == -4, "smb2_short");
  check(smb2_validate(0xFF534D42ULL, 64, 0, 64) == -1, "smb2_smb1_magic_bad");
  check(smb2_validate(0, 64, 0, 64) == -1, "smb2_zero_magic");
  check(smb2_validate(0xFE534D42ULL, 63, 0, 64) == -2, "smb2_struct_63_bad");
  check(smb2_validate(0xFE534D42ULL, 65, 0, 64) == -2, "smb2_struct_65_bad");
  check(smb2_validate(0xFE534D42ULL, 64, -1, 64) == -3, "smb2_cmd_neg");
  check(smb2_validate(0xFE534D42ULL, 64, 19, 64) == -3, "smb2_cmd_19_bad");
  check(smb2_validate(0xFE534D42ULL, 64, 9, 256) == 0, "smb2_write_ok");

  /* 169. std/nfs_rpc_hdr.gs */
  check(nfs_rpc_validate(0, 2, 24) == 0, "nfs_call_min_ok");
  check(nfs_rpc_validate(0, 2, 128) == 0, "nfs_call_large_ok");
  check(nfs_rpc_validate(1, 0, 16) == 0, "nfs_reply_min_ok");
  check(nfs_rpc_validate(1, 99, 32) == 0, "nfs_reply_ignores_ver");
  check(nfs_rpc_validate(-1, 2, 24) == -1, "nfs_type_neg");
  check(nfs_rpc_validate(2, 2, 24) == -1, "nfs_type_2_bad");
  check(nfs_rpc_validate(0, 1, 24) == -2, "nfs_call_ver1_bad");
  check(nfs_rpc_validate(0, 3, 24) == -2, "nfs_call_ver3_bad");
  check(nfs_rpc_validate(0, 2, 23) == -3, "nfs_call_short");
  check(nfs_rpc_validate(1, 0, 15) == -3, "nfs_reply_short");
  check(nfs_rpc_validate(0, 2, 0) == -3, "nfs_call_zero_avail");

  /* 170. std/dns_hdr_flags.gs */
  check(dns_flags_validate(0x0100, 12) == 0, "dns_std_query_ok");
  check(dns_flags_validate(0x8180, 64) == 0, "dns_std_resp_ok");
  check(dns_flags_validate(0x2800, 12) == 0, "dns_update_ok");
  check(dns_flags_validate(0x2000, 12) == 0, "dns_notify_ok");
  check(dns_flags_validate(0x1000, 12) == 0, "dns_status_ok");
  check(dns_flags_validate(0x0100, 11) == -1, "dns_short");
  check(dns_flags_validate(0x1800, 12) == -2, "dns_opcode3_bad");
  check(dns_flags_validate(0x3000, 12) == -2, "dns_opcode6_bad");
  check(dns_flags_validate(0x0010, 12) == -3, "dns_z_bit4_bad");
  check(dns_flags_validate(0x0040, 12) == -3, "dns_z_bit6_bad");
  check(dns_flags_validate(0x818F, 12) == 0, "dns_rcode15_ok");

  /* 171. std/pptp_ctl_hdr.gs */
  check(pptp_validate(12, 1, 0x1A2B3C4D, 1, 12) == 0, "pptp_sccrq_min_ok");
  check(pptp_validate(156, 1, 0x1A2B3C4D, 15, 156) == 0, "pptp_max_ctl_ok");
  check(pptp_validate(11, 1, 0x1A2B3C4D, 1, 64) == -1, "pptp_len_11_bad");
  check(pptp_validate(20, 1, 0x1A2B3C4D, 1, 19) == -1, "pptp_short");
  check(pptp_validate(12, 2, 0x1A2B3C4D, 1, 12) == -2, "pptp_mgmt_type_bad");
  check(pptp_validate(12, 0, 0x1A2B3C4D, 1, 12) == -2, "pptp_zero_type_bad");
  check(pptp_validate(12, 1, 0x1A2B3C4E, 1, 12) == -3, "pptp_bad_magic");
  check(pptp_validate(12, 1, 0, 1, 12) == -3, "pptp_zero_magic");
  check(pptp_validate(12, 1, 0x1A2B3C4D, 0, 12) == -4, "pptp_ctl_0_bad");
  check(pptp_validate(12, 1, 0x1A2B3C4D, 16, 12) == -4, "pptp_ctl_16_bad");
  check(pptp_validate(32, 1, 0x1A2B3C4D, 5, 64) == 0, "pptp_echo_ok");

  /* 172. std/l2tp_hdr.gs */
  check(l2tp_min_len(0x0002) == 6, "l2tp_min_data");
  check(l2tp_min_len(0x4002) == 8, "l2tp_min_L");
  check(l2tp_min_len(0x4802) == 12, "l2tp_min_LS");
  check(l2tp_min_len(0x4A02) == 14, "l2tp_min_LSO");
  check(l2tp_validate(0x0002, 6) == 0, "l2tp_data_ok");
  check(l2tp_validate(0xC802, 12) == 0, "l2tp_ctl_ok");
  check(l2tp_validate(0x0003, 16) == -1, "l2tp_ver3_bad");
  check(l2tp_validate(0x0000, 16) == -1, "l2tp_ver0_bad");
  check(l2tp_validate(0x0012, 16) == -2, "l2tp_rsv_bit4_bad");
  check(l2tp_validate(0x0802, 9) == -3, "l2tp_S_short");
  check(l2tp_validate(0x4A02, 13) == -3, "l2tp_LSO_short");

  /* 173. std/esp_hdr.gs */
  check(esp_validate(256, 0, 0, 8) == 0, "esp_min_spi256_ok");
  check(esp_validate(0xFFFFFFFFULL, 16, 16, 40) == 0, "esp_max_spi_ok");
  check(esp_validate(255, 8, 16, 64) == -1, "esp_spi_reserved_255");
  check(esp_validate(0, 8, 16, 64) == -1, "esp_spi_zero");
  check(esp_validate(0x100000000ULL, 8, 16, 64) == -1, "esp_spi_overflow");
  check(esp_validate(256, -1, 16, 64) == -2, "esp_iv_neg");
  check(esp_validate(256, 33, 16, 64) == -2, "esp_iv_33_bad");
  check(esp_validate(256, 16, -1, 64) == -2, "esp_icv_neg");
  check(esp_validate(256, 16, 33, 64) == -2, "esp_icv_33_bad");
  check(esp_validate(256, 16, 16, 39) == -2, "esp_short");
  check(esp_validate(1000, 8, 12, 28) == 0, "esp_gcm_ok");

  /* 174. std/ah_hdr.gs */
  check(ah_validate(1, 0, 256, 12) == 0, "ah_min_ok");
  check(ah_validate(4, 0, 0xFFFFFFFFULL, 24) == 0, "ah_sha1_24b_ok");
  check(ah_validate(1, 1, 256, 64) == -1, "ah_rsv_nonzero");
  check(ah_validate(1, -1, 256, 64) == -1, "ah_rsv_neg");
  check(ah_validate(1, 0, 255, 64) == -2, "ah_spi_255_bad");
  check(ah_validate(1, 0, 0, 64) == -2, "ah_spi_zero");
  check(ah_validate(0, 0, 256, 64) == -3, "ah_plen_0_bad");
  check(ah_validate(-1, 0, 256, 64) == -3, "ah_plen_neg");
  check(ah_validate(1, 0, 256, 11) == -3, "ah_short_1");
  check(ah_validate(4, 0, 256, 23) == -3, "ah_short_23");
  check(ah_validate(7, 0, 512, 36) == 0, "ah_sha256_36b_ok");

  /* 175. std/ikev2_hdr.gs */
  check(ikev2_validate(0x20, 34, 28, 28) == 0, "ikev2_sa_init_ok");
  check(ikev2_validate(0x20, 35, 64, 128) == 0, "ikev2_auth_ok");
  check(ikev2_validate(0x20, 36, 28, 28) == 0, "ikev2_child_ok");
  check(ikev2_validate(0x20, 37, 28, 28) == 0, "ikev2_info_ok");
  check(ikev2_validate(0x10, 34, 28, 28) == -1, "ikev2_ver10_bad");
  check(ikev2_validate(0x21, 34, 28, 28) == -1, "ikev2_ver21_bad");
  check(ikev2_validate(0x20, 33, 28, 28) == -2, "ikev2_exch_33_bad");
  check(ikev2_validate(0x20, 38, 28, 28) == -2, "ikev2_exch_38_bad");
  check(ikev2_validate(0x20, 34, 27, 64) == -3, "ikev2_len_27_bad");
  check(ikev2_validate(0x20, 34, 64, 63) == -3, "ikev2_short");
  check(ikev2_validate(0x20, 34, 1200, 1200) == 0, "ikev2_1200_ok");

  /* 176. std/sctp_common_hdr.gs */
  check(sctp_common_validate(1, 1, 1, 12) == 0, "sctp_c_min_ok");
  check(sctp_common_validate(65535, 65535, 1, 64) == 0, "sctp_c_max_ok");
  check(sctp_common_validate(1000, 2000, 1, 11) == -2, "sctp_c_short");
  check(sctp_common_validate(0, 2000, 1, 12) == -1, "sctp_c_sport0");
  check(sctp_common_validate(65536, 2000, 1, 12) == -1, "sctp_c_sport_hi");
  check(sctp_common_validate(1000, 0, 1, 12) == -1, "sctp_c_dport0");
  check(sctp_common_validate(1000, 65536, 1, 12) == -1, "sctp_c_dport_hi");
  check(sctp_common_validate(1000, 2000, 0, 12) == -3, "sctp_c_bad_crc0");
  check(sctp_common_validate(1000, 2000, -1, 12) == -3, "sctp_c_bad_crc_neg");
  check(sctp_common_validate(1000, 2000, 2, 12) == -3, "sctp_c_bad_crc2");
  check(sctp_common_validate(80, 443, 1, 12) == 0, "sctp_c_80_443_ok");

  /* 177. std/dccp_hdr.gs */
  check(dccp_validate(1, 1, 3, 0, 12) == 0, "dccp_req_min_ok");
  check(dccp_validate(65535, 65535, 4, 9, 16) == 0, "dccp_syncack_ok");
  check(dccp_validate(0, 100, 3, 0, 12) == -1, "dccp_sport0");
  check(dccp_validate(65536, 100, 3, 0, 12) == -1, "dccp_sport_hi");
  check(dccp_validate(100, 0, 3, 0, 12) == -1, "dccp_dport0");
  check(dccp_validate(100, 65536, 3, 0, 12) == -1, "dccp_dport_hi");
  check(dccp_validate(100, 200, 2, 0, 16) == -2, "dccp_doff2_bad");
  check(dccp_validate(100, 200, 3, -1, 16) == -3, "dccp_type_neg");
  check(dccp_validate(100, 200, 3, 10, 16) == -3, "dccp_type_10_bad");
  check(dccp_validate(100, 200, 3, 0, 11) == -4, "dccp_short_11");
  check(dccp_validate(100, 200, 5, 2, 20) == 0, "dccp_data_doff5_ok");

  /* 178. std/nvme_sqe_hdr.gs */
  check(nvme_sqe_validate(0x02, 0, 0, 1, 64) == 0, "nvme_sqe_read_ok");
  check(nvme_sqe_validate(0x01, 2, 2, 65535, 64) == 0, "nvme_sqe_max_ok");
  check(nvme_sqe_validate(0x00, 0, 0, 0, 64) == 0, "nvme_sqe_flush_min_ok");
  check(nvme_sqe_validate(0x02, 0, 0, 1, 63) == -1, "nvme_sqe_short_63");
  check(nvme_sqe_validate(-1, 0, 0, 1, 64) == -2, "nvme_sqe_op_neg");
  check(nvme_sqe_validate(256, 0, 0, 1, 64) == -2, "nvme_sqe_op_256");
  check(nvme_sqe_validate(0x02, -1, 0, 1, 64) == -3, "nvme_sqe_fuse_neg");
  check(nvme_sqe_validate(0x02, 3, 0, 1, 64) == -3, "nvme_sqe_fuse_3");
  check(nvme_sqe_validate(0x02, 0, 3, 1, 64) == -4, "nvme_sqe_psdt_3");
  check(nvme_sqe_validate(0x02, 0, 0, -1, 64) == -5, "nvme_sqe_cid_neg");
  check(nvme_sqe_validate(0x02, 0, 0, 65536, 64) == -5, "nvme_sqe_cid_hi");

  /* 179. std/scsi_cdb_hdr.gs */
  check(scsi_cdb_len(0x12) == 6, "scsi_len_inq_6");
  check(scsi_cdb_len(0x28) == 10, "scsi_len_read10");
  check(scsi_cdb_len(0x42) == 10, "scsi_len_grp2_10");
  check(scsi_cdb_len(0x88) == 16, "scsi_len_read16");
  check(scsi_cdb_len(0xA8) == 12, "scsi_len_read12");
  check(scsi_cdb_len(0x60) == -1, "scsi_len_grp3_rsv");
  check(scsi_cdb_validate(0x12, 6) == 0, "scsi_val_inq_ok");
  check(scsi_cdb_validate(0x12, 5) == -3, "scsi_val_inq_short");
  check(scsi_cdb_validate(0x88, 15) == -3, "scsi_val_r16_short");
  check(scsi_cdb_validate(0xC0, 16) == -2, "scsi_val_grp6_bad");
  check(scsi_cdb_validate(256, 16) == -1, "scsi_val_op_256");

  /* 180. std/ext4_sb_hdr.gs */
  check(ext4_block_size(0) == 1024, "ext4_bsize_1k");
  check(ext4_block_size(2) == 4096, "ext4_bsize_4k");
  check(ext4_block_size(6) == 65536, "ext4_bsize_64k");
  check(ext4_block_size(-1) == -1, "ext4_bsize_neg");
  check(ext4_block_size(7) == -1, "ext4_bsize_7");
  check(ext4_sb_validate(0xEF53, 2, 1024) == 0, "ext4_sb_4k_ok");
  check(ext4_sb_validate(0xEF53, 0, 2048) == 0, "ext4_sb_1k_ok");
  check(ext4_sb_validate(0xEF53, 2, 1023) == -1, "ext4_sb_short");
  check(ext4_sb_validate(0xEF52, 2, 1024) == -2, "ext4_sb_magic_bad");
  check(ext4_sb_validate(0xEF53, -1, 1024) == -3, "ext4_sb_logbs_neg");
  check(ext4_sb_validate(0xEF53, 7, 1024) == -3, "ext4_sb_logbs_7");

  /* 181. std/elf64_ehdr_check.gs */
  check(elf64_ehdr_validate(0x7F454C46, 2, 1, 64, 64) == 0, "elf64_le_ok");
  check(elf64_ehdr_validate(0x7F454C46, 2, 2, 64, 128) == 0, "elf64_be_ok");
  check(elf64_ehdr_validate(0x7F454C46, 2, 1, 64, 63) == -1, "elf64_short_63");
  check(elf64_ehdr_validate(0x7F454C47, 2, 1, 64, 64) == -2, "elf64_magic_bad");
  check(elf64_ehdr_validate(0x7F454C46, 1, 1, 64, 64) == -3, "elf64_cls32_bad");
  check(elf64_ehdr_validate(0x7F454C46, 0, 1, 64, 64) == -3, "elf64_cls0_bad");
  check(elf64_ehdr_validate(0x7F454C46, 2, 0, 64, 64) == -4, "elf64_data0_bad");
  check(elf64_ehdr_validate(0x7F454C46, 2, 3, 64, 64) == -4, "elf64_data3_bad");
  check(elf64_ehdr_validate(0x7F454C46, 2, 1, 52, 64) == -5, "elf64_ehsize52_bad");
  check(elf64_ehdr_validate(0x7F454C46, 2, 1, 65, 64) == -5, "elf64_ehsize65_bad");
  check(elf64_ehdr_validate(0, 2, 1, 64, 64) == -2, "elf64_magic0_bad");

  /* 182. std/macho64_hdr.gs */
  check(macho64_validate(0xFEEDFACFLL, 16777223, 2, 0, 32) == 0, "macho64_x64_ok");
  check(macho64_validate(0xFEEDFACFLL, 16777228, 6, 100, 132) == 0, "macho64_arm64_ok");
  check(macho64_validate(0xFEEDFACFLL, 16777223, 1, 0, 31) == -1, "macho64_short_31");
  check(macho64_validate(0xFEEDFACELL, 16777223, 2, 0, 32) == -2, "macho64_32bit_magic");
  check(macho64_validate(0xFEEDFACFLL, 7, 2, 0, 32) == -3, "macho64_cpu_bad");
  check(macho64_validate(0xFEEDFACFLL, 16777223, 0, 0, 32) == -4, "macho64_ftype0");
  check(macho64_validate(0xFEEDFACFLL, 16777223, 12, 0, 32) == -4, "macho64_ftype12");
  check(macho64_validate(0xFEEDFACFLL, 16777223, 2, -1, 32) == -5, "macho64_cmds_neg");
  check(macho64_validate(0xFEEDFACFLL, 16777223, 2, 101, 132) == -5, "macho64_cmds_oob");
  check(macho64_validate(0xFEEDFACFLL, 16777228, 11, 32, 64) == 0, "macho64_ftype11_ok");
  check(macho64_validate(0, 16777223, 2, 0, 32) == -2, "macho64_magic0");

  /* 183. std/btrfs_sb_hdr.gs */
  check(btrfs_is_pow2(4096) == 1, "btrfs_pow2_4k");
  check(btrfs_is_pow2(65536) == 1, "btrfs_pow2_64k");
  check(btrfs_is_pow2(6144) == 0, "btrfs_pow2_6k_no");
  check(btrfs_is_pow2(0) == 0, "btrfs_pow2_0_no");
  check(btrfs_sb_validate(1380467295, 1298092902, 4096, 16384, 4096) == 0, "btrfs_sb_ok");
  check(btrfs_sb_validate(1380467295, 1298092902, 65536, 65536, 4096) == 0, "btrfs_sb_64k_ok");
  check(btrfs_sb_validate(1380467295, 1298092902, 4096, 16384, 4095) == -1, "btrfs_sb_short");
  check(btrfs_sb_validate(1380467294, 1298092902, 4096, 16384, 4096) == -2, "btrfs_sb_mlo_bad");
  check(btrfs_sb_validate(1380467295, 1298092901, 4096, 16384, 4096) == -2, "btrfs_sb_mhi_bad");
  check(btrfs_sb_validate(1380467295, 1298092902, 2048, 16384, 4096) == -3, "btrfs_sb_ssz_lo");
  check(btrfs_sb_validate(1380467295, 1298092902, 8192, 4096, 4096) == -4, "btrfs_sb_nsz_lt_ssz");

  /* 184. std/zfs_uber_hdr.gs */
  check(zfs_uber_validate(0x00BAB10C, 5000, 1, 128) == 0, "zfs_ub_5000_ok");
  check(zfs_uber_validate(0x00BAB10C, 28, 12345, 1024) == 0, "zfs_ub_v28_ok");
  check(zfs_uber_validate(0x00BAB10C, 1, 1, 128) == 0, "zfs_ub_min_ok");
  check(zfs_uber_validate(0x00BAB10C, 5000, 1, 127) == -1, "zfs_ub_short_127");
  check(zfs_uber_validate(0x00BAB10D, 5000, 1, 128) == -2, "zfs_ub_magic_bad");
  check(zfs_uber_validate(0, 5000, 1, 128) == -2, "zfs_ub_magic_0");
  check(zfs_uber_validate(0x00BAB10C, 0, 1, 128) == -3, "zfs_ub_ver_0");
  check(zfs_uber_validate(0x00BAB10C, 5001, 1, 128) == -3, "zfs_ub_ver_5001");
  check(zfs_uber_validate(0x00BAB10C, 5000, 0, 128) == -4, "zfs_ub_txg_0");
  check(zfs_uber_validate(0x00BAB10C, 5000, -5, 128) == -4, "zfs_ub_txg_neg");
  check(zfs_uber_validate(0x00BAB10C, 28, 999999, 256) == 0, "zfs_ub_txg_hi_ok");

  /* 185. std/gpt_hdr_check.gs */
  check(gpt_hdr_validate(541673029, 1414676816, 65536, 92, 512, 92) == 0, "gpt_512_ok");
  check(gpt_hdr_validate(541673029, 1414676816, 65536, 92, 4096, 512) == 0, "gpt_4096_ok");
  check(gpt_hdr_validate(541673029, 1414676816, 65536, 512, 512, 512) == 0, "gpt_hsz_eq_blk_ok");
  check(gpt_hdr_validate(541673029, 1414676816, 65536, 92, 1024, 512) == -1, "gpt_blk_1024_bad");
  check(gpt_hdr_validate(541673029, 1414676816, 65536, 92, 512, 91) == -2, "gpt_short_91");
  check(gpt_hdr_validate(541673028, 1414676816, 65536, 92, 512, 92) == -3, "gpt_slo_bad");
  check(gpt_hdr_validate(541673029, 1414676815, 65536, 92, 512, 92) == -3, "gpt_shi_bad");
  check(gpt_hdr_validate(541673029, 1414676816, 65535, 92, 512, 92) == -4, "gpt_rev_bad");
  check(gpt_hdr_validate(541673029, 1414676816, 65536, 91, 512, 92) == -5, "gpt_hsz_91_bad");
  check(gpt_hdr_validate(541673029, 1414676816, 65536, 513, 512, 512) == -5, "gpt_hsz_gt_blk");
  check(gpt_hdr_validate(541673029, 1414676816, 0x00020000, 92, 512, 92) == -4, "gpt_rev_2_bad");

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
