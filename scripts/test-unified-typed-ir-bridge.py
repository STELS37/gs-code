#!/usr/bin/env python3
"""End-to-end verification of Unified Typed IR (gs-typed-ir/v1) & pluggable backends.

Proves ONE canonical platform-independent Typed IR artifact (aligned with
`src/selfhost/unified-type-graph-6stage.gs` type IDs 1..4) compiles cleanly
and deterministically (`det=2/2`) to TWO independent executable backends:
  - wasm32-mvp          (executed live via `node` WebAssembly API)
  - aarch64-linux-elf64 (zero-libc ELF64, executed live via `qemu-aarch64`)
with fail-closed capability & type enforcement BEFORE codegen.
"""
from __future__ import annotations

import json
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IR_CLI = ROOT / "scripts" / "gs_typed_ir.py"
TG6_GS = ROOT / "src" / "selfhost" / "unified-type-graph-6stage.gs"
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"

KERNEL_GS = """\
fn read_u32_le(addr: int) -> int {
    return mem_read_u8(addr)
        | (mem_read_u8(addr + 1) << 8)
        | (mem_read_u8(addr + 2) << 16)
        | (mem_read_u8(addr + 3) << 24);
}

fn fnv1a_slice(addr: int, n: int) -> int {
    let mut h: int = 0xcbf29ce484222325;
    let mut i: int = 0;
    while i < n {
        h = (h ^ mem_read_u8(addr + i)) * 0x100000001b3;
        i = i + 1;
    }
    return h;
}

fn handle_frame() -> int {
    let n: int = io_read_stdin(0, 512);
    if n < 8 {
        return 3;
    }
    if read_u32_le(0) != 0x31465347 {
        return 3;
    }
    let plen: int = read_u32_le(4);
    if plen < 0 || plen > 504 || n < 8 + plen {
        return 3;
    }
    let h: int = fnv1a_slice(8, plen);
    mem_write_u8(1024, 71);
    mem_write_u8(1025, 83);
    mem_write_u8(1026, 82);
    mem_write_u8(1027, 49);
    mem_write_u8(1028, plen & 0xff);
    mem_write_u8(1029, (plen >> 8) & 0xff);
    mem_write_u8(1030, (plen >> 16) & 0xff);
    mem_write_u8(1031, (plen >> 24) & 0xff);
    mem_write_u64(1032, h);
    if io_write_stdout(1024, 16) != 16 {
        return 4;
    }
    return 0;
}

fn oob_read_stdin_edge() -> int = io_read_stdin(65530, 16);
"""


