"""Package only the reviewed extension files. No Node or browser install needed."""

import io
import json
import re
import stat
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ["core.js", "repos.js", "ui.js", "panel.js", "inbox.js", "content.js"]
ALLOWED = {
    "manifest.json", "controls.css", "site.css", "popup.html", "popup.js",
    *SCRIPTS, *(f"icons/{size}.png" for size in (16, 32, 48, 128)),
}


def check_file(path: Path, *, directory: bool = False) -> None:
    meta = path.lstat()
    correct_type = stat.S_ISDIR if directory else stat.S_ISREG
    if not correct_type(meta.st_mode) or getattr(meta, "st_reparse_tag", 0):
        raise ValueError(f"Unexpected file type or link at {path}")


def collect(folder: Path) -> dict[str, bytes]:
    check_file(folder, directory=True)
    files = {}
    for item in folder.iterdir():
        if item.name == "icons":
            check_file(item, directory=True)
            candidates = item.iterdir()
        else:
            candidates = [item]
        for path in candidates:
            key = path.relative_to(folder).as_posix()
            if key not in ALLOWED:
                raise ValueError(f"Unexpected release file: {key}")
            check_file(path)
            files[key] = path.read_bytes()
    if missing := ALLOWED - files.keys():
        raise ValueError(f"Missing release files: {sorted(missing)}")
    return files


def verify_manifest(data: bytes) -> str:
    manifest = json.loads(data)
    version = manifest["version"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise ValueError("Expected a numeric major.minor.patch version")
    if manifest["manifest_version"] != 3 or manifest["permissions"] != ["storage"]:
        raise ValueError("Expected Manifest V3 with local storage only")
    unexpected = set(manifest) - {
        "manifest_version", "name", "version", "description", "permissions",
        "icons", "action", "content_scripts", "web_accessible_resources",
    }
    if unexpected:
        raise ValueError(f"Review new manifest fields: {sorted(unexpected)}")
    script, = manifest["content_scripts"]
    resource, = manifest["web_accessible_resources"]
    for section in (script, resource):
        if section["matches"] != ["https://github.com/*"]:
            raise ValueError("Release must be scoped to github.com")
    if script["js"] != SCRIPTS or script["css"] != ["site.css"]:
        raise ValueError("Review the page entry points")
    if resource["resources"] != ["controls.css"] or manifest["action"]["default_popup"] != "popup.html":
        raise ValueError("Review the UI resources")
    for icons in (manifest["icons"], manifest["action"]["default_icon"]):
        if not icons or any(p not in ALLOWED or p != f"icons/{n}.png" for n, p in icons.items()):
            raise ValueError("Invalid icon reference")
    return version


def package_extension(root: Path) -> Path:
    entries = collect(root / "extension")
    version = verify_manifest(entries["manifest.json"])
    if json.loads((root / "package.json").read_bytes())["version"] != version:
        raise ValueError("Package and extension versions disagree")
    check_file(root / "LICENSE")
    entries["LICENSE"] = (root / "LICENSE").read_bytes()
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as archive:
        for name in sorted(entries):
            info = zipfile.ZipInfo(name)  # fixed timestamp for reproducible builds
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, entries[name], zipfile.ZIP_DEFLATED, compresslevel=9)

    dist = root / "dist"
    dist.mkdir(exist_ok=True)
    check_file(dist, directory=True)
    target = dist / f"forklight-{version}.zip"
    if target.exists() or target.is_symlink():
        check_file(target)
    target.write_bytes(buf.getvalue())
    with zipfile.ZipFile(target) as archive:
        if archive.namelist() != sorted(entries) or any(
            archive.read(name) != data for name, data in entries.items()
        ):
            raise ValueError("Archive differs from the source files")
    return target


if __name__ == "__main__":
    print(package_extension(ROOT))
