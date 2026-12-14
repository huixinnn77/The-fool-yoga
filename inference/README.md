# 瑜珈動作分類服務

從專案根目錄依照[啟動說明](../README.md)執行 Docker Compose。服務將 [five_pose_v1](../ml/five_pose_v1) 唯讀掛載到 `/models`，載入 `yuren_five_pose.keras`、`classes.json` 與 `model_config.json`。

- `GET /api/classifier/health` 回傳載入狀態、版本與支援類別。
- `POST /api/classifier/predict` 接收 JPEG 或 PNG 原始影像內容。服務將 RGB 影像等比例縮放補邊至 224 × 224，回傳五類分數排名。分數不代表動作標準度。

透過前端使用 [同源健康檢查](http://localhost:5173/api/classifier/health)，或從本機直接連線至 18001 連接埠。容器內部連接埠為 8001。

## 選用的本機資料集驗證

`check_service.py` 用於獨立啟動在本機 8001 的推論服務，另需自行準備 `ml/yoga-posture-dataset/` 與 `ml/prepared/five_poses/splits/test.csv`。一般網站啟動與健康檢查不需要這些檔案。
