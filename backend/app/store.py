import json
import os
import shutil
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from .contracts import InputError


def utc_now():
    return datetime.now(timezone.utc).isoformat()


class Store:
    def __init__(self, root: Path, ttl: int):
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.root = root
        self.ttl = ttl
        self.blobs = root / "images"
        self.blobs.mkdir(mode=0o700, exist_ok=True)
        self.db = root / "cases.sqlite3"
        self.db.touch(mode=0o600, exist_ok=True)
        with self.connect() as con:
            con.execute("""CREATE TABLE IF NOT EXISTS cases
                (id TEXT PRIMARY KEY, job TEXT UNIQUE, created TEXT NOT NULL, record TEXT NOT NULL)""")

    @contextmanager
    def connect(self):
        con = sqlite3.connect(self.db, timeout=10)
        try:
            with con:
                yield con
        finally:
            con.close()

    def save(self, record):
        with self.connect() as con:
            con.execute(
                """INSERT INTO cases VALUES (?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET job=excluded.job, record=excluded.record""",
                (record["id"], record.get("job_id"), record["created_at"], json.dumps(record, allow_nan=False)),
            )
        return record

    def get(self, case_id):
        with self.connect() as con:
            row = con.execute("SELECT record FROM cases WHERE id=?", (case_id,)).fetchone()
        if row is None:
            raise InputError("case_not_found", "This research case does not exist.", 404)
        return json.loads(row[0])

    def job(self, job_id):
        with self.connect() as con:
            row = con.execute("SELECT record FROM cases WHERE job=?", (job_id,)).fetchone()
        if row is None:
            raise InputError("job_not_found", "This analysis job does not exist.", 404)
        return json.loads(row[0])

    def list(self):
        with self.connect() as con:
            rows = con.execute("SELECT record FROM cases ORDER BY created DESC").fetchall()
        return [json.loads(row[0]) for row in rows]

    def delete(self, case_id):
        self.get(case_id)
        self.purge_images(case_id)
        with self.connect() as con:
            con.execute("DELETE FROM cases WHERE id=?", (case_id,))

    def purge_images(self, case_id):
        directory = self.blobs / case_id
        if directory.is_dir():
            shutil.rmtree(directory)

    def path(self, case_id, name):
        return self.blobs / case_id / name

    def write(self, case_id, name, data):
        path = self.path(case_id, name)
        path.parent.mkdir(mode=0o700, exist_ok=True)
        temp = path.with_suffix(".tmp")
        with temp.open("wb") as stream:
            os.chmod(temp, 0o600)
            stream.write(data)
        temp.replace(path)

    def cleanup(self, active):
        now = time.time()
        for directory in self.blobs.iterdir():
            if directory.is_dir() and directory.name not in active and now - directory.stat().st_mtime > self.ttl:
                self.purge_images(directory.name)
