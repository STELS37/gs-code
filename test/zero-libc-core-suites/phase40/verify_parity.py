#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

BODY_LIMIT = 1024

CMD_RESET = 1
CMD_SET_VERSION = 2
CMD_ADD_HOST = 3
CMD_ADD_CL = 4
CMD_ADD_TE = 5
CMD_ADD_EXPECT = 6
CMD_ADD_HDR_FLAGS = 7
CMD_FINALIZE = 8
CMD_FMT_DEC_LEN = 9
CMD_CHECK_MIME = 10


class RefHttp:
    def __init__(self):
        self.reset()

    def reset(self):
        self.minor = 1
        self.method = 0
        self.route = 0
        self.has_host = False
        self.has_cl = False
        self.cl_val = 0
        self.has_te_chunked = False
        self.err_status = 0

    def set_err(self, s):
        if self.err_status == 0:
            self.err_status = s

    def exec_cmd(self, cmd, a0, a1, a2, a3):
        if cmd == CMD_RESET:
            self.reset()
            return (0, 0, 0, 0, 0)
        if cmd == CMD_SET_VERSION:
            self.reset()
            self.minor, self.method, self.route = a0, a1, a2
            if self.minor > 1:
                self.set_err(400)
            return (0, self.err_status, 0, 0, 0)
        if cmd == CMD_ADD_HOST:
            if a0 == 0 or self.has_host:
                self.set_err(400)
            self.has_host = True
            return (0, self.err_status, 0, 0, 0)
        if cmd == CMD_ADD_CL:
            if a1 == 0:
                self.set_err(400)
            elif a0 > BODY_LIMIT:
                self.set_err(413)
            elif self.has_cl and self.cl_val != a0:
                self.set_err(400)
            else:
                self.has_cl = True
                self.cl_val = a0
            if self.has_te_chunked:
                self.set_err(400)
            return (0, self.err_status, self.cl_val, 0, 0)
        if cmd == CMD_ADD_TE:
            if a0 == 1:
                if self.has_te_chunked:
                    self.set_err(501)
                self.has_te_chunked = True
                if self.has_cl:
                    self.set_err(400)
            else:
                self.set_err(501)
            return (0, self.err_status, 0, 0, 0)
        if cmd == CMD_ADD_EXPECT:
            if a0 != 1:
                self.set_err(417)
            return (0, self.err_status, 0, 0, 0)
        if cmd == CMD_ADD_HDR_FLAGS:
            if a0 or a1 or a2:
                self.set_err(400)
            return (0, self.err_status, 0, 0, 0)
        if cmd == CMD_FINALIZE:
            if self.minor == 1 and not self.has_host:
                self.set_err(400)
            if self.err_status != 0:
                return (0, self.err_status, 0, 1 if self.has_te_chunked else 0, self.cl_val)
            status = 404 if self.route == 3 else 200
            if self.method == 1:
                rbody = 0
            elif self.route == 1:
                rbody = 26
            elif self.route == 2:
                rbody = self.cl_val
            else:
                rbody = 0
            return (0, status, rbody, 1 if self.has_te_chunked else 0, self.cl_val)
        if cmd == CMD_FMT_DEC_LEN:
            s = str(a0)
            return (0, len(s), ord(s[0]), ord(s[-1]), 0)
        if cmd == CMD_CHECK_MIME:
            if a0 or a1 or a2:
                return (0, 0, 400, 0, 0)
            return (0, 1, 200, 0, 0)
        return (0, 400, 0, 0, 0)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    elf = os.path.join(here, "native_http_machine_core_harness.elf")
    cmds = [
        # HTTP/1.1 without Host -> 400
        (CMD_SET_VERSION, 1, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # HTTP/1.0 without Host -> 200
        (CMD_SET_VERSION, 0, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # HTTP/1.2 -> 400
        (CMD_SET_VERSION, 2, 0, 0, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # Duplicate Host -> 400
        (CMD_SET_VERSION, 1, 0, 0, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # Conflicting Content-Length -> 400
        (CMD_SET_VERSION, 1, 2, 2, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_ADD_CL, 1, 1, 0, 0),
        (CMD_ADD_CL, 2, 1, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # Identical duplicate Content-Length -> 200
        (CMD_SET_VERSION, 1, 2, 2, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_ADD_CL, 5, 1, 0, 0),
        (CMD_ADD_CL, 5, 1, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # TE + CL smuggling -> 400
        (CMD_SET_VERSION, 1, 2, 2, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_ADD_TE, 1, 0, 0, 0),
        (CMD_ADD_CL, 0, 1, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # TE gzip -> 501
        (CMD_SET_VERSION, 1, 2, 2, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_ADD_TE, 2, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # Expect: other -> 417
        (CMD_SET_VERSION, 1, 2, 2, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_ADD_EXPECT, 2, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # Header flags (space before colon / folded / NUL) -> 400
        (CMD_SET_VERSION, 1, 0, 0, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_ADD_HDR_FLAGS, 1, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # GET /health -> 200 body=26, HEAD /health -> 200 body=0, GET /missing -> 404
        (CMD_SET_VERSION, 1, 0, 1, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        (CMD_SET_VERSION, 1, 1, 1, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        (CMD_SET_VERSION, 1, 0, 3, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # Body limit exceeded -> 413
        (CMD_SET_VERSION, 1, 2, 2, 0),
        (CMD_ADD_HOST, 1, 0, 0, 0),
        (CMD_ADD_CL, 4096, 1, 0, 0),
        (CMD_FINALIZE, 0, 0, 0, 0),
        # Decimal formatting + MIME CRLF guard
        (CMD_FMT_DEC_LEN, 0, 0, 0, 0),
        (CMD_FMT_DEC_LEN, 65535, 0, 0, 0),
        (CMD_FMT_DEC_LEN, 4294967295, 0, 0, 0),
        (CMD_CHECK_MIME, 0, 0, 0, 0),
        (CMD_CHECK_MIME, 1, 1, 0, 0),
    ]

    inp = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    if proc.returncode != 0:
        print(f"FAIL rc={proc.returncode} stderr={proc.stderr!r}", file=sys.stderr)
        sys.exit(1)

    ref = RefHttp()
    passed = 0
    for i, c in enumerate(cmds):
        got = struct.unpack("<5Q", proc.stdout[i * 40:(i + 1) * 40])
        exp = ref.exec_cmd(*c)
        if got != exp:
            print(f"MISMATCH cmd#{i} {c}: got={got} exp={exp}", file=sys.stderr)
            sys.exit(1)
        passed += 1

    print(f"PARITY_PASS {passed}/{len(cmds)}")


if __name__ == "__main__":
    main()
