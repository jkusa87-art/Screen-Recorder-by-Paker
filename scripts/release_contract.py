#!/usr/bin/env python3
"""Strict release contract for Screen Recorder."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

SEMVER = re.compile(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)\Z")


def version_code(version: str) -> int:
    match = SEMVER.fullmatch(version)
    if not match:
        raise ValueError(f"invalid version: {version}")
    major, minor, patch = (int(value) for value in match.groups())
    if minor >= 100 or patch >= 100:
        raise ValueError("minor and patch must be below 100")
    code = major * 10000 + minor * 100 + patch
    if code <= 0:
        raise ValueError("version code must be positive")
    return code


def project_version(root: Path = Path(".")) -> str:
    package = json.loads((root / "desktop/package.json").read_text(encoding="utf-8"))
    gradle = (root / "android/app/build.gradle").read_text(encoding="utf-8")
    nsi = (root / "desktop/installer/recorder.nsi").read_text(encoding="utf-8-sig")
    template = (root / "tools/recorder.nsi.in").read_text(encoding="utf-8-sig")

    version_name = re.search(
        r"findProperty\('verName'\)\s*\?:\s*'([^']+)'", gradle
    )
    version_number = re.search(
        r"findProperty\('verCode'\)\s*\?:\s*'([0-9]+)'", gradle
    )
    nsi_version = re.search(r'!define VERSION "([^"]+)"', nsi)
    template_version = re.search(r'!define VERSION "([^"]+)"', template)
    if not all((version_name, version_number, nsi_version, template_version)):
        raise ValueError("version declaration is missing")

    version = package["version"]
    declarations = {
        version,
        version_name.group(1),
        nsi_version.group(1),
        template_version.group(1),
    }
    if len(declarations) != 1:
        raise ValueError(f"project versions do not match: {sorted(declarations)}")
    if int(version_number.group(1)) != version_code(version):
        raise ValueError("default Android versionCode does not match the version")
    return version


def expected_assets(version: str) -> set[str]:
    version_code(version)
    return {
        "Recorder-Android.apk",
        "Recorder-Linux.AppImage",
        "Recorder-macOS-AppleSilicon.dmg",
        "Recorder-macOS-Intel.dmg",
        f"Recorder-Setup-{version}.exe",
        "Recorder-Windows.exe",
        "SHA256SUMS.txt",
    }


def local_assets(directory: Path, version: str, include_manifest: bool) -> dict[str, int]:
    files = {path.name: path.stat().st_size for path in directory.iterdir() if path.is_file()}
    expected = expected_assets(version)
    if not include_manifest:
        expected.remove("SHA256SUMS.txt")
    if set(files) != expected:
        raise ValueError(f"unexpected assets: {sorted(files)}")
    if any(size <= 0 for size in files.values()):
        raise ValueError("release assets must not be empty")
    return files


def draft_assets(directory: Path, payload: dict, version: str) -> None:
    local = local_assets(directory, version, include_manifest=True)
    if payload.get("isDraft") is not True:
        raise ValueError("release must remain a draft during verification")
    assets = payload.get("assets")
    if not isinstance(assets, list):
        raise ValueError("remote assets are missing")
    remote: dict[str, int] = {}
    for asset in assets:
        name, size = asset.get("name"), asset.get("size")
        if not isinstance(name, str) or not isinstance(size, int) or name in remote:
            raise ValueError("invalid or duplicate remote asset")
        remote[name] = size
    if remote != local:
        raise ValueError(f"draft differs from local assets: local={local}, remote={remote}")


def main(argv: list[str]) -> int:
    if len(argv) == 2 and argv[1] == "project":
        print(project_version())
        return 0
    if len(argv) == 3 and argv[1] == "code":
        print(version_code(argv[2]))
        return 0
    if len(argv) == 4 and argv[1] == "local":
        local_assets(Path(argv[2]), argv[3], include_manifest=False)
        return 0
    if len(argv) == 5 and argv[1] == "draft":
        payload = json.loads(Path(argv[3]).read_text(encoding="utf-8"))
        draft_assets(Path(argv[2]), payload, argv[4])
        return 0
    raise SystemExit(
        "usage: release_contract.py project | code VERSION | "
        "local DIRECTORY VERSION | draft DIRECTORY RELEASE_JSON VERSION"
    )


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
