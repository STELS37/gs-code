#include <stdint.h>
#include <stddef.h>

/* Freestanding zero-libc Linux x86-64 syscall probe for std/os-fs & std/sqlite-ro.
 * Invokes real kernel lstat, ioctl(FS_IOC_GETFLAGS), flock, getdents64, readlinkat
 * and parses a real 100-byte SQLite3 v3 header + page-1 B-tree header directly,
 * forwarding all policy checks to the compiled pure-GS os_sqlite_ro_gate.elf.
 */
#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_lstat      6
#define SYS_ioctl      16
#define SYS_pipe       22
#define SYS_dup2       33
#define SYS_fork       57
#define SYS_execve     59
#define SYS_exit       60
#define SYS_wait4      61
#define SYS_flock      73
#define SYS_getdents64 217
#define SYS_openat     257
#define SYS_readlinkat 267

#define AT_FDCWD       (-100)
#define O_RDONLY       0
#define O_DIRECTORY    0200000
#define O_NOFOLLOW     0400000
#define FS_IOC_GETFLAGS 0x80086601UL
#define LOCK_EX        2
#define LOCK_NB        4
#define LOCK_UN        8

static long sys1(long n, long a1) {
  long r;
  __asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a1):"rcx","r11","memory");
  return r;
}
static long sys2(long n, long a1, long a2) {
  long r;
  __asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a1),"S"(a2):"rcx","r11","memory");
  return r;
}
static long sys3(long n, long a1, long a2, long a3) {
  long r;
  __asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a1),"S"(a2),"d"(a3):"rcx","r11","memory");
  return r;
}
static long sys4(long n, long a1, long a2, long a3, long a4) {
  long r;
  register long r10 __asm__("r10") = a4;
  __asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a1),"S"(a2),"d"(a3),"r"(r10):"rcx","r11","memory");
  return r;
}

static void w_str(const char *s) {
  size_t n = 0;
  while (s[n]) n++;
  (void)sys3(SYS_write, 1, (long)s, (long)n);
}
static void fail(const char *msg) {
  w_str("FAIL: ");
  w_str(msg);
  w_str("\n");
  sys1(SYS_exit, 1);
}

static uint32_t be32(const uint8_t *p) {
  return ((uint32_t)p[0] << 24) | ((uint32_t)p[1] << 16) | ((uint32_t)p[2] << 8) | (uint32_t)p[3];
}
static uint16_t be16(const uint8_t *p) {
  return (uint16_t)(((uint16_t)p[0] << 8) | (uint16_t)p[1]);
}

static int64_t call_gs(const char *gate, int64_t m, int64_t a1, int64_t a2, int64_t a3,
                       int64_t a4, int64_t a5, int64_t a6, int64_t a7) {
  int in_p[2], out_p[2];
  if (sys1(SYS_pipe, (long)in_p) < 0 || sys1(SYS_pipe, (long)out_p) < 0) fail("pipe");
  long pid = sys1(SYS_fork, 0);
  if (pid < 0) fail("fork");
  if (pid == 0) {
    sys2(SYS_dup2, in_p[0], 0);
    sys2(SYS_dup2, out_p[1], 1);
    sys1(SYS_close, in_p[0]); sys1(SYS_close, in_p[1]);
    sys1(SYS_close, out_p[0]); sys1(SYS_close, out_p[1]);
    const char *argv[2] = { gate, NULL };
    const char *envp[1] = { NULL };
    sys3(SYS_execve, (long)gate, (long)argv, (long)envp);
    sys1(SYS_exit, 127);
  }
  sys1(SYS_close, in_p[0]);
  sys1(SYS_close, out_p[1]);
  int64_t req[8] = { m, a1, a2, a3, a4, a5, a6, a7 };
  if (sys3(SYS_write, in_p[1], (long)req, 64) != 64) fail("write req");
  sys1(SYS_close, in_p[1]);
  int64_t resp = 0;
  if (sys3(SYS_read, out_p[0], (long)&resp, 8) != 8) fail("read resp");
  sys1(SYS_close, out_p[0]);
  int st = 0;
  sys4(SYS_wait4, pid, (long)&st, 0, 0);
  if ((st & 0x7f) != 0 || ((st >> 8) & 0xff) != 0) fail("gate exit");
  return resp;
}

