"""Build an installable signed APK using Node 24, JDK 17 and Android SDK 35."""
from pathlib import Path
import os
import secrets
import shutil
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
build = root / "build"
tools = root / ".tools"
exe = ".exe" if os.name == "nt" else ""
sdk = Path(os.environ.get("ANDROID_HOME", tools))
platform = sdk / "platforms/android-35/android.jar"
if not platform.exists():
    platform = tools / "sdk-platform/android-35/android.jar"
bt = sdk / "build-tools/35.0.0"
if not bt.exists():
    bt = tools / "build-tools/android-15"
jdk = Path(os.environ["JAVA_HOME"]) if "JAVA_HOME" in os.environ else next((tools / "jdk").glob("jdk-*"))
java = jdk / "bin" / ("java" + exe)

def run(*args, env=None):
    subprocess.run([str(a) for a in args], cwd=root, env=env, check=True)

if "--prepared" not in sys.argv:
    run("node", "scripts/prepare.mjs")
for directory in ("classes", "generated", "res/drawable-nodpi", "dex"):
    (build / directory).mkdir(parents=True, exist_ok=True)
shutil.copytree(root / "res", build / "res", dirs_exist_ok=True)
shutil.copyfile(build / "assets/web/assets/icon-192.png", build / "res/drawable-nodpi/launcher.png")
aapt = bt / ("aapt2" + exe)
run(aapt, "compile", "--dir", build / "res", "-o", build / "resources.zip")
unsigned = build / "unsigned.apk"
run(aapt, "link", "-I", platform, "--manifest", root / "AndroidManifest.xml", "--java", build / "generated",
    "-o", unsigned, build / "resources.zip")
sources = [*root.glob("src/**/*.java"), *build.glob("generated/**/*.java")]
run(jdk / "bin" / ("javac"+exe), "-encoding", "UTF-8", "-source", "8", "-target", "8", "-bootclasspath",
    platform, "-classpath", bt/"core-lambda-stubs.jar", "-d", build/"classes", *sources)
run(jdk/"bin"/("jar"+exe), "cf", build/"classes.jar", "-C", build/"classes", ".")
run(java, "-cp", bt/"lib/d8.jar", "com.android.tools.r8.D8", "--min-api", "26",
    "--lib", platform, "--output", build/"dex", build/"classes.jar")
with zipfile.ZipFile(unsigned, "a", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as apk:
    apk.write(build/"dex/classes.dex", "classes.dex")
    # Include only Android runtime inputs and the two generated native data files.
    inputs = [build/"assets"/name for name in ("places.db", "kinds.json")]
    inputs += [build/"assets/web"/p.relative_to(root/"web") for p in sorted((root/"web").rglob("*")) if p.is_file()]
    for p in inputs:
        if p.is_file():
            apk.write(p, p.relative_to(build).as_posix(),
                      zipfile.ZIP_STORED if p.suffix in (".gz",".webp",".png") else zipfile.ZIP_DEFLATED)
run(bt/("zipalign"+exe), "-f", "4", unsigned, build/"aligned.apk")
keys = root / ".signing"
keys.mkdir(exist_ok=True)
password = keys/"password"
keystore = keys/"walk.p12"
if not password.exists():
    if keystore.exists():
        raise RuntimeError("Restore the existing signing password to update this installation.")
    password.write_text(secrets.token_urlsafe(40), encoding="ascii")
env = {**os.environ, "WALK_SIGN_PASSWORD":password.read_text(encoding="ascii").strip()}
if not keystore.exists():
    run(jdk/"bin"/("keytool"+exe), "-genkeypair", "-alias", "walk", "-keyalg", "RSA", "-keysize", "3072",
        "-validity", "10000", "-keystore", keystore, "-storetype", "PKCS12", "-storepass:env", "WALK_SIGN_PASSWORD",
        "-dname", "CN=Bloom Atlas Walk", env=env)
apk = root/"BloomWalk.apk"
sign = bt / "lib/apksigner.jar"
run(java, "-jar", sign, "sign", "--ks", keystore, "--ks-pass", "env:WALK_SIGN_PASSWORD",
    "--v4-signing-enabled", "false", "--out", apk, build/"aligned.apk", env=env)
run(java, "-jar", sign, "verify", "--verbose", apk)
print(f"{apk} ({apk.stat().st_size:,} bytes)")
