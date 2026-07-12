import httpx
import os
from dotenv import load_dotenv

load_dotenv()

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")

def generate_heuristic_response(history: list, new_message: str, username: str = "すこんぶ") -> str:
    msg_lower = new_message.lower()
    
    # 投資・FIRE関連
    if any(k in msg_lower for k in ["fire", "投資", "貯金", "節約", "資産", "株", "お金", "収支", "予算", "家計簿"]):
        return f"{username}さん、サイドFIRE達成に向けた資産設計は極めて重要です。固定費を最適化しつつ、毎月の投資元本を最大化しましょう。まずは今週のノイズ支出を削る具体的なアクションを決めるのが賢明です。"
    # 健康・睡眠関連
    elif any(k in msg_lower for k in ["健康", "睡眠", "疲れ", "体調", "運動", "ジム", "ライフログ", "食事", "サウナ"]):
        return f"{username}さん、体こそが最大の資本です。良質な睡眠時間と朝のルーティンを確立することで、日中の生産性は劇的に向上します。今日は早めの入浴とデジタルデトックスを心がけてみてください。"
    # 仕事・プログラミング・学習関連
    elif any(k in msg_lower for k in ["仕事", "コード", "プログラミング", "勉強", "学習", "タスク", "開発", "開発効率"]):
        return f"{username}さん、技術スタックの磨き上げと日々の学習が将来の事業所得を生みます。ポモドーロ・テクニックを活用し、25分間の極限集中を何サイクル回せるかゲーム感覚で挑戦してみましょう。"
    # モチベーション・悩み・愚痴
    elif any(k in msg_lower for k in ["モチベーション", "やる気", "悩む", "しんどい", "だるい", "あきらめる", "辛い", "困った"]):
        return f"{username}さん、モチベーションの波に左右されず「仕組み」で動くのがFIREへの最短経路です。今日のハードルを極限まで下げて、最初の5分だけ手をつけてみてください。そこから道が開けます。"
    # 一般的な会話・挨拶など
    else:
        return f"{username}さん、素晴らしい視点です。サイドFIRE（2028年）の目標を常に意識し、今抱えている課題を小さく分解して着実にクリアしていきましょう。次の一歩は何にしますか？"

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
                return generate_heuristic_response(history, new_message)
    except Exception as e:
        print(f"Ollama Chat Connection Error: {e}")
        return generate_heuristic_response(history, new_message)
