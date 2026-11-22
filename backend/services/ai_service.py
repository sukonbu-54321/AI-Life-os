# backend/services/ai_service.py
import httpx
import json
import os
import random
import re
import socket
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from urllib.parse import urlparse
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

load_dotenv()

# Environment & Provider Settings
ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
AI_PROVIDER = os.getenv("AI_PROVIDER", "auto").lower() # "auto", "ollama", "gemini"

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

def clean_json_string(text: str) -> str:
    """Markdownコードブロック記法や余計な空白を安全に除去してJSON文字列を取り出す"""
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    # 先頭が [ または { の位置から末尾の ] または } までを抽出
    match = re.search(r'(\[.*\]|\{.*\})', text, re.DOTALL)
    if match:
        return match.group(1).strip()
    return text

def is_gemini_configured() -> bool:
    """Gemini APIキーが設定され、かつテンプレートのプレースホルダーでないか検証"""
    if not GEMINI_API_KEY:
        return False
    key = GEMINI_API_KEY.strip()
    return bool(key and not key.startswith("your_gemini_api_key"))

async def call_gemini_api(prompt: str) -> str:
    """Gemini APIキーが存在する場合にGeminiを利用する処理（SSL検証・フォールバック対応）"""
    if not is_gemini_configured():
        return ""
    
    # 試行するモデル候補
    candidate_models = [GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-2.5-flash"]
    seen = set()
    models_to_try = [m for m in candidate_models if not (m in seen or seen.add(m))]

    for model in models_to_try:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            headers = {
                "Content-Type": "application/json",
                "x-goog-api-key": GEMINI_API_KEY,
            }
            payload = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "temperature": 0.3,
                    "topP": 0.8,
                    "maxOutputTokens": 1024
                }
            }
            async with httpx.AsyncClient(verify=True, timeout=15.0) as client:
                res = await client.post(url, headers=headers, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    candidates = data.get("candidates", [])
                    if candidates and "content" in candidates[0]:
                        parts = candidates[0]["content"].get("parts", [])
                        if parts and "text" in parts[0]:
                            return parts[0]["text"].strip()
                elif res.status_code == 429:
                    print(f"Gemini API Rate Limit (429) on model {model}")
                else:
                    print(f"Gemini API ({model}) Status {res.status_code}: {res.text}")
        except Exception as e:
            print(f"Gemini API Call Error ({model}): {e}")

    return ""

def is_ollama_port_reachable() -> bool:
    """Ollamaのポートがローカルでリッスンしているかを高速（0.2s）に検証"""
    try:
        parsed = urlparse(OLLAMA_URL)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 11434
        if host in ("localhost", "127.0.0.1"):
            host = "127.0.0.1"
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(0.2)
            return s.connect_ex((host, port)) == 0
    except Exception:
        return False

async def call_ollama_api(prompt: str) -> str:
    """ローカルのOllamaインスタンスを呼び出す処理"""
    if not is_ollama_port_reachable():
        return ""
    try:
        payload = {
            "model": OLLAMA_MODEL,
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": 0.2,
                "num_predict": 1024
            }
        }
        timeout_cfg = httpx.Timeout(connect=1.0, read=15.0, write=2.0, pool=2.0)
        async with httpx.AsyncClient(timeout=timeout_cfg) as client:
            response = await client.post(OLLAMA_URL, json=payload)
            if response.status_code == 200:
                result = response.json()
                return result.get("response", "").strip()
    except Exception as e:
        print(f"Local Ollama is not active or error: {e}")
    return ""

async def check_ollama_health() -> Dict[str, Any]:
    """Ollamaエンドポイントの疎通・稼働状態を検証"""
    if not is_ollama_port_reachable():
        return {
            "available": False,
            "url": OLLAMA_URL,
            "model": OLLAMA_MODEL,
            "error": "Ollama service port is unreachable or inactive"
        }
    base_url = OLLAMA_URL.replace("/api/generate", "")
    timeout_cfg = httpx.Timeout(connect=0.5, read=1.0, write=0.5, pool=0.5)
    try:
        async with httpx.AsyncClient(timeout=timeout_cfg) as client:
            res = await client.get(f"{base_url}/api/tags")
            if res.status_code == 200:
                tags = res.json().get("models", [])
                model_names = [m.get("name", "") for m in tags]
                return {
                    "available": True,
                    "url": OLLAMA_URL,
                    "model": OLLAMA_MODEL,
                    "model_installed": any(OLLAMA_MODEL in m for m in model_names),
                    "installed_models": model_names
                }
            return {
                "available": False,
                "url": OLLAMA_URL,
                "model": OLLAMA_MODEL,
                "error": f"Ollama HTTP status {res.status_code}"
            }
    except Exception as e:
        return {
            "available": False,
            "url": OLLAMA_URL,
            "model": OLLAMA_MODEL,
            "error": str(e)
        }

