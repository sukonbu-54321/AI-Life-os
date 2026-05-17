import json
import os
from typing import List, Dict

# データ保存用のディレクトリ
DATA_DIR = "data"

# 【保守性(Maintainability)】ファイル永続化ロジックをサービスとして独立。将来的なDB移行時もこの関数を修正するだけで済む。
def save_to_json(filename: str, new_data: Dict):
    file_path = os.path.join(DATA_DIR, filename)
    
    if os.path.exists(file_path):
        with open(file_path, "r", encoding="utf-8") as f:
            try:
                data_list = json.load(f)
            except json.JSONDecodeError:
                # 【可用性(Availability)】データ破損時もクラッシュさせず、空の状態から復帰して書き込みを継続。
                data_list = []
    else:
        data_list = []

    data_list.append(new_data)

    with open(file_path, "w", encoding="utf-8") as f:
        json.dump(data_list, f, ensure_ascii=False, indent=4)
    
    return data_list