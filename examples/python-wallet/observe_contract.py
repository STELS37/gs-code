"""Trusted wallet fixture runner; reads test inputs, not expected outcomes."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
from ledger import debit
from view import preview

operations = {"wallet.debit": debit, "wallet.preview": preview}
request = json.load(sys.stdin)
if request["schema"] != "gs-code/contract-request-v1":
    raise ValueError("Unexpected request schema")
observations = []
for case in request["cases"]:
    operation = operations[case["operation"]]
    try:
        result = {"kind": "return", "value": operation(**case["args"])}
    except Exception as exc:
        name = type(exc).__name__
        if name == "ValueError" and str(exc) == "invalid debit":
            name = "InvalidDebit"
        result = {"kind": "throw", "name": name, "message": str(exc)}
    observations.append({"id": case["id"], "outcome": result})
json.dump(observations, sys.stdout, allow_nan=False)