def run_cli(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(IR_CLI), *args],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, timeout=15).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, timeout=15).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def main() -> int:
    # 1. Verify alignment anchor with src/selfhost/unified-type-graph-6stage.gs
    tg6_text = TG6_GS.read_text(encoding="utf-8")
    assert "tg_valid_prim(t:int) -> bool = t>=1 && t<=4;" in tg6_text

    caps = json.loads(CAPS_JSON.read_text(encoding="utf-8"))
    cap_statuses = {}
    for tname in ("wasm32-mvp", "aarch64-linux-elf64"):
        st = caps["targets"][tname]["emitter_status"]
        assert st in ("emit_only", "exec_slice_pure_scalar", "exec_slice_linear_mem_io"), f"unexpected status {st!r} for {tname}"
        cap_statuses[tname] = st

    node_bin = shutil.which("node")
    qemu_bin = shutil.which("qemu-aarch64")
    assert node_bin and qemu_bin, "node and qemu-aarch64 are required"

    payload = b"unified-typed-ir-single-source!"
    req_frame = b"GSF1" + struct.pack("<I", len(payload)) + payload
    h = 0xCBF29CE484222325
    for bb in payload:
        h = ((h ^ bb) * 0x100000001B3) & ((1 << 64) - 1)
    exp_resp = b"GSR1" + struct.pack("<IQ", len(payload), h)
    bad_magic = b"NOPE" + struct.pack("<I", 2) + b"xx"
    bad_trunc = b"GSF1" + struct.pack("<I", 12) + b"tiny"

    with tempfile.TemporaryDirectory(prefix="gs-tir-1-", dir="/tmp") as d1, \
         tempfile.TemporaryDirectory(prefix="gs-tir-2-", dir="/tmp") as d2:
        p1, p2 = Path(d1), Path(d2)
        gs_path = p1 / "kernel.gs"
        gs_path.write_text(KERNEL_GS, encoding="utf-8")
        ir1_path, ir2_path = p1 / "kernel.ir.json", p2 / "kernel.ir.json"

        # 2. Emit ONE canonical Typed IR twice (det=2/2)
        r_ir1 = run_cli("--input", str(gs_path), "--emit-ir", str(ir1_path), "--json")
        r_ir2 = run_cli("--input", str(gs_path), "--emit-ir", str(ir2_path), "--json")
        assert r_ir1.returncode == 0 and r_ir2.returncode == 0, f"{r_ir1.stderr}\n{r_ir2.stderr}"
        ir1_info, ir2_info = json.loads(r_ir1.stdout), json.loads(r_ir2.stdout)
        assert ir1_info["ir_sha256"] == ir2_info["ir_sha256"]
        assert ir1_path.read_bytes() == ir2_path.read_bytes()
        assert ir1_info["required_capabilities"] == ["compute", "io_read", "io_write", "mem_linear"]

        # 3. Fail-closed capability & type gates BEFORE codegen (5/5)
        fc1 = run_cli("--ir", str(ir1_path), "--target", "wasm32-mvp", "--allow-caps", "compute", "--out", str(p1 / "fc1.wasm"))
        assert fc1.returncode == 2 and "CAP_DENIED" in fc1.stderr and not (p1 / "fc1.wasm").exists()

        fc2 = run_cli("--ir", str(ir1_path), "--target", "aarch64-linux-elf64", "--allow-caps", "compute,mem_linear", "--out", str(p1 / "fc2.elf"))
        assert fc2.returncode == 2 and "CAP_DENIED" in fc2.stderr and not (p1 / "fc2.elf").exists()

        fc3 = run_cli("--ir", str(ir1_path), "--target", "x86_64-linux-elf64", "--allow-caps", "compute", "--out", str(p1 / "fc3.elf"))
        assert fc3.returncode == 2 and "CAP_DENIED" in fc3.stderr and not (p1 / "fc3.elf").exists()

        fc4 = run_cli("--ir", str(ir1_path), "--target", "wasm32-mvp", "--allow-caps", "compute,gpu_raytrace", "--out", str(p1 / "fc4.wasm"))
        assert fc4.returncode == 2 and "CAP_UNKNOWN" in fc4.stderr

        bad_ir = json.loads(ir1_path.read_text(encoding="utf-8"))
        bad_ir["functions"][0]["return_type_id"] = 99
        bad_ir_path = p1 / "bad_type.ir.json"
        bad_ir_path.write_text(json.dumps(bad_ir), encoding="utf-8")
        fc5 = run_cli("--ir", str(bad_ir_path), "--target", "wasm32-mvp", "--out", str(p1 / "fc5.wasm"))
        assert fc5.returncode == 2 and "type_id" in fc5.stderr

        # 4. Compile EXACT SAME IR to wasm32-mvp (det=2/2 + live node)
        caps_all = "compute,mem_linear,io_read,io_write"
        w1_out, w2_out = p1 / "k.wasm", p2 / "k.wasm"
        rw1 = run_cli("--ir", str(ir1_path), "--target", "wasm32-mvp", "--allow-caps", caps_all, "--out", str(w1_out), "--json")
        rw2 = run_cli("--ir", str(ir1_path), "--target", "wasm32-mvp", "--allow-caps", caps_all, "--out", str(w2_out), "--json")
        assert rw1.returncode == 0 and rw2.returncode == 0, f"{rw1.stderr}\n{rw2.stderr}"
        wj1, wj2 = json.loads(rw1.stdout), json.loads(rw2.stdout)
        assert wj1["sha256"] == wj2["sha256"]

        js = (
            "const fs=require('fs');"
            "const buf=fs.readFileSync(process.argv[1]);"
            "const req=fs.readFileSync(0);"
            "let mem=null, out=Buffer.alloc(0);"
            "const imports={env:{"
            "io_read:(p,m)=>{const n=Math.min(req.length,m); req.copy(Buffer.from(mem.buffer,p,n),0,0,n); return n;},"
            "io_write:(p,l)=>{out=Buffer.concat([out,Buffer.from(new Uint8Array(mem.buffer,p,l))]); return l;}"
            "}};"
            "WebAssembly.instantiate(buf,imports).then(({instance})=>{"
            "const ex=instance.exports; mem=ex.memory;"
            "if(process.argv[2]==='trap'){let t=false; try{ex.oob_read_stdin_edge();}catch(e){t=true;} process.exit(t?139:4);}"
            "const rc=Number(ex.handle_frame()); if(rc===0) process.stdout.write(out); process.exit(rc);"
            "}).catch(e=>{console.error(e);process.exit(5);});"
        )
        nw_ok = subprocess.run([node_bin, "-e", js, str(w1_out)], input=req_frame, capture_output=True, timeout=15)
        assert nw_ok.returncode == 0 and nw_ok.stdout == exp_resp
        assert subprocess.run([node_bin, "-e", js, str(w1_out)], input=bad_magic, capture_output=True, timeout=15).returncode == 3
        assert subprocess.run([node_bin, "-e", js, str(w1_out)], input=bad_trunc, capture_output=True, timeout=15).returncode == 3
        assert subprocess.run([node_bin, "-e", js, str(w1_out), "trap"], input=b"", capture_output=True, timeout=15).returncode == 139

        # 5. Compile EXACT SAME IR to aarch64-linux-elf64 (det=2/2 + zero-libc + live qemu-aarch64)
        a1_out, a2_out = p1 / "k.elf", p2 / "k.elf"
        ra1 = run_cli("--ir", str(ir1_path), "--target", "aarch64-linux-elf64", "--entry", "handle_frame", "--allow-caps", caps_all, "--out", str(a1_out), "--json")
        ra2 = run_cli("--ir", str(ir1_path), "--target", "aarch64-linux-elf64", "--entry", "handle_frame", "--allow-caps", caps_all, "--out", str(a2_out), "--json")
        assert ra1.returncode == 0 and ra2.returncode == 0, f"{ra1.stderr}\n{ra2.stderr}"
        aj1, aj2 = json.loads(ra1.stdout), json.loads(ra2.stdout)
        assert aj1["sha256"] == aj2["sha256"]
        assert check_zero_libc(a1_out) == (0, 0, 0)

        qa_ok = subprocess.run([qemu_bin, str(a1_out)], input=req_frame, capture_output=True, timeout=10)
        assert qa_ok.returncode == 0 and qa_ok.stdout == exp_resp
        assert subprocess.run([qemu_bin, str(a1_out)], input=bad_magic, capture_output=True, timeout=10).returncode == 3
        assert subprocess.run([qemu_bin, str(a1_out)], input=bad_trunc, capture_output=True, timeout=10).returncode == 3

        ao_out = p1 / "koob.elf"
        ro = run_cli("--ir", str(ir1_path), "--target", "aarch64-linux-elf64", "--entry", "oob_read_stdin_edge", "--allow-caps", caps_all, "--out", str(ao_out))
        assert ro.returncode == 0
        assert subprocess.run([qemu_bin, str(ao_out)], capture_output=True, timeout=10).returncode == 139

    print(
        f"PASS: GS-UNIFIED-TYPED-IR-PLUGGABLE-BACKENDS-BRIDGE "
        f"schema=gs-typed-ir/v1 ir_sha={ir1_info['ir_sha256_12']} det=2/2 "
        f"cap_gates=5/5 zero_libc=0/0/0 "
        f"wasm32={wj1['bytes']}B:{wj1['sha256_12']} "
        f"aarch64={aj1['bytes']}B:{aj1['sha256_12']} "
        f"parity=16B+2neg+oob caps_status={cap_statuses['wasm32-mvp']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
