# backend/services/ai_service.py
import httpx
import json
import os
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

load_dotenv()

# 保守性：接続先やモデル名を環境変数で管理
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")

async def ask_strategy_ai(context_data: str, delta: float, past_learning: str) -> str:
    status_msg = f"現在は理想より {delta:.4f}% リードしています。この調子で差を広げる提案をしてください。" if delta >= 0 \
                else f"現在は理想より {abs(delta):.4f}% 遅れています。巻き返すための集中策を提案してください。"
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
        進捗差分(Delta): {delta:.6f}%
        分析: {status_msg}

        【過去の自分からの知恵（前回の気づき）】
        {past_learning}

        指示：明るくプロフェッショナルな口調で、エンジニアを鼓舞するように答えて。
        """,
        "stream": False # 可用性：レスポンスを一括で受け取り、処理を単純化
    }

    try:
        # 【可用性(Availability)】外部AI通信にタイムアウトを設定し、AI側の遅延がシステム全体のフリーズを招かないよう制御。
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(OLLAMA_URL, json=payload)
            
            if response.status_code == 200:
                result = response.json()
                return result.get("response", "").strip()
            else:
                print(f"Ollama Error Status: {response.status_code}")
                return "作戦参謀が深考中だ。今は目の前のコードを完遂させよう！"

    except Exception as e:
        # 【可用性(Availability)】AI未起動や通信エラー時も例外をキャッチし、代替メッセージを返すことでメイン機能を止めない。
        print(f"Local AI Connection Error: {e}")
        return "通信路を確保中。今は自分の直感を信じて一点集中だ！"

async def chat_with_ollama(history: list, new_message: str) -> str:
    # 履歴をプロンプト文字列にフォーマット
    formatted_history = ""
    for msg in history:
        role_label = "ユーザー" if msg.role == "user" else "AI参謀"
        formatted_history += f"【{role_label}】: {msg.content}\n"
    
    prompt = f"""
あなたはサイドFIRE（2028年）を目指すエンジニアの専属「AI参謀」です。
これまでの会話履歴を踏まえ、ユーザーの考えや質問に対して、明確・簡潔で実行可能なアドバイス（3文以内）を明るくプロフェッショナルな口調で回答してください。

【これまでの会話】
{formatted_history}
【ユーザーの入力】: {new_message}

AI参謀:"""

    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(OLLAMA_URL, json=payload)
            if response.status_code == 200:
                result = response.json()
                return result.get("response", "").strip()
            else:
                return "作戦参謀は現在深考中だ。目の前の作業に集中しよう！"
    except Exception as e:
        print(f"Ollama Chat Connection Error: {e}")
        return "通信路を確保中。今は自分の直感を信じて一点集中だ！"