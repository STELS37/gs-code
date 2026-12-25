#!/usr/bin/env python3
import hashlib
import os
import re
import subprocess
import tempfile
import time

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "greenchat_io_runtime.elf")
ENV = {}

def run(args, stdin_data=None):
    return subprocess.run([BIN] + args, input=stdin_data, capture_output=True, env=ENV, timeout=15)

def check(name, args, expect_rc, expect_out=None, stdin_data=None):
    r = run(args, stdin_data=stdin_data)
    out = r.stdout.decode("utf-8", errors="replace")
    assert r.returncode == expect_rc, f"{name}: rc={r.returncode} != {expect_rc}, out={out!r}, err={r.stderr!r}"
    if expect_out is not None:
        assert out == expect_out, f"{name}: out={out!r} != {expect_out!r}"

def main():
    passed = 0
    # Meta checks
    check("selftest", ["--selftest"], 0, "OK selftest=greenchat_io_runtime cmds=32\n"); passed += 1
    r = run(["--list"])
    assert r.returncode == 0
    cmds = r.stdout.decode().strip().split()
    assert len(cmds) == 32, f"expected 32 cmds, got {len(cmds)}: {cmds}"
    passed += 1

    # 1. quota
    check("quota_ok", ["quota", "100", "200", "1"], 0, "OK 300 1048576\n"); passed += 1
    check("quota_ex", ["quota", "1048500", "100", "1"], 1, "EXCEEDED 1048600 1048576\n"); passed += 1
    # 2. disk
    check("disk_admit", ["disk", "5000000", "1000000", "500000", "2"], 0, "ADMIT 3500000\n"); passed += 1
    check("disk_deny", ["disk", "2000000", "1000000", "500000", "2"], 1, "DENY 500000\n"); passed += 1
    # 3. freeze-create (incl. EEXIST + O_NOFOLLOW symlink rejection)
    with tempfile.TemporaryDirectory() as td:
        mp = os.path.join(td, "FREEZE")
        check("freeze_create_ok", ["freeze-create", mp, "maintenance"], 0, "created\n"); passed += 1
        assert open(mp).read() == "maintenance"
        check("freeze_create_eexist", ["freeze-create", mp, "x"], 3, "preexisting-entry\n"); passed += 1
        sym = os.path.join(td, "FREEZE_SYM")
        os.symlink(os.path.join(td, "target"), sym)
        check("freeze_create_symlink", ["freeze-create", sym, "x"], 3, "preexisting-entry\n"); passed += 1
        # Verify --verify also rejects symlink SHA256SUMS via O_NOFOLLOW
        ssym = os.path.join(td, "SUMS_SYM")
        os.symlink(os.path.join(DIR, "SHA256SUMS"), ssym)
        check("verify_symlink_deny", ["--verify", ssym], 2); passed += 1
    # 4. blob-shard
    h0 = hashlib.sha256(b"hello").hexdigest()
    check("blob_shard", ["blob-shard", h0], 0, f"{h0[:2]}/{h0[2:4]}/{h0}\n"); passed += 1
    check("blob_shard_bad", ["blob-shard", "INVALID"], 2); passed += 1
    # 5. blob-hash
    check("blob_hash", ["blob-hash", "hello"], 0, h0 + "\n"); passed += 1
    # 6. chunk-frame
    check("chunk_frame_mid", ["chunk-frame", "1", "1024", "1024", "3000"], 0, "1,1024,1024,3000,0\n"); passed += 1
    check("chunk_frame_end", ["chunk-frame", "2", "1024", "952", "3000"], 0, "2,2048,952,3000,1\n"); passed += 1
    # 7. gc-eval
    check("gc_del", ["gc-eval", "900", "300", "0", "0", "4096"], 0, "DELETE 4096\n"); passed += 1
    check("gc_pin", ["gc-eval", "900", "300", "0", "1", "4096"], 0, "KEEP_PINNED 0\n"); passed += 1
    # 8. wal-policy
    check("wal_trunc", ["wal-policy", str(65 * 1024 * 1024), "0", "0", "16", "64"], 0, "TRUNCATE\n"); passed += 1
    check("wal_none", ["wal-policy", "1024", "0", "0", "16", "64"], 0, "NONE\n"); passed += 1
    # 9. jsonl-batch
    sample = b'{"a":1}\r\n{"b":2}\r\n' * 1000
    expected = b'{"a":1}\n{"b":2}\n' * 1000
    rb = run(["jsonl-batch"], stdin_data=sample)
    assert rb.returncode == 0 and rb.stdout == expected
    passed += 1
    # 10. freeze-statx-cache
    check("fsc_hit", ["freeze-statx-cache", "1500", "1000", "1000", "0"], 0, "CACHE_HIT_MISS\n"); passed += 1
    check("fsc_miss", ["freeze-statx-cache", "2500", "1000", "1000", "0"], 0, "STATX_NEEDED\n"); passed += 1
    check("fsc_frozen", ["freeze-statx-cache", "1500", "1000", "1000", "1"], 0, "FROZEN_BYPASS_CACHE\n"); passed += 1
    # 11. wal-pragma
    check("wal_pragma", ["wal-pragma", "4096", "0"], 0, "NORMAL,2000,67108864,-65536,MEMORY\n"); passed += 1
    # 12. session-hash
    tok = "a" * 32
    check("session_hash", ["session-hash", tok], 0, hashlib.sha256(tok.encode()).hexdigest() + "\n"); passed += 1
    # 13. attach-allow
    check("attach_ok", ["attach-allow", "png", "1024", "2048"], 0, "ALLOW\n"); passed += 1
    check("attach_deny_ext", ["attach-allow", "exe", "1024", "2048"], 1, "DENY_EXT\n"); passed += 1
    # 14. msg-env
    check("msg_env_ok", ["msg-env", "10", "50", "100", "0", "4", "5", "6"], 0, "OK\n"); passed += 1
    check("msg_env_replay", ["msg-env", "10", "50", "100", "0", "4", "6", "6"], 1, "ERR_SEQ_REPLAY\n"); passed += 1
    # 15. search-norm
    sn = "hello world"
    check("search_norm", ["search-norm", "  HeLLo \t  WoRLd  "], 0, f"{hashlib.sha256(sn.encode()).hexdigest()} {sn}\n"); passed += 1
    # 16. lru-evict
    check("lru_evict", ["lru-evict", "90", "30", "100"], 0, "EVICT 20\n"); passed += 1
    # 17. fsync-coalesce
    check("fsync_age", ["fsync-coalesce", "10", "1", "500", "4096", "100", "500"], 0, "FLUSH_AGE\n"); passed += 1
    # 18. auth-expiry
    check("auth_valid", ["auth-expiry", "1000", "2000", "900", "30", "0"], 0, "VALID\n"); passed += 1
    check("auth_exp", ["auth-expiry", "2050", "2000", "900", "30", "0"], 1, "EXPIRED\n"); passed += 1
    # 19. member-perm
    check("perm_ok", ["member-perm", "2", "1", "0", "0", "1"], 0, "ALLOW\n"); passed += 1
    check("perm_ban", ["member-perm", "5", "1", "1", "0", "1"], 1, "DENY_BANNED\n"); passed += 1
    # 20. unread-delta
    check("unread", ["unread-delta", "3", "10", "12", "0", "0"], 0, "4 1\n"); passed += 1
    # 21. media-magic
    check("magic_png", ["media-magic", "89504e470d0a1a0a00"], 0, "PNG\n"); passed += 1
    check("magic_unk", ["media-magic", "deadbeef"], 1, "UNKNOWN\n"); passed += 1
    # 22. upload-next
    check("upload_next", ["upload-next", "1000", "400", "2"], 0, "NEXT 800 200\n"); passed += 1
    check("upload_done", ["upload-next", "1000", "400", "3"], 0, "COMPLETE 1000\n"); passed += 1
    # 23. rate-limit
    check("rl_ok", ["rate-limit", "5", "10", "2", "1", "3"], 0, "ALLOW 4\n"); passed += 1
    check("rl_th", ["rate-limit", "1", "10", "2", "0", "5"], 1, "THROTTLE 2\n"); passed += 1
    # 24. receipt-ack
    check("ack_adv", ["receipt-ack", "5", "9", "20"], 0, "ADVANCED 9\n"); passed += 1
    # 25. sync-cursor
    check("sync_pull", ["sync-cursor", "10", "25", "7"], 0, "PULL 7 17\n"); passed += 1
    # 26. retry-backoff
    check("retry_bo", ["retry-backoff", "100", "3", "500"], 0, "500\n"); passed += 1
    # 27. ws-frame-check
    check("ws_ok", ["ws-frame-check", "1", "128", "65536", "1"], 0, "ALLOW\n"); passed += 1
    check("ws_unmask", ["ws-frame-check", "1", "128", "65536", "0"], 1, "DENY_UNMASKED\n"); passed += 1
    # 28. push-ttl
    check("push_imm", ["push-ttl", "100", "90", "60", "2"], 0, "SEND_IMMEDIATE\n"); passed += 1
    check("push_exp", ["push-ttl", "200", "90", "60", "2"], 1, "DROP_EXPIRED\n"); passed += 1
    # 29. path-safe
    check("path_ok", ["path-safe", "media/ab/cd/file.png"], 0, "SAFE\n"); passed += 1
    check("path_trav", ["path-safe", "media/../secret"], 1, "DENY_UNSAFE\n"); passed += 1
    # 30. audit-rot
    check("audit_rot", ["audit-rot", "1024", "1024", "10", "60"], 0, "ROTATE\n"); passed += 1
    # 31. conn-pool
    check("pool_acq", ["conn-pool", "2", "4", "0", "8"], 0, "ACQUIRE\n"); passed += 1
    check("pool_rej", ["conn-pool", "4", "4", "8", "8"], 1, "REJECT_BUSY\n"); passed += 1
    # 32. backup-slot
    check("bak_keep", ["backup-slot", "14", "7", "4"], 0, "KEEP\n"); passed += 1
    check("bak_prune", ["backup-slot", "15", "7", "4"], 0, "PRUNE\n"); passed += 1

    # Hygiene checks
    entries = os.listdir(DIR)
    js_count = sum(1 for f in entries if f.endswith((".js", ".mjs")))
    bak_count = sum(1 for f in entries if ".mcpbackup." in f)
    assert js_count == 0, f"JS_MJS_COUNT={js_count}"
    assert bak_count == 0, f"MCPBACKUP_COUNT={bak_count}"

    # Benchmark: jsonl-batch (2,000 lines) vs Node
    payload = b'{"ts":1766670000,"lvl":"info","room":"general","msg":"hello world"}\r\n' * 2000
    def bench(cmd, inp):
        t0 = time.perf_counter()
        p = subprocess.run(["strace", "-f", "-c"] + cmd, input=inp, capture_output=True)
        dt = (time.perf_counter() - t0) * 1000.0
        err = p.stderr.decode("utf-8", errors="replace")
        m = re.search(r"^\s*[\d.]+\s+[\d.]+\s+\d+\s+(\d+)\s+\d*\s*total\s*$", err, re.M)
        sysc = int(m.group(1)) if m else -1
        wm = re.search(r"\b(\d+)\s+\d*\s*write\s*$", err, re.M)
        wr = int(wm.group(1)) if wm else -1
        return dt, sysc, wr, p.returncode

    def bench_wall(cmd, inp):
        t0 = time.perf_counter()
        p = subprocess.run(cmd, input=inp, capture_output=True)
        return (time.perf_counter() - t0) * 1000.0, p.returncode

    gs_dt, gs_sysc, gs_wr, gs_rc = bench([BIN, "jsonl-batch"], payload)
    node_code = (
        "let d='';process.stdin.on('data',c=>d+=c);"
        "process.stdin.on('end',()=>process.stdout.write(d.replace(/\\r/g,'')));"
    )
    nd_dt, nd_sysc, nd_wr, nd_rc = bench(["node", "-e", node_code], payload)
    gs_wall, _ = bench_wall([BIN, "jsonl-batch"], payload)
    nd_wall, _ = bench_wall(["node", "-e", node_code], payload)

    print(f"PARITY_AND_NEGATIVE_OK={passed}/{passed}")
    print(f"JS_MJS_COUNT={js_count} MCPBACKUP_COUNT={bak_count}")
    print(
        f"BENCH_JSONL_2000 "
        f"gs_wall_ms={gs_wall:.2f} node_wall_ms={nd_wall:.2f} wall_speedup={nd_wall/max(gs_wall,0.01):.2f}x "
        f"gs_syscalls={gs_sysc} node_syscalls={nd_sysc} syscall_ratio={nd_sysc/max(gs_sysc,1):.2f}x "
        f"gs_write={gs_wr} node_write={nd_wr}"
    )

if __name__ == "__main__":
    main()
