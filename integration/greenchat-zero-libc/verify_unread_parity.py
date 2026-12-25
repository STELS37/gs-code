#!/usr/bin/env python3
"""Differential parity suite for gs_greenchat_unread_oracle.elf against exact GreenChat SQL."""
import os
import random
import sqlite3
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_unread_oracle.elf")

CHAT_UNREAD_SQL = """
SELECT COUNT(DISTINCT COALESCE(album_id, 'm' || id)) AS c
FROM messages
WHERE chat_id = ? AND id > ? AND sender_id != ?
  AND (kind != 'service' OR json_extract(service_meta, '$.status') = 'missed')
  AND deleted_at IS NULL AND scheduled_at IS NULL AND silent = 0
"""

CHAT_MENTIONS_SQL = """
SELECT COUNT(*) AS c
FROM mentions mn
JOIN messages m ON m.id = mn.message_id
WHERE mn.chat_id = ? AND mn.user_id = ? AND mn.message_id > ?
  AND m.sender_id != ? AND m.deleted_at IS NULL AND m.scheduled_at IS NULL
"""

BADGE_SQL = """
WITH eligible_chats AS (
  SELECT c.id AS chat_id,
         m.marked_unread AS marked_unread,
         COALESCE(r.last_read_message_id, 0) AS last_read_message_id
  FROM chats c
  JOIN chat_members m ON m.chat_id = c.id AND m.user_id = ?
  LEFT JOIN chat_settings s ON s.chat_id = c.id AND s.user_id = ?
  LEFT JOIN read_marks r ON r.chat_id = c.id AND r.user_id = ?
  WHERE c.deleted_at IS NULL
    AND m.state = 'active'
    AND COALESCE(s.archived, 0) = 0
    AND COALESCE(s.muted_until, 0) <= ?
), unread_by_chat AS (
  SELECT ec.chat_id AS chat_id,
         ec.marked_unread AS marked_unread,
         COUNT(DISTINCT COALESCE(m.album_id, 'm' || m.id)) AS unread
  FROM eligible_chats ec
  LEFT JOIN messages m
    ON m.chat_id = ec.chat_id
   AND m.id > ec.last_read_message_id
   AND m.sender_id != ?
   AND (m.kind != 'service' OR json_extract(m.service_meta, '$.status') = 'missed')
   AND m.deleted_at IS NULL
   AND m.scheduled_at IS NULL
   AND m.silent = 0
  GROUP BY ec.chat_id, ec.marked_unread
)
SELECT COALESCE(SUM(unread), 0) AS total_unread,
       COALESCE(SUM(CASE WHEN unread > 0 OR marked_unread != 0 THEN 1 ELSE 0 END), 0) AS unread_chats
FROM unread_by_chat
"""

BADGE_MENTIONS_SQL = """
SELECT COUNT(*) AS mentions
FROM chat_members cm
JOIN chats c ON c.id = cm.chat_id AND c.deleted_at IS NULL
JOIN mentions mn ON mn.chat_id = cm.chat_id AND mn.user_id = ?
JOIN messages m ON m.id = mn.message_id AND m.chat_id = mn.chat_id
LEFT JOIN read_marks r ON r.chat_id = cm.chat_id AND r.user_id = ?
WHERE cm.user_id = ?
  AND cm.state = 'active'
  AND mn.message_id > COALESCE(r.last_read_message_id, 0)
  AND m.sender_id != ?
  AND m.deleted_at IS NULL
  AND m.scheduled_at IS NULL
"""


def make_db():
    con = sqlite3.connect(":memory:")
    con.executescript(
        """
        CREATE TABLE chats(id INTEGER PRIMARY KEY, deleted_at INTEGER);
        CREATE TABLE chat_members(chat_id INTEGER, user_id INTEGER, state TEXT, marked_unread INTEGER, PRIMARY KEY(chat_id, user_id));
        CREATE TABLE chat_settings(chat_id INTEGER, user_id INTEGER, archived INTEGER, muted_until INTEGER, PRIMARY KEY(chat_id, user_id));
        CREATE TABLE read_marks(chat_id INTEGER, user_id INTEGER, last_read_message_id INTEGER, PRIMARY KEY(chat_id, user_id));
        CREATE TABLE messages(id INTEGER PRIMARY KEY, chat_id INTEGER, sender_id INTEGER, kind TEXT, service_meta TEXT, deleted_at INTEGER, scheduled_at INTEGER, silent INTEGER, album_id TEXT);
        CREATE TABLE mentions(message_id INTEGER, user_id INTEGER, chat_id INTEGER, PRIMARY KEY(message_id, user_id));
        """
    )
    return con