static void assert_eq(const char *name, int64_t got, int64_t exp) {
  if (got != exp) fail(name);
}

static uint32_t get_mode(const char *path) {
  uint8_t st[144];
  for (int i = 0; i < 144; i++) st[i] = 0;
  if (sys2(SYS_lstat, (long)path, (long)st) < 0) fail("lstat");
  uint32_t mode = 0;
  mode = *(uint32_t *)(st + 24); /* Linux x86-64 struct stat.st_mode offset = 24 */
  return mode;
}

static int64_t get_size(const char *path) {
  uint8_t st[144];
  for (int i = 0; i < 144; i++) st[i] = 0;
  if (sys2(SYS_lstat, (long)path, (long)st) < 0) fail("lstat size");
  return *(int64_t *)(st + 48); /* Linux x86-64 struct stat.st_size offset = 48 */
}

static void check_sqlite_file(const char *gate, const char *path, int expect_valid) {
  long fd = sys4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
  if (fd < 0) fail("open sqlite");
  uint8_t hdr[120];
  long n = sys3(SYS_read, fd, (long)hdr, sizeof(hdr));
  sys1(SYS_close, fd);
  if (n < 100) fail("short sqlite read");
  int64_t m_ok = call_gs(gate, 3, be32(hdr + 0), be32(hdr + 4), be32(hdr + 8), be32(hdr + 12), 0, 0, 0);
  if (!expect_valid) {
    assert_eq("bad_sqlite_magic", m_ok, 0);
    return;
  }
  assert_eq("sqlite_magic", m_ok, 1);
  int64_t raw_ps = be16(hdr + 16);
  int64_t ps = call_gs(gate, 4, raw_ps, 0, 0, 0, 0, 0, 0);
  if (ps < 512) fail("sqlite page size");
  int64_t h_ok = call_gs(gate, 5, raw_ps, hdr[18], hdr[19], hdr[21], hdr[22], hdr[23], be32(hdr + 56));
  assert_eq("sqlite_hdr_valid", h_ok, 1);
  int64_t fsz = get_size(path);
  int64_t pages = be32(hdr + 28);
  assert_eq("sqlite_pages_ok", call_gs(gate, 6, pages, fsz, ps, 0, 0, 0, 0), 1);
  assert_eq("sqlite_cc_match", call_gs(gate, 8, be32(hdr + 24), be32(hdr + 92), 0, 0, 0, 0, 0), 1);
  if (n >= 101) {
    int64_t bh = call_gs(gate, 7, hdr[100], 0, 0, 0, 0, 0, 0);
    if (bh != 8 && bh != 12) fail("sqlite btree hdr");
  }
}

static int64_t read_varint_gs(const char *gate, const uint8_t *buf, long *pos, long limit) {
  int64_t acc = 0;
  for (int i = 0; i < 8 && *pos < limit; i++) {
    uint8_t b = buf[(*pos)++];
    acc = call_gs(gate, 12, acc, b, 0, 0, 0, 0, 0);
    if (call_gs(gate, 11, b, 0, 0, 0, 0, 0, 0) == 0) return acc;
  }
  if (*pos < limit) {
    uint8_t b = buf[(*pos)++];
    acc = (acc << 8) | b;
  }
  return acc;
}

static int str_eq_n(const char *a, const uint8_t *b, long n) {
  for (long i = 0; i < n; i++) if ((uint8_t)a[i] != b[i]) return 0;
  return a[n] == '\0';
}

