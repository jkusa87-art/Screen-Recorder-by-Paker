import json
import tempfile
import unittest
from pathlib import Path

from scripts.release_contract import (
    draft_assets,
    expected_assets,
    local_assets,
    project_version,
    version_code,
)


class VersionTests(unittest.TestCase):
    def test_strict_code(self):
        self.assertEqual(version_code("1.0.1"), 10001)
        self.assertEqual(version_code("2.3.4"), 20304)

    def test_invalid_versions(self):
        for value in ("v1.0.1", "01.0.1", "1.00.1", "1.0.01", "1.100.0", "1.0.100", "0.0.0"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                version_code(value)


class ProjectTests(unittest.TestCase):
    def make_project(self, root: Path, package="1.0.1", gradle="1.0.1", code="10001", nsi="1.0.1"):
        (root / "desktop/installer").mkdir(parents=True)
        (root / "android/app").mkdir(parents=True)
        (root / "tools").mkdir()
        (root / "desktop/package.json").write_text(json.dumps({"version": package}), encoding="utf-8")
        (root / "android/app/build.gradle").write_text(
            "versionName((project.findProperty('verName') ?: "
            f"'{gradle}') as String)\nversionCode((project.findProperty('verCode') ?: "
            f"'{code}') as Integer)",
            encoding="utf-8",
        )
        for path in (root / "desktop/installer/recorder.nsi", root / "tools/recorder.nsi.in"):
            path.write_text(f'!define VERSION "{nsi}"', encoding="utf-8")

    def test_project_versions_match(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            self.make_project(root)
            self.assertEqual(project_version(root), "1.0.1")

    def test_project_mismatch_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            self.make_project(root, code="10000")
            with self.assertRaises(ValueError):
                project_version(root)


class AssetTests(unittest.TestCase):
    def make_files(self, root: Path, version="1.0.1", manifest=True):
        names = expected_assets(version)
        if not manifest:
            names.remove("SHA256SUMS.txt")
        for name in names:
            (root / name).write_bytes(name.encode())
        return names

    def test_local_payload_is_exact(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            self.make_files(root, manifest=False)
            local_assets(root, "1.0.1", include_manifest=False)

    def test_draft_is_exact_and_still_private(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            self.make_files(root)
            payload = {
                "isDraft": True,
                "assets": [
                    {"name": path.name, "size": path.stat().st_size}
                    for path in root.iterdir()
                ],
            }
            draft_assets(root, payload, "1.0.1")

    def test_missing_extra_size_and_published_fail(self):
        for mutation in ("missing", "extra", "size", "published"):
            with self.subTest(mutation=mutation), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                self.make_files(root)
                payload = {
                    "isDraft": True,
                    "assets": [
                        {"name": path.name, "size": path.stat().st_size}
                        for path in root.iterdir()
                    ],
                }
                if mutation == "missing":
                    (root / "Recorder-Android.apk").unlink()
                elif mutation == "extra":
                    (root / "extra.bin").write_bytes(b"x")
                elif mutation == "size":
                    payload["assets"][0]["size"] += 1
                else:
                    payload["isDraft"] = False
                with self.assertRaises(ValueError):
                    draft_assets(root, payload, "1.0.1")


if __name__ == "__main__":
    unittest.main()
