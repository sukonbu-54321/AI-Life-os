# 🚀 AI Life-OS
[![AI Life-OS CI Pipeline](https://github.com/sukonbu-54321/AI-Life-os/actions/workflows/ci.yml/badge.svg)](https://github.com/sukonbu-54321/AI-Life-os/actions/workflows/ci.yml)
![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-App_Router-000000?logo=next.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)

> **「意志力に頼らず、目標達成への最短ルートを自動計算・提案する統合ライフマネジメント基盤」**

AI Life-OS は、日々の行動ログ（健康・睡眠・家計簿・投資・PDCA・思考メモ・カレンダー）を **Single Source of Truth（信頼できる唯一の情報源）** に集約し、目標期日からの逆算アルゴリズムと LLM（Gemini API / Ollama）を組み合わせて、**「今日踏むべき最重要の一歩（The One Thing）」** を提案する Web アプリケーションです。

## 📌 目次

1. [UIギャラリー & 主要機能デモ](#-uiギャラリー--主要機能デモ)
2. [システム概要＆アーキテクチャ構成図](#1-システム概要アーキテクチャ構成図)
3. [こだわった非機能要件](#2-こだわった非機能要件non-functional-requirements)
4. [技術選定の理由](#3-技術選定の理由なぜこの技術なのか)
5. [ディレクトリ構成](#4-ディレクトリ構成)
6. [ローカル開発環境のセットアップ手順](#5-ローカル開発環境のセットアップ手順)
7. [テストの実行方法](#6-テストの実行方法)

---

## 📸 UIギャラリー & 主要機能デモ

### 1. コックピット型 HUD ダッシュボード

![コックピット型 HUD ダッシュボード](images/dashboard_main.png)

- 全スポーク（`00`〜`05`）を最上部に統合した共通トップナビゲーション（`SpokeNav`：PC は横一列 1 クリック移動、スマホはハンバーガーメニュー展開）
- 視認性と没入感を両立した 2 種類の HUD テーマ切替（`UNIVERSAL`：ミッドナイト・スレート × シアン / `LAFERRARI`：カーボン・ガンメタル × クリムゾン）
- 仮データを排した `0.00%` スタートの進捗バーと、目標達成日までの逆算カウントダウン
- 意志力を使わずに済む「今日一番重要なタスク（The One Thing）」の自動提案（ログインユーザー名を動的反映）
- 自然言語・ショートカットによる一括入力コンソール（Magic Command）と、全 Spoke 同期状態を確認できる SSOT パネル

### 2. 習慣化＆スケジュールカレンダー

![習慣化 & スケジュールカレンダー](images/calendar_view.png)

- 長期目標（資格取得・学習継続など）と日々のルーティン（日課）を統合したタイムライン
- 進捗の差分と完了タスク数の途中経過の表示
- 日 / 週 / 月ビューの切り替えと、タスクの追加機能

### 3. シンクタンク - AI参謀チャット & 思考の資料化

![Think Tank - AI参謀チャット & 思考資料化](images/think_tank.png)

- Gemini API / ローカル Ollama との非同期対話による思考の壁打ち
- 会話内容から要点を構造化し、Markdown 形式で PostgreSQL へ即時保存

### 4. 家計簿と生存期間（FIRE ランウェイ）トラッカー

![家計簿 & 生存期間（FIREランウェイ）トラッカー](images/kakeibo_fire.png)

- 生活防衛資金の残高と、月次生活費予算の対比
- 固定費の自動入力と、現在の支出ペースに基づく「生存可能月数（ランウェイ）」の動的計算

### 5. スタディクエスト - 自己投資 XP & PDCA トラッカー

![Study Quest - 自己投資XP & PDCAトラッカー](images/study_quest.png)

- 25分集中のポモドーロバトルと、学習 XP ブースター
- Plan / Check / Action をスムーズに記録し、習慣化につなげる日次 PDCA サイクル

### 6. 健康状態 - 睡眠・水分・体調ライフログ

![Health Status - 睡眠・水分・体調ライフログ](images/health_status.png)

- 睡眠時間・水分摂取量・運動履歴・食事の質を統合してモニタリング
- 食事写真を軽量圧縮してプレビュー・診断し、AI が健康面の提案を行う（現行の本番環境では写真の永続保存に未対応。画像の保存・配信方式は改善予定）

---

## 1. システム概要＆アーキテクチャ構成図

本システムは、フロントエンドからの通信を一手に受ける **BFF（Backend For Frontend）Hub** と、ドメインごとに責務を分離した **5つの Spoke マイクロサービス** による **Hub & Spoke アーキテクチャ** を、**ローカル / Docker Compose 構成**で採用しています。本番環境は BFF Hub 単体で動作し、Spoke は使用しません（一部の Spoke は調整中です）。

### ☁️ 本番クラウドアーキテクチャ（AWS サーバーレス & CloudFront 構成）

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
        Lambda["AWS Lambda Function URLs<br/>(FastAPI + Mangum ASGI Adapter)<br/>BFF Hub (暗号化環境変数で設定注入)"]
    end

    subgraph ExternalData["🗄️ External Data"]
        %% ↓ 実際に使っているDBサービス名（Neon / Supabase など）を括弧内に追記してください
        DB[("Serverless PostgreSQL<br/>(Neon)")]
    end

    subgraph ExternalAI["🧠 External AI Provider"]
        Gemini["Google Gemini API<br/>(gemini-3.5-flash-lite / 2.5-flash)"]
    end

    Browser -->|"HTTPS (TLS 1.3)"| CF
    CF -->|"/* (UI)"| FE_Host
    CF -->|"/api/v1/*"| Lambda
    Lambda -->|"SSL/TLS + pool_pre_ping"| DB
    Lambda -->|"HTTPS (x-goog-api-key)"| Gemini

```

> **本番とローカルの違い**: 本番環境では BFF Hub を AWS Lambda で稼働させています。5 つの Spoke を含む Hub & Spoke 構成は、下記のローカル / Docker Compose 構成で動作します。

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

### 🏗️ AWS 構成の変遷（検証済みの構成 → コスト最適化）

個人開発として継続できるよう、固定費を抑えた構成を現行の本番としています。その前段として、VPC・ALB・ECS・RDS を使った構成を実際に構築して疎通検証し、コストを理由に撤去しました。

| フェーズ | 構成 | 状態 |
| --- | --- | --- |
| **現行（日常運用）** | S3 + CloudFront → AWS Lambda（Function URLs）→ 外部サーバーレス PostgreSQL | 稼働中 |
| **検証済みの構成（過去）** | 大阪リージョンの 2AZ VPC（パブリック 2 / プライベート 4）、ALB + ECS（Fargate）、プライベート配置の RDS for PostgreSQL、SSM セッションマネージャー経由の踏み台 EC2 | 構築・疎通検証後、固定費を抑えるため撤去 |

**検証した内容**

* **ネットワーク**: 2 つの AZ に、パブリック 2・プライベート（App）2・プライベート（DB）2 のサブネットを配置。S3 ゲートウェイエンドポイント、インターネットゲートウェイ、ルートテーブルを構成。プライベートサブネットの Fargate が ECR・CloudWatch Logs へ接続するための外向き通信には、NAT ゲートウェイ（1 AZ）を使用。
* **セキュリティ**: ALB → App → DB の順に通信元を限定する 3 段階のセキュリティグループ（HTTP 80 → 8000 → 5432）。踏み台 EC2 は SSH（22 番）を閉じ、SSM セッションマネージャーのポートフォワーディングでプライベートな RDS に接続。
* **データベース**: プライベートサブネットに RDS for PostgreSQL（db.t4g.micro、シングル AZ 構成）を作成し、SSM トンネル経由で Alembic により初期マイグレーションを実行。DB サブネットグループは 2 つの AZ にまたがる設定とし、検証フェーズのコストを抑えるためスタンバイ（Multi-AZ 配置）は使用しませんでした（※現行の本番・ローカル構成では `SQLModel.metadata.create_all` と `backend/database.py` 内の独自マイグレーション処理でスキーマを管理しています）。
* **コンテナ**: FastAPI の Docker イメージを ECR へ push。ECS（Fargate）のタスクをプライベートサブネットで起動し、ALB 経由でヘルスチェックの応答を確認。起動エラーは CloudWatch Logs から原因を特定して修正。

**撤去とサーバーレスへの移行**

* ECS の希望タスク数を 0 にし、ALB と NAT ゲートウェイを削除。RDS はスナップショットを取得してからインスタンスを削除。
* CloudFront の `/api/*` の転送先を ALB から Lambda Function URLs に切り替え、バックエンドを Lambda へ移行。データベースはNeon PostgreSQL に接続。

### 🔧 トラブルシューティング記録: ECS タスクが Exit Code 3 で停止を繰り返した

ECS（Fargate）での検証中に発生した障害と、原因を特定して復旧するまでの記録です。

* **現象**: タスクを起動しても `RUNNING` にならず、数秒〜数十秒で `STOPPED` になり、Exit Code 3 で停止と再起動を繰り返した。
* **調査の順序**:
1. ECS コンソールで停止済みタスクの停止理由を確認し、Exit Code 3 であることを特定。
2. CloudWatch Logs のログストリームで、プロセス終了直前のスタックトレースを確認。起動時の DB 接続処理で例外が発生し、FastAPI（Uvicorn）の起動が失敗していることを特定。
3. タスク定義の環境変数 `DATABASE_URL` と、ECS サービスが参照しているタスク定義のリビジョンを確認。


* **原因（2 点）**:
1. タスク定義の `DATABASE_URL`（DB 接続文字列）の記述に不備があり、起動時の DB 初期化で例外が発生していた。
2. タスク定義を修正しても、ECS サービスが旧リビジョンを参照したままで、修正が反映されていなかった。


* **対応**: 接続文字列を修正した新しいリビジョンのタスク定義を作成し、ECS サービスの参照先を新リビジョンに更新。「新しいデプロイの強制」を実行して新しいタスクを起動し、ALB 経由でヘルスチェックの応答を確認して復旧。
* **学び**:
* 異常終了したタスクは、「停止理由 → CloudWatch Logs のスタックトレース → 設定のリビジョン」の順に追う。
* ECS ではタスク定義を直しても、サービス側を新リビジョンへ更新しないと反映されない。
* 検証時は DB 接続文字列を環境変数でタスク定義に渡していたが、認証情報を含むため、ECS の `secrets` で SSM Parameter Store や Secrets Manager を参照する形が望ましい。現行の Lambda 構成では、個人開発の初期運用としてシンプルに Lambda の暗号化環境変数でシークレットを管理しており、今後複数環境（検証／本番）の分離やローテーションが必要になった段階で SSM Parameter Store へ移行する設計としている。



---

## 2. こだわった非機能要件（Non-Functional Requirements）

個人開発にとどまらず、パブリック公開および実運用に耐えうるプロダクション品質を満たすため、以下の非機能要件を意識して設計・実装しています。

### 🛡️ ① セキュリティ（Security）

**厳格な JWT 認可制御と Fail-Closed な DI（Dependency Injection）**

* パスワード保存には、外部ライブラリに依存せず標準の `hashlib.pbkdf2_hmac`（SHA-256 / 600,000 回イテレーション（OWASP 推奨基準） + 16 バイトの暗号論的疑似乱数ソルト）を採用しています。認証検証にはタイミング攻撃を防ぐため `hmac.compare_digest` を使用しています（`backend/utils/auth_helper.py`）。
* 各エンドポイントの DI（`backend/dependencies.py`）では、トークン未指定・改ざん・有効期限切れの場合に暗黙の認証フォールバックを一切行わず、即座に `401 Unauthorized` を返します。フロントエンド側でも `401` 応答を検知すると期限切れトークンを自動クリアしてログイン画面へ安全に復帰します。
* ゲストログイン（`POST /api/v1/auth/guest`）では、セッションごとに独立した一時ゲストユーザー（`guest_<uuid>` / `is_guest=True`）を発行し、通常ユーザーのデータと完全に分離しています。ログアウト時には `POST /api/v1/auth/guest/logout` により該当ゲストに紐づく全テーブルのレコードと一時ユーザー本体を DB から自動消去します（タブ閉じ等で残存した 24 時間超のゲストデータも自動クリーンアップ、通常ユーザーからの誤呼び出しは `403 Forbidden` で保護）。なお、環境変数 `DISABLE_GUEST_LOGIN=true` でゲストログイン自体を無効化することも可能です。

* データを扱う API は、トークンの `user_id` で対象を絞り込みます（画像ファイルの配信は対象外で、改善予定です）。

**シークレット管理の完全分離（12-Factor App 準拠）**

* ソースコードや `docker-compose.yml` へのシークレット・固有ドメインのハードコードを排除しています。
* `JWT_SECRET_KEY` が環境変数に設定されていない場合、本番環境ではアプリケーション起動時に `RuntimeError` を送出して Fail-Fast（即停止）し、設定漏れによる脆弱な状態での稼働を防ぎます。
* 本番環境では AWS Lambda の暗号化環境変数を通じてシークレットを注入し、コードと設定を分離しています（複数環境への拡張時は SSM Parameter Store への移行を想定）。

**外部 API 通信の保護（ヘッダー認証 & TLS 証明書検証の強制）**

* Google Gemini API の呼び出しでは、エラーログやアクセスログへの API キー漏洩を防ぐため、URL パラメータ方式（`?key=...`）を廃止し、`x-goog-api-key` リクエストヘッダーで注入しています（`backend/services/ai_service.py`）。
* 外部通信クライアント（`httpx.AsyncClient`）では `verify=True`（SSL/TLS 証明書検証の強制）と適切なタイムアウト（`timeout=15.0`）を設定し、中間者攻撃（MITM）と通信ハングの両方に備えています。

**認証エンドポイントの試行回数制限**

* ログイン・登録・ゲスト発行には試行回数の上限があり、超過時は `429 Too Many Requests` を返します。Lambda の複数インスタンス間で共有できるよう、カウンタは DB に保持します。

**CORS の動的制御とネットワーク境界の最小権限化**

* CORS の許可オリジンは環境変数 `ALLOWED_ORIGINS` から動的に読み込む設計とし、不特定オリジンからの不正なクロスオリジンリクエストを遮断しています。
* Docker Compose の PostgreSQL ポートは `"127.0.0.1:5432:5432"`（ローカルループバックのみ）にバインドし、ホスト外部ネットワークからの直接接続を遮断しています。

### 🔄 ② 可用性・耐障害性（Availability & Resilience）

**Exponential Backoff（指数バックオフ）による自己回復設計**

* DB 起動待ちやネットワークの瞬断に備え、DB 初期化処理（`backend/database.py`）およびマイクロサービス間 HTTP 通信（`backend/routers/summary.py` の `get_with_retry`）に指数バックオフ付きのリトライを実装しています。
* DB 接続プールには `pool_pre_ping=True` と `pool_recycle=1800` を設定し、マネージド DB やコンテナ環境でのアイドル切断後に発生しがちな古い接続エラーを自動で回避しています。

**`asyncio.gather` による非同期並列処理と Graceful Degradation（段階的縮退運転）**

* ローカル / Docker Compose 構成時、ダッシュボードのサマリー API（`GET /api/v1/summary`）では、5 つの Spoke サービスに対する計 10 個の取得タスクを、単一の `httpx.AsyncClient` セッション上で `asyncio.gather` により並列実行し、レイテンシを最小化しています。
* 特定の Spoke サービスが停止していてもシステム全体をクラッシュさせず、ローカル DB の値または安全なデフォルト値へ自動でフォールバックします（※本番の AWS Lambda 単一関数構成では、Spoke への HTTP 呼び出しをスキップし、直接 PostgreSQL から集計する設計としています）。

**ハイブリッド AI ルーティングと多段フォールバック**

* 環境変数（`ENVIRONMENT` / `AI_PROVIDER`）に応じて、クラウドの Gemini API（複数モデルの自動ローテーション対応）とローカルの Ollama（Llama 3）を動的に切り替えます（※Ollama への切り替えはローカル開発環境のみ。本番の AWS Lambda 環境では Gemini 複数モデル → ルールベース応答へフォールバックします）。
* レート制限（HTTP 429）や通信エラーで AI プロバイダが応答しない場合でも、ユーザー入力をルールベースで解析するヒューリスティック応答エンジンへ最終フォールバックし、UX を損なわない設計としています。

**オフラインファーストなフロントエンド同期（IndexedDB）**

* ネットワーク切断時は、未送信のログをフロントエンドの IndexedDB にキューイングし、回線復帰後に `SyncController` がバックグラウンドで自動再送信します。

### 🧱 ③ 保守性・データ完全性（Maintainability & Integrity）

**グローバル例外ハンドラーによる内部構造の隠蔽**

* `backend/main.py` に `@app.exception_handler(Exception)` を実装し、あわせて全ルーターの `HTTPException` から生の例外文字列（`str(e)`）を排除しました。
* 予期せぬ DB エラーが発生しても、テーブル構造や SQL 文はクライアントへ一切公開せず、詳細はサーバーログにのみ記録し、クライアントには安全な構造化 JSON を返します。

**トランザクションのアトミック性保証**

* FastAPI の依存性注入（`get_session`）でセッションのライフサイクルを一元管理し、処理途中で例外が発生した場合は自動的に `session.rollback()` が実行されます。
* 「朝の活動記録から自己投資 XP とライフステータスを連動更新する処理」（`backend/routers/health.py`）では、`session.flush()` を活用して単一トランザクション内でアトミックにコミットすることで、データの不整合を防止しています。

**ドメイン駆動の疎結合構成とヘルスチェック（`/healthz`）**

* 機能ごとに独立したルーターおよび Spoke サービスへ分割し、API バージョニング（`/api/v1`）と死活監視用エンドポイント（`GET /healthz`）を備えています。将来の機能拡張や、コンテナオーケストレーション（ECS / Kubernetes）への移行を見据えた設計です。

---

## 3. 技術選定の理由（なぜこの技術なのか？）

| レイヤー | 採用技術 | 選定理由とアーキテクチャ上のメリット |
| --- | --- | --- |
| バックエンド | Python 3.11+ / FastAPI / SQLModel | ・`async/await` による非同期 I/O をネイティブサポートしており、複数 Spoke への並列 HTTP リクエストや外部 LLM API 通信のスループットが高い。<br>・Pydantic v2 による厳格な入力バリデーション（`@model_validator`）で、不正なデータを API 境界で確実に排除できる。 |
| フロントエンド | Next.js（App Router） / TypeScript / Tailwind CSS | ・バックエンドの Pydantic スキーマと TypeScript の `interface` で型契約（Contract）を揃え、フロント〜バックエンド間の型安全性を確保。<br>・IndexedDB を活用した Offline-First 設計により、モバイル環境や通信が不安定な状況でも記録を継続できる。 |
| データベース | PostgreSQL 15 / SQLite（フォールバック） | ・Docker 環境では PostgreSQL 15 を使用。本番ではNeon PostgreSQL（マネージド）へ SSL 接続し、データを Lambda の外に永続化。トランザクション分離とデータ整合性に優れる。<br>・`DATABASE_URL` の指定だけで接続先を切り替えられ、未設定時は SQLite に自動フォールバックするため、ローカルやテスト環境を手軽に構築できる。 |
| インフラ / クラウド | AWS Lambda（Mangum） / CloudFront | ・ASGI アプリを Mangum でラップすることで、ローカルでは標準的な Docker / Uvicorn サーバーとして開発し、本番ではコード変更なしで AWS Lambda Function URLs 上にサーバーレスデプロイできる。<br>・前段に CloudFront を置き、フロントエンドとバックエンド API を単一ドメインのパスルーティングで統合。常時稼働の ALB（Application Load Balancer）や NAT ゲートウェイの固定費を避け、「個人開発における低コスト運用（無料枠・従量課金の最適化）」と「堅牢なセキュリティ（HTTPS 終端・暗号化環境変数によるシークレット分離）」を両立している。 |

---

## 4. ディレクトリ構成

```text
AI-Life-os/
├── .env.example                 # ルート / Docker Compose 用環境変数テンプレート
├── .gitignore                   # 機密情報・ビルド成果物の厳格な除外ルール
├── docker-compose.yml           # Hub + 5 Spokes + PostgreSQL + Frontend 一括起動構成
├── requirements.txt             # Python 共通依存パッケージ
├── backend/                     # 🚀 BFF Hub Backend (FastAPI)
│   ├── .env.example             # バックエンド用環境変数テンプレート
│   ├── Dockerfile               # バックエンド用コンテナ定義
│   ├── main.py                  # アプリ起動・CORS・グローバル例外ハンドラー・Mangum・/healthz
│   ├── database.py              # DB エンジン動的切替・コネクションプール・自動リトライ・スキーマ自動移行
│   ├── dependencies.py          # 厳格な JWT 検証 DI ミドルウェア
│   ├── models.py                # SQLModel テーブル定義 & Pydantic バリデーション
│   ├── routers/                 # ドメイン別 API ルーター (/api/v1/*、ゲスト自動クリーンアップ含む)
│   ├── services/                # AI ルーティング (Gemini/Ollama) & ビジネスロジック
│   ├── utils/                   # PBKDF2 ハッシュ化 & JWT 署名/検証ヘルパー (auth_helper.py)
│   └── tests/                   # Pytest 単体・統合テストスイート (ゲスト分離・初期進捗検証含む)
├── frontend/                    # ⚡ Next.js App Router Client
│   ├── .env.example             # フロントエンド用環境変数テンプレート
│   ├── Dockerfile               # マルチステージビルド Dockerfile (Node 20 Alpine)
│   ├── app/                     # 画面ルーティング (Dashboard, Calendar, Health, Kakeibo, etc.)
│   ├── components/              # UI コンポーネント (SpokeNav, CoreHUD, CoreSlider, AuthModal, SyncController, etc.)
│   ├── services/                # API クライアント & IndexedDB オフライン同期サービス
│   └── tests/                   # Vitest フロントエンドテスト
└── spoke-{calendar,health,kakeibo,study,think}/  # 🧩 各ドメイン独立マイクロサービス

```

---

## 5. ローカル開発環境のセットアップ手順

本リポジトリの `.env.example` を使うことで、シークレットを含まないクリーンな状態から、誰でも数分でローカル環境を再現できるよう設計しています。

### 方法A: Docker Compose で一括起動する場合（推奨）

**1. リポジトリのクローンと環境変数ファイルの作成**

```powershell
git clone https://github.com/sukonbu-54321/AI-Life-os.git
cd AI-Life-os

# テンプレートから .env を作成（PowerShell。macOS / Linux では cp .env.example .env）
Copy-Item .env.example .env
```

**2. シークレットキーの生成と `.env` の設定**

以下のワンライナーで安全な乱数キーを生成し、`.env` の `JWT_SECRET_KEY` と `POSTGRES_PASSWORD` に設定します。

```bash
# 32バイトの暗号論的乱数キーを生成
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

`.env` の編集例:

```env
ENVIRONMENT=development
POSTGRES_USER=postgres
POSTGRES_PASSWORD=生成した安全なパスワード
POSTGRES_DB=my_life_os
JWT_SECRET_KEY=生成した32文字以上のランダムキー
GEMINI_API_KEY=your_gemini_api_key_here  # 任意（未設定時はローカルOllamaまたはヒューリスティック応答へ自動フォールバック）
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

**3. コンテナのビルドと起動**

```bash
docker compose up --build -d
```

* フロントエンド UI: http://localhost:3000
* BFF Hub API（Swagger UI）: http://localhost:8000/docs
* ヘルスチェック: http://localhost:8000/healthz

### 方法B: ローカル環境（Python venv + Node.js）で個別起動する場合

PostgreSQL を用意せず SQLite で手軽に動作確認したい場合は、`DATABASE_URL="sqlite:///database.db"` を指定して Hub API 単体で起動できます。

**1. バックエンド（Hub）の起動**

```powershell
cd backend
Copy-Item .env.example .env
# ※ PostgreSQL を使わず SQLite で起動する場合は以下を実行
$env:DATABASE_URL="sqlite:///database.db"

python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r ..\requirements.txt

uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

**2. フロントエンドの起動**

```powershell
cd frontend
Copy-Item .env.example .env.local
# ※ Hub API (8000) 単体で全スポーク画面を動かす場合は、.env.local 内の各 NEXT_PUBLIC_*_API_URL を http://127.0.0.1:8000 に設定

npm install
npm run dev
```

> **ゲスト体験について**: ログイン画面の「ゲストとしてログイン」を使用すると、独立した一時セッションで全機能を試すことができます。ログアウト時にゲスト用の DB データは自動で消去されます。

---

## 6. テストの実行方法

バックエンドのビジネスロジック・バリデーション・API 統合テスト（pytest）と、フロントエンドのバリデーションテスト（vitest）を整備しています。

```bash
# バックエンド単体・統合テスト（SQLite テストDBを用いたクリーンルームテスト）
cd backend
python -m pytest -v

# カレンダー Spoke の API テスト
cd ../spoke-calendar
python -m pytest -v

# フロントエンド単体テスト
cd ../frontend
npm test

```
