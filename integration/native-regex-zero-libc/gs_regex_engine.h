#ifndef GS_REGEX_ENGINE_H
#define GS_REGEX_ENGINE_H

/*
 * Zero-libc, zero-malloc, linear-time Thompson NFA / PikeVM regex engine.
 * Strictly O(states * (input_len + 1)) worst-case time (zero ReDoS).
 * Designed for -nostdlib -fno-builtin -ffreestanding ELF64 binaries.
 */

#include <stdint.h>
#include <stddef.h>

#define GS_RX_MAX_STATES      2048
#define GS_RX_MAX_CLASSES     64
#define GS_RX_MAX_GROUPS      8
#define GS_RX_MAX_SLOTS       (GS_RX_MAX_GROUPS * 2)
#define GS_RX_MAX_REPEAT      128
#define GS_RX_MAX_DEPTH       32
#define GS_RX_MAX_INPUT       65536
#define GS_RX_MAX_STEP_BUDGET 16777216

/* Bytecode opcodes (aligned with std/regex.gs) */
enum {
  GS_RX_OP_LIT     = 0,   /* arg = byte 0..255 */
  GS_RX_OP_SPLIT   = 256, /* out, out2 (prefer out) */
  GS_RX_OP_MATCH   = 257,
  GS_RX_OP_ANY     = 258, /* any byte except '\n' */
  GS_RX_OP_BOL     = 259, /* ^ */
  GS_RX_OP_EOL     = 260, /* $ */
  GS_RX_OP_CLASS   = 261, /* arg = class index */
  GS_RX_OP_NCLASS  = 262, /* reserved */
  GS_RX_OP_WBOUND  = 263, /* \b */
  GS_RX_OP_NWBOUND = 264, /* \B */
  GS_RX_OP_SAVE    = 265, /* arg = slot 0..15 */
  GS_RX_OP_JMP     = 266  /* out */
};

/* Error codes */
enum {
  GS_RX_OK            = 0,
  GS_RX_ERR_SYNTAX    = -1,
  GS_RX_ERR_OVERFLOW  = -2,
  GS_RX_ERR_REPEAT    = -3,
  GS_RX_ERR_DEPTH     = -4,
  GS_RX_ERR_BUDGET    = -5
};

typedef struct {
  uint16_t op;
  uint16_t arg;
  int32_t  out;
  int32_t  out2;
} GsRxInst;

typedef struct {
  uint8_t bits[32]; /* 256-bit byte membership bitmap */
} GsRxClass;

typedef struct {
  GsRxInst  insts[GS_RX_MAX_STATES];
  GsRxClass classes[GS_RX_MAX_CLASSES];
  int32_t   n_insts;
  int32_t   n_classes;
  int32_t   n_groups; /* total capture groups incl. group 0 */
  int32_t   start_pc;
} GsRxProg;

typedef struct {
  int32_t pc;
  int32_t slots[GS_RX_MAX_SLOTS];
} GsRxThread;

typedef struct {
  GsRxThread cur[GS_RX_MAX_STATES];
  GsRxThread nxt[GS_RX_MAX_STATES];
  uint32_t   visited[GS_RX_MAX_STATES];
  uint32_t   gen;
} GsRxVM;

/* Freestanding byte helpers */
static inline void gs_rx_zero(void *dst, size_t n) {
  uint8_t *p = (uint8_t *)dst;
  for (size_t i = 0; i < n; i++) p[i] = 0;
}

static inline void gs_rx_copy_slots(int32_t *dst, const int32_t *src, int32_t n) {
  for (int32_t i = 0; i < n; i++) dst[i] = src[i];
}

static inline int gs_rx_is_digit(uint8_t c) {
  return c >= '0' && c <= '9';
}

static inline int gs_rx_is_word(uint8_t c) {
  return (c >= '0' && c <= '9') ||
         (c >= 'A' && c <= 'Z') ||
         (c >= 'a' && c <= 'z') ||
         c == '_';
}

static inline int gs_rx_is_space(uint8_t c) {
  return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\v' || c == '\f';
}

