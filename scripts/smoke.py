"""Exercise an archive as a regular user. No network except the loopback test."""
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import signal
import socket
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OS = {"Darwin": "macos", "Linux": "linux", "Windows": "windows"}[platform.system()]
CPU = {"x86_64": "amd64", "amd64": "amd64", "arm64": "arm64", "aarch64": "arm64"}[platform.machine().lower()]
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
WIN = OS == "windows"
SHELL = "qready-" + OS + ".sh"
archive = ROOT / "artifacts" / f"QReady-{VERSION}-{OS}-{CPU}{'.tar.gz' if OS == 'linux' else '.zip'}"
checks = (ROOT / "artifacts/SHA256SUMS").read_text().splitlines()


def run(args, expected=0):
    p = subprocess.run(args, cwd=work, capture_output=True, timeout=30)
    assert p.returncode == expected, (args[0], args[1:3], p.returncode, p.stdout[:120], p.stderr[:200])
    return p.stdout


def command(mode, lang, out=None):
    if WIN:
        return ["pwsh", "-NoProfile", "-NonInteractive", "-File", ".\\QReady.ps1", "-Mode", mode.capitalize(), "-Language", lang] + (["-OutputDirectory", ".\\" + out] if out else [])
    return ["/bin/sh", "./" + SHELL, mode, "--lang", lang] + (["--out", "./" + out] if out else [])


def check_local():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    binary = work / ("qready.exe" if WIN else "qready")
    p = subprocess.Popen([str(binary), "serve", "--port", str(port), "--lang", "sv"], cwd=work, stdout=subprocess.PIPE)
    try:
        client = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        origin = "http://127.0.0.1:" + str(port)
        for _ in range(60):
            try:
                page = client.open(origin + "/QReady/sv/", timeout=1).read()
                break
            except OSError:
                time.sleep(.1)
        else:
            raise RuntimeError("local preview not reachable")
        assert b'domain-input' in page and b'browser-view' in page
        for path in ["en/", "assets/pdf-400.woff", "assets/pdf.worker.min.mjs", "assets/main.js", "assets/site.css", "sv/statistik/", "sv/tester/dkim/", "en/checks/dkim/"]:
            assert client.open(origin + "/QReady/" + path, timeout=5).status == 200
        print("embedded viewer and fonts OK")
    finally:
        if p.poll() is None:
            if WIN:
                p.terminate()
            else:
                p.send_signal(signal.SIGINT)
        p.wait(timeout=10)


if __name__ == "__main__":
    print(OS, CPU, platform.release(), platform.version(), flush=True)
    assert hashlib.sha256(archive.read_bytes()).hexdigest() + "  " + archive.name in checks
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp) / "Ny mapp åäö"
        work.mkdir()
        if OS == "linux":
            with tarfile.open(archive, "r:gz") as a:
                a.extractall(work, filter="data")
        else:
            with zipfile.ZipFile(archive) as a:
                assert all(Path(n).name == n and ".." not in n for n in a.namelist())
                for entry in a.infolist():
                    extracted = Path(a.extract(entry, work))
                    if not WIN:
                        extracted.chmod(entry.external_attr >> 16 & 0o777)
        if WIN:
            print(run(["pwsh", "-NoProfile", "-Command", "$PSVersionTable.PSVersion.ToString()"]).decode().strip())
        for lang, out in (("sv", "resultat"), ("en", "results")):
            run(command("help", lang))
            run(command("doctor", lang, out))
            run(command("preview", lang) + (["-InputFile", ".\\absent.pem"] if WIN else ["--file", "./absent.pem"]))
            run(command("demo", lang, out))
            folder = work / out
            result = json.loads((folder / "report.json").read_text(encoding="utf-8"))
            assert result["toolVersion"] == VERSION
            assert len(result["assessments"]) == 4 and sum(a["status"] == "unknown" for a in result["assessments"]) == 2
            html = (folder / "report.html").read_text(encoding="utf-8")
            assert ("2 av 4" if lang == "sv" else "2 of 4") in html and "<script" not in html and "X25519MLKEM768" in html
            assert (folder / "actions.csv").stat().st_size > 100
            run(command("demo", lang, out), 2)
        binary = str(work / ("qready.exe" if WIN else "qready"))
        run([binary, "report", "--confirm", "--file", "results/report.json", "--out", "copy", "--cbom"], 1)
        assert (work / "copy/report.cbom.json").exists()
        for filename in ["metadata.json", "example.pem"]:
            run([binary, "inventory", "--confirm", "--file", filename, "--out", "out-" + filename], 1)
        run([binary, "tls", "--host", "test.invalid", "--out", "blocked", "--confirm"], 2)
        if not WIN:
            # Exercise denied execution by removing only our extracted binary's execute bit.
            os.chmod(binary, 0o600)
            run(command("help", "en"), 3)
            os.chmod(binary, 0o755)
        if "--no-listener" not in sys.argv:
            check_local()
        if "--keep-results" in sys.argv:
            for rel in ["resultat", "results", "copy", "out-metadata.json", "out-example.pem"]:
                shutil.copytree(work / rel, ROOT / "test-results" / "client" / rel, dirs_exist_ok=True)
    assert not work.exists()
    print(archive.name, "both languages, demo, import, CBOM, invalid scope, cleanup OK")