async def verify_alternative_providers() -> Dict[str, Any]:
    """
    代替（Alternative: alt）プロバイダー検証・ヘルスチェック機能:
    Gemini・Ollama・ヒューリスティックの各プロバイダー状態と、
    現在有効なプライマリおよび代替（フォールバック）ルーティングチェーンを検証して診断結果を返却する。
    """
    gemini_ready = is_gemini_configured()
    ollama_status = await check_ollama_health()

    prefer_gemini = (AI_PROVIDER == "gemini") or (AI_PROVIDER == "auto" and ENVIRONMENT == "production")

    if prefer_gemini:
        primary = "gemini"
        alternative = "ollama"
    else:
        primary = "ollama"
        alternative = "gemini"

    # 実際に動作可能な最優先プロバイダー判定
    if primary == "gemini" and gemini_ready:
        active_provider = "gemini"
    elif primary == "ollama" and ollama_status["available"]:
        active_provider = "ollama"
    elif alternative == "gemini" and gemini_ready:
        active_provider = "gemini"
    elif alternative == "ollama" and ollama_status["available"]:
        active_provider = "ollama"
    else:
        active_provider = "heuristic"

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "environment": ENVIRONMENT,
        "configured_mode": AI_PROVIDER,
        "routing": {
            "primary": primary,
            "alternative": alternative,
            "ultimate_fallback": "heuristic",
            "active_effective_provider": active_provider
        },
        "providers": {
            "gemini": {
                "configured": gemini_ready,
                "model": GEMINI_MODEL,
                "status": "ready" if gemini_ready else "unconfigured_or_placeholder"
            },
            "ollama": ollama_status,
            "heuristic": {
                "available": True,
                "status": "ready (always active fallback)"
            }
        }
    }

async def generate_ai_text_with_metadata(prompt: str) -> Dict[str, Any]:
    """
    代替（alt）プロバイダー検証を組み込んだテキスト生成:
    試行されたプロバイダー、フォールバック発生の有無、最終回答元をメタデータ付きで返却する。
    """
    prefer_gemini = (AI_PROVIDER == "gemini") or (AI_PROVIDER == "auto" and ENVIRONMENT == "production")
    tried = []

    if prefer_gemini:
        # 1. Gemini
        tried.append("gemini")
        if is_gemini_configured():
            res = await call_gemini_api(prompt)
            if res:
                return {"text": res, "provider": "gemini", "fallback_used": False, "tried": tried}
        # 2. Ollama (Alternative)
        tried.append("ollama")
        res = await call_ollama_api(prompt)
        if res:
            return {"text": res, "provider": "ollama", "fallback_used": True, "tried": tried}
    else:
        # 1. Ollama
        tried.append("ollama")
        res = await call_ollama_api(prompt)
        if res:
            return {"text": res, "provider": "ollama", "fallback_used": False, "tried": tried}
        # 2. Gemini (Alternative)
        tried.append("gemini")
        if is_gemini_configured():
            res = await call_gemini_api(prompt)
            if res:
                return {"text": res, "provider": "gemini", "fallback_used": True, "tried": tried}

    return {"text": "", "provider": "none", "fallback_used": True, "tried": tried}

async def generate_ai_text(prompt: str) -> str:
    """
    ハイブリッドAIルーティング:
    - AI_PROVIDER='gemini' または 本番環境 (ENVIRONMENT='production'): Gemini API優先
    - AI_PROVIDER='ollama' または 開発環境 (ENVIRONMENT='development'): Ollama優先
    - いずれかが失敗した場合はもう一方へフォールバック (alt検証対応)
    """
    meta = await generate_ai_text_with_metadata(prompt)
    return meta["text"]

