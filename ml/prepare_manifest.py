import argparse
import csv
from collections import Counter, defaultdict
from pathlib import Path


FIELDS = ["relative_path", "label", "sha256"]


def write_csv(path, rows, fields):
    with path.open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest", type=Path)
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("ml/prepared"),
    )
    args = parser.parse_args()

    with args.manifest.open(
        encoding="utf-8-sig",
        newline="",
    ) as file:
        reader = csv.DictReader(file)

        if not set(FIELDS).issubset(reader.fieldnames or []):
            raise SystemExit("清單缺少必要欄位")

        rows = [
            {field: row[field] for field in FIELDS}
            for row in reader
        ]

    if not rows:
        raise SystemExit("清單沒有資料")

    if any(not row[field] for row in rows for field in FIELDS):
        raise SystemExit("清單存在空白路徑、標籤或雜湊值")

    paths = [row["relative_path"] for row in rows]

    if len(paths) != len(set(paths)):
        raise SystemExit("清單存在重複路徑，請先重新執行盤點")

    groups = defaultdict(list)

    for row in rows:
        groups[row["sha256"]].append(row)

    clean = []
    conflicts = []
    duplicates = []
    conflict_group_count = 0

    for sha256 in sorted(groups):
        group = sorted(
            groups[sha256],
            key=lambda row: row["relative_path"],
        )

        labels = {row["label"] for row in group}

        if len(labels) > 1:
            # 不猜測哪個標籤正確，整組排除等待人工確認。
            conflict_group_count += 1

            for row in group:
                conflicts.append({
                    **row,
                    "conflicting_labels": " | ".join(sorted(labels)),
                })

            continue

        # 同內容、同標籤：以排序第一筆作為可重現的保留規則。
        kept = group[0]
        clean.append(kept)

        for row in group[1:]:
            duplicates.append({
                **row,
                "kept_relative_path": kept["relative_path"],
            })

    # 每個輸入列必須恰好被分配到其中一種結果。
    assert len(rows) == len(clean) + len(conflicts) + len(duplicates)

    # 可用清單不得包含內容完全相同的圖片。
    assert len(clean) == len({row["sha256"] for row in clean})

    # 衝突圖片不能混入可用清單。
    assert not (
        {row["sha256"] for row in clean}
        & {row["sha256"] for row in conflicts}
    )

    args.output_dir.mkdir(parents=True, exist_ok=True)

    write_csv(
        args.output_dir / "clean_manifest.csv",
        clean,
        FIELDS,
    )
    write_csv(
        args.output_dir / "label_conflicts.csv",
        conflicts,
        FIELDS + ["conflicting_labels"],
    )
    write_csv(
        args.output_dir / "duplicate_manifest.csv",
        duplicates,
        FIELDS + ["kept_relative_path"],
    )

    counts = Counter(row["label"] for row in clean)

    print(f"原始列數：{len(rows)}")
    print(f"保留圖片數：{len(clean)}")
    print(f"同標籤重複排除：{len(duplicates)}")
    print(f"跨標籤衝突群組：{conflict_group_count}")
    print(f"跨標籤衝突檔案數：{len(conflicts)}")

    print("\n清理後各類別數量：")
    for label, count in sorted(counts.items()):
        print(f"{label}: {count}")

    print("\nPASS：列數守恆、無完全重複、衝突資料已隔離")
    print(f"輸出位置：{args.output_dir.resolve()}")


if __name__ == "__main__":
    main()