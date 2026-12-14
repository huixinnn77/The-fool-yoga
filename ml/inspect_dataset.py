import argparse
import csv
import hashlib
from collections import Counter, defaultdict
from pathlib import Path


def file_hash(path):
    digest = hashlib.sha256()

    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)

    return digest.hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dataset", type=Path)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("dataset_manifest.csv"),
    )
    args = parser.parse_args()

    root = args.dataset.resolve()

    if not root.is_dir():
        raise SystemExit(f"找不到資料夾：{root}")

    extensions = {".jpg", ".jpeg", ".png"}

    paths = sorted(
        path
        for path in root.rglob("*")
        if path.is_file()
        and path.suffix.lower() in extensions
    )

    if not paths:
        raise SystemExit("沒有找到 JPG、JPEG 或 PNG 圖片")

    rows = []
    counts = Counter()
    hashes = defaultdict(list)

    for path in paths:
        # 目前假設圖片直接放在所屬類別資料夾中。
        label = path.parent.name
        relative_path = path.relative_to(root).as_posix()
        sha256 = file_hash(path)

        counts[label] += 1
        hashes[sha256].append(relative_path)

        rows.append({
            "relative_path": relative_path,
            "label": label,
            "sha256": sha256,
        })

    args.output.parent.mkdir(parents=True, exist_ok=True)

    with args.output.open(
        "w",
        encoding="utf-8-sig",
        newline="",
    ) as file:
        writer = csv.DictWriter(
            file,
            fieldnames=["relative_path", "label", "sha256"],
        )
        writer.writeheader()
        writer.writerows(rows)

    duplicate_groups = [
        paths
        for paths in hashes.values()
        if len(paths) > 1
    ]

    print(f"圖片檔案數：{len(paths)}")
    print(f"類別數：{len(counts)}")
    print(f"不同檔案內容數：{len(hashes)}")
    print(f"完全相同檔案的重複群組：{len(duplicate_groups)}")

    print("\n各類別圖片數：")
    for label, count in sorted(counts.items()):
        print(f"{label}: {count}")

    if duplicate_groups:
        print("\n前 5 組重複檔案：")
        for group in duplicate_groups[:5]:
            print(" | ".join(group))

    print(f"\n清單已輸出：{args.output.resolve()}")


if __name__ == "__main__":
    main()