static inline void gs_rx_cls_set(GsRxClass *cl, uint8_t c) {
  cl->bits[c >> 3] |= (uint8_t)(1u << (c & 7));
}

static inline int gs_rx_cls_test(const GsRxClass *cl, uint8_t c) {
  return (cl->bits[c >> 3] & (uint8_t)(1u << (c & 7))) != 0;
}

static inline void gs_rx_cls_set_range(GsRxClass *cl, uint8_t lo, uint8_t hi) {
  for (int c = (int)lo; c <= (int)hi; c++) gs_rx_cls_set(cl, (uint8_t)c);
}

static inline void gs_rx_cls_add_shorthand(GsRxClass *cl, uint8_t code) {
  for (int c = 0; c < 256; c++) {
    uint8_t b = (uint8_t)c;
    if (code == 'd' && gs_rx_is_digit(b)) gs_rx_cls_set(cl, b);
    else if (code == 'D' && !gs_rx_is_digit(b)) gs_rx_cls_set(cl, b);
    else if (code == 'w' && gs_rx_is_word(b)) gs_rx_cls_set(cl, b);
    else if (code == 'W' && !gs_rx_is_word(b)) gs_rx_cls_set(cl, b);
    else if (code == 's' && gs_rx_is_space(b)) gs_rx_cls_set(cl, b);
    else if (code == 'S' && !gs_rx_is_space(b)) gs_rx_cls_set(cl, b);
  }
}

/* Compiler state */
typedef struct {
  GsRxProg   *prog;
  const char *src;
  int32_t     len;
  int32_t     pos;
  int32_t     depth;
  int32_t     allow_capture;
  int32_t     err;
} GsRxComp;

typedef struct {
  int32_t start;
  int32_t end_jmp; /* unused when chained via next_pc */
} GsRxFrag;

static inline int32_t gs_rx_emit(GsRxComp *c, uint16_t op, uint16_t arg, int32_t out, int32_t out2) {
  if (c->err != GS_RX_OK) return -1;
  if (c->prog->n_insts >= GS_RX_MAX_STATES) {
    c->err = GS_RX_ERR_OVERFLOW;
    return -1;
  }
  int32_t pc = c->prog->n_insts++;
  c->prog->insts[pc].op = op;
  c->prog->insts[pc].arg = arg;
  c->prog->insts[pc].out = out;
  c->prog->insts[pc].out2 = out2;
  return pc;
}

static inline int32_t gs_rx_new_class(GsRxComp *c) {
  if (c->err != GS_RX_OK) return -1;
  if (c->prog->n_classes >= GS_RX_MAX_CLASSES) {
    c->err = GS_RX_ERR_OVERFLOW;
    return -1;
  }
  int32_t id = c->prog->n_classes++;
  gs_rx_zero(&c->prog->classes[id], sizeof(GsRxClass));
  return id;
}

static inline int gs_rx_decode_escape(GsRxComp *c, uint8_t *out_ch, int *out_is_shorthand) {
  if (c->pos >= c->len) {
    c->err = GS_RX_ERR_SYNTAX;
    return -1;
  }
  uint8_t ch = (uint8_t)c->src[c->pos++];
  *out_is_shorthand = 0;
  if (ch == 'n') { *out_ch = '\n'; return 0; }
  if (ch == 'r') { *out_ch = '\r'; return 0; }
  if (ch == 't') { *out_ch = '\t'; return 0; }
  if (ch == 'd' || ch == 'D' || ch == 'w' || ch == 'W' || ch == 's' || ch == 'S') {
    *out_ch = ch;
    *out_is_shorthand = 1;
    return 0;
  }
  *out_ch = ch;
  return 0;
}

static inline int32_t gs_rx_parse_alt(GsRxComp *c, int32_t *out_end);

