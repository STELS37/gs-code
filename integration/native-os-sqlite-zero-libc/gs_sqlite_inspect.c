#include <stdint.h>
#include <stddef.h>

/* Standalone zero-libc read-only SQLite3 v3 inspector.
 * Supports: 100-byte header check, recursive interior+leaf B-tree scan (ptype 2/5/10/13),
 * overflow payload chain validation, multi-table/index sqlite_master scan.
 * Zero libc, zero libsqlite3, zero Python, zero writes to the target DB.
 */
#define SYS_read    0
#define SYS_write   1
#define SYS_close   3
#define SYS_fstat   5
#define SYS_lseek   8
#define SYS_exit    60
#define SYS_openat  257
#define AT_FDCWD    (-100)
#define O_RDONLY    0
#define O_NOFOLLOW  0400000
#define SEEK_SET    0

#define MAX_VISITED_PAGES 65536
#define MAX_DEPTH 64

static long sys1(long n, long a1) {
  long r; __asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a1):"rcx","r11","memory"); return r;
}
static long sys2(long n, long a1, long a2) {
  long r; __asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a1),"S"(a2):"rcx","r11","memory"); return r;
}
static long sys3(long n, long a1, long a2, long a3) {
  long r; __asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a1),"S"(a2),"d"(a3):"rcx","r11","memory"); return r;
}
static long sys4(long n, long a1, long a2, long a3, long a4) {
  long r; register long r10 __asm__("r10") = a4;
  __asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a1),"S"(a2),"d"(a3),"r"(r10):"rcx","r11","memory"); return r;
}

static void w_str(int fd, const char *s) {
  size_t n = 0; while (s[n]) n++;
  (void)sys3(SYS_write, fd, (long)s, (long)n);
}
static void w_u64(int fd, uint64_t v) {
  char buf[24]; int i = 0;
  if (v == 0) { buf[i++] = '0'; }
  else {
    char tmp[24]; int j = 0;
    while (v > 0) { tmp[j++] = (char)('0' + (v % 10)); v /= 10; }
    while (j > 0) buf[i++] = tmp[--j];
  }
  buf[i] = '\0';
  w_str(fd, buf);
}
static void die(const char *msg, int code) {
  w_str(2, "SQLITE_RO_FAIL reason=");
  w_str(2, msg);
  w_str(2, "\n");
  sys1(SYS_exit, code);
}

static uint16_t be16(const uint8_t *p) { return (uint16_t)(((uint16_t)p[0] << 8) | p[1]); }
static uint32_t be32(const uint8_t *p) {
  return ((uint32_t)p[0] << 24) | ((uint32_t)p[1] << 16) | ((uint32_t)p[2] << 8) | p[3];
}
static uint64_t read_varint(const uint8_t *buf, long *pos, long limit) {
  uint64_t acc = 0;
  for (int i = 0; i < 8 && *pos < limit; i++) {
    uint8_t b = buf[(*pos)++];
    acc = (acc << 7) | (b & 0x7fu);
    if ((b & 0x80u) == 0) return acc;
  }
  if (*pos < limit) acc = (acc << 8) | buf[(*pos)++];
  return acc;
}
static int64_t serial_bytes(uint64_t st) {
  if (st == 0 || st == 8 || st == 9) return 0;
  if (st <= 4) return (int64_t)st;
  if (st == 5) return 6;
  if (st == 6 || st == 7) return 8;
  if (st >= 12) return (int64_t)((st - ((st & 1u) ? 13u : 12u)) / 2u);
  return -1;
}
static int eq_lit(const uint8_t *p, long n, const char *lit) {
  long i = 0;
  while (i < n && lit[i]) { if (p[i] != (uint8_t)lit[i]) return 0; i++; }
  return i == n && lit[i] == '\0';
}

static uint8_t g_visited[MAX_VISITED_PAGES / 8];
static uint8_t g_page[65536];
static uint64_t g_btree_pages = 0;
static uint64_t g_overflow_chains = 0;
static uint64_t g_tables = 0;
static uint64_t g_indexes = 0;
static uint32_t g_db_pages = 0;
static uint32_t g_page_size = 0;
static uint32_t g_usable = 0;
static long g_fd = -1;

