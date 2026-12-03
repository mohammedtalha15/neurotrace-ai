"""Start both local services from the project virtual environment."""
import argparse
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from dotenv import load_dotenv

ROOT=Path(__file__).resolve().parents[1]


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port",type=int,default=3000)
    parser.add_argument("--api-port",type=int,default=8765)
    args=parser.parse_args()
    load_dotenv(ROOT/".env")
    node=shutil.which("node")
    if not node:
        parser.error("Install Node.js 22 or later")
    next_cli=ROOT/"frontend"/"node_modules"/"next"/"dist"/"bin"/"next"
    if not next_cli.is_file():
        parser.error("Run npm ci --prefix frontend")
    env=os.environ.copy()
    env.setdefault("NEUROTRACE_API_URL",f"http://127.0.0.1:{args.api_port}")
    env.setdefault("NEUROTRACE_ALLOWED_ORIGINS",f"http://127.0.0.1:{args.port},http://localhost:{args.port}")
    for port in (args.port,args.api_port):
        if not 1024<=port<=65535:
            parser.error("Select a port in the user range 1024–65535")
    commands=[
        ([sys.executable,"-m","uvicorn","backend.app.main:app","--host","127.0.0.1",
          "--port",str(args.api_port),"--no-access-log"],ROOT),
        ([node,"scripts/dev.mjs","--port",str(args.port)],ROOT/"frontend"),
    ]
    children=[]
    result=0
    try:
        for command,cwd in commands:
            children.append(subprocess.Popen(command,cwd=cwd,env=env))
        while all(child.poll() is None for child in children):
            time.sleep(.2)
        result=next((child.returncode for child in children if child.returncode is not None),1)
    except KeyboardInterrupt:
        pass
    finally:
        for child in reversed(children):
            if child.poll() is None:
                child.terminate()
        for child in children:
            try:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
    return result


if __name__=="__main__":
    raise SystemExit(main())