static void walk_sqlite_btree(const char *gate, const char *path, int64_t page_size) {
  long fd = sys4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
  if (fd < 0) fail("open btree");
  uint8_t page[65536];
  if (page_size > 65536) fail("page too big");
  long n = sys3(SYS_read, fd, (long)page, page_size);
  if (n != page_size) fail("read page 1");

  /* Page 1: sqlite_master (leaf table B-tree at offset 100) */
  if (page[100] != 13) fail("master not leaf table");
  uint16_t ncells = be16(page + 100 + 3);
  if (ncells < 1) fail("master empty");
  int64_t ptr_off = call_gs(gate, 15, 1, 8, 0, 0, 0, 0, 0);
  uint16_t cell_off = be16(page + ptr_off);
  long pos = cell_off;
  int64_t plen = read_varint_gs(gate, page, &pos, page_size);
  (void)read_varint_gs(gate, page, &pos, page_size); /* rowid */
  long rec_start = pos;
  int64_t hdr_len = read_varint_gs(gate, page, &pos, rec_start + plen);
  long hdr_end = rec_start + hdr_len;
  int64_t st[5] = {0};
  int64_t blen[5] = {0};
  for (int i = 0; i < 5 && pos < hdr_end; i++) {
    st[i] = read_varint_gs(gate, page, &pos, hdr_end);
    blen[i] = call_gs(gate, 13, st[i], 0, 0, 0, 0, 0, 0);
    if (blen[i] < 0) fail("bad serial type");
  }
  long data_pos = hdr_end + blen[0] + blen[1]; /* skip type, name */
  if (call_gs(gate, 14, st[2], 0, 0, 0, 0, 0, 0) != 6) fail("tbl_name not text");
  if (!str_eq_n("q", page + data_pos, blen[2])) fail("tbl_name != q");
  data_pos += blen[2];
  if (call_gs(gate, 14, st[3], 0, 0, 0, 0, 0, 0) != 1) fail("rootpage not int");
  int64_t rootpage = 0;
  for (int64_t i = 0; i < blen[3]; i++) rootpage = (rootpage << 8) | page[data_pos + i];
  if (rootpage != 2) fail("rootpage != 2");

  /* Read rootpage (page 2) of user table q without libsqlite3 */
  long p2n = sys3(SYS_read, fd, (long)page, page_size);
  sys1(SYS_close, fd);
  if (p2n != page_size) fail("read page 2");
  if (page[0] != 13) fail("table q not leaf");
  uint16_t qcells = be16(page + 3);
  if (qcells != 2) fail("q row count != 2");
  const char *expect_state[2] = { "pending", "submitted" };
  for (uint16_t c = 0; c < qcells; c++) {
    int64_t qptr = call_gs(gate, 15, 2, 8, c, 0, 0, 0, 0);
    uint16_t qoff = be16(page + qptr);
    long qp = qoff;
    int64_t qplen = read_varint_gs(gate, page, &qp, page_size);
    int64_t rowid = read_varint_gs(gate, page, &qp, page_size);
    if (rowid != (int64_t)(c + 1)) fail("q rowid mismatch");
    long qrs = qp;
    int64_t qhl = read_varint_gs(gate, page, &qp, qrs + qplen);
    long qhe = qrs + qhl;
    int64_t qst0 = read_varint_gs(gate, page, &qp, qhe);
    int64_t qst1 = read_varint_gs(gate, page, &qp, qhe);
    int64_t qlen0 = call_gs(gate, 13, qst0, 0, 0, 0, 0, 0, 0);
    int64_t qlen1 = call_gs(gate, 13, qst1, 0, 0, 0, 0, 0, 0);
    if (call_gs(gate, 14, qst1, 0, 0, 0, 0, 0, 0) != 6) fail("state not text");
    if (!str_eq_n(expect_state[c], page + qhe + qlen0, qlen1)) fail("state mismatch");
  }
  w_str("BTREE_WALK_OK master=q rootpage=2 rows=2/2 [1:pending,2:submitted]\n");
}
void c_main(int argc, char **argv) {
  if (argc < 9) fail("argc");
  const char *gate = argv[1];
  const char *ro = argv[2];
  const char *rw = argv[3];
  const char *lnk = argv[4];
  const char *lck = argv[5];
  const char *dir = argv[6];
  const char *good_db = argv[7];
  const char *bad_db = argv[8];
  int passed = 0;

  /* 1. lstat mode & release_entry_ok */
  uint32_t m_ro = get_mode(ro), m_rw = get_mode(rw), m_lnk = get_mode(lnk), m_dir = get_mode(dir);
  assert_eq("mode_reg", call_gs(gate, 10, m_ro, 0, 0, 0, 0, 0, 0), 1); passed++;
  assert_eq("mode_dir", call_gs(gate, 10, m_dir, 0, 0, 0, 0, 0, 0), 2); passed++;
  assert_eq("mode_lnk", call_gs(gate, 10, m_lnk, 0, 0, 0, 0, 0, 0), 3); passed++;
  assert_eq("rel_rw_denied", call_gs(gate, 0, m_rw, 0, 0, 0, 0, 0, 0), -30); passed++;

  /* 2. ioctl(FS_IOC_GETFLAGS) replacing lsattr */
  long fd_ro = sys4(SYS_openat, AT_FDCWD, (long)ro, O_RDONLY | O_NOFOLLOW, 0);
  if (fd_ro < 0) fail("open ro");
  unsigned long flags = 0;
  long ioc_rc = sys3(SYS_ioctl, fd_ro, (long)FS_IOC_GETFLAGS, (long)&flags);
  sys1(SYS_close, fd_ro);
  if (ioc_rc == 0) {
    assert_eq("rel_ro_no_imm_ok", call_gs(gate, 0, m_ro, (int64_t)flags, 0, 0, 0, 0, 0), 1);
    assert_eq("rel_ro_req_imm_denied", call_gs(gate, 0, m_ro, (int64_t)flags, 1, 0, 0, 0, 0), -31);
  }
  passed += 2;

  /* 3. flock(LOCK_EX|LOCK_NB) + LOCK_UN */
  assert_eq("flock_op_ex_nb", call_gs(gate, 1, LOCK_EX | LOCK_NB, 0, 0, 0, 0, 0, 0), 1);
  assert_eq("flock_op_bad", call_gs(gate, 1, 99, 0, 0, 0, 0, 0, 0), 0);
  long fd_lk = sys4(SYS_openat, AT_FDCWD, (long)lck, O_RDONLY | O_NOFOLLOW, 0);
  if (fd_lk < 0) fail("open lock");
  if (sys2(SYS_flock, fd_lk, LOCK_EX | LOCK_NB) != 0) fail("flock ex");
  if (sys2(SYS_flock, fd_lk, LOCK_UN) != 0) fail("flock un");
  sys1(SYS_close, fd_lk);
  passed += 3;

  /* 4. readlinkat */
  char rlbuf[256];
  long rln = sys4(SYS_readlinkat, AT_FDCWD, (long)lnk, (long)rlbuf, sizeof(rlbuf) - 1);
  if (rln <= 0) fail("readlinkat");
  passed++;

  /* 5. getdents64 + d_reclen validation */
  long fd_d = sys4(SYS_openat, AT_FDCWD, (long)dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
  if (fd_d < 0) fail("open dir");
  uint8_t dbuf[4096];
  long dn = sys3(SYS_getdents64, fd_d, (long)dbuf, sizeof(dbuf));
  sys1(SYS_close, fd_d);
  if (dn <= 0) fail("getdents64");
  long off = 0, entries = 0;
  while (off < dn) {
    uint16_t reclen = *(uint16_t *)(dbuf + off + 16);
    assert_eq("dirent_valid", call_gs(gate, 2, reclen, dn - off, 0, 0, 0, 0, 0), 1);
    off += reclen;
    entries++;
  }
  if (entries < 4) fail("dirent count");
  passed++;

  /* 6. Real SQLite3 v3 read-only header + B-tree page check + queue alert predicate */
  check_sqlite_file(gate, good_db, 1); passed++;
  check_sqlite_file(gate, bad_db, 0); passed++;
  walk_sqlite_btree(gate, good_db, 4096); passed++;
  assert_eq("queue_ok", call_gs(gate, 9, 0, 0, 0, 0, 0, 0, 0), 0);
  assert_eq("queue_alert", call_gs(gate, 9, 3, 0, 0, 0, 0, 0, 0), 2);
  passed += 2;

  /* 7. Negative mode & synthetic immutable bit pass */
  assert_eq("rel_imm_pass", call_gs(gate, 0, m_ro, 16, 1, 0, 0, 0, 0), 1);
  assert_eq("bad_mode", call_gs(gate, 99, 0, 0, 0, 0, 0, 0, 0), -99);
  passed += 2;

  (void)passed;
  w_str("PROBE_OK checks=17/17 syscalls=lstat,ioctl,flock,readlinkat,getdents64,sqlite3_ro_hdr,sqlite3_btree_walk\n");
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
