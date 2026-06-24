import httpx
import os
from dotenv import load_dotenv

load_dotenv()

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")

async def chat_with_ollama(history: list, new_message: str) -> str:
    formatted_history = ""
    for msg in history:
        # msg can be dict or object
        role = msg.get("role") if isinstance(msg, dict) else getattr(msg, "role", "user")
        content = msg.get("content") if isinstance(msg, dict) else getattr(msg, "content", "")
        role_label = "ユーザー" if role == "user" else "AI参謀"
        formatted_history += f"【{role_label}】: {content}\n"
    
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