def run_elf(spec: str, expect_ok: bool = True):
    proc = subprocess.run(
        ["env", "-i", "PATH=", ELF, "--eval", "-"],
        input=spec.encode("utf-8"),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if expect_ok and proc.returncode != 0:
        raise AssertionError(f"ELF failed rc={proc.returncode}: {proc.stderr.decode()}")
    if not expect_ok and proc.returncode == 0:
        raise AssertionError(f"ELF unexpectedly succeeded for negative case: {spec!r}")
    return proc


def check_scenario(seed: int):
    rng = random.Random(seed)
    con = make_db()
    lines = []
    n_chats = rng.randint(2, 6)
    n_users = rng.randint(2, 4)

    clocks = {}
    for u in range(1, n_users + 1):
        now = rng.choice([0, 50, 100, 200])
        clocks[u] = now
        lines.append(f"T {u} {now}")

    chat_ids = list(range(1, n_chats + 1))
    for cid in chat_ids:
        deleted = 1 if rng.random() < 0.15 else 0
        con.execute("INSERT INTO chats VALUES (?, ?)", (cid, 123 if deleted else None))
        lines.append(f"C {cid} {deleted}")

    last_reads = {}
    for cid in chat_ids:
        for u in range(1, n_users + 1):
            if rng.random() < 0.2:
                continue
            state = 1 if rng.random() < 0.8 else 0
            marked = 1 if rng.random() < 0.25 else 0
            archived = 1 if rng.random() < 0.25 else 0
            muted_until = rng.choice([0, 50, 100, 150, 300])
            lr = rng.choice([0, 1, 3, 6, 10, 20])
            last_reads[(cid, u)] = lr
            con.execute(
                "INSERT INTO chat_members VALUES (?, ?, ?, ?)",
                (cid, u, "active" if state else "invited", marked),
            )
            con.execute(
                "INSERT INTO chat_settings VALUES (?, ?, ?, ?)",
                (cid, u, archived, muted_until),
            )
            con.execute("INSERT INTO read_marks VALUES (?, ?, ?)", (cid, u, lr))
            lines.append(f"M {cid} {u} {state} {marked} {archived} {muted_until} {lr}")

    n_msgs = rng.randint(5, 25)
    msgs = []
    for mid in range(1, n_msgs + 1):
        cid = rng.choice(chat_ids)
        sender = rng.randint(1, n_users)
        is_service = 1 if rng.random() < 0.25 else 0
        is_missed = 1 if (is_service and rng.random() < 0.5) else 0
        deleted = 1 if rng.random() < 0.15 else 0
        scheduled = 1 if rng.random() < 0.15 else 0
        silent = 1 if rng.random() < 0.15 else 0
        album_id = rng.choice([0, 0, 0, 10, 11, 12])
        kind = "service" if is_service else "text"
        smeta = '{"status":"missed"}' if is_missed else ('{"status":"other"}' if is_service else None)
        alb_str = f"alb{album_id}" if album_id else None
        con.execute(
            "INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (mid, cid, sender, kind, smeta, 1 if deleted else None, 2 if scheduled else None, silent, alb_str),
        )
        lines.append(f"G {mid} {cid} {sender} {is_service} {is_missed} {deleted} {scheduled} {silent} {album_id}")
        msgs.append((mid, cid))

    seen_mn = set()
    for mid, cid in msgs:
        for u in range(1, n_users + 1):
            if rng.random() < 0.2 and (mid, u) not in seen_mn:
                seen_mn.add((mid, u))
                # occasionally inject mismatched chat_id to test SQL join semantics
                mcid = cid if rng.random() < 0.9 else rng.choice(chat_ids)
                con.execute("INSERT INTO mentions VALUES (?, ?, ?)", (mid, u, mcid))
                lines.append(f"N {mid} {u} {mcid}")

    expected = []
    for cid in chat_ids:
        for u in range(1, n_users + 1):
            lr = last_reads.get((cid, u), 0)
            u_cnt = con.execute(CHAT_UNREAD_SQL, (cid, lr, u)).fetchone()[0]
            m_cnt = con.execute(CHAT_MENTIONS_SQL, (cid, u, lr, u)).fetchone()[0]
            lines.append(f"QCHAT {cid} {u}")
            expected.append(f"CHAT {cid} {u} {u_cnt} {m_cnt}")

    for u in range(1, n_users + 1):
        now = clocks[u]
        tu, uc = con.execute(BADGE_SQL, (u, u, u, now, u)).fetchone()
        bm = con.execute(BADGE_MENTIONS_SQL, (u, u, u, u)).fetchone()[0]
        lines.append(f"QBADGE {u}")
        expected.append(f"BADGE {u} {tu} {uc} {bm}")

    proc = run_elf("\n".join(lines) + "\n", expect_ok=True)
    got = proc.stdout.decode("utf-8").splitlines()
    if got != expected:
        raise AssertionError(f"seed={seed} mismatch:\nGOT={got}\nEXP={expected}")


def main():
    passed = 0
    # 20 randomized differential scenarios against exact GreenChat SQL
    for seed in range(1, 21):
        check_scenario(seed)
        passed += 1

    # 6 negative fail-closed checks
    neg_cases = [
        "UNKNOWN 1 2\n",
        "C 0 0\n",                 # non-positive chat_id
        "C 1 2\n",                 # invalid bool
        "C 1 0\nC 1 0\n",          # duplicate chat_id
        "QBADGE 99\n",             # missing clock
        "G -5 1 1 0 0 0 0 0 0\n",  # negative msg_id
    ]
    for nc in neg_cases:
        run_elf(nc, expect_ok=False)
        passed += 1

    print(f"GREENCHAT_UNREAD_PARITY_PASS={passed}/26")
    return 0


if __name__ == "__main__":
    sys.exit(main())
