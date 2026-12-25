#include "../common/gs_tool_rt.h"

static void pack_u64_le(uint8_t *dst, uint64_t v) {
  for (int i = 0; i < 8; i++) dst[i] = (uint8_t)((v >> (8 * i)) & 0xffu);
}

static int64_t unpack_i64_le(const uint8_t *src) {
  uint64_t v = 0;
  for (int i = 0; i < 8; i++) v |= ((uint64_t)src[i]) << (8 * i);
  return (int64_t)v;
}

static int run_score_kernel(const char *kernel_elf, uint64_t exp, uint64_t got, uint64_t dms, uint64_t ams, uint64_t bytes, int64_t *out_score) {
  uint8_t in[40], out[16];
  pack_u64_le(in + 0, exp);
  pack_u64_le(in + 8, got);
  pack_u64_le(in + 16, dms);
  pack_u64_le(in + 24, ams);
  pack_u64_le(in + 32, bytes);
  char *argv[] = { (char *)kernel_elf, NULL };
  size_t olen = 0;
  int rc = gs_run_child(kernel_elf, argv, in, sizeof(in), out, sizeof(out), &olen, NULL, NULL);
  if (rc != 0 || olen < 8) return 0;
  *out_score = unpack_i64_le(out);
  return 1;
}

int main_entry(int argc, char **argv) {
  char tool_dir[512], kernel_elf[512];
  if (!gs_self_dir(tool_dir, sizeof(tool_dir)) ||
      !gs_path_join(kernel_elf, sizeof(kernel_elf), tool_dir, "gs_arena_score_kernel.elf")) {
    gs_wstr(2, "GS_ARENA=FAIL reason=path_resolve\n");
    return 1;
  }

  if (argc >= 2 && (gs_streq(argv[1], "-h") || gs_streq(argv[1], "--help"))) {
    gs_wstr(1, "Usage: gs_arena_entry.elf [--selftest | --score <exp> <got> <direct_ms> <autofix_ms> <bytes>]\n");
    return 0;
  }

  if (argc >= 7 && gs_streq(argv[1], "--score")) {
    uint64_t exp = 0, got = 0, dms = 0, ams = 0, bytes = 0;
    if (!gs_parse_u64(argv[2], &exp) || !gs_parse_u64(argv[3], &got) ||
        !gs_parse_u64(argv[4], &dms) || !gs_parse_u64(argv[5], &ams) ||
        !gs_parse_u64(argv[6], &bytes)) {
      gs_wstr(2, "GS_ARENA=FAIL reason=invalid_score_args\n");
      return 2;
    }
    int64_t sc = 0;
    if (!run_score_kernel(kernel_elf, exp, got, dms, ams, bytes, &sc)) {
      gs_wstr(2, "GS_ARENA=FAIL reason=kernel_exec\n");
      return 1;
    }
    gs_wi64(1, sc);
    gs_wstr(1, "\n");
    return 0;
  }

  /* Default / --selftest */
  int64_t s_ok = 0, s_bad = 0;
  if (!run_score_kernel(kernel_elf, 147, 147, 10, 12, 2300, &s_ok) ||
      !run_score_kernel(kernel_elf, 147, 148, 10, 12, 2300, &s_bad) ||
      s_ok <= s_bad) {
    gs_wstr(2, "GS_ARENA_ENTRY_SELFTEST=FAIL s_ok=");
    gs_wi64(2, s_ok);
    gs_wstr(2, " s_bad=");
    gs_wi64(2, s_bad);
    gs_wstr(2, "\n");
    return 1;
  }
  gs_wstr(1, "GS_ARENA_ENTRY_SELFTEST=PASS score_ok=");
  gs_wi64(1, s_ok);
  gs_wstr(1, " score_mismatch=");
  gs_wi64(1, s_bad);
  gs_wstr(1, " zero_shell=1 zero_libc=1\n");
  return 0;
}

GS_DEFINE_START(main_entry)
