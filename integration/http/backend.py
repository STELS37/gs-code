"""Execute only the trusted HTTP fixture on an ephemeral loopback socket."""
import json
import socket
import sys
from pathlib import Path

import uvicorn

root = Path(sys.argv[1]).resolve(strict=True)
sys.path.insert(0, str(root))
from api import app

sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
sock.bind(("127.0.0.1", 0))
sock.listen(64)
port = sock.getsockname()[1]


class ReadyServer(uvicorn.Server):
    async def startup(self, sockets=None):
        await super().startup(sockets)
        if self.started:
            print(json.dumps({"port": port}), flush=True)


try:
    ReadyServer(uvicorn.Config(app, log_level="warning", access_log=False,
                               lifespan="off")).run(sockets=[sock])
finally:
    sock.close()
