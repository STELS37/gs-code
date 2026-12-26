// Standalone Pure-GS Zero-Libc RFC 8216 HLS M3U8 Playlist Parser & Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/hls-m3u8-pure-gs/hls_m3u8_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints parameter threading (fn __l_*, zero recursion, zero nested iterate,
// zero multi-use `let` bindings on `ints`, zero signed i32 bit-31 shifts)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Memory map (geo = 8192):
//   s[0..7]     : summary ABI
//     0: overall_ok (1 iff passed == total && total >= 40)
//     1: passed
//     2: total (44)
//     3: first_fail (0 if none)
//     4: pl_ok (checks 1..16)
//     5: key_ok (checks 17..26)
//     6: uri_ok (checks 27..44)
//     7: magic (0x484C5338 = 1212961592 "HLS8")
//   s[32..75]   : per-check pass flags (1..44)
//   s[128..143] : parser registers
//     128: ok (1/0), 129: err, 130: scan_off, 131: scan_len
//   s[256..511] : ASCII byte buffer (one byte per slot)
//
// Error codes:
//   0  = OK
//   1  = ERR_BAD_EXTM3U (#EXTM3U missing, not line 1, or malformed prefix)
//   2  = ERR_DUP_VERSION (duplicate #EXT-X-VERSION)
//   3  = ERR_BAD_VERSION (VERSION outside 1..12)
//   4  = ERR_MIXED_PLAYLIST (master #EXT-X-STREAM-INF mixed with media #EXTINF)
//   5  = ERR_DUP_TARGETDURATION (duplicate #EXT-X-TARGETDURATION)
//   6  = ERR_MISSING_TARGETDURATION (media missing or TARGETDURATION <= 0)
//   7  = ERR_EXTINF_EXCEEDS_TD (#EXTINF duration > TARGETDURATION)
//   8  = ERR_SEG_CAP (segment count > 64)
//   9  = ERR_NEG_DURATION (#EXTINF duration < 0)
//   10 = ERR_URI_CTRL (control byte / CRLF / NUL / DEL in URI)
//   11 = ERR_URI_FILE_SCHEME (file:// blocked)
//   12 = ERR_URI_GOPHER_SCHEME (gopher:// blocked)
//   13 = ERR_URI_TRAVERSAL (../ blocked)
//   14 = ERR_URI_LOOPBACK (127. loopback blocked)
//   15 = ERR_URI_IMDS (169.254. IMDS blocked)
//   16 = ERR_URI_EMPTY (empty URI)
//   17 = ERR_KEY_BAD_METHOD (not NONE/AES-128/SAMPLE-AES)
//   18 = ERR_KEY_MISSING_URI (METHOD != NONE without URI)
//   19 = ERR_KEY_BAD_IV (invalid IV)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(s:ints, code:int) -> ints =
  w(w(s, 128, 0), 129, code);

fn clear_res_step(s:ints, i:int) -> ints =
  w(s, 128 + i, 0);

fn clear_res(s:ints) -> ints =
  w(iterate(clear_res_step, 16, s), 128, 1);

fn ascii_eq_at(s:ints, off:int, c0:int, c1:int, c2:int) -> int =
  (r(s, off) == c0 && r(s, off + 1) == c1 && r(s, off + 2) == c2) ? 1 : 0;

// Check URI byte-level security guards over s[off..off+len-1]
fn __l_uri_scan_at(s:ints, pos:int, rem:int, b:int) -> ints =
  (b < 32 || b == 127) ? set_err(s, 10) :
  // "../" = 46, 46, 47
  (rem >= 3 && b == 46 && r(s, pos + 1) == 46 && r(s, pos + 2) == 47) ? set_err(s, 13) :
  // "127." = 49, 50, 55, 46 at start or after '/' (47) or ':' (58)
  (rem >= 4 && b == 49 && r(s, pos + 1) == 50 && r(s, pos + 2) == 55 && r(s, pos + 3) == 46 &&
    (pos == r(s, 130) || r(s, pos - 1) == 47 || r(s, pos - 1) == 58)) ? set_err(s, 14) :
  // "169.254." = 49, 54, 57, 46, 50, 53, 52, 46 at start or after '/' or ':'
  (rem >= 8 && b == 49 && r(s, pos + 1) == 54 && r(s, pos + 2) == 57 && r(s, pos + 3) == 46 &&
    r(s, pos + 4) == 50 && r(s, pos + 5) == 53 && r(s, pos + 6) == 52 && r(s, pos + 7) == 46 &&
    (pos == r(s, 130) || r(s, pos - 1) == 47 || r(s, pos - 1) == 58)) ? set_err(s, 15) :
  s;

