/* Standalone zero-libc ELF64 gate for GreenChat server/src/core/evm_recent_tip_proof.ts
 * Links directly against /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.o
 * Zero libc, zero Python/Node at runtime, deterministic.
 *
 * Usage:
 *   gc_evm_recent_tip_proof_gate.elf validate <isTx> <chain> <fromBlock> <nextBlock> <hash> <now>
 *   gc_evm_recent_tip_proof_gate.elf guard <isTx> <chain> <fromBlock> <nextBlock> <hash> <now> <oldNext> <oldHash> <oldUpdatedAt>
 *
 * Exit codes:
 *   0  = OK
 *   2  = ERR_USAGE
 *   10 = ERR_NO_TX
 *   11 = ERR_INVALID_CHAIN
 *   12 = ERR_INVALID_RANGE
 *   13 = ERR_INVALID_HASH
 *   14 = ERR_INVALID_NOW
 *   15 = ERR_STALE_PROOF
 */

typedef unsigned long uint64_t;
typedef long int64_t;
typedef unsigned char uint8_t;

extern int64_t gs_sys_write_all(int fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

#define MAX_SAFE_INT 9007199254740991ULL /* 2^53 - 1 */

static void write_str(int fd, const char *s) {
  gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static int str_eq(const char *a, const char *b) {
  uint64_t la = gs_cstr_len(a);
  uint64_t lb = gs_cstr_len(b);
  if (la != lb) return 0;
  return gs_mem_eq(a, b, la) != 0;
}

static int is_digit(char c) {
  return c >= '0' && c <= '9';
}

static int is_lower_hex(char c) {
  return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

/* Parse non-negative base-10 integer <= MAX_SAFE_INT (no leading '+', '-', spaces, or overflow). */
static int parse_safe_u64(const char *s, uint64_t *out) {
  if (!s || !s[0]) return 0;
  uint64_t val = 0;
  for (uint64_t i = 0; s[i]; i++) {
    if (!is_digit(s[i])) return 0;
    uint64_t d = (uint64_t)(s[i] - '0');
    if (val > (MAX_SAFE_INT - d) / 10ULL) return 0;
    val = val * 10ULL + d;
  }
  *out = val;
  return 1;
}

/* /^evm:(?:eth|[0-9]{1,12})$/ */
static int is_valid_chain(const char *s) {
  if (!s) return 0;
  if (gs_cstr_len(s) < 5) return 0;
  if (s[0] != 'e' || s[1] != 'v' || s[2] != 'm' || s[3] != ':') return 0;
  const char *rest = s + 4;
  if (str_eq(rest, "eth")) return 1;
  uint64_t len = gs_cstr_len(rest);
  if (len < 1 || len > 12) return 0;
  for (uint64_t i = 0; i < len; i++) {
    if (!is_digit(rest[i])) return 0;
  }
  return 1;
}

/* /^0x[0-9a-f]{64}$/ */
static int is_valid_hash(const char *s) {
  if (!s) return 0;
  if (gs_cstr_len(s) != 66) return 0;
  if (s[0] != '0' || s[1] != 'x') return 0;
  for (uint64_t i = 2; i < 66; i++) {
    if (!is_lower_hex(s[i])) return 0;
  }
  return 1;
}

static int validate_common(const char *is_tx_s,
                           const char *chain,
                           const char *from_s,
                           const char *next_s,
                           const char *hash,
                           const char *now_s,
                           uint64_t *out_next,
                           uint64_t *out_now) {
  uint64_t is_tx = 0, from_b = 0, next_b = 0, now_v = 0;
  if (!parse_safe_u64(is_tx_s, &is_tx) || is_tx != 1) {
    write_str(2, "ERR_NO_TX\n");
    return 10;
  }
  if (!is_valid_chain(chain)) {
    write_str(2, "ERR_INVALID_CHAIN\n");
    return 11;
  }
  if (!parse_safe_u64(from_s, &from_b) || !parse_safe_u64(next_s, &next_b) || next_b <= from_b) {
    write_str(2, "ERR_INVALID_RANGE\n");
    return 12;
  }
  if (!is_valid_hash(hash)) {
    write_str(2, "ERR_INVALID_HASH\n");
    return 13;
  }
  if (!parse_safe_u64(now_s, &now_v)) {
    write_str(2, "ERR_INVALID_NOW\n");
    return 14;
  }
  *out_next = next_b;
  *out_now = now_v;
  return 0;
}

int gs_main(int argc, char **argv) {
  if (argc < 2) {
    write_str(2, "ERR_USAGE\n");
    return 2;
  }
  const char *mode = argv[1];
  if (str_eq(mode, "validate")) {
    if (argc != 8) {
      write_str(2, "ERR_USAGE\n");
      return 2;
    }
    uint64_t next_b = 0, now_v = 0;
    int rc = validate_common(argv[2], argv[3], argv[4], argv[5], argv[6], argv[7], &next_b, &now_v);
    if (rc != 0) return rc;
    write_str(1, "OK\n");
    return 0;
  }
  if (str_eq(mode, "guard")) {
    if (argc != 11) {
      write_str(2, "ERR_USAGE\n");
      return 2;
    }
    uint64_t next_b = 0, now_v = 0;
    int rc = validate_common(argv[2], argv[3], argv[4], argv[5], argv[6], argv[7], &next_b, &now_v);
    if (rc != 0) return rc;
    uint64_t old_next = 0, old_now = 0;
    if (!parse_safe_u64(argv[8], &old_next) || !is_valid_hash(argv[9]) || !parse_safe_u64(argv[10], &old_now)) {
      write_str(2, "ERR_USAGE\n");
      return 2;
    }
    int newer = 0;
    if (next_b > old_next && now_v >= old_now) {
      newer = 1;
    } else if (next_b == old_next && (now_v > old_now || (now_v == old_now && str_eq(argv[6], argv[9])))) {
      newer = 1;
    }
    if (!newer) {
      write_str(2, "ERR_STALE_PROOF\n");
      return 15;
    }
    write_str(1, "OK\n");
    return 0;
  }
  write_str(2, "ERR_USAGE\n");
  return 2;
}

__attribute__((naked)) void _start(void) {
  __asm__ volatile(
      "mov (%%rsp), %%edi\n"
      "lea 8(%%rsp), %%rsi\n"
      "and $-16, %%rsp\n"
      "call gs_main\n"
      "mov %%eax, %%edi\n"
      "mov $60, %%eax\n"
      "syscall\n"
      ::: "memory");
}
