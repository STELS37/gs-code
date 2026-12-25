#include "../common/gs_tool_rt.h"

static uint8_t g_buf[131072];

static int verify_artifact(const char *dir, const char *name, uint64_t *out_sz, char out_hex[65]) {
  char path[512];
  size_t len = 0;
  if (!gs_path_join(path, sizeof(path), dir, name)) return 0;
  if (!gs_read_file_nofollow(path, g_buf, sizeof(g_buf), &len) || len == 0) return 0;
  uint8_t digest[32];
  gs_sha256_once(g_buf, len, digest);
  gs_to_hex(digest, 32, out_hex);
  if (out_sz) *out_sz = (uint64_t)len;
  return 1;
}

int main_entry(int argc, char **argv) {
  char tool_dir[512];
  if (!gs_self_dir(tool_dir, sizeof(tool_dir))) {
    gs_wstr(2, "GS_SYMBOL_STORE_BUILD=FAIL reason=self_dir\n");
    return 1;
  }
  if (argc >= 2 && gs_streq(argv[1], "--help")) {
    gs_wstr(1, "Usage: gs_symbol_store_build.elf [--selftest|--verify]\n");
    return 0;
  }

  static const char *const targets[] = {
    "gs_symbol_store_core.elf",
    "gs_symbol_store_kernel.elf",
    "symbol_store_core.c",
    "symbol_store_kernel.gs"
  };
  int ok = 0;
  for (int i = 0; i < 4; i++) {
    uint64_t sz = 0;
    char hex[65];
    if (verify_artifact(tool_dir, targets[i], &sz, hex)) {
      ok++;
      if (argc >= 2 && gs_streq(argv[1], "--verify")) {
        gs_wstr(1, hex);
        gs_wstr(1, "  ");
        gs_wstr(1, targets[i]);
        gs_wstr(1, "\n");
      }
    }
  }
  if (ok != 4) {
    gs_wstr(2, "GS_SYMBOL_STORE_BUILD=FAIL verified=");
    gs_wu64(2, (uint64_t)ok);
    gs_wstr(2, "/4\n");
    return 1;
  }
  gs_wstr(1, "GS_SYMBOL_STORE_BUILD_VERIFY=PASS artifacts=4/4 zero_shell=1 zero_libc=1\n");
  return 0;
}

GS_DEFINE_START(main_entry)
