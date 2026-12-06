/**
 * AI Life-OS フロントエンド向け計算量最適化アルゴリズムユーティリティ
 *
 * 1. 二分探索 (Binary Search): O(log N + K) でソート済みイベントから特定日のアイテムを高速抽出
 * 2. 逆ポーランド記法 (RPN / Shunting-Yard): O(N) で eval() を使わず数式を安全に評価
 * 3. 尺取り法 (Sliding Window): O(N) で連続期間合計・最大ストリークを算出
 */

export interface DateIndexedItem<T> {
  dateKey: string;
  item: T;
}

/**
 * 二分探索 (lowerBound): keys[mid] >= target を満たす最小インデックスを O(log N) で返す
 */
export function lowerBound<T>(sorted: DateIndexedItem<T>[], targetDateKey: string): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid].dateKey < targetDateKey) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/**
 * 二分探索 (upperBound): keys[mid] > target を満たす最小インデックスを O(log N) で返す
 */
export function upperBound<T>(sorted: DateIndexedItem<T>[], targetDateKey: string): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid].dateKey <= targetDateKey) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/**
 * 昇順ソート済み配列から指定日付キーに一致する要素のみを O(log N + K) で抽出する
 */
export function binarySearchByDateKey<T>(sorted: DateIndexedItem<T>[], targetDateKey: string): T[] {
  const start = lowerBound(sorted, targetDateKey);
  const end = upperBound(sorted, targetDateKey);
  const result: T[] = [];
  for (let i = start; i < end; i++) {
    result.push(sorted[i].item);
  }
  return result;
}

const PRECEDENCE: Record<string, number> = {
  '+': 1,
  '-': 1,
  '*': 2,
  '/': 2,
};

/**
 * 操車場アルゴリズム (Shunting-Yard): 中置記法 -> 逆ポーランド記法 (RPN) を O(N) で変換
 */
export function infixToRPN(expression: string): string[] {
  const tokens = expression.replace(/\s+/g, '').match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens) return [];

  const output: string[] = [];
  const ops: string[] = [];

  for (const tok of tokens) {
    if (/^\d/.test(tok)) {
      output.push(tok);
    } else if (tok in PRECEDENCE) {
      while (
        ops.length > 0 &&
        ops[ops.length - 1] in PRECEDENCE &&
        PRECEDENCE[ops[ops.length - 1]] >= PRECEDENCE[tok]
      ) {
        output.push(ops.pop()!);
      }
      ops.push(tok);
    } else if (tok === '(') {
      ops.push(tok);
    } else if (tok === ')') {
      while (ops.length > 0 && ops[ops.length - 1] !== '(') {
        output.push(ops.pop()!);
      }
      if (ops.length === 0) {
        throw new Error('括弧の対応が不正です');
      }
      ops.pop();
    }
  }

  while (ops.length > 0) {
    const top = ops.pop()!;
    if (top === '(' || top === ')') {
      throw new Error('括弧の対応が不正です');
    }
    output.push(top);
  }

  return output;
}

/**
 * 逆ポーランド記法 (RPN) スタック評価: O(N) で数式を安全に評価する (eval 不使用)
 * 例: "(1200+500)*2" -> 3400
 */
export function evaluateRPNExpression(expression: string): number | null {
  try {
    const rpn = infixToRPN(expression);
    if (rpn.length === 0) return null;

    const stack: number[] = [];
    for (const tok of rpn) {
      if (tok in PRECEDENCE) {
        if (stack.length < 2) return null;
        const b = stack.pop()!;
        const a = stack.pop()!;
        if (tok === '+') stack.push(a + b);
        else if (tok === '-') stack.push(a - b);
        else if (tok === '*') stack.push(a * b);
        else if (tok === '/') {
          if (b === 0) return null;
          stack.push(a / b);
        }
      } else {
        stack.push(Number(tok));
      }
    }

    if (stack.length !== 1 || !Number.isFinite(stack[0])) return null;
    return stack[0];
  } catch {
    return null;
  }
}

/**
 * 尺取り法 (Sliding Window): 昇順ソート済みの日次数値配列から
 * 連続 windowSize 件の最大合計を O(N) で算出する
 */
export function slidingWindowMaxSum(values: number[], windowSize: number): number {
  if (values.length === 0 || windowSize <= 0) return 0;
  let current = 0;
  let best = 0;
  let left = 0;

  for (let right = 0; right < values.length; right++) {
    current += values[right];
    while (right - left + 1 > windowSize) {
      current -= values[left];
      left++;
    }
    if (current > best) {
      best = current;
    }
  }
  return best;
}
