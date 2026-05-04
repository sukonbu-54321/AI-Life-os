🚀 AI Life-OS 仕様書（決定版）
1. プロジェクト概要
目的: 意志力に頼らず、サイドFIRE（2028年）に向けた最速の行動を自動提案する「統合ダッシュボード」。

戦略: 分散した入力を一元化し、単一の信頼源（Single Source of Truth）を構築。既存アプリはリンクで繋ぐ（MVP）。

2. アーキテクチャ
フロントエンド: Next.js / TypeScript / Tailwind CSS

バックエンド: Python (FastAPI)

思想: データの完全性を担保するWebAPI特化型構成。

3. UIレイアウト（3段構成）
視線を「意識 → 現在地 → 行動」へ誘導する。

上段 (Vision): 短・中・長期目標の表示。

中段 (Health & Action): 健康状態入力（😊😐😨）＋AIの行動提案。

下段 (App Launcher): 既存アプリ（ルーティン、家計簿等）へのアイコンリンク。

4. APIエンドポイント（最小契約）
GET /api/v1/status : 目標と今日のAI提案を取得。将来のデータハブ。

POST /api/v1/health : 健康状態の記録。AI提案精度の向上に直結。

5. データ構造とバリデーション（鉄の掟）
不正データはAPI到達時に弾く。

🔴 Health（健康状態）
TypeScript
type Health = { id: string, condition: 'excellent' | 'good' | 'bad' | 'other', note?: string, recordedAt: Date };
制約: アイコン3種＋自由記述（note）のうち、必ず1つのみ入力。それ以外は保存せずエラー。

🔵 Vision（目標設定）
TypeScript
type Vision = { id: string, content: string, term: 'short' | 'medium' | 'long', desireLevel: number, createdAt: Date };
制約: content, term, desireLevel 全項目入力必須。

制約: desireLevel は 5未満（1〜4）のみ。5以上は即時リジェクト。

6. ディレクトリ構成（定位置ルール）
【Backend (FastAPI)】

main.py : 起動スイッチ

/routers : URL受付 (health.py, vision.py)

/schemas : 型定義とバリデーション関所 (health.py, vision.py)

/services : 知能・計算ロジック (health_service.py)

【Frontend (Next.js)】

/app : 画面 (page.tsx)

/components : UI部品

/services : API通信 (health_post.ts, vision_post.ts, recommendation_get.ts)
