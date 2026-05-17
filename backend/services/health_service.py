from models import HealthCreate
import random

def generate_action_recommendation(health_data: HealthCreate) -> str:
  """
  健康状態を分析し、最適な行動を提案する（AI Life-OSの心臓部）
  【保守性(Maintainability)】ビジネスロジックをサービス層に集約。UIやDB変更の影響を受けず、ロジック単体でのテストや改善が可能。
  """
  if health_data.excellent:
    actions = [
        "絶好調！AWS SAAの模擬試験を1回分一気に解ききろう！",
        "最強状態！AI Life-OSの新機能（タスク機能）の設計を一気に進めよう！",
        "脳がクリア！応用情報技術者の過去問道場で苦手分野を潰そう！"
    ]
    return random.choice(actions)
  
  elif health_data.good:
      return "通常運転。まずはLife-OSのコードを1コミット進める。その後、学校の課題を最速で終わらせよう。"
        
  elif health_data.bad:
      return "【警告: リソース枯渇】今日はコードを書かない！早風呂に入って、22時までに完全に睡眠環境（ゲーミングホテル風）を整えて寝ろ！"
        
  else:
      # 自由記述（note）があった場合
      return f"「{health_data.note}」の状態ですね。まずは深呼吸。無理せず、できる範囲でLife-OSの改善案をメモするだけに留めましょう。"