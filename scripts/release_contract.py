#!/usr/bin/env python3
"""Strict release contract for Screen Recorder."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

LEGACY_PACKAGE = "io.github.jkusa87art.recorder"
ANDROID_PACKAGE = "io.github.jkusa87art.recorder.pakersoft"
LEGACY_CERT = "30003f30f879bbc9482f926e2aa7039ac773aa8543384e85ee994953221848e5"
FAMILY_CERT = "41cfeca5c189ed0f0ecea3f90f7b012234dab2f45ddd4f7878f026061ae8f03e"
ANDROID_ASSET = "Recorder-Android-Paker.apk"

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

    if not re.search(r"applicationId\s+\x27" + re.escape(ANDROID_PACKAGE) + r"\x27", gradle):
        raise ValueError("production Android package ID mismatch")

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
        ANDROID_ASSET,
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


def check_android(previous_tag: str, old_package: str, old_cert: str, old_code: int,
                  new_package: str, new_cert: str, new_code: int) -> None:
    """One explicit side-by-side migration; every subsequent build is an in-place update."""
    if new_package != ANDROID_PACKAGE or new_cert != FAMILY_CERT:
        raise ValueError("candidate package or production certificate mismatch")
    if previous_tag == "v1.0.0":
        if (old_package, old_cert, old_code, new_code) != (LEGACY_PACKAGE, LEGACY_CERT, 10000, 10001):
            raise ValueError("legacy migration must match the pinned public release")
    else:
        if old_package != ANDROID_PACKAGE or old_cert != FAMILY_CERT:
            raise ValueError("previous production identity mismatch")
        if not re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+", previous_tag) or version_code(previous_tag[1:]) != old_code:
            raise ValueError("previous release version mismatch")
    if new_code <= old_code:
        raise ValueError("Android versionCode must increase")


def main(argv: list[str]) -> int:
    if len(argv) == 2 and argv[1] == "project":
        print(project_version())
        return 0
    if len(argv) == 3 and argv[1] == "code":
        print(version_code(argv[2]))
        return 0
    if len(argv) == 9 and argv[1] == "android":
        check_android(argv[2], argv[3], argv[4], int(argv[5]), argv[6], argv[7], int(argv[8]))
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
        "android PREVIOUS OLD_PKG OLD_CERT OLD_CODE NEW_PKG NEW_CERT NEW_CODE | "
        "local DIRECTORY VERSION | draft DIRECTORY RELEASE_JSON VERSION"
    )


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