static inline int32_t gs_rx_intern_class(GsRxComp *c, const GsRxClass *cl) {
  if (c->err != GS_RX_OK) return -1;
  for (int32_t i = 0; i < c->prog->n_classes; i++) {
    int eq = 1;
    for (int k = 0; k < 32; k++) {
      if (c->prog->classes[i].bits[k] != cl->bits[k]) { eq = 0; break; }
    }
    if (eq) return i;
  }
  int32_t id = gs_rx_new_class(c);
  if (id < 0) return -1;
  c->prog->classes[id] = *cl;
  return id;
}

/* Parse [...] character class */
static inline int32_t gs_rx_parse_class(GsRxComp *c) {
  GsRxClass tmp;
  gs_rx_zero(&tmp, sizeof(GsRxClass));
  GsRxClass *cl = &tmp;

  int neg = 0;
  if (c->pos < c->len && c->src[c->pos] == '^') {
    neg = 1;
    c->pos++;
  }
  int first = 1;
  int closed = 0;
  while (c->pos < c->len) {
    uint8_t ch = (uint8_t)c->src[c->pos];
    if (ch == ']' && !first) {
      c->pos++;
      closed = 1;
      break;
    }
    first = 0;
    c->pos++;

    uint8_t lo = ch;
    int is_sh = 0;
    if (ch == '\\') {
      if (gs_rx_decode_escape(c, &lo, &is_sh) != 0) return -1;
      if (is_sh) {
        gs_rx_cls_add_shorthand(cl, lo);
        continue;
      }
    }

    if (c->pos + 1 < c->len && c->src[c->pos] == '-' && c->src[c->pos + 1] != ']') {
      c->pos++; /* consume '-' */
      uint8_t hi = (uint8_t)c->src[c->pos++];
      int hi_sh = 0;
      if (hi == '\\') {
        if (gs_rx_decode_escape(c, &hi, &hi_sh) != 0) return -1;
        if (hi_sh) {
          c->err = GS_RX_ERR_SYNTAX;
          return -1;
        }
      }
      if (lo > hi) {
        c->err = GS_RX_ERR_SYNTAX;
        return -1;
      }
      gs_rx_cls_set_range(cl, lo, hi);
    } else {
      gs_rx_cls_set(cl, lo);
    }
  }
  if (!closed) {
    c->err = GS_RX_ERR_SYNTAX;
    return -1;
  }
  if (neg) {
    for (int i = 0; i < 32; i++) cl->bits[i] = (uint8_t)(~cl->bits[i]);
  }
  int32_t cid = gs_rx_intern_class(c, cl);
  if (cid < 0) return -1;
  return gs_rx_emit(c, GS_RX_OP_CLASS, (uint16_t)cid, -1, -1);
}

