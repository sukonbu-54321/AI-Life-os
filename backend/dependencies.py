# backend/dependencies.py

# 【セキュリティ・保守性(Maintainability)】
# ユーザーの認証・識別ロジックを一元管理する依存関係モジュール。
# 将来的にJWTトークン認証などを導入する際も、この関数の中身を書き換えるだけでシステム全体に適用できます。
def get_current_user_id() -> int:
    """現在のログインユーザーIDを返却する（現在はモックとして 1 固定）"""
    return 1
