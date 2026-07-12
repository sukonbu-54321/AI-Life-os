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

async def ask_strategy_ai(context_data: str, delta: float, past_learning: str, username: str = "すこんぶ") -> str:
    status_msg = f"現在は理想より {delta:.4f}% リードしています。この調子で差を広げる提案をしてください。" if delta >= 0 \
                else f"現在は理想より {abs(delta):.4f}% 遅れています。巻き返すための集中策を提案してください。"
    """
    ローカルで稼働するOllamaに対して、戦略アドバイスを生成させる。
    """
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": f"""
        あなたはエンジニア {username}さん の専属戦略参謀です。以下の最新データを分析し、
        2028年のサイドFIRE（年収700万、ゲーミングホテル風生活）に向けて、
        「今日、最もレバレッジが効く一歩（Today's Mission）」を1行で提示してください。
        【厳守事項】
        - 必ず日本語で回答してください。
        - 専門用語を除き、自然な日本語（です・ます調）を使用してください。
        - 回答は1行で完結させてください。
        - 回答の中で必ず「{username}さん」と呼びかけてください。

        【現在のデータ】
        {context_data}
        進捗差分(Delta): {delta:.6f}%
        分析: {status_msg}

        【過去の自分からの知恵（前回の気づき）】
        {past_learning}

        指示：明るくプロフェッショナルな口調で、エンジニア {username}さん を鼓舞するように答えて。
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
                return f"{username}さん、作戦参謀が深考中だ。今は目の前のコードを完遂させよう！"

    except Exception as e:
        # 【可用性(Availability)】AI未起動や通信エラー時も例外をキャッチし、代替メッセージを返すことでメイン機能を止めない。
        print(f"Local AI Connection Error: {e}")
        return f"{username}さん、通信路を確保中。今は自分の直感を信じて一点集中だ！"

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

async def chat_with_ollama(history: list, new_message: str, username: str = "すこんぶ") -> str:
    # 履歴をプロンプト文字列にフォーマット
    formatted_history = ""
    for msg in history:
        # msg can be dict or object
        role = msg.get("role") if isinstance(msg, dict) else getattr(msg, "role", "user")
        content = msg.get("content") if isinstance(msg, dict) else getattr(msg, "content", "")
        role_label = "ユーザー" if role == "user" else "AI参謀"
        formatted_history += f"【{role_label}】: {content}\n"
    
    prompt = f"""
あなたはサイドFIRE（2028年）を目指すエンジニア {username}さん の専属「AI参謀」です。
これまでの会話履歴を踏まえ、ユーザーの考えや質問に対して、明確・簡潔で実行可能なアドバイス（3文以内）を明るくプロフェッショナルな口調で回答してください。
回答の中では必ずユーザーを「{username}さん」と呼びかけてください。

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
                return generate_heuristic_response(history, new_message, username)
    except Exception as e:
        print(f"Ollama Chat Connection Error: {e}")
        return generate_heuristic_response(history, new_message, username)

async def parse_natural_language_command(query: str) -> list:
    prompt = f"""
    あなたはユーザーの日常のつぶやきや日記から、行動ログデータを抽出してJSON形式で返却する解析エンジンです。
    以下のログタイプ（1つ以上、または複数）に分類し、正確なJSONパラメータを抽出してください。
    出力は純粋なJSONのみとし、余計な説明文やMarkdownのコードブロック記法(```json)は一切含めないでください。

    【抽出対象のログタイプ】
    1. 'kakeibo': 支出に関する記述がある場合
       - amount: 数値（金額）
       - category: '食費', '交際費', '固定費', '投資', 'その他' のいずれか
       - note: メモ内容（例：「コンビニ」「技術書」など）
       - isFixedCost: bool (固定費・サブスク等の記述があれば true, なければ false)

    2. 'health': 睡眠、水分、運動、体調に関する記述がある場合
       - sleep_hours: 浮動小数点数（睡眠時間）。記述がない場合は 7.0
       - water_intake: 浮動小数点数（水分量L）。記述がない場合は 2.0
       - exercise_minutes: 数値（運動時間分）。記述がない場合は 0
       - meal_quality: 'clean' | 'normal' | 'noise'。ジャンクフードや無駄食いの記述があれば 'noise', ヘルシーな食事やクリーン食なら 'clean', その他は 'normal'

    3. 'self_investment': 勉強、学習、プログラミング、作業、ポモドーロに関する記述がある場合
       - plan_task: 活動した内容（例：「Next.js学習」「AWS資格勉強」など）
       - pomodoro_count: 数値（ポモドーロ回数。1回=25分換算で概算、または回数そのもの）。記述がない場合は 1
       - learned_check: 学んだことなどのメモがあれば文字列、なければ "NLP command parse log"
       - next_action: 次回やることのメモがあれば文字列、なければ null
       - is_success: true 固定

    【返却フォーマット（厳守）】
    以下の構造のJSON配列オブジェクト。
    [
      {{
        "type": "health" | "kakeibo" | "self_investment",
        "payload": {{ ... 各ログタイプのパラメータ ... }}
      }}
    ]
    もしどのログも抽出できない場合は、空配列 `[]` を返却してください。

    ユーザーの入力: "{query}"
    JSON:
    """

    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(OLLAMA_URL, json=payload)
            if response.status_code == 200:
                raw_res = response.json().get("response", "").strip()
                if raw_res.startswith("```"):
                    lines = raw_res.split("\n")
                    if lines[0].startswith("```"):
                        lines = lines[1:]
                    if lines[-1].startswith("```"):
                        lines = lines[:-1]
                    raw_res = "\n".join(lines).strip()
                
                try:
                    return json.loads(raw_res)
                except Exception as je:
                    print(f"JSON Parse Error on Ollama Response: {je}, Raw: {raw_res}")
                    return []
            else:
                return []
    except Exception as e:
        print(f"Ollama Parse Connection Error: {e}")
        return []