/* Parse a single atom starting at c->pos. Sets *out_end to last instruction whose .out must be patched. */
static inline int32_t gs_rx_parse_atom(GsRxComp *c, int32_t *out_end) {
  if (c->pos >= c->len || c->err != GS_RX_OK) {
    c->err = GS_RX_ERR_SYNTAX;
    return -1;
  }
  uint8_t ch = (uint8_t)c->src[c->pos++];
  if (ch == '(') {
    if (++c->depth > GS_RX_MAX_DEPTH) {
      c->err = GS_RX_ERR_DEPTH;
      return -1;
    }
    int is_cap = 1;
    if (c->pos + 1 < c->len && c->src[c->pos] == '?' && c->src[c->pos + 1] == ':') {
      is_cap = 0;
      c->pos += 2;
    }
    int32_t gid = -1;
    if (is_cap && c->allow_capture && c->prog->n_groups < GS_RX_MAX_GROUPS) {
      gid = c->prog->n_groups++;
    }
    int32_t inner_end = -1;
    int32_t inner_start = gs_rx_parse_alt(c, &inner_end);
    if (c->err != GS_RX_OK) return -1;
    if (c->pos >= c->len || c->src[c->pos] != ')') {
      c->err = GS_RX_ERR_SYNTAX;
      return -1;
    }
    c->pos++;
    c->depth--;
    if (gid >= 0) {
      int32_t s_open = gs_rx_emit(c, GS_RX_OP_SAVE, (uint16_t)(gid * 2), inner_start, -1);
      int32_t s_close = gs_rx_emit(c, GS_RX_OP_SAVE, (uint16_t)(gid * 2 + 1), -1, -1);
      if (c->err != GS_RX_OK) return -1;
      c->prog->insts[inner_end].out = s_close;
      *out_end = s_close;
      return s_open;
    }
    *out_end = inner_end;
    return inner_start;
  }
  if (ch == '[') {
    int32_t pc = gs_rx_parse_class(c);
    *out_end = pc;
    return pc;
  }
  if (ch == '.') {
    int32_t pc = gs_rx_emit(c, GS_RX_OP_ANY, 0, -1, -1);
    *out_end = pc;
    return pc;
  }
  if (ch == '^') {
    int32_t pc = gs_rx_emit(c, GS_RX_OP_BOL, 0, -1, -1);
    *out_end = pc;
    return pc;
  }
  if (ch == '$') {
    int32_t pc = gs_rx_emit(c, GS_RX_OP_EOL, 0, -1, -1);
    *out_end = pc;
    return pc;
  }
  if (ch == '\\') {
    if (c->pos >= c->len) {
      c->err = GS_RX_ERR_SYNTAX;
      return -1;
    }
    uint8_t next = (uint8_t)c->src[c->pos];
    if (next == 'b') {
      c->pos++;
      int32_t pc = gs_rx_emit(c, GS_RX_OP_WBOUND, 0, -1, -1);
      *out_end = pc;
      return pc;
    }
    if (next == 'B') {
      c->pos++;
      int32_t pc = gs_rx_emit(c, GS_RX_OP_NWBOUND, 0, -1, -1);
      *out_end = pc;
      return pc;
    }
    uint8_t esc = 0;
    int is_sh = 0;
    if (gs_rx_decode_escape(c, &esc, &is_sh) != 0) return -1;
    if (is_sh) {
      GsRxClass tmp;
      gs_rx_zero(&tmp, sizeof(GsRxClass));
      gs_rx_cls_add_shorthand(&tmp, esc);
      int32_t cid = gs_rx_intern_class(c, &tmp);
      if (cid < 0) return -1;
      int32_t pc = gs_rx_emit(c, GS_RX_OP_CLASS, (uint16_t)cid, -1, -1);
      *out_end = pc;
      return pc;
    }
    int32_t pc = gs_rx_emit(c, GS_RX_OP_LIT, (uint16_t)esc, -1, -1);
    *out_end = pc;
    return pc;
  }
  if (ch == '*' || ch == '+' || ch == '?' || ch == ')' || ch == '|' || ch == '{') {
    c->err = GS_RX_ERR_SYNTAX;
    return -1;
  }
  int32_t pc = gs_rx_emit(c, GS_RX_OP_LIT, (uint16_t)ch, -1, -1);
  *out_end = pc;
  return pc;
}

/* Parse optional {lo}, {lo,}, or {lo,hi}. Returns 1 if parsed, 0 if not a brace quantifier. */
static inline int gs_rx_parse_brace(GsRxComp *c, int32_t *out_lo, int32_t *out_hi) {
  if (c->pos >= c->len || c->src[c->pos] != '{') return 0;
  int32_t save = c->pos++;
  if (c->pos >= c->len || !gs_rx_is_digit((uint8_t)c->src[c->pos])) {
    c->pos = save;
    return 0;
  }
  int32_t lo = 0;
  while (c->pos < c->len && gs_rx_is_digit((uint8_t)c->src[c->pos])) {
    lo = lo * 10 + (c->src[c->pos++] - '0');
    if (lo > GS_RX_MAX_REPEAT) { c->err = GS_RX_ERR_REPEAT; return -1; }
  }
  int32_t hi = lo;
  if (c->pos < c->len && c->src[c->pos] == ',') {
    c->pos++;
    if (c->pos < c->len && c->src[c->pos] == '}') {
      hi = -1; /* unbounded */
    } else if (c->pos < c->len && gs_rx_is_digit((uint8_t)c->src[c->pos])) {
      hi = 0;
      while (c->pos < c->len && gs_rx_is_digit((uint8_t)c->src[c->pos])) {
        hi = hi * 10 + (c->src[c->pos++] - '0');
        if (hi > GS_RX_MAX_REPEAT) { c->err = GS_RX_ERR_REPEAT; return -1; }
      }
      if (hi < lo) { c->err = GS_RX_ERR_REPEAT; return -1; }
    } else {
      c->err = GS_RX_ERR_SYNTAX;
      return -1;
    }
  }
  if (c->pos >= c->len || c->src[c->pos] != '}') {
    c->err = GS_RX_ERR_SYNTAX;
    return -1;
  }
  c->pos++;
  *out_lo = lo;
  *out_hi = hi;
  return 1;
}

