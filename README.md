# The Fool Yoga｜瑜人

一個以平板操作為主的居家瑜珈練習網站。選擇今天有空的時間，預覽伸展課表，跟著中文或英文語音練習，結束後用月曆回顧心情與練習紀錄。

## 功能

- **彈性課表**　提供 10、15、20、30 分鐘課程，依序進行調息、放鬆、伸展及大調息。伸展每 30 秒切換一次，可在開始前重新排課。
- **聲音與畫面**　可試聽背景音樂、切換引導語言與呼吸提示，搭配呼吸動畫。
- **練習手記**　會員可儲存心情小記並查看月曆戳章。訪客練習和課前試做不會打卡。
- **選用鏡頭**　支援下犬式、棒式、戰士二式、樹式和椅子式。模型只能辨識動作類別，可能誤判，無法判定姿勢是否正確。

## 本機啟動

安裝 Docker Desktop 並啟用 Linux 容器，或使用 Docker Engine 搭配 Compose v2 以上。首次建置需要連網下載映像與套件。以下指令在含有 `compose.yaml` 的專案根目錄執行。

1. 首次使用時，在 PowerShell 建立本機設定。已有 `.env` 時請保留原檔。

   ```powershell
   if (!(Test-Path .env)) { Copy-Item .env.example .env }
   notepad .env
   ```

2. 在 `.env` 的 `POSTGRES_PASSWORD=` 後填入自行產生的長隨機密碼，存檔後啟動服務。請勿提交 `.env`。若已有資料庫，變更環境檔不會同步變更原有資料庫密碼。

   ```powershell
   docker compose config --quiet
   docker compose up -d --build
   docker compose ps
   ```

3. 開啟 [網站首頁](http://localhost:5173)。第一次可選「開始練習」→「試做動作」→「樹式」，不用等待完整課程。要測試打卡，請自行註冊會員並完成練習。

| 服務 | 負責內容 | 檢查方式 |
| --- | --- | --- |
| web | React、Vite 與 Nginx 同源代理 | [首頁](http://localhost:5173) |
| api | FastAPI、SQLAlchemy 與 Alembic 資料表遷移 | [API 文件](http://localhost:8000/docs) |
| db | PostgreSQL 17，以 Docker volume 保存紀錄 | [資料庫連線](http://localhost:5173/api/health) |
| classifier | TensorFlow / Keras 影像分類 | [模型狀態](http://localhost:5173/api/classifier/health) |

若服務剛啟動時回應 502，先查看 `docker compose logs --tail 60 api classifier web`。用 `docker compose stop` 停止、`docker compose start` 重新啟動。刪除資料庫 volume 會失去練習紀錄。

## 鏡頭與資料處理

鏡頭預設關閉。啟用後，僅在試做或正式伸展遇到支援的動作時請求相機權限。瀏覽器使用 MediaPipe 偵測人體，符合取樣條件時將影像傳送到網站的分類服務。若連線至遠端網站，影像會離開使用者裝置。請使用 localhost 或 HTTPS，並避免旁人入鏡。

本設定用途為本機開發與展示，網頁服務會發布至主機的 5173 連接埠。對外開放前請確認存取限制、HTTPS、備份及隱私告知。

## 專案結構與資料來源

- [frontend/src](frontend/src) 包含頁面、課表生成、語音與鏡頭判讀。
- [backend/app](backend/app) 包含會員與紀錄 API，登入及練習資料由 [accounts.py](backend/app/accounts.py) 處理。
- [inference](inference/README.md) 說明推論服務和測試條件。
- [ml](ml) 包含資料整理腳本與執行所需的五類模型。原始圖片和本機生成的資料清單不隨專案發布，啟動網站無需另行訓練。
- 訓練資料來源為 [Yoga Posture Dataset](https://www.kaggle.com/datasets/tr1gg3rtrash/yoga-posture-dataset)，另見[資料來源與參考筆記本](ml/dataset_source.json)。