fn uri_scan_step(s:ints, i:int) -> ints =
  (r(s, 128) == 0 || i >= r(s, 131)) ? s :
  __l_uri_scan_at(s, r(s, 130) + i, r(s, 131) - i, r(s, r(s, 130) + i));

fn __l_uri_schemes(s:ints, off:int, ulen:int) -> ints =
  // "file://" = 102,105,108,101,58,47,47
  (ulen >= 7 && r(s, off) == 102 && r(s, off+1) == 105 && r(s, off+2) == 108 &&
    r(s, off+3) == 101 && r(s, off+4) == 58 && r(s, off+5) == 47 && r(s, off+6) == 47) ? set_err(s, 11) :
  // "gopher://" = 103,111,112,104,101,114,58,47,47
  (ulen >= 9 && r(s, off) == 103 && r(s, off+1) == 111 && r(s, off+2) == 112 &&
    r(s, off+3) == 104 && r(s, off+4) == 101 && r(s, off+5) == 114 && r(s, off+6) == 58 &&
    r(s, off+7) == 47 && r(s, off+8) == 47) ? set_err(s, 12) :
  iterate(uri_scan_step, 40, w(w(s, 130, off), 131, ulen));

fn check_uri(s:ints, off:int, ulen:int) -> ints =
  ulen <= 0 ? set_err(clear_res(s), 16) :
  __l_uri_schemes(clear_res(s), off, ulen);

// ASCII "#EXTM3U" header prefix check (35,69,88,84,77,51,85)
fn __l_magic_extm3u(s:ints, off:int, plen:int) -> ints =
  plen < 7 ? set_err(s, 1) :
  (r(s, off) == 35 && r(s, off+1) == 69 && r(s, off+2) == 88 && r(s, off+3) == 84 &&
   r(s, off+4) == 77 && r(s, off+5) == 51 && r(s, off+6) == 85 &&
   (plen == 7 || r(s, off+7) == 10)) ? s : set_err(s, 1);

fn check_magic_extm3u(s:ints, off:int, plen:int) -> ints =
  __l_magic_extm3u(clear_res(s), off, plen);

// Playlist structural validator
fn check_playlist(
  s:ints, has_extm3u:int, extm3u_line:int, ver_cnt:int, ver_val:int,
  td_cnt:int, td_val:int, is_master:int, is_media:int, seg_cnt:int, max_dur:int
) -> ints =
  (has_extm3u != 1 || extm3u_line != 1) ? set_err(clear_res(s), 1) :
  ver_cnt > 1 ? set_err(clear_res(s), 2) :
  (ver_cnt == 1 && (ver_val < 1 || ver_val > 12)) ? set_err(clear_res(s), 3) :
  (is_master == 1 && is_media == 1) ? set_err(clear_res(s), 4) :
  td_cnt > 1 ? set_err(clear_res(s), 5) :
  (is_media == 1 && (td_cnt == 0 || td_val <= 0)) ? set_err(clear_res(s), 6) :
  (is_media == 1 && max_dur < 0) ? set_err(clear_res(s), 9) :
  (is_media == 1 && max_dur > td_val) ? set_err(clear_res(s), 7) :
  (is_media == 1 && seg_cnt > 64) ? set_err(clear_res(s), 8) :
  clear_res(s);

// #EXT-X-KEY validator: method 0=NONE, 1=AES-128, 2=SAMPLE-AES
fn check_key(s:ints, method:int, has_uri:int, uri_off:int, uri_len:int, has_iv:int, iv_ok:int) -> ints =
  (method < 0 || method > 2) ? set_err(clear_res(s), 17) :
  (method != 0 && has_uri == 0) ? set_err(clear_res(s), 18) :
  (has_iv == 1 && iv_ok == 0) ? set_err(clear_res(s), 19) :
  has_uri == 1 ? check_uri(s, uri_off, uri_len) :
  clear_res(s);

// ---------- Buffer builders (write into s[256..]) ----------

fn zero_step(s:ints, i:int) -> ints = w(s, 256 + i, 0);
fn zero_buf(s:ints) -> ints = iterate(zero_step, 64, s);

fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o+1, b), o+2, c), o+3, d);

fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, o, a, b, c, d), o+4, e, f, g, h);

