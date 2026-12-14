import csv
import json
from collections import Counter
from pathlib import Path


# 相對於本程式的位置，不受終端機所在目錄影響。
ML_DIR = Path(__file__).resolve().parent
SOURCE = ML_DIR / "prepared" / "clean_manifest.csv"
OUTPUT = ML_DIR / "prepared" / "five_poses"

# 順序決定 class_id。
# 日後模型訓練、推論與網站顯示都使用這份對照。
CLASSES = [
    {"label": "Adho Mukha Svanasana", "display_name": "下犬式"},
    {"label": "Phalakasana", "display_name": "棒式"},
    {"label": "Virabhadrasana Two", "display_name": "戰士二式"},
    {"label": "Vrksasana", "display_name": "樹式"},
    {"label": "Utkatasana", "display_name": "椅子式"},
]


def main():
    with SOURCE.open(encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file))

    label_to_id = {
        item["label"]: class_id
        for class_id, item in enumerate(CLASSES)
    }

    selected = [
        {
            "relative_path": row["relative_path"],
            "label": row["label"],
            "sha256": row["sha256"],
            "class_id": label_to_id[row["label"]],
        }
        for row in rows
        if row["label"] in label_to_id
    ]

    counts = Counter(row["label"] for row in selected)

    missing = set(label_to_id) - set(counts)
    if missing:
        raise SystemExit(f"缺少指定類別：{sorted(missing)}")

    if len(selected) != len({row["sha256"] for row in selected}):
        raise SystemExit("仍存在完全重複圖片，請確認輸入是 clean_manifest.csv")

    selected.sort(
        key=lambda row: (row["class_id"], row["relative_path"])
    )

    OUTPUT.mkdir(parents=True, exist_ok=True)

    with (OUTPUT / "manifest.csv").open(
        "w", encoding="utf-8-sig", newline=""
    ) as file:
        writer = csv.DictWriter(
            file,
            fieldnames=["relative_path", "label", "sha256", "class_id"],
        )
        writer.writeheader()
        writer.writerows(selected)

    class_map = [
        {"class_id": class_id, **item}
        for class_id, item in enumerate(CLASSES)
    ]

    (OUTPUT / "classes.json").write_text(
        json.dumps(class_map, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    for item in CLASSES:
        print(f"{item['display_name']}：{counts[item['label']]} 張")

    print(f"\n合計：{len(selected)} 張")
    print("PASS：五類皆存在，且無完全重複圖片")
    print(f"輸出位置：{OUTPUT}")


if __name__ == "__main__":
    main()