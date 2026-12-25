#!/bin/sh
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
cd "$DIR"
exec /usr/bin/python3 /tmp/gs-locks/assemble_bundle_66.py --verify-only "$DIR"
