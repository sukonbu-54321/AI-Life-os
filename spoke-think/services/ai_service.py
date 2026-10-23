# spoke-think/services/ai_service.py
import httpx
import json
import os
import random
from dotenv import load_dotenv

load_dotenv()

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")

async def call_gemini_api(prompt: str) -> str:
    if not GEMINI_API_KEY:
        return ""
    try:
        url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent"
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_API_KEY,
        }
        payload = {
            "contents": [{"parts": [{"text": prompt}]}]
        }
        async with httpx.AsyncClient(verify=True, timeout=15.0) as client:
            res = await client.post(url, headers=headers, json=payload)
            if res.status_code == 200:
                data = res.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                return text.strip()
    except Exception as e:
        print(f"Gemini API Call Error: {e}")
    return ""

def generate_heuristic_response(history: list, new_message: str, username: str = "すこんぶ") -> str:
    msg_lower = new_message.lower()
    
    if any(k in msg_lower for k in ["fire", "投資", "貯金", "節約", "資産", "株", "お金", "収支", "予算", "家計簿"]):
        responses = [
            f"{username}さん、「{new_message}」についてですね。毎月の固定費を見直し、コツコツ貯金や投資に回す習慣を作っていきましょう！",
            f"{username}さん、資産形成には毎日の記録が一番の近道です。無理のない節約から始めてみましょう。"
        ]
        return random.choice(responses)
    elif any(k in msg_lower for k in ["健康", "睡眠", "疲れ", "体調", "運動", "ジム", "ライフログ", "食事", "サウナ"]):
        responses = [
            f"{username}さん、健康はすべての基本です。「{new_message}」を意識して、今日はしっかり休んでエネルギーをチャージしてくださいね。",
            f"{username}さん、十分な睡眠と適度な運動がパフォーマンスを高めます。まずはしっかり体を休めましょう。"
        ]
        return random.choice(responses)
    elif any(k in msg_lower for k in ["仕事", "コード", "プログラミング", "勉強", "学習", "タスク", "開発", "効率"]):
        responses = [
            f"{username}さん、「{new_message}」への取り組み素晴らしいです！25分集中して5分休むペースで着実に進めていきましょう。",
            f"{username}さん、日々の積み重ねが着実なスキルアップにつながります。まずは最初の15分だけ集中してみてください！"
        ]
        return random.choice(responses)
    elif any(k in msg_lower for k in ["モチベーション", "やる気", "悩む", "しんどい", "だるい", "あきらめる", "辛い", "困った"]):
        responses = [
            f"{username}さん、無理をしすぎないことも大切です。「{new_message}」と感じた時は、少し休憩して気持ちをリフレッシュさせましょう。",
            f"{username}さん、調子が出ない日は小さなタスクを1つクリアするだけで十分です。焦らず自分のペースで行きましょう。"
        ]
        return random.choice(responses)
    else:
        responses = [
            f"{username}さん、「{new_message}」ですね！目標に向かって、今日できることから一つずつ取り組んでいきましょう。",
            f"{username}さん、お話しいただきありがとうございます。何か気になることや次のお手伝いが必要でしたら教えてくださいね！"
        ]
        return random.choice(responses)

async def chat_with_ollama(history: list, new_message: str, username: str = "すこんぶ") -> str:
    formatted_history = ""
    for msg in history:
        role = msg.get("role") if isinstance(msg, dict) else getattr(msg, "role", "user")
        content = msg.get("content") if isinstance(msg, dict) else getattr(msg, "content", "")
        role_label = "ユーザー" if role == "user" else "AIアドバイザー"
        formatted_history += f"【{role_label}】: {content}\n"
    
    prompt = f"""
あなたは {username}さん をサポートするAIアドバイザーです。
これまでの会話を踏まえ、ユーザーの質問やメッセージに、分かりやすく親切なアドバイス（3文以内）を答えてください。
専門用語は避け、会話の文脈に沿った自然な返答を心がけてください。
回答の中では必ず「{username}さん」と呼びかけてください。

【これまでの会話】
{formatted_history}
【ユーザーのメッセージ】: {new_message}

AIアドバイザー:"""

    try:
        payload = {
            "model": OLLAMA_MODEL,
            "prompt": prompt,
            "stream": False
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(OLLAMA_URL, json=payload)
            if response.status_code == 200:
                result = response.json()
                ans = result.get("response", "").strip()
                if ans:
                    return ans
    except Exception as e:
        print(f"Ollama Chat Connection Error: {e}")

    gemini_res = await call_gemini_api(prompt)
    if gemini_res:
        return gemini_res

    return generate_heuristic_response(history, new_message, username)
