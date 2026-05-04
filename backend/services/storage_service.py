import json
import os
from typing import List, Dict

# データ保存用のディレクトリ
DATA_DIR = "data"

def save_to_json(filename: str, new_data: Dict):
    file_path = os.path.join(DATA_DIR, filename)
    
    # 既存のデータを読み込む（ファイルがなければ空のリスト）
    if os.path.exists(file_path):
        with open(file_path, "r", encoding="utf-8") as f:
            try:
                data_list = json.load(f)
            except json.JSONDecodeError:
                data_list = []
    else:
        data_list = []

    # 新しいデータを追加
    data_list.append(new_data)

    # ファイルに書き込む
    with open(file_path, "w", encoding="utf-8") as f:
        json.dump(data_list, f, ensure_ascii=False, indent=4)
    
    return data_list