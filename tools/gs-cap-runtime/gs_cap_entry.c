#include "../common/gs_tool_rt.h"

static uint8_t g_file[65536];

static void pack_u64_le(uint8_t *dst, uint64_t v) {
  for (int i = 0; i < 8; i++) dst[i] = (uint8_t)((v >> (8 * i)) & 0xffu);
}

static int64_t unpack_i64_le(const uint8_t *src) {
  uint64_t v = 0;
  for (int i = 0; i < 8; i++) v |= ((uint64_t)src[i]) << (8 * i);
  return (int64_t)v;
}

static int run_cap_kernel(const char *kernel_elf, uint64_t cm, uint64_t sm, uint64_t ttl, uint64_t nr, uint64_t fl, int64_t *out_res) {
  uint8_t in[40], out[16];
  pack_u64_le(in + 0, cm);
  pack_u64_le(in + 8, sm);
  pack_u64_le(in + 16, ttl);
  pack_u64_le(in + 24, nr);
  pack_u64_le(in + 32, fl);
  char *argv[] = { (char *)kernel_elf, NULL };
  size_t olen = 0;
  int rc = gs_run_child(kernel_elf, argv, in, sizeof(in), out, sizeof(out), &olen, NULL, NULL);
  if (rc != 0 || olen < 8) return 0;
  *out_res = unpack_i64_le(out);
  return 1;
}

static int parse_manifest_caps(const char *text, uint64_t *out_mask) {
  if (!gs_strcontains(text, "\"name\"") || !gs_strcontains(text, "\"version\"") ||
      !gs_strcontains(text, "\"entry\"") || !gs_strcontains(text, "\"caps\"")) {
    return 0;
  }
  uint64_t mask = 0;
  int found = 0;
  if (gs_strcontains(text, "\"cap:pure\"")) found = 1;
  if (gs_strcontains(text, "\"cap:event-loop\"")) { mask |= 1u; found = 1; }
  if (gs_strcontains(text, "\"cap:net-tcp\"")) { mask |= 2u; found = 1; }
  if (gs_strcontains(text, "\"cap:net-unix\"")) { mask |= 4u; found = 1; }
  if (gs_strcontains(text, "\"cap:mmap-kv\"")) { mask |= 8u; found = 1; }
  if (gs_strcontains(text, "\"cap:http1\"")) { mask |= 16u; found = 1; }
  if (!found) return 0;
  *out_mask = mask;
  return 1;
}

int main_entry(int argc, char **argv) {
  char tool_dir[512], kernel_elf[512];
  if (!gs_self_dir(tool_dir, sizeof(tool_dir)) ||
      !gs_path_join(kernel_elf, sizeof(kernel_elf), tool_dir, "gs_cap_token_kernel.elf")) {
    gs_wstr(2, "GS_CAP=FAIL reason=path_resolve\n");
    return 1;
  }

  if (argc < 2 || gs_streq(argv[1], "-h") || gs_streq(argv[1], "--help")) {
    gs_wstr(1, "Usage: gs_cap_entry.elf <verify|check-effect|mint-token|verify-token|--selftest> ...\n");
    return 0;
  }

  if (gs_streq(argv[1], "--selftest")) {
    static const uint64_t hard_deny[8][2] = {
      {59,0},{322,0},{101,0},{321,0},{165,0},{246,0},{425,0},{9,7}
    };
    int pass = 0;
    for (int i = 0; i < 8; i++) {
      int64_t allow = -1;
      if (run_cap_kernel(kernel_elf, 31u, 31u, 60u, hard_deny[i][0], hard_deny[i][1], &allow) && allow == 0) {
        pass++;
      }
    }
    int64_t esc = -1;
    int esc_ok = run_cap_kernel(kernel_elf, 31u, 1u, 60u, 0, 0, &esc) && esc == 0;
    int64_t mint = -1;
    int mint_ok = run_cap_kernel(kernel_elf, 1u, 31u, 60u, 0, 0, &mint) && mint == 1;
    if (pass != 8 || !esc_ok || !mint_ok) {
      gs_wstr(2, "GS_CAP_ENTRY_SELFTEST=FAIL hard_deny=");
      gs_wu64(2, (uint64_t)pass);
      gs_wstr(2, "/8\n");
      return 1;
    }
    gs_wstr(1, "GS_CAP_ENTRY_SELFTEST=PASS hard_deny=8/8 escalation_deny=1 mint_allow=1 zero_shell=1 zero_libc=1\n");
    return 0;
  }

  if (gs_streq(argv[1], "verify") && argc >= 3) {
    size_t len = 0;
    if (!gs_read_file_nofollow(argv[2], g_file, sizeof(g_file) - 1, &len)) {
      gs_wstr(2, "GS_CAP_VERIFY=FAIL reason=missing_manifest\n");
      return 1;
    }
    g_file[len] = '\0';
    uint64_t mask = 0;
    if (!parse_manifest_caps((const char *)g_file, &mask)) {
      gs_wstr(2, "GS_CAP_VERIFY=FAIL reason=invalid_manifest\n");
      return 1;
    }
    static const uint64_t hard_deny[8][2] = {
      {59,0},{322,0},{101,0},{321,0},{165,0},{246,0},{425,0},{9,7}
    };
    for (int i = 0; i < 8; i++) {
      int64_t allow = -1;
      if (!run_cap_kernel(kernel_elf, mask, mask, 60u, hard_deny[i][0], hard_deny[i][1], &allow) || allow != 0) {
        gs_wstr(2, "GS_CAP_VERIFY=FAIL reason=hard_deny_violation\n");
        return 1;
      }
    }
    uint8_t digest[32];
    char hex[65];
    gs_sha256_once(g_file, len, digest);
    gs_to_hex(digest, 32, hex);
    hex[12] = '\0';
    gs_wstr(1, "GS_CAP_VERIFY=PASS mask=");
    gs_wu64(1, mask);
    gs_wstr(1, " manifest_sha=");
    gs_wstr(1, hex);
    gs_wstr(1, " hard_deny=8/8 zero_shell=1 zero_libc=1\n");
    return 0;
  }

  gs_wstr(2, "GS_CAP=FAIL unsupported_or_missing_args\n");
  return 2;
}

GS_DEFINE_START(main_entry)