static inline int32_t gs_rx_reparse_atom(GsRxComp *c, int32_t atom_pos, int32_t atom_end_pos, int32_t allow_cap, int32_t *out_end) {
  int32_t saved_pos = c->pos;
  int32_t saved_cap = c->allow_capture;
  c->pos = atom_pos;
  c->allow_capture = allow_cap;
  int32_t start = gs_rx_parse_atom(c, out_end);
  (void)atom_end_pos;
  c->pos = saved_pos;
  c->allow_capture = saved_cap;
  return start;
}

/* Parse atom + quantifier */
static inline int32_t gs_rx_parse_piece(GsRxComp *c, int32_t *out_end) {
  int32_t atom_pos = c->pos;
  int32_t a_end = -1;
  int32_t a_start = gs_rx_parse_atom(c, &a_end);
  if (c->err != GS_RX_OK) return -1;
  int32_t atom_after = c->pos;

  if (c->pos < c->len) {
    char q = c->src[c->pos];
    if (q == '*') {
      c->pos++;
      int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, a_start, -1);
      int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
      if (c->err != GS_RX_OK) return -1;
      c->prog->insts[a_end].out = sp;
      c->prog->insts[sp].out2 = jend;
      *out_end = jend;
      return sp;
    }
    if (q == '+') {
      c->pos++;
      int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, a_start, -1);
      int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
      if (c->err != GS_RX_OK) return -1;
      c->prog->insts[a_end].out = sp;
      c->prog->insts[sp].out2 = jend;
      *out_end = jend;
      return a_start;
    }
    if (q == '?') {
      c->pos++;
      int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, a_start, -1);
      int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
      if (c->err != GS_RX_OK) return -1;
      c->prog->insts[a_end].out = jend;
      c->prog->insts[sp].out2 = jend;
      *out_end = jend;
      return sp;
    }
    if (q == '{') {
      int32_t lo = 0, hi = 0;
      int br = gs_rx_parse_brace(c, &lo, &hi);
      if (br < 0 || c->err != GS_RX_OK) return -1;
      if (br == 1) {
        /* Special fast-paths matching exact single-copy emission already done */
        if (lo == 1 && hi == 1) {
          *out_end = a_end;
          return a_start;
        }
        if (lo == 0 && hi == 0) {
          int32_t j = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
          *out_end = j;
          return j;
        }
        if (lo == 0 && hi == -1) {
          int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, a_start, -1);
          int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
          if (c->err != GS_RX_OK) return -1;
          c->prog->insts[a_end].out = sp;
          c->prog->insts[sp].out2 = jend;
          *out_end = jend;
          return sp;
        }
        if (lo == 1 && hi == -1) {
          int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, a_start, -1);
          int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
          if (c->err != GS_RX_OK) return -1;
          c->prog->insts[a_end].out = sp;
          c->prog->insts[sp].out2 = jend;
          *out_end = jend;
          return a_start;
        }

        /* General {lo,hi}: first copy is already emitted at [a_start..a_end]. */
        int32_t chain_start = a_start;
        int32_t chain_end = a_end;
        int32_t mandatory = lo;
        int32_t optional = (hi == -1) ? 0 : (hi - lo);

        if (mandatory == 0) {
          /* Convert first copy into optional */
          int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, a_start, -1);
          int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
          if (c->err != GS_RX_OK) return -1;
          c->prog->insts[a_end].out = jend;
          c->prog->insts[sp].out2 = jend;
          chain_start = sp;
          chain_end = jend;
          optional = hi - 1;
        } else {
          for (int32_t k = 1; k < mandatory; k++) {
            int32_t ke = -1;
            int32_t ks = gs_rx_reparse_atom(c, atom_pos, atom_after, 0, &ke);
            if (c->err != GS_RX_OK) return -1;
            if (hi == -1 && k == mandatory - 1) {
              /* Last mandatory copy becomes '+' */
              int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, ks, -1);
              int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
              if (c->err != GS_RX_OK) return -1;
              c->prog->insts[ke].out = sp;
              c->prog->insts[sp].out2 = jend;
              c->prog->insts[chain_end].out = ks;
              chain_end = jend;
            } else {
              c->prog->insts[chain_end].out = ks;
              chain_end = ke;
            }
          }
        }
        if (hi >= 0) {
          for (int32_t k = 0; k < optional; k++) {
            int32_t ke = -1;
            int32_t ks = gs_rx_reparse_atom(c, atom_pos, atom_after, 0, &ke);
            if (c->err != GS_RX_OK) return -1;
            int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, ks, -1);
            int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
            if (c->err != GS_RX_OK) return -1;
            c->prog->insts[ke].out = jend;
            c->prog->insts[sp].out2 = jend;
            c->prog->insts[chain_end].out = sp;
            chain_end = jend;
          }
        }
        *out_end = chain_end;
        return chain_start;
      }
    }
  }
  *out_end = a_end;
  return a_start;
}

