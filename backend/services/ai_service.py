# backend/services/ai_service.py
import httpx
import json
import os
from dotenv import load_dotenv

load_dotenv()

# 保守性：接続先やモデル名を環境変数で管理
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")

async def ask_strategy_ai(context_data: str) -> str:
    """
    ローカルで稼働するOllamaに対して、戦略アドバイスを生成させる。
    """
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": f"""
        あなたはエンジニアの専属戦略参謀です。以下の最新データを分析し、
        2028年のサイドFIRE（年収700万、ゲーミングホテル風生活）に向けて、
        「今日、最もレバレッジが効く一歩（Today's Mission）」を1行で提示してください。
        【厳守事項】
        - 必ず日本語で回答してください。
        - 専門用語を除き、自然な日本語（です・ます調）を使用してください。
        - 回答は1行で完結させてください。

        【現在のデータ】
        {context_data}

        指示：2028年のサイドFIREに向けて、今日最もレバレッジが効く一歩を提示して。
        """,
        "stream": False # 可用性：レスポンスを一括で受け取り、処理を単純化
    }

    try:
        # 可用性：タイムアウトを30秒に設定（ローカルAIの推論時間を考慮）
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(OLLAMA_URL, json=payload)
            
            if response.status_code == 200:
                result = response.json()
                return result.get("response", "").strip()
            else:
                print(f"Ollama Error Status: {response.status_code}")
                return "作戦参謀が深考中だ。今は目の前のコードを完遂させよう！"

    except Exception as e:
        # 可用性：Ollamaが未起動などのエラー時も、システム全体を落とさない
        print(f"Local AI Connection Error: {e}")
        return "通信路を確保中。今は自分の直感を信じて一点集中だ！"