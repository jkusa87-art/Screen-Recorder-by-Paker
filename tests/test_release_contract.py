import json
import tempfile
import unittest
from pathlib import Path

from scripts.release_contract import (
    ANDROID_PACKAGE, ANDROID_ASSET, FAMILY_CERT, LEGACY_CERT, LEGACY_PACKAGE,
    check_android,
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
            f"applicationId '{ANDROID_PACKAGE}'\n"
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


class AndroidIdentityTests(unittest.TestCase):
    def test_explicit_migration_and_future_update(self):
        check_android("v1.0.0", LEGACY_PACKAGE, LEGACY_CERT, 10000,
                      ANDROID_PACKAGE, FAMILY_CERT, 10001)
        check_android("v1.0.1", ANDROID_PACKAGE, FAMILY_CERT, 10001,
                      ANDROID_PACKAGE, FAMILY_CERT, 10002)

    def test_refuse_wrong_certificate_package_or_version(self):
        valid = ["v1.0.0", LEGACY_PACKAGE, LEGACY_CERT, 10000,
                 ANDROID_PACKAGE, FAMILY_CERT, 10001]
        for position, replacement in ((1, ANDROID_PACKAGE), (2, FAMILY_CERT),
                                      (3, 9999), (4, LEGACY_PACKAGE),
                                      (5, LEGACY_CERT), (6, 10002), (6, 10000)):
            args = valid.copy()
            args[position] = replacement
            with self.subTest(position=position, replacement=replacement), self.assertRaises(ValueError):
                check_android(*args)

    def test_cannot_repeat_migration_for_future_release(self):
        with self.assertRaises(ValueError):
            check_android("v1.0.1", LEGACY_PACKAGE, LEGACY_CERT, 10000,
                          ANDROID_PACKAGE, FAMILY_CERT, 10002)

    def test_legacy_asset_is_never_reused(self):
        self.assertIn(ANDROID_ASSET, expected_assets("1.0.1"))
        self.assertNotIn("Recorder-Android.apk", expected_assets("1.0.1"))


class AssetTests(unittest.TestCase):
    def make_files(self, root: Path, version="1.0.1", manifest=True):
        names = expected_assets(version)
        if not manifest:
            names.remove("SHA256SUMS.txt")
        for name in names:
            (root / name).write_bytes(name.encode())
        return names

    def test_requires_both_macos_architectures(self):
        for name in ('Recorder-macOS-AppleSilicon.dmg', 'Recorder-macOS-Intel.dmg'):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                self.make_files(root, manifest=False)
                (root / name).unlink()
                with self.assertRaises(ValueError):
                    local_assets(root, '1.0.1', include_manifest=False)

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
                    (root / ANDROID_ASSET).unlink()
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
