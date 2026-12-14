// 你可以在這裡調整。時間單位為毫秒；分數 0.90 表示 90%。
// 這些是測試設定，尚未以真實鏡頭資料校準。
export const practiceSettings = {
  recognitionScore: 0.90, // 確認與播報的最低分類分數（必須超過）
  stableSamples: 3, // 同一姿勢連續達標次數
  poseCooldownMs: 2500, // 不同姿勢兩次播報的最短間隔
  guidanceDelayMs: 3000, // 問題持續多久才提醒
  guidanceCooldownMs: 8000, // 提醒間隔；避免一直說話
  visibility: 0.5, // 關節可見度；降低可能接受錯誤骨架
  sampleIntervalMs: 1500, // 分類取樣間隔；速度仍受後端限制
};
