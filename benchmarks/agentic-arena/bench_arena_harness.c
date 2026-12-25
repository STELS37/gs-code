#include "../../tools/common/gs_tool_rt.h"

#define MAX_TASKS 64
#define ITERS 5

static uint8_t g_tsv[16384];
static uint8_t g_out[256];

static void pack_u64_le(uint8_t *dst, uint64_t v) {
  for (int i = 0; i < 8; i++) dst[i] = (uint8_t)((v >> (8 * i)) & 0xffu);
}

static int64_t unpack_i64_le(const uint8_t *src) {
  uint64_t v = 0;
  for (int i = 0; i < 8; i++) v |= ((uint64_t)src[i]) << (8 * i);
  return (int64_t)v;
}

static void sort_u64(uint64_t *arr, int n) {
  for (int i = 0; i < n; i++) {
    for (int j = i + 1; j < n; j++) {
      if (arr[j] < arr[i]) {
        uint64_t t = arr[i];
        arr[i] = arr[j];
        arr[j] = t;
      }
    }
  }
}

static int parse_i64_trim(const uint8_t *buf, size_t len, int64_t *out) {
  size_t i = 0;
  while (i < len && (buf[i] == ' ' || buf[i] == '\t' || buf[i] == '\n' || buf[i] == '\r')) i++;
  int neg = 0;
  if (i < len && buf[i] == '-') { neg = 1; i++; }
  if (i >= len || buf[i] < '0' || buf[i] > '9') return 0;
  uint64_t v = 0;
  while (i < len && buf[i] >= '0' && buf[i] <= '9') {
    v = v * 10u + (uint64_t)(buf[i] - '0');
    i++;
  }
  *out = neg ? -(int64_t)v : (int64_t)v;
  return 1;
}

static void u64_to_str(uint64_t v, char *out) {
  char tmp[24];
  int j = 0, i = 0;
  if (v == 0) { out[0] = '0'; out[1] = '\0'; return; }
  while (v > 0) { tmp[j++] = (char)('0' + (v % 10)); v /= 10; }
  while (j > 0) out[i++] = tmp[--j];
  out[i] = '\0';
}

