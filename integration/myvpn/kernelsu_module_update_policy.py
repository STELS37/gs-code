"""Authenticated per-device KernelSU module auto-update preferences."""

from __future__ import annotations

import fcntl
import json
import os
import re
import tempfile
import time
from pathlib import Path
from typing import Any, Callable

from flask import Blueprint, jsonify, request

SCHEMA = "myvpn-kernelsu-module-update-policy/v1"
MANAGED_MODULES = ("honor_developer_policy", "rezygisk", "treat_wheel")
DEVICE_ID_RE = re.compile(r"^android-[0-9a-f]{32}$")
MODULE_ID_RE = re.compile(r"^[A-Za-z][A-Za-z0-9._-]{1,63}$")
MAX_DEVICES = 2048
MAX_MODULES_PER_DEVICE = 96


class PolicyStoreError(RuntimeError):
    pass


def _default_document() -> dict[str, Any]:
    return {
        "schema": SCHEMA,
        "managed_modules": list(MANAGED_MODULES),
        "devices": {},
    }


def _validate_document(document: Any) -> dict[str, Any]:
    if not isinstance(document, dict) or document.get("schema") != SCHEMA:
        raise PolicyStoreError("invalid KernelSU module update policy schema")
    managed_modules = document.get("managed_modules")
    if (not isinstance(managed_modules, list) or len(managed_modules) > MAX_MODULES_PER_DEVICE
            or any(not isinstance(module_id, str) or not MODULE_ID_RE.fullmatch(module_id)
                   for module_id in managed_modules)
            or len(set(managed_modules)) != len(managed_modules)):
        raise PolicyStoreError("invalid managed KernelSU module catalog")
    devices = document.get("devices")
    if not isinstance(devices, dict) or len(devices) > MAX_DEVICES:
        raise PolicyStoreError("invalid KernelSU module update policy devices")
    for device_id, record in devices.items():
        if not isinstance(device_id, str) or not DEVICE_ID_RE.fullmatch(device_id):
            raise PolicyStoreError("invalid device identity in KernelSU module update policy")
        if not isinstance(record, dict) or type(record.get("enabled")) is not bool:
            raise PolicyStoreError("invalid device policy record")
        modules = record.get("modules", {})
        if not isinstance(modules, dict) or len(modules) > MAX_MODULES_PER_DEVICE:
            raise PolicyStoreError("invalid module preference map")
        for module_id, enabled in modules.items():
            if (not isinstance(module_id, str) or not MODULE_ID_RE.fullmatch(module_id)
                    or type(enabled) is not bool):
                raise PolicyStoreError("invalid module preference")
        updated_at = record.get("updated_at", 0)
        if type(updated_at) is not int or updated_at < 0:
            raise PolicyStoreError("invalid device policy timestamp")
    document["managed_modules"] = sorted(managed)
    return document


def _read_document(path: Path) -> dict[str, Any]:
    try:
        with path.open("r", encoding="utf-8") as handle:
            document = json.load(handle)
    except FileNotFoundError:
        return _default_document()
    except (OSError, json.JSONDecodeError) as exc:
        raise PolicyStoreError(f"cannot read KernelSU module update policy: {exc}") from exc
    return _validate_document(document)


def _write_document(path: Path, document: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix=".kernelsu-module-policy-", dir=str(path.parent))
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(document, handle, ensure_ascii=False, sort_keys=True, indent=2)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
        directory_fd = os.open(str(path.parent), os.O_RDONLY | getattr(os, "O_DIRECTORY", 0))
        try:
            os.fsync(directory_fd)
        finally:
            os.close(directory_fd)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def _policy_snapshot(
    record: dict[str, Any] | None, managed_modules: list[str]
) -> dict[str, Any]:
    if not isinstance(record, dict):
        record = {"enabled": False, "modules": {}, "updated_at": 0}
    modules = record.get("modules") if isinstance(record.get("modules"), dict) else {}
    return {
        "enabled": record.get("enabled") is True,
        "modules": {key: value is True for key, value in sorted(modules.items())},
        "managed_modules": sorted(managed_modules),
        "updated_at": record.get("updated_at", 0),
    }


def create_blueprint(
    *,
    authenticate_client_report: Callable[..., dict[str, Any] | None],
    policy_file: str = "/etc/myvpn/kernelsu-module-update-policy.json",
    lock_file: str = "/run/lock/myvpn-kernelsu-module-update-policy.lock",
) -> Blueprint:
    """Create the client API; the caller supplies MyVPN's canonical session validator."""
    blueprint = Blueprint("kernelsu_module_update_policy", __name__)
    store_path = Path(policy_file)
    lock_path = Path(lock_file)

    @blueprint.post("/agent/kernelsu/module-update-policy")
    def module_update_policy():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"ok": False, "error": "invalid_request"}), 400

        auth = authenticate_client_report(
            payload,
            "kernelsu_module_update_policy",
            require_exact_device_binding=True,
        )
        if not isinstance(auth, dict) or auth.get("auth_kind") != "phone_session":
            return jsonify({"ok": False, "error": "unauthorized"}), 401

        device_id = payload.get("device_id")
        if (payload.get("platform") != "android" or not isinstance(device_id, str)
                or not DEVICE_ID_RE.fullmatch(device_id)):
            return jsonify({"ok": False, "error": "invalid_device_binding"}), 400

        action = payload.get("action", "get")
        if action not in {"get", "set_global", "set_module"}:
            return jsonify({"ok": False, "error": "invalid_action"}), 400

        if action in {"set_global", "set_module"} and type(payload.get("enabled")) is not bool:
            return jsonify({"ok": False, "error": "enabled_must_be_boolean"}), 400

        module_id = payload.get("module_id")
        if action == "set_module" and (
            not isinstance(module_id, str) or not MODULE_ID_RE.fullmatch(module_id)
        ):
            return jsonify({"ok": False, "error": "invalid_module_id"}), 400

        try:
            lock_path.parent.mkdir(parents=True, exist_ok=True)
            with lock_path.open("a+", encoding="utf-8") as lock_handle:
                os.chmod(lock_path, 0o600)
                fcntl.flock(lock_handle.fileno(), fcntl.LOCK_EX)
                document = _read_document(store_path)
                record = document["devices"].get(device_id)
                if record is None:
                    record = {"enabled": False, "modules": {}, "updated_at": 0}
                    document["devices"][device_id] = record

                if action == "set_global":
                    record["enabled"] = payload["enabled"]
                    record["updated_at"] = int(time.time())
                    _write_document(store_path, document)
                elif action == "set_module":
                    if module_id not in document["managed_modules"]:
                        return jsonify({"ok": False, "error": "module_not_managed"}), 400
                    modules = record.setdefault("modules", {})
                    if len(modules) >= MAX_MODULES_PER_DEVICE and module_id not in modules:
                        return jsonify({"ok": False, "error": "module_limit_reached"}), 400
                    modules[module_id] = payload["enabled"]
                    record["updated_at"] = int(time.time())
                    _write_document(store_path, document)

                snapshot = _policy_snapshot(record, document["managed_modules"])
        except PolicyStoreError:
            return jsonify({"ok": False, "error": "policy_store_unavailable"}), 503
        except OSError:
            return jsonify({"ok": False, "error": "policy_store_unavailable"}), 503

        response = jsonify({"ok": True, "policy": snapshot})
        response.headers["Cache-Control"] = "no-store"
        return response

    return blueprint