/* Parse concatenation */
static inline int32_t gs_rx_parse_concat(GsRxComp *c, int32_t *out_end) {
  int32_t start = -1;
  int32_t end = -1;
  while (c->pos < c->len && c->src[c->pos] != '|' && c->src[c->pos] != ')') {
    int32_t pe = -1;
    int32_t ps = gs_rx_parse_piece(c, &pe);
    if (c->err != GS_RX_OK) return -1;
    if (start < 0) {
      start = ps;
      end = pe;
    } else {
      c->prog->insts[end].out = ps;
      end = pe;
    }
  }
  if (start < 0) {
    /* Empty branch */
    int32_t j = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
    start = j;
    end = j;
  }
  *out_end = end;
  return start;
}

/* Parse alternation */
static inline int32_t gs_rx_parse_alt(GsRxComp *c, int32_t *out_end) {
  int32_t left_end = -1;
  int32_t left_start = gs_rx_parse_concat(c, &left_end);
  if (c->err != GS_RX_OK) return -1;

  while (c->pos < c->len && c->src[c->pos] == '|') {
    c->pos++;
    int32_t right_end = -1;
    int32_t right_start = gs_rx_parse_concat(c, &right_end);
    if (c->err != GS_RX_OK) return -1;
    int32_t sp = gs_rx_emit(c, GS_RX_OP_SPLIT, 0, left_start, right_start);
    int32_t jend = gs_rx_emit(c, GS_RX_OP_JMP, 0, -1, -1);
    if (c->err != GS_RX_OK) return -1;
    c->prog->insts[left_end].out = jend;
    c->prog->insts[right_end].out = jend;
    left_start = sp;
    left_end = jend;
  }
  *out_end = left_end;
  return left_start;
}