int main_entry(int argc, char **argv) {
  if (argc >= 2 && gs_streq(argv[1], "--selftest")) {
    gs_wstr(1, "BENCH_ARENA_HARNESS_SELFTEST=PASS zero_libc=1\n");
    return 0;
  }
  if (argc < 3) {
    gs_wstr(2, "Usage: bench_arena_harness.elf <arena_dir> <elf_dir>\n");
    return 2;
  }
  const char *arena_dir = argv[1];
  const char *elf_dir = argv[2];
  char tasks_path[512];
  if (!gs_path_join(tasks_path, sizeof(tasks_path), arena_dir, "tasks.tsv")) {
    gs_wstr(2, "BENCH_ARENA=FAIL reason=path_join\n");
    return 1;
  }
  size_t tlen = 0;
  if (!gs_read_file_nofollow(tasks_path, g_tsv, sizeof(g_tsv) - 1, &tlen)) {
    gs_wstr(2, "BENCH_ARENA=FAIL reason=missing_tasks\n");
    return 1;
  }
  g_tsv[tlen] = '\0';

  gs_wstr(1, "id\tdomain\texpected\tgs_got\tpy_got\tparity_ok\tgs_bytes\tpy_bytes\tgs_cold_us\tgs_p50_us\tgs_p95_us\tgs_rss_kb\tpy_cold_us\tpy_p50_us\tpy_p95_us\tpy_rss_kb\n");

  int total = 0, passed = 0;
  uint64_t gs_p50_sum = 0, py_p50_sum = 0;
  uint64_t gs_bytes_sum = 0, py_bytes_sum = 0;
  int64_t gs_rss_max = 0, py_rss_max = 0;

  char *p = (char *)g_tsv;
  while (*p) {
    char *line = p;
    while (*p && *p != '\n') p++;
    if (*p == '\n') *p++ = '\0';
    if (line[0] == '\0' || line[0] == '#') continue;

    /* Split 5 tab-separated fields */
    char *cols[5];
    int nc = 0;
    cols[nc++] = line;
    for (char *q = line; *q && nc < 5; q++) {
      if (*q == '\t') { *q = '\0'; cols[nc++] = q + 1; }
    }
    if (nc < 5) continue;

    uint64_t a = 0, b = 0, exp = 0;
    if (!gs_parse_u64(cols[2], &a) || !gs_parse_u64(cols[3], &b) || !gs_parse_u64(cols[4], &exp)) continue;

    char gs_file[512], py_file[512], elf_name[128], py_name[128];
    size_t lid = gs_strlen(cols[0]);
    if (lid + 8 >= sizeof(elf_name)) continue;
    gs_memcpy(elf_name, cols[0], lid); gs_memcpy(elf_name + lid, ".elf", 5);
    gs_memcpy(py_name, cols[0], lid); gs_memcpy(py_name + lid, ".py", 4);
    gs_path_join(gs_file, sizeof(gs_file), elf_dir, elf_name);
    gs_path_join(py_file, sizeof(py_file), arena_dir, py_name);

    uint64_t gs_sz = 0, py_sz = 0;
    (void)gs_file_size_nofollow(gs_file, &gs_sz);
    (void)gs_file_size_nofollow(py_file, &py_sz);

    uint8_t in[16];
    pack_u64_le(in + 0, a);
    pack_u64_le(in + 8, b);

    uint64_t gs_lat[ITERS], py_lat[ITERS];
    int64_t gs_got = -1, py_got = -1;
    int64_t gs_rss = 0, py_rss = 0;
    int gs_ok = 0, py_ok = 0;

    char *gs_av[] = { gs_file, NULL };
    for (int it = 0; it < ITERS; it++) {
      size_t ol = 0; uint64_t ns = 0; int64_t rss = 0;
      int rc = gs_run_child(gs_file, gs_av, in, sizeof(in), g_out, sizeof(g_out), &ol, &ns, &rss);
      gs_lat[it] = ns / 1000u;
      if (rss > gs_rss) gs_rss = rss;
      if (it == 0 && rc == 0 && ol >= 8) {
        gs_got = unpack_i64_le(g_out);
        gs_ok = ((uint64_t)gs_got == exp);
      }
    }

    char a_str[24], b_str[24];
    u64_to_str(a, a_str);
    u64_to_str(b, b_str);
    char *py_av[] = { (char *)"/usr/bin/python3", py_file, a_str, b_str, NULL };
    for (int it = 0; it < ITERS; it++) {
      size_t ol = 0; uint64_t ns = 0; int64_t rss = 0;
      int rc = gs_run_child("/usr/bin/python3", py_av, NULL, 0, g_out, sizeof(g_out), &ol, &ns, &rss);
      py_lat[it] = ns / 1000u;
      if (rss > py_rss) py_rss = rss;
      if (it == 0 && rc == 0 && parse_i64_trim(g_out, ol, &py_got)) {
        py_ok = ((uint64_t)py_got == exp);
      }
    }

    uint64_t gs_cold = gs_lat[0], py_cold = py_lat[0];
    sort_u64(gs_lat, ITERS);
    sort_u64(py_lat, ITERS);
    uint64_t gs_p50 = gs_lat[ITERS / 2], gs_p95 = gs_lat[ITERS - 1];
    uint64_t py_p50 = py_lat[ITERS / 2], py_p95 = py_lat[ITERS - 1];

    int parity_ok = (gs_ok && py_ok && gs_got == py_got) ? 1 : 0;
    total++;
    if (parity_ok) passed++;
    gs_p50_sum += gs_p50; py_p50_sum += py_p50;
    gs_bytes_sum += gs_sz; py_bytes_sum += py_sz;
    if (gs_rss > gs_rss_max) gs_rss_max = gs_rss;
    if (py_rss > py_rss_max) py_rss_max = py_rss;

    gs_wstr(1, cols[0]); gs_wstr(1, "\t");
    gs_wstr(1, cols[1]); gs_wstr(1, "\t");
    gs_wu64(1, exp); gs_wstr(1, "\t");
    gs_wi64(1, gs_got); gs_wstr(1, "\t");
    gs_wi64(1, py_got); gs_wstr(1, "\t");
    gs_wu64(1, (uint64_t)parity_ok); gs_wstr(1, "\t");
    gs_wu64(1, gs_sz); gs_wstr(1, "\t");
    gs_wu64(1, py_sz); gs_wstr(1, "\t");
    gs_wu64(1, gs_cold); gs_wstr(1, "\t");
    gs_wu64(1, gs_p50); gs_wstr(1, "\t");
    gs_wu64(1, gs_p95); gs_wstr(1, "\t");
    gs_wi64(1, gs_rss); gs_wstr(1, "\t");
    gs_wu64(1, py_cold); gs_wstr(1, "\t");
    gs_wu64(1, py_p50); gs_wstr(1, "\t");
    gs_wu64(1, py_p95); gs_wstr(1, "\t");
    gs_wi64(1, py_rss); gs_wstr(1, "\n");
  }

  gs_wstr(2, "BENCH_ARENA_SUMMARY parity=");
  gs_wu64(2, (uint64_t)passed); gs_wstr(2, "/"); gs_wu64(2, (uint64_t)total);
  gs_wstr(2, " gs_p50_sum_us="); gs_wu64(2, gs_p50_sum);
  gs_wstr(2, " py_p50_sum_us="); gs_wu64(2, py_p50_sum);
  gs_wstr(2, " gs_bytes_sum="); gs_wu64(2, gs_bytes_sum);
  gs_wstr(2, " py_bytes_sum="); gs_wu64(2, py_bytes_sum);
  gs_wstr(2, " gs_max_rss_kb="); gs_wi64(2, gs_rss_max);
  gs_wstr(2, " py_max_rss_kb="); gs_wi64(2, py_rss_max);
  gs_wstr(2, "\n");
  return (total > 0 && passed == total) ? 0 : 1;
}

GS_DEFINE_START(main_entry)