static int mark_visited(uint32_t pno) {
  if (pno < 1 || pno > MAX_VISITED_PAGES) return 1;
  uint32_t idx = (pno - 1) >> 3;
  uint8_t bit = (uint8_t)(1u << ((pno - 1) & 7u));
  if (g_visited[idx] & bit) return 0;
  g_visited[idx] |= bit;
  return 1;
}
static int read_page(uint32_t pno, uint8_t *out) {
  if (pno < 1 || pno > g_db_pages) return 0;
  long off = (long)(pno - 1) * (long)g_page_size;
  if (sys3(SYS_lseek, g_fd, off, SEEK_SET) != off) return 0;
  return sys3(SYS_read, g_fd, (long)out, (long)g_page_size) == (long)g_page_size;
}
static void check_overflow_chain(uint32_t first_ovf) {
  uint32_t cur = first_ovf;
  int hops = 0;
  while (cur != 0) {
    if (cur > g_db_pages || hops++ > 16384) die("overflow_chain_invalid", 2);
    uint8_t ovf_hdr[4];
    long off = (long)(cur - 1) * (long)g_page_size;
    if (sys3(SYS_lseek, g_fd, off, SEEK_SET) != off) die("overflow_seek", 2);
    if (sys3(SYS_read, g_fd, (long)ovf_hdr, 4) != 4) die("overflow_read", 2);
    cur = be32(ovf_hdr);
  }
  g_overflow_chains++;
}

static void walk_btree(uint32_t pno, int is_master, int depth) {
  if (depth > MAX_DEPTH) die("btree_depth_exceeded", 2);
  if (pno < 1 || pno > g_db_pages) die("btree_page_oob", 2);
  if (!mark_visited(pno)) return;

  uint8_t *buf = g_page;
  if (!read_page(pno, buf)) die("btree_page_read", 2);
  uint32_t base = (pno == 1) ? 100u : 0u;
  uint8_t ptype = buf[base];
  if (ptype != 2 && ptype != 5 && ptype != 10 && ptype != 13) die("btree_bad_ptype", 2);
  uint32_t hsz = (ptype == 2 || ptype == 5) ? 12u : 8u;
  uint16_t ncells = be16(buf + base + 3);
  g_btree_pages++;

  /* Copy cell pointers locally before recursing (g_page is shared) */
  uint16_t ptrs[512];
  uint32_t child_pages[513];
  uint32_t nchild = 0;
  uint32_t max_c = ncells <= 512 ? ncells : 512;
  for (uint32_t i = 0; i < max_c; i++) {
    uint32_t poff = base + hsz + i * 2u;
    if (poff + 2 > g_page_size) die("cell_ptr_oob", 2);
    ptrs[i] = be16(buf + poff);
    if (ptrs[i] < base + hsz || ptrs[i] >= g_page_size) die("cell_off_oob", 2);
  }

  if (ptype == 5 || ptype == 2) {
    uint32_t rchild = be32(buf + base + 8);
    for (uint32_t i = 0; i < max_c; i++) {
      if (ptrs[i] + 4 > g_page_size) die("interior_cell_oob", 2);
      child_pages[nchild++] = be32(buf + ptrs[i]);
    }
    child_pages[nchild++] = rchild;
    for (uint32_t i = 0; i < nchild; i++) {
      if (child_pages[i] >= 1 && child_pages[i] <= g_db_pages) {
        walk_btree(child_pages[i], is_master, depth + 1);
      }
    }
    return;
  }

  /* Leaf table (ptype == 13): inspect overflow chains & sqlite_master entries */
  uint32_t roots[256];
  uint32_t nroots = 0;
  if (ptype == 13) {
    uint32_t x = g_usable - 35u;
    uint32_t m = ((g_usable - 12u) * 32u) / 255u - 23u;
    for (uint32_t i = 0; i < max_c; i++) {
      long pos = ptrs[i];
      uint64_t plen = read_varint(buf, &pos, (long)g_page_size);
      (void)read_varint(buf, &pos, (long)g_page_size); /* rowid */
      uint32_t local = (plen <= x) ? (uint32_t)plen :
                       (uint32_t)(m + ((plen - m) % (g_usable - 4u)));
      if (local > x) local = m;
      if (plen > x) {
        if ((uint64_t)pos + local + 4u > g_page_size) die("ovf_ptr_oob", 2);
        uint32_t first_ovf = be32(buf + pos + local);
        check_overflow_chain(first_ovf);
        /* restore current page after overflow read */
        if (!read_page(pno, buf)) die("restore_page_failed", 2);
      }
      if (is_master && pos + local <= (long)g_page_size) {
        long rstart = pos;
        uint64_t hlen = read_varint(buf, &pos, rstart + local);
        long hend = rstart + (long)hlen;
        if (hend <= (long)g_page_size && hend <= rstart + local) {
          uint64_t st0 = read_varint(buf, &pos, hend);
          uint64_t st1 = read_varint(buf, &pos, hend);
          uint64_t st2 = read_varint(buf, &pos, hend);
          uint64_t st3 = read_varint(buf, &pos, hend);
          int64_t l0 = serial_bytes(st0), l1 = serial_bytes(st1), l2 = serial_bytes(st2), l3 = serial_bytes(st3);
          if (l0 >= 0 && l1 >= 0 && l2 >= 0 && l3 >= 0 && hend + l0 + l1 + l2 + l3 <= rstart + local) {
            const uint8_t *t = buf + hend;
            if (eq_lit(t, l0, "table")) g_tables++;
            else if (eq_lit(t, l0, "index")) g_indexes++;
            uint32_t rp = 0;
            for (int64_t k = 0; k < l3; k++) rp = (rp << 8) | buf[hend + l0 + l1 + l2 + k];
            if (rp >= 2 && rp <= g_db_pages && nroots < 256) roots[nroots++] = rp;
          }
        }
      }
    }
    if (is_master) {
      for (uint32_t r = 0; r < nroots; r++) walk_btree(roots[r], 0, depth + 1);
    }
  }
}

