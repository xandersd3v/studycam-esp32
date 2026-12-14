"""Rebuild all three flash images with Arduino CLI. No hardware is contacted."""
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
FQBN = "esp32:esp32:XIAO_ESP32S3:PSRAM=opi,USBMode=hwcdc,CDCOnBoot=default,PartitionScheme=default_8MB"
CAM_FQBN = "esp32:esp32:esp32cam:PartitionScheme=huge_app,FlashMode=dio,FlashFreq=40"
BOARDS = ("oled", "round", "cam")
C_FLAGS = ('compiler.c.extra_flags="-fmacro-prefix-map={compiler.sdk.path}=sdk" '
           '"-fmacro-prefix-map={build.core.path}=core"')


def extract(folder, board):
    # Compare the Arduino merger's output with each individual build artifact.
    classic = board == "cam"
    flash_mb, max_app, boot, chip = (4, 0x300000, 0x1000, 0) if classic else (8, 0x330000, 0, 9)
    combined = (folder / "StudyCam.ino.merged.bin").read_bytes()
    app = (folder / "StudyCam.ino.bin").read_bytes()
    if len(combined) != flash_mb * 1024 * 1024 or not 256 < len(app) <= max_app:
        raise ValueError(f"Unexpected {flash_mb} MB partition layout")
    if (app[0] != 0xe9 or app[12:14] != chip.to_bytes(2, 'little') or
            combined[boot] != 0xe9 or combined[boot+12:boot+14] != app[12:14] or
            hashlib.sha256(app[:-32]).digest() != app[-32:]):
        raise ValueError(f"Invalid {board} application, bootloader or checksum")
    for offset, filename in [(boot, "StudyCam.ino.bootloader.bin"), (0x8000, "StudyCam.ino.partitions.bin"),
                             (0xe000, "boot_app0.bin"), (0x10000, "StudyCam.ino.bin")]:
        data = (folder / filename).read_bytes()
        if not data or combined[offset:offset + len(data)] != data:
            raise ValueError(f"Unexpected bytes at {offset:#x} in {filename}")
    last = 0x10000 + len(app)
    if combined[:boot].strip(b"\xff") or combined[last:].strip(b"\xff") or combined[0x9000:0xe000].strip(b"\xff"):
        raise ValueError("Unexpected data in padding or settings area")
    return combined[:last]


def publish(work, dest):
    images = {name: extract(work / ("obj-" + name), name) for name in BOARDS}
    if images["oled"] == images["round"]:
        raise ValueError("Identical firmware. Check the build flags.")
    dest.mkdir(parents=True, exist_ok=True)
    checks = []
    for name, data in images.items():
        path = dest / f"studycam-{name}.bin"
        path.write_bytes(data)
        checks.append(f"{hashlib.sha256(data).hexdigest()}  {path.name}\n")
        print(path.name, len(data), "bytes")
    (dest / "SHA256SUMS.txt").write_text("".join(checks), encoding="ascii", newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cli", default="arduino-cli")
    parser.add_argument("--fqbn", default=FQBN)
    parser.add_argument("--cam-fqbn", default=CAM_FQBN)
    parser.add_argument("--config-file")
    parser.add_argument("--jobs", type=int, default=4)
    args = parser.parse_args()
    command = [args.cli]
    if args.config_file:
        command += ["--config-file", args.config_file]
    with tempfile.TemporaryDirectory(prefix="studycam-") as temp:
        work = Path(temp)
        sketch = work / "StudyCam"
        sketch.mkdir()
        for src in (ROOT / "firmware" / "StudyCam").iterdir():
            if src.suffix in (".h", ".ino", ".cpp"):
                shutil.copy2(src, sketch / src.name)
        for board in BOARDS:
            flags = f"compiler.cpp.extra_flags=-DSTUDY_ROUND={int(board == 'round')} -DSTUDY_CAM={int(board == 'cam')}"
            fqbn = args.cam_fqbn if board == "cam" else args.fqbn
            print(f"Building {board} with {fqbn}", flush=True)
            subprocess.run(command + ["compile", "-j", str(args.jobs), "--warnings", "more", "--fqbn", fqbn,
                           "--build-property", C_FLAGS,
                           "--build-property", flags, "--build-path", str(work / ("obj-" + board)), str(sketch)],
                           check=True)
        publish(work, ROOT / "bin")


if __name__ == "__main__":
    main()
