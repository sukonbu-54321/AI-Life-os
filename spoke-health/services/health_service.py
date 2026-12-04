from models import HealthCreate
import random

def generate_action_recommendation(health_data: HealthCreate) -> str:
    if health_data.excellent:
        actions = [
            "絶好調です！優先度の高い学習やタスクに集中して取り組みましょう！",
            "コンディション抜群です！今日一番重要な課題を一気に進めてみましょう！",
            "頭が冴えています！苦手分野の復習やアウトプットに挑戦しましょう！"
        ]
        return random.choice(actions)

    elif health_data.good:
        return "順調なコンディションです。まずは小さなタスクから着実に進めていきましょう。"

    elif health_data.bad:
        return "【警告: リソース枯渇】無理は禁物です！今日は早めに作業を切り上げ、十分な睡眠と休息を優先しましょう。"

    else:
        return f"「{health_data.note}」の状態ですね。まずは深呼吸して、無理のない範囲でできることから進めましょう。"