static inline int gs_regex_compile(GsRxProg *prog, const char *pattern) {
  if (!prog || !pattern) return GS_RX_ERR_SYNTAX;
  prog->n_insts = 0;
  prog->n_classes = 0;
  prog->n_groups = 1; /* group 0 = full match */
  prog->start_pc = 0;

  int32_t len = 0;
  while (pattern[len]) len++;

  GsRxComp comp;
  comp.prog = prog;
  comp.src = pattern;
  comp.len = len;
  comp.pos = 0;
  comp.depth = 0;
  comp.allow_capture = 1;
  comp.err = GS_RX_OK;

  int32_t s_open = gs_rx_emit(&comp, GS_RX_OP_SAVE, 0, -1, -1);
  int32_t body_end = -1;
  int32_t body_start = gs_rx_parse_alt(&comp, &body_end);
  if (comp.err != GS_RX_OK) return comp.err;
  if (comp.pos != comp.len) return GS_RX_ERR_SYNTAX;

  int32_t s_close = gs_rx_emit(&comp, GS_RX_OP_SAVE, 1, -1, -1);
  int32_t m_pc = gs_rx_emit(&comp, GS_RX_OP_MATCH, 0, -1, -1);
  if (comp.err != GS_RX_OK) return comp.err;

  prog->insts[s_open].out = body_start;
  prog->insts[body_end].out = s_close;
  prog->insts[s_close].out = m_pc;
  prog->start_pc = s_open;
  return GS_RX_OK;
}

/* PikeVM epsilon-closure insertion with visited-gen dedup (prevents ReDoS / cycles) */
static inline void gs_rx_add_thread(
    const GsRxProg *prog,
    GsRxVM *vm,
    GsRxThread *list,
    int32_t *n_list,
    int32_t pc,
    const int32_t *slots,
    const char *text,
    int32_t len,
    int32_t pos,
    int32_t nslots) {
  if (pc < 0 || pc >= prog->n_insts) return;
  if (vm->visited[pc] == vm->gen) return;
  vm->visited[pc] = vm->gen;

  const GsRxInst *ins = &prog->insts[pc];
  switch (ins->op) {
    case GS_RX_OP_JMP:
      gs_rx_add_thread(prog, vm, list, n_list, ins->out, slots, text, len, pos, nslots);
      return;
    case GS_RX_OP_SPLIT:
      gs_rx_add_thread(prog, vm, list, n_list, ins->out, slots, text, len, pos, nslots);
      gs_rx_add_thread(prog, vm, list, n_list, ins->out2, slots, text, len, pos, nslots);
      return;
    case GS_RX_OP_SAVE: {
      int32_t tmp[GS_RX_MAX_SLOTS];
      gs_rx_copy_slots(tmp, slots, nslots);
      if (ins->arg < nslots) tmp[ins->arg] = pos;
      gs_rx_add_thread(prog, vm, list, n_list, ins->out, tmp, text, len, pos, nslots);
      return;
    }
    case GS_RX_OP_BOL:
      if (pos == 0)
        gs_rx_add_thread(prog, vm, list, n_list, ins->out, slots, text, len, pos, nslots);
      return;
    case GS_RX_OP_EOL:
      if (pos == len)
        gs_rx_add_thread(prog, vm, list, n_list, ins->out, slots, text, len, pos, nslots);
      return;
    case GS_RX_OP_WBOUND: {
      int prev_w = (pos > 0) ? gs_rx_is_word((uint8_t)text[pos - 1]) : 0;
      int curr_w = (pos < len) ? gs_rx_is_word((uint8_t)text[pos]) : 0;
      if (prev_w != curr_w)
        gs_rx_add_thread(prog, vm, list, n_list, ins->out, slots, text, len, pos, nslots);
      return;
    }
    case GS_RX_OP_NWBOUND: {
      int prev_w = (pos > 0) ? gs_rx_is_word((uint8_t)text[pos - 1]) : 0;
      int curr_w = (pos < len) ? gs_rx_is_word((uint8_t)text[pos]) : 0;
      if (prev_w == curr_w)
        gs_rx_add_thread(prog, vm, list, n_list, ins->out, slots, text, len, pos, nslots);
      return;
    }
    default: {
      if (*n_list >= GS_RX_MAX_STATES) return;
      GsRxThread *t = &list[(*n_list)++];
      t->pc = pc;
      gs_rx_copy_slots(t->slots, slots, nslots);
      return;
    }
  }
}