// "#EXTM3U\n" = 35,69,88,84,77,51,85,10
fn wr_extm3u(s:ints, c6:int, c7:int) -> ints =
  p8(zero_buf(s), 256, 35, 69, 88, 84, 77, 51, c6, c7);

// "https://a.com/s.ts" (18B)
fn wr_https_uri(s:ints) -> ints =
  p4(p8(p8(zero_buf(s), 256, 104,116,116,112,115,58,47,47), 264, 97,46,99,111,109,47,115,46), 272, 116,115,0,0);

// "file:///etc/p" (13B)
fn wr_file_uri(s:ints) -> ints =
  p8(p8(zero_buf(s), 256, 102,105,108,101,58,47,47,47), 264, 101,116,99,47,112,0,0,0);

// "gopher://a/" (11B)
fn wr_gopher_uri(s:ints) -> ints =
  p4(p8(zero_buf(s), 256, 103,111,112,104,101,114,58,47), 264, 47,97,47,0);

// "a/../b.ts" (9B)
fn wr_trav_uri(s:ints) -> ints =
  p4(p8(zero_buf(s), 256, 97,47,46,46,47,98,46,116), 264, 115,0,0,0);

// "http://127.0.0.1/x" (18B)
fn wr_loop_uri(s:ints) -> ints =
  p4(p8(p8(zero_buf(s), 256, 104,116,116,112,58,47,47,49), 264, 50,55,46,48,46,48,46,49), 272, 47,120,0,0);

// "http://169.254.169.254/m" (24B)
fn wr_imds_uri(s:ints) -> ints =
  p8(p8(p8(zero_buf(s), 256, 104,116,116,112,58,47,47,49), 264, 54,57,46,50,53,52,46,49), 272, 54,57,46,50,53,52,47,109);

// "https://a.com/1270.ts" (21B)
fn wr_1270_uri(s:ints) -> ints =
  p8(p8(p8(zero_buf(s), 256, 104,116,116,112,115,58,47,47), 264, 97,46,99,111,109,47,49,50), 272, 55,48,46,116,115,0,0,0);

// ---------- Gate check helpers ----------

fn __l_rec(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int) -> ints =
  w(w(w(w(s, 32 + (idx - 1), ok), 1, passed + ok), 2, total + 1), 3,
    (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec(s, idx, ok, r(s, 1), r(s, 2), r(s, 3));

fn __l_ok(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0) ? 1 : 0);

fn __l_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 128) == 0 && r(s, 129) == exp_err) ? 1 : 0);

// ---------- Group 1: Playlist structure (1..16) ----------

fn run_pl_a(s:ints) -> ints =
  __l_err(check_playlist(
    __l_err(check_playlist(
      __l_err(check_playlist(
        __l_err(check_playlist(
          __l_err(check_playlist(
            __l_err(check_playlist(
              __l_ok(check_playlist(
                __l_ok(check_playlist(
                  __l_ok(check_playlist(
                    __l_ok(check_playlist(s,
                      1, 1, 1, 3, 1, 10, 0, 1, 4, 10), 1)
                  , 1, 1, 1, 7, 0, 0, 1, 0, 0, 0), 2)
                , 1, 1, 1, 1, 1, 1, 0, 1, 64, 1), 3)
              , 1, 1, 1, 12, 1, 6, 0, 1, 1, 6), 4)
            , 0, 0, 1, 3, 1, 10, 0, 1, 1, 5), 5, 1)
          , 1, 2, 1, 3, 1, 10, 0, 1, 1, 5), 6, 1)
        , 1, 1, 2, 3, 1, 10, 0, 1, 1, 5), 7, 2)
      , 1, 1, 1, 0, 1, 10, 0, 1, 1, 5), 8, 3)
    , 1, 1, 1, 13, 1, 10, 0, 1, 1, 5), 9, 3)
  , 1, 1, 1, 3, 1, 10, 1, 1, 1, 5), 10, 4);

fn run_pl_b(s:ints) -> ints =
  __l_err(check_playlist(
    __l_err(check_playlist(
      __l_err(check_playlist(
        __l_err(check_playlist(
          __l_err(check_playlist(
            __l_err(check_playlist(s,
              1, 1, 1, 3, 2, 10, 0, 1, 1, 5), 11, 5)
          , 1, 1, 1, 3, 0, 0, 0, 1, 1, 5), 12, 6)
        , 1, 1, 1, 3, 1, 0, 0, 1, 1, 0), 13, 6)
      , 1, 1, 1, 3, 1, 10, 0, 1, 2, 11), 14, 7)
    , 1, 1, 1, 3, 1, 10, 0, 1, 65, 5), 15, 8)
  , 1, 1, 1, 3, 1, 10, 0, 1, 1, -1), 16, 9);