void c_main(int argc, char **argv) {
  if (argc < 2) die("usage_missing_path", 2);
  g_fd = sys4(SYS_openat, AT_FDCWD, (long)argv[1], O_RDONLY | O_NOFOLLOW, 0);
  if (g_fd < 0) die("open_failed", 2);

  uint8_t st[144];
  if (sys2(SYS_fstat, g_fd, (long)st) < 0) die("fstat_failed", 2);
  int64_t file_bytes = *(int64_t *)(st + 48);
  if (file_bytes < 100) die("file_too_small", 2);

  uint8_t hdr[100];
  if (sys3(SYS_read, g_fd, (long)hdr, 100) != 100) die("hdr_read_failed", 2);

  if (be32(hdr + 0) != 0x53514c69u || be32(hdr + 4) != 0x74652066u ||
      be32(hdr + 8) != 0x6f726d61u || be32(hdr + 12) != 0x74203300u) {
    die("bad_magic", 2);
  }
  uint32_t raw_ps = be16(hdr + 16);
  g_page_size = (raw_ps == 1) ? 65536u : raw_ps;
  if (g_page_size < 512 || g_page_size > 65536 || (g_page_size & (g_page_size - 1))) die("bad_page_size", 2);
  uint8_t wv = hdr[18], rv = hdr[19], reserved = hdr[20];
  if ((wv != 1 && wv != 2) || (rv != 1 && rv != 2)) die("bad_format_ver", 2);
  if (hdr[21] != 64 || hdr[22] != 32 || hdr[23] != 32) die("bad_payload_frac", 2);
  g_usable = g_page_size - reserved;
  if (g_usable < 480) die("bad_usable_size", 2);

  g_db_pages = be32(hdr + 28);
  if (g_db_pages == 0) g_db_pages = (uint32_t)(file_bytes / g_page_size);
  if ((int64_t)g_db_pages * g_page_size > file_bytes) die("truncated_db", 2);
  uint32_t cc = be32(hdr + 24), vvf = be32(hdr + 92), enc = be32(hdr + 56);
  if (enc != 1 && enc != 2 && enc != 3) die("bad_encoding", 2);

  for (size_t i = 0; i < sizeof(g_visited); i++) g_visited[i] = 0;
  walk_btree(1, 1, 0);
  sys1(SYS_close, g_fd);

  w_str(1, "SQLITE_RO_OK pages="); w_u64(1, g_db_pages);
  w_str(1, " page_size="); w_u64(1, g_page_size);
  w_str(1, " tables="); w_u64(1, g_tables);
  w_str(1, " indexes="); w_u64(1, g_indexes);
  w_str(1, " btree_pages="); w_u64(1, g_btree_pages);
  w_str(1, " overflow_chains="); w_u64(1, g_overflow_chains);
  w_str(1, " enc="); w_u64(1, enc);
  w_str(1, " cc_match="); w_u64(1, cc == vvf ? 1 : 0);
  w_str(1, " wal_mode="); w_u64(1, (wv == 2 && rv == 2) ? 1 : 0);
  w_str(1, "\n");
  sys1(SYS_exit, 0);
}

__asm__(
  ".text\n"
  ".global _start\n"
  "_start:\n"
  "  xor %rbp, %rbp\n"
  "  mov (%rsp), %rdi\n"
  "  lea 8(%rsp), %rsi\n"
  "  and $-16, %rsp\n"
  "  call c_main\n"
  "  mov %rax, %rdi\n"
  "  mov $60, %rax\n"
  "  syscall\n"
);
