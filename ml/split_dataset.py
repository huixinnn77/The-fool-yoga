import csv
import random
from collections import defaultdict
from pathlib import Path


BASE = Path(__file__).resolve().parent
SOURCE = BASE / "prepared" / "five_poses" / "manifest.csv"
OUTPUT = BASE / "prepared" / "five_poses" / "splits"
SEED = 42


def main():
    with SOURCE.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        fields = reader.fieldnames
        rows = list(reader)

    if not rows:
        raise SystemExit("五類清單沒有資料")

    if len(rows) != len({row["sha256"] for row in rows}):
        raise SystemExit("存在重複內容，請先完成資料清理")

    by_label = defaultdict(list)
    for row in rows:
        by_label[row["label"]].append(row)

    if len(by_label) != 5:
        raise SystemExit(f"預期五類，實際為 {len(by_label)} 類")

    splits = {"train": [], "validation": [], "test": []}
    rng = random.Random(SEED)

    for label in sorted(by_label):
        items = sorted(
            by_label[label],
            key=lambda row: row["relative_path"],
        )

        if len(items) < 10:
            raise SystemExit(f"{label} 圖片太少，請人工檢查")

        rng.shuffle(items)

        # 每類約 70% 訓練、15% 驗證、15% 測試。
        n_validation = max(1, round(len(items) * 0.15))
        n_test = max(1, round(len(items) * 0.15))

        test = items[:n_test]
        validation = items[n_test:n_test + n_validation]
        train = items[n_test + n_validation:]

        splits["train"].extend(train)
        splits["validation"].extend(validation)
        splits["test"].extend(test)

        print(
            f"{label}: "
            f"train={len(train)}, "
            f"validation={len(validation)}, "
            f"test={len(test)}"
        )

    hashes = {
        name: {row["sha256"] for row in items}
        for name, items in splits.items()
    }

    assert not hashes["train"] & hashes["validation"]
    assert not hashes["train"] & hashes["test"]
    assert not hashes["validation"] & hashes["test"]
    assert sum(map(len, splits.values())) == len(rows)

    OUTPUT.mkdir(parents=True, exist_ok=True)

    for name, items in splits.items():
        with (OUTPUT / f"{name}.csv").open(
            "w", encoding="utf-8-sig", newline=""
        ) as file:
            writer = csv.DictWriter(file, fieldnames=fields)
            writer.writeheader()
            writer.writerows(items)

    print("\nPASS：列數一致，三個集合沒有相同檔案內容")
    print(f"切分種子：{SEED}")
    print(f"輸出位置：{OUTPUT}")


if __name__ == "__main__":
    main()