/*
 * Run PikeVM.
 * fullmatch=1: anchored full-string match (start=0, end=len).
 * fullmatch=0: unanchored search (leftmost-first).
 * Returns 1 on match, 0 on no match, GS_RX_ERR_BUDGET if input/step budget exceeded.
 */
static inline int gs_regex_exec(
    const GsRxProg *prog,
    GsRxVM *vm,
    const char *text,
    int32_t len,
    int fullmatch,
    int32_t *out_caps,
    int32_t ncaps,
    uint64_t *out_steps) {
  if (!prog || !vm || !text || len < 0 || len > GS_RX_MAX_INPUT) return GS_RX_ERR_BUDGET;
  int32_t nslots = prog->n_groups * 2;
  if (nslots > GS_RX_MAX_SLOTS) nslots = GS_RX_MAX_SLOTS;

  int32_t empty_slots[GS_RX_MAX_SLOTS];
  int32_t best_slots[GS_RX_MAX_SLOTS];
  for (int32_t i = 0; i < GS_RX_MAX_SLOTS; i++) {
    empty_slots[i] = -1;
    best_slots[i] = -1;
  }

  int32_t n_cur = 0;
  int matched = 0;
  uint64_t steps = 0;

  vm->gen++;
  if (vm->gen == 0) {
    gs_rx_zero(vm->visited, sizeof(vm->visited));
    vm->gen = 1;
  }
  gs_rx_add_thread(prog, vm, vm->cur, &n_cur, prog->start_pc, empty_slots, text, len, 0, nslots);

  for (int32_t pos = 0; pos <= len; pos++) {
    int32_t n_nxt = 0;
    vm->gen++;
    if (vm->gen == 0) {
      gs_rx_zero(vm->visited, sizeof(vm->visited));
      vm->gen = 1;
    }

    for (int32_t i = 0; i < n_cur; i++) {
      steps++;
      if (steps > GS_RX_MAX_STEP_BUDGET) {
        if (out_steps) *out_steps = steps;
        return GS_RX_ERR_BUDGET;
      }
      GsRxThread *t = &vm->cur[i];
      const GsRxInst *ins = &prog->insts[t->pc];
      if (ins->op == GS_RX_OP_MATCH) {
        if (!fullmatch || pos == len) {
          gs_rx_copy_slots(best_slots, t->slots, nslots);
          matched = 1;
          /* Leftmost-first: drop all lower-priority threads for this position */
          break;
        }
        continue;
      }
      if (pos == len) continue;
      uint8_t ch = (uint8_t)text[pos];
      int hit = 0;
      if (ins->op == GS_RX_OP_LIT) {
        hit = (ch == (uint8_t)ins->arg);
      } else if (ins->op == GS_RX_OP_ANY) {
        hit = (ch != '\n');
      } else if (ins->op == GS_RX_OP_CLASS) {
        hit = gs_rx_cls_test(&prog->classes[ins->arg], ch);
      }
      if (hit) {
        gs_rx_add_thread(prog, vm, vm->nxt, &n_nxt, ins->out, t->slots, text, len, pos + 1, nslots);
      }
    }

    /* For unanchored search, if no match yet, seed a fresh lower-priority thread at pos+1 */
    if (!fullmatch && !matched && pos < len) {
      gs_rx_add_thread(prog, vm, vm->nxt, &n_nxt, prog->start_pc, empty_slots, text, len, pos + 1, nslots);
    }

    if (pos == len) break;

    n_cur = n_nxt;
    for (int32_t i = 0; i < n_cur; i++) vm->cur[i] = vm->nxt[i];
    if (n_cur == 0 && matched) break;
    if (n_cur == 0 && fullmatch) break;
  }

  if (out_steps) *out_steps = steps;
  if (matched && out_caps && ncaps > 0) {
    int32_t copy_n = ncaps * 2;
    if (copy_n > nslots) copy_n = nslots;
    for (int32_t i = 0; i < ncaps * 2; i++) {
      out_caps[i] = (i < copy_n) ? best_slots[i] : -1;
    }
  }
  return matched;
}

#endif /* GS_REGEX_ENGINE_H */
