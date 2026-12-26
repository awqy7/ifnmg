# Sandbox fallback when event-loop wakeups are blocked.
import selectors
import runpy
import sys
import os
import secrets
import tempfile
from cryptography.fernet import Fernet

select = selectors.EpollSelector.select
selectors.EpollSelector.select = lambda self, timeout=None: select(self, min(timeout or 0, .001) if timeout is not None else .001)
sys.path.insert(0, os.getcwd())
with tempfile.TemporaryDirectory(dir=".") as folder:
    os.environ.update(DATABASE_URL=f"sqlite:///{os.path.abspath(folder)}/tests.db",
                      SECRET_KEY=secrets.token_hex(32), ENCRYPTION_KEY=Fernet.generate_key().decode())
    if len(sys.argv) > 1:
        runpy.run_path("scripts/perf_harness.py", run_name="__main__")
    else:
        import unittest
        unittest.main(module=None, argv=["unittest", "discover"])
