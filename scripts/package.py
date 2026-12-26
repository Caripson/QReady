"""Build reproducible local clients from the previously audited static site."""
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts"
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
TARGETS = {"macos": ("darwin", ["amd64", "arm64"]), "windows": ("windows", ["amd64"]), "linux": ("linux", ["amd64", "arm64"])}
EPOCH = 1735689600


def bundle(os_name, arch, directory):
    label = f"QReady-{VERSION}-{os_name}-{arch}"
    zip_format = os_name != "linux"
    binary = "qready.exe" if os_name == "windows" else "qready"
    launcher = "QReady.ps1" if os_name == "windows" else f"qready-{os_name}.sh"
    path = OUT / (label + (".zip" if zip_format else ".tar.gz"))
    env = dict(os.environ, CGO_ENABLED="0", GOOS=TARGETS[os_name][0], GOARCH=arch)
    subprocess.run(["go", "build", "-tags=web", "-trimpath", "-buildvcs=false", "-ldflags=-s -w -buildid=", "-o", str(directory / binary), "./cli"], env=env, cwd=ROOT, check=True)
    inputs = [directory / binary, ROOT / "scripts" / launcher, ROOT / "LICENSE", ROOT / "NOTICE", ROOT / "THIRD_PARTY.md",
              ROOT / "docs/quick-en.txt", ROOT / "docs/quick-sv.txt", ROOT / "fixtures/example.pem", ROOT / "fixtures/metadata.json"]
    files = {f.name: f.read_bytes() for f in inputs}
    files["GO-LICENSE.txt"] = (ROOT / "docs/GO-LICENSE.txt").read_bytes()
    files["VERSION.txt"] = (label + "\n").encode()
    if zip_format:
        with zipfile.ZipFile(path, "w") as archive:
            for name, blob in sorted(files.items()):
                entry = zipfile.ZipInfo(name, (2025, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = (0o100755 if name in [launcher, binary] else 0o100644) << 16
                archive.writestr(entry, blob, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    else:
        with path.open("wb") as target, gzip.GzipFile(filename="", fileobj=target, mode="wb", mtime=EPOCH) as compressed, tarfile.open(fileobj=compressed, mode="w") as archive:
            for name, blob in sorted(files.items()):
                info = tarfile.TarInfo(name)
                info.size, info.mtime, info.mode = len(blob), EPOCH, 0o755 if name in [launcher, binary] else 0o644
                archive.addfile(info, io.BytesIO(blob))
    print(path.name, path.stat().st_size, flush=True)
    return hashlib.sha256(path.read_bytes()).hexdigest() + "  " + path.name


if __name__ == "__main__":
    if not (ROOT / "dist/QReady/index.html").exists():
        raise SystemExit("Run npm run check before packaging.")
    if json.loads((ROOT / "site/service.json").read_text())["endpoint"] or ".cloudfront.net" in (ROOT / "dist/QReady/index.html").read_text():
        raise SystemExit("Build local packages with the online pilot disabled.")
    OUT.mkdir(exist_ok=True)
    hashes = []
    with tempfile.TemporaryDirectory() as work:
        for system, (_, arches) in TARGETS.items():
            for cpu in arches:
                if len(sys.argv) > 1 and f"{system}-{cpu}" not in sys.argv[1:]:
                    continue
                hashes.append(bundle(system, cpu, Path(work)))
    if not hashes:
        raise SystemExit("Unknown platform.")
    (OUT / "SHA256SUMS").write_text("\n".join(sorted(hashes)) + "\n", encoding="utf-8")
