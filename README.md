# 🚀 AI Life-OS

[![AI Life-OS CI Pipeline](https://github.com/sukonbu-54321/My-life-os/actions/workflows/ci.yml/badge.svg)](https://github.com/sukonbu-54321/My-life-os/actions/workflows/ci.yml)
![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-App_Router-000000?logo=next.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)

**「意志力に頼らず、目標達成への最短ルートを自動算出・提案する統合ライフマネジメント基盤」**

AI Life-OS は、日々の行動ログ（健康・睡眠・家計簿・自己投資PDCA・思考メモ・カレンダー）を単一の信頼源（Single Source of Truth）に集約し、目標期日からの逆算アルゴリズムとLLM（Gemini API / Ollama）を組み合わせて**「今日最も取り組むべき一歩（The One Thing）」**をリアルタイムに提案する Web アプリケーションです。

---

## 📌 目次

- [UIギャラリー & 主要機能デモ](#-uiギャラリー--主要機能デモ)
1. [システム概要 & アーキテクチャ構成図](#1-システム概要--アーキテクチャ構成図)
2. [こだわった非機能要件（Non-Functional Requirements）](#2-こだわった非機能要件non-functional-requirements)
3. [技術選定の理由（Why this tech?）](#3-技術選定の理由why-this-tech)
4. [ディレクトリ構成](#4-ディレクトリ構成)
5. [ローカル開発環境のセットアップ手順](#5-ローカル開発環境のセットアップ手順)
6. [テストの実行方法](#6-テストの実行方法)

---

## 📸 UIギャラリー & 主要機能デモ

### 1. コックピット型 HUD ダッシュボード
![コックピット型 HUD ダッシュボード](images/dashboard_main.png)

- 目標達成日（2028.04）までの逆算カウントダウン・進捗率の可視化
- 意志力を使わせない「今日いちばん重要なタスク（The One Thing）」の自動提示
- 自然言語・ショートカットによる一括入力コンソール（Magic Command）
- 全Spokeサービスの同期状態を一括確認する Single Source of Truth (SSOT) パネル

---

### 2. 習慣化 & スケジュールカレンダー
![習慣化 & スケジュールカレンダー](images/calendar_view.png)

- 長期目標（資格取得・学習継続等）と日々のルーティン（日課）を統合したタイムライン
- 進捗差分・完了タスク数のリアルタイム可視化
- 日 / 週 / 月 ビューのシームレスな切り替えとタスク追加機能

---

### 3. Think Tank - AI参謀チャット & 思考資料化
![Think Tank - AI参謀チャット & 思考資料化](images/think_tank.png)

- Gemini API / ローカル Ollama との非同期対話による思考の壁打ち
- 会話内容から要点を構造化し、Markdown形式でPostgreSQLへ即時保存

---

### 4. 家計簿 & 生存期間（FIREランウェイ）トラッカー
![家計簿 & 生存期間（FIREランウェイ）トラッカー](images/kakeibo_fire.png)

- 自由防衛資金残高と月次生活費予算のリアルタイム対比
- 固定費自動計上と、現在の支出ペースに基づく「生存可能月数（ランウェイ）」の動的算出

---

### 5. Study Quest - 自己投資XP & PDCAトラッカー
![Study Quest - 自己投資XP & PDCAトラッカー](images/study_quest.png)

- 25分集中ポモドーロタイマーと学習XPブースター
- Plan / Check / Action をスムーズに記録し習慣化を促す日次PDCAサイクル

---

### 6. Health Status - 睡眠・水分・体調ライフログ
![Health Status - 睡眠・水分・体調ライフログ](images/health_status.png)

- 睡眠時間・水分摂取量・運動履歴・食事クオリティの統合モニタリング
- 食事写真の軽量圧縮プレビューとAI健康診断提案

---

## 1. システム概要 & アーキテクチャ構成図

本システムは、フロントエンドからの通信を集約する **BFF（Backend For Frontend）Hub** と、ドメインごとに責務を分離した **5つの Spoke マイクロサービス** による **Hub & Spoke アーキテクチャ** を採用しています。また、本番運用においては `Mangum` アダプターを介して **AWS Lambda（サーバーレス）** 上へシームレスにデプロイ可能なハイブリッド設計となっています。

### ☁️ 本番クラウドアーキテクチャ（AWS Serverless & CloudFront 構成）

```mermaid
flowchart TB
    subgraph Client["💻 Client Layer"]
        Browser["Web Browser / PWA<br/>(Next.js + IndexedDB Offline Sync)"]
    end

    subgraph Edge["🌐 AWS Edge & CDN"]
        CF["Amazon CloudFront<br/>(HTTPS終端 / パスベースルーティング)"]
    end

    subgraph Compute["⚡ AWS Compute & Hosting"]
        FE_Host["Frontend Hosting<br/>(Next.js App)"]
        Lambda["AWS Lambda Function URLs<br/>(FastAPI + Mangum ASGI Adapter)"]
    end

    subgraph DataAndSecrets["🔒 Data & Security Layer (AWS)"]
        RDS[("Amazon RDS<br/>(PostgreSQL 15)")]
        SSM["AWS Systems Manager<br/>(Parameter Store / KMS暗号化)"]
    end

    subgraph ExternalAI["🧠 External AI Provider"]
        Gemini["Google Gemini API<br/>(gemini-3.5-flash-lite / 2.5-flash)"]
    end

    Browser -->|"HTTPS (TLS 1.3)"| CF
    CF -->|"/* (UI Assets)"| FE_Host
    CF -->|"/api/v1/* (API Requests + Bearer JWT)"| Lambda
    Lambda -->|"起動時シークレット注入<br/>(DB_URL / JWT_SECRET / API_KEY)"| SSM
    Lambda -->|"SQLModel / Connection Pool<br/>(SSL/TLS + pool_pre_ping)"| RDS
    Lambda -->|"HTTPS POST<br/>(x-goog-api-key Header)"| Gemini
```

### 🧩 ローカル開発 / コンテナオーケストレーション構成（Hub & Spoke）

```mermaid
flowchart LR
    subgraph Frontend["Frontend (Port 3000)"]
        NextJS["Next.js Client<br/>(Offline-First IndexedDB)"]
    end

    subgraph Hub["BFF Hub (Port 8000)"]
        BFF["FastAPI Hub Backend<br/>(JWT Auth / asyncio.gather 集約)"]
    end

    subgraph Spokes["Domain Spoke Microservices"]
        S_Cal["📅 spoke-calendar (:8002)<br/>予定・ルーティン継続管理"]
        S_Think["🧠 spoke-think (:8003)<br/>思考ログ・AI参謀チャット"]
        S_Study["📝 spoke-study (:8004)<br/>自己投資XP・PDCA・ポモドーロ"]
        S_Kakeibo["💸 spoke-kakeibo (:8005)<br/>予算・固定費自動計上・防衛資金"]
        S_Health["🥗 spoke-health (:8006)<br/>睡眠・食事・脳バフ判定"]
    end

    subgraph Infra["Data & Local AI"]
        PG[("🐘 PostgreSQL 15<br/>(127.0.0.1:5432)")]
        Ollama["🦙 Local Ollama<br/>(Llama 3)"]
    end

    NextJS -->|"Bearer JWT"| BFF
    BFF -->|"並列非同期取得 + Exponential Backoff"| S_Cal & S_Think & S_Study & S_Kakeibo & S_Health
    BFF & S_Cal & S_Think & S_Study & S_Kakeibo & S_Health --> PG
    BFF & S_Think -.->|"開発時優先ルーティング"| Ollama
```

---

## 2. こだわった非機能要件（Non-Functional Requirements）

個人開発にとどまらず、**「パブリック公開および実運用に耐えうるプロダクション品質」** を満たすため、以下の非機能要件を徹底して設計・実装しています。

### 🛡️ ① セキュリティ（Security）

1. **厳格な JWT 認可制御とゼロトラスト DI（Dependency Injection）**
   * パスワード保存には外部ライブラリ依存ゼロの標準 `hashlib.pbkdf2_hmac`（**SHA-256 / 100,000回イテレーション + 16バイト暗号論的擬似乱数ソルト**）を採用し、署名検証にはタイミング攻撃を防ぐ `hmac.compare_digest` を使用しています（[`backend/utils/auth_helper.py`](./backend/utils/auth_helper.py)）。
   * 各エンドポイントの認証 DI（[`backend/dependencies.py`](./backend/dependencies.py)）では、トークン未指定・改ざん・有効期限切れの際に一切の暗黙的フォールバックを行わず、即座に `401 Unauthorized` を返却します。
   * 開発用のゲストログイン（`POST /api/v1/auth/guest`）は、本番環境（`ENVIRONMENT=production`）では `403 Forbidden` で遮断されるセーフガードを実装しています。

2. **シークレット管理の完全分離（12-Factor App 準拠）**
   * ソースコードおよび `docker-compose.yml` からハードコードされたシークレットや固有ドメインを完全に排除しています。
   * `JWT_SECRET_KEY` が環境変数に設定されていない場合、本番環境ではアプリケーション起動時に `RuntimeError` を送出して **Fail-Fast（即時停止）** し、設定漏れによる脆弱な状態での稼働を防止します。
   * 本番環境では **AWS Systems Manager (SSM) Parameter Store (`SecureString` / KMS 暗号化)** でシークレットを一元管理し、デプロイ環境へ安全に注入する設計としています。

3. **外部 API 通信の保護（ヘッダー認証 & TLS 証明書検証の強制）**
   * Google Gemini API 呼び出し時は、エラーログやアクセスログへの API キー漏洩を招く URL クエリパラメータ方式（`?key=...`）を廃止し、**`x-goog-api-key` リクエストヘッダー** で安全に注入しています（[`backend/services/ai_service.py`](./backend/services/ai_service.py)）。
   * 外部通信クライアント（`httpx.AsyncClient`）では `verify=True`（SSL/TLS 証明書検証の強制）および明示的なタイムアウト（`timeout=15.0`）を設定し、中間者攻撃（MITM）と通信ハングアップの両方を防いでいます。

4. **CORS 動的制御とネットワーク境界の最小権限化**
   * CORS の許可オリジンは環境変数 `ALLOWED_ORIGINS` から動的に読み込む設計とし、不特定オリジンからの不正なクロスオリジンリクエストを遮断しています。
   * Docker Compose の PostgreSQL ポートは `"127.0.0.1:5432:5432"`（ローカルループバックのみ）にバインドし、ホスト外部ネットワークからの直接接続を遮断しています。

---

### 🔄 ② 可用性・耐障害性（Availability & Resilience）

1. **Exponential Backoff（指数バックオフ）による自己回復設計**
   * DB 起動待ちやネットワーク瞬断に備え、DB 初期化処理（[`backend/database.py`](./backend/database.py)）およびマイクロサービス間 HTTP 通信（[`backend/routers/summary.py`](./backend/routers/summary.py) の `get_with_retry`）に指数バックオフリトライを実装しています。
   * DB コネクションプールには `pool_pre_ping=True` および `pool_recycle=1800` を設定し、RDS やコンテナ環境におけるアイドル切断後の Stale Connection エラーを自動回避しています。

2. **`asyncio.gather` による非同期並列集約と Graceful Degradation（段階的縮退運転）**
   * ダッシュボードサマリー API（`GET /api/v1/summary`）では、5つの Spoke サービスに対する計10個の取得タスクを単一の `httpx.AsyncClient` セッション上で **`asyncio.gather` により並列非同期実行** し、レイテンシを最小化しています。
   * 万が一特定の Spoke サービスがダウンしていてもシステム全体をクラッシュさせず、ローカル DB 集計やデフォルト値へ自動的にフォールバックします。

3. **ハイブリッド AI ルーティングと多段フォールバック**
   * 環境変数（`ENVIRONMENT` / `AI_PROVIDER`）に応じ、クラウドの **Gemini API**（複数モデルの自動ローテーション対応）とローカルの **Ollama (Llama 3)** を動的にルーティングします。
   * レートリミット（HTTP 429）やオフライン環境で両方の AI プロバイダが応答しない場合でも、ユーザーの入力文脈を解析するヒューリスティック応答エンジンへシームレスにフォールバックし、UX を損なわない設計を実現しています。

4. **Offline-First フロントエンド同期（IndexedDB）**
   * ネットワーク切断時でもフロントエンドの `IndexedDB` に未送信ログをキューイングし、回線復帰時にバックグラウンドで自動再送する [`SyncController`](./frontend/components/SyncController.tsx) を実装しています。

---

### 🧱 ③ 保守性・データ完全性（Maintainability & Integrity）

1. **グローバル例外ハンドラーによる内部構造の隠蔽**
   * [`backend/main.py`](./backend/main.py) に `@app.exception_handler(Exception)` を実装し、また全ルーターの `HTTPException` から生の例外文字列（`str(e)`）を排除しました。
   * 予期せぬ DB エラー発生時にもテーブル構造や SQL 文がクライアントへ一切露出せず、サーバーログにのみ詳細を記録してクライアントには安全な構造化 JSON を返却します。

2. **トランザクションのアトミック性保証**
   * FastAPI の Dependency Injection（`get_session`）でセッションライフサイクルを一元管理し、処理途中の例外発生時には自動的に `session.rollback()` を実行します。
   * たとえば「朝の活動記録から自己投資 XP とライフステータスを連動更新する処理」（[`backend/routers/health.py`](./backend/routers/health.py)）では、`session.flush()` を活用して単一トランザクション内でアトミックにコミットすることで、データの不整合を完全に防いでいます。

3. **ドメイン駆動の疎結合構成とヘルスチェック（`/healthz`）**
   * 機能ごとに独立したルーターおよび Spoke サービスへ分割し、API バージョニング（`/api/v1`）と死活監視用エンドポイント（`GET /healthz`）を備えることで、将来の機能拡張やコンテナオーケストレーション（ECS / Kubernetes）への移行を見据えた設計としています。

---

## 3. 技術選定の理由（Why this tech?）

| レイヤー | 選定技術 | 選定理由とアーキテクチャ上のメリット |
| :--- | :--- | :--- |
| **Backend** | **Python 3.11+ / FastAPI / SQLModel** | ・`async/await` による非同期 I/O がネイティブサポートされており、複数 Spoke への並列 HTTP リクエストや外部 LLM API 通信時のスループットが極めて高い。<br/>・Pydantic v2 による厳格な入力バリデーション（`@model_validator`）により、不正データを API 境界で確実に排除できる。<br/>・Python エコシステムにより AI / LLM 連携やデータ分析ロジックの実装コストが低い。 |
| **Frontend** | **Next.js (App Router) / TypeScript / Tailwind CSS** | ・バックエンドの Pydantic スキーマと TypeScript の `interface` で型契約（Contract）を揃えることで、フロント〜バックエンド間の型安全性を担保。<br/>・IndexedDB を活用した Offline-First 設計により、モバイル環境や通信不安定時でもストレスなく記録を継続可能。 |
| **Database** | **PostgreSQL 15 / SQLite (Fallback)** | ・本番・Docker 環境では堅牢なトランザクション分離と集計性能を持つ **PostgreSQL** を使用。<br/>・環境変数 `DATABASE_URL` の有無だけでローカル単体テスト時は軽量な **SQLite** へ透過的に切り替わる抽象化を行い、開発体験（DX）と CI 実行速度を最大化。 |
| **Infra / Cloud** | **AWS Lambda (Mangum) + CloudFront + SSM** | ・ASGI アダプター **`Mangum`** を採用することで、ローカルでは標準的な Docker / Uvicorn サーバーとして開発し、本番ではコード変更ゼロで **AWS Lambda Function URLs** 上にサーバーレスデプロイ可能。<br/>・前段に **CloudFront** を配置してフロントエンドとバックエンド API を単一ドメインのパスルーティングで統合。常時起動の ALB（Application Load Balancer）や NAT Gateway の固定費を削ぎ落とし、**「個人開発におけるほぼゼロコスト運用（無料枠・従量課金最適化）」と「エンタープライズ水準のセキュリティ（HTTPS 終端・SSM シークレット管理）」を両立**。 |

---

## 4. ディレクトリ構成

```text
My-life-os/
├── .env.example                 # ルート / Docker Compose 用環境変数テンプレート
├── .gitignore                   # 機密情報・ビルド成果物の厳格な除外ルール
├── docker-compose.yml           # Hub + 5 Spokes + PostgreSQL + Frontend 一括起動構成
├── requirements.txt             # Python 共通依存パッケージ
├── backend/                     # 🚀 BFF Hub Backend (FastAPI)
│   ├── .env.example             # バックエンド用環境変数テンプレート
│   ├── Dockerfile               # バックエンド用コンテナ定義
│   ├── main.py                  # アプリ起動・CORS・グローバル例外ハンドラー・Mangum/healthz
│   ├── database.py              # DB エンジン動的切替・コネクションプール・自動リトライ
│   ├── dependencies.py          # 厳格な JWT 検証 DI ミドルウェア
│   ├── models.py                # SQLModel テーブル定義 & Pydantic バリデーション
│   ├── routers/                 # ドメイン別 API ルーター (/api/v1/*)
│   ├── services/                # AI ルーティング (Gemini/Ollama) & ビジネスロジック
│   ├── utils/                   # PBKDF2 ハッシュ化 & JWT 署名/検証ヘルパー (auth_helper.py)
│   └── tests/                   # Pytest 単体・統合テストスイート
├── frontend/                    # ⚡ Next.js App Router Client
│   ├── .env.example             # フロントエンド用環境変数テンプレート
│   ├── Dockerfile               # マルチステージビルド Dockerfile (Node 20 Alpine)
│   ├── app/                     # 画面ルーティング (Dashboard, Calendar, Health, Kakeibo, etc.)
│   ├── components/              # UI コンポーネント (CoreHUD, AuthModal, SyncController, etc.)
│   ├── services/                # API クライアント & IndexedDB オフライン同期サービス
│   └── tests/                   # Vitest フロントエンドテスト
└── spoke-{calendar,health,kakeibo,study,think}/  # 🧩 各ドメイン独立マイクロサービス
```

---

## 5. ローカル開発環境のセットアップ手順

本リポジトリは `.env.example` を用いて、誰でもシークレットを含まないクリーンな状態から数分でローカル環境を再現できるよう設計されています。

### 方法 A: Docker Compose で一括起動する場合（推奨）

#### 1. リポジトリのクローンと環境変数ファイルの作成
```powershell
git clone https://github.com/sukonbu-54321/My-life-os.git
cd My-life-os

# テンプレートから .env を作成
Copy-Item .env.example .env
```

#### 2. シークレットキーの生成と `.env` の設定
以下のワンライナーで安全な乱数キーを生成し、`.env` の `POSTGRES_PASSWORD` と `JWT_SECRET_KEY` に設定します。
```powershell
# 32バイトの暗号論的乱数キーを生成
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

`.env` の編集例：
```dotenv
ENVIRONMENT=development
POSTGRES_USER=postgres
POSTGRES_PASSWORD=生成した安全なパスワード
POSTGRES_DB=my_life_os
JWT_SECRET_KEY=生成した32文字以上のランダムキー
GEMINI_API_KEY=your_gemini_api_key_here  # 任意（未設定時はローカルOllamaまたはヒューリスティック応答へ自動フォールバック）
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

#### 3. コンテナのビルドと起動
```powershell
docker compose up --build -d
```
* **Frontend UI**: `http://localhost:3000`
* **BFF Hub API (Swagger UI)**: `http://localhost:8000/docs`
* **Health Check**: `http://localhost:8000/healthz`

---

### 方法 B: ローカル環境（Python venv + Node.js）で個別起動する場合

#### 1. バックエンド（Hub）の起動
```powershell
cd backend
Copy-Item .env.example .env
# ※ 必要に応じて backend/.env 内の JWT_SECRET_KEY や DATABASE_URL を編集（未設定時は SQLite に自動フォールバック）

python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r ..\requirements.txt

uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

#### 2. フロントエンドの起動
```powershell
cd frontend
Copy-Item .env.example .env.local

npm install
npm run dev
```

---

## 6. テストの実行方法

バックエンドのビジネスロジック・バリデーション・API 統合テスト（`pytest`）およびフロントエンドのバリデーションテスト（`vitest`）を整備しています。

```powershell
# バックエンド単体・統合テスト（SQLite テストDBを用いたクリーンルームテスト）
cd backend
python -m pytest -v

# カレンダースポークのAPIテスト
cd ../spoke-calendar
python -m pytest -v

# フロントエンド単体テスト
cd ../frontend
npm test
```