fn __l_mark_pl(s:ints) -> ints =
  w(s, 4, r(s, 1) == 16 ? 1 : 0);

// ---------- Group 2: #EXTM3U ASCII & #EXT-X-KEY (17..26) ----------

fn run_key(s:ints) -> ints =
  __l_err(check_key(
    __l_err(check_key(
      __l_ok(check_key(wr_https_uri(
        __l_ok(check_key(wr_https_uri(
          __l_ok(check_key(
            __l_err(check_magic_extm3u(wr_extm3u(
              __l_err(check_magic_extm3u(wr_extm3u(
                __l_err(check_magic_extm3u(wr_extm3u(
                  __l_ok(check_magic_extm3u(wr_extm3u(
                    __l_ok(check_magic_extm3u(wr_extm3u(s, 85, 0), 256, 7), 17)
                  , 85, 10), 256, 8), 18)
                , 85, 0), 256, 6), 19, 1)
              , 88, 10), 256, 8), 20, 1)
            , 85, 33), 256, 8), 21, 1)
          , 0, 0, 256, 0, 0, 0), 22)
        ), 1, 1, 256, 18, 0, 0), 23)
      ), 2, 1, 256, 18, 1, 1), 24)
    , 3, 1, 256, 18, 0, 0), 25, 17)
  , 1, 0, 256, 0, 0, 0), 26, 18);

fn __l_mark_key(s:ints) -> ints =
  w(s, 5, r(s, 1) == 26 ? 1 : 0);

// ---------- Group 3: URI security guards (27..44) ----------

fn run_uri_a(s:ints) -> ints =
  __l_err(check_uri(wr_file_uri(
    __l_err(check_uri(w(wr_https_uri(
      __l_err(check_uri(w(wr_https_uri(
        __l_err(check_uri(w(wr_https_uri(
          __l_err(check_uri(w(wr_https_uri(
            __l_err(check_uri(
              __l_ok(check_uri(p8(zero_buf(
                __l_ok(check_uri(wr_https_uri(
                  __l_err(check_key(s, 1, 1, 256, 18, 1, 0), 27, 19)
                ), 256, 18), 28)
              ), 256, 115,101,103,49,46,116,115,0), 256, 7), 29)
            , 256, 0), 30, 16)
          ), 260, 13), 256, 18), 31, 10)
        ), 260, 10), 256, 18), 32, 10)
      ), 260, 0), 256, 18), 33, 10)
    ), 260, 127), 256, 18), 34, 10)
  ), 256, 13), 35, 11);

fn run_uri_b(s:ints) -> ints =
  __l_ok(check_uri(wr_1270_uri(
    __l_err(check_uri(p8(p4(zero_buf(
      __l_err(check_uri(wr_imds_uri(
        __l_err(check_uri(p8(p4(zero_buf(
          __l_err(check_uri(wr_loop_uri(
            __l_err(check_uri(wr_trav_uri(
              __l_err(check_uri(p8(zero_buf(
                __l_err(check_uri(wr_gopher_uri(
                  __l_err(check_uri(p8(zero_buf(s), 256, 102,105,108,101,58,47,47,120), 256, 8), 36, 11)
                ), 256, 11), 37, 12)
              ), 256, 46,46,47,115,101,99,114,101), 256, 8), 38, 13)
            ), 256, 9), 39, 13)
          ), 256, 18), 40, 14)
        ), 256, 49,50,55,46), 260, 48,46,48,46,49,47,120,0), 256, 11), 41, 14)
      ), 256, 24), 42, 15)
    ), 256, 49,54,57,46), 260, 50,53,52,46,48,46,49,47), 256, 12), 43, 15)
  ), 256, 21), 44);

fn __l_finalize(s:ints, passed:int, total:int) -> ints =
  w(w(w(s, 6, passed == 44 ? 1 : 0), 0, (passed == total && total >= 40) ? 1 : 0), 7, 1212961592);

fn finalize(s:ints) -> ints =
  __l_finalize(s, r(s, 1), r(s, 2));

fn init_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0);

fn main(s:ints) -> ints =
  finalize(
    run_uri_b(
      run_uri_a(
        __l_mark_key(
          run_key(
            __l_mark_pl(
              run_pl_b(
                run_pl_a(
                  init_summary(s)
                )
              )
            )
          )
        )
      )
    )
  );