async def ask_strategy_ai(context_data: str, delta: float, past_learning: str, username: str = "すこんぶ") -> str:
    status_msg = f"現在は理想より {delta:.4f}% リードしています。この調子で進めましょう！" if delta >= 0 \
                else f"現在は理想より {abs(delta):.4f}% 遅れています。無理のない範囲で巻き返しましょう！"
    
    prompt = f"""
    あなたは {username}さん の目標達成をサポートするAIアドバイザーです。
    以下の最新データを分析し、「今日一番取り組むと効果的な一歩」を1行で提案してください。
    【厳守事項】
    - 必ず日本語で回答してください。
    - 専門用語を避けて、親しみやすく分かりやすい日本語（です・ます調）を使用してください。
    - 回答は1行で簡潔にまとめてください。
    - 回答の中で必ず「{username}さん」と呼びかけてください。

    【現在のデータ】
    {context_data}
    進捗差分: {delta:.6f}%
    分析: {status_msg}

    【過去のメモ・気づき】
    {past_learning}
    """

    ans = await generate_ai_text(prompt)
    if ans:
        return ans

    # どちらも利用できない場合の親切なメッセージ
    if delta >= 0:
        return f"{username}さん、順調なペースです！まずは今日一番大事なタスクに集中して取り組みましょう。"
    else:
        return f"{username}さん、焦らず一歩ずつ進めましょう。まずは小さく始められる行動から手を付けてみてください。"

def generate_heuristic_response(history: list, new_message: str, username: str = "すこんぶ") -> str:
    msg_lower = new_message.lower()
    
    # 投資・資産関連
    if any(k in msg_lower for k in ["fire", "投資", "貯金", "節約", "資産", "株", "お金", "収支", "予算", "家計簿"]):
        responses = [
            f"{username}さん、「{new_message}」についてですね。毎月の固定費を見直し、コツコツ貯金や投資に回す習慣を作っていきましょう！",
            f"{username}さん、資産形成には毎日の記録が一番の近道です。無理のない節約から始めてみましょう。"
        ]
        return random.choice(responses)
    # 健康・睡眠関連
    elif any(k in msg_lower for k in ["健康", "睡眠", "疲れ", "体調", "運動", "ジム", "ライフログ", "食事", "サウナ"]):
        responses = [
            f"{username}さん、健康はすべての基本です。「{new_message}」を意識して、今日はしっかり休んでエネルギーをチャージしてくださいね。",
            f"{username}さん、十分な睡眠と適度な運動がパフォーマンスを高めます。まずはしっかり体を休めましょう。"
        ]
        return random.choice(responses)
    # 仕事・プログラミング・学習関連
    elif any(k in msg_lower for k in ["仕事", "コード", "プログラミング", "勉強", "学習", "タスク", "開発", "効率"]):
        responses = [
            f"{username}さん、「{new_message}」への取り組み素晴らしいです！25分集中して5分休むペースで着実に進めていきましょう。",
            f"{username}さん、日々の積み重ねが着実なスキルアップにつながります。まずは最初の15分だけ集中してみてください！"
        ]
        return random.choice(responses)
    # モチベーション・悩み・愚痴
    elif any(k in msg_lower for k in ["モチベーション", "やる気", "悩む", "しんどい", "だるい", "あきらめる", "辛い", "困った"]):
        responses = [
            f"{username}さん、無理をしすぎないことも大切です。「{new_message}」と感じた時は、少し休憩して気持ちをリフレッシュさせましょう。",
            f"{username}さん、調子が出ない日は小さなタスクを1つクリアするだけで十分です。焦らず自分のペースで行きましょう。"
        ]
        return random.choice(responses)
    # 一般的な会話・挨拶など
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

    ans = await generate_ai_text(prompt)
    if ans:
        return ans

    # 動的ヒューリスティック応答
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

    raw_res = await generate_ai_text(prompt)
    if raw_res:
        cleaned = clean_json_string(raw_res)
        try:
            parsed = json.loads(cleaned)
            if isinstance(parsed, list):
                return parsed
            elif isinstance(parsed, dict):
                return [parsed]
        except Exception as je:
            print(f"JSON Parse Error on AI Response: {je}, Raw: {raw_res}")

    return []