import { describe, it, expect } from 'vitest';
import {
  binarySearchByDateKey,
  evaluateRPNExpression,
  slidingWindowMaxSum,
  DateIndexedItem,
} from '../utils/algorithms';

describe('Frontend Algorithms (Binary Search, RPN, Sliding Window)', () => {
  it('binarySearchByDateKey finds exact date items in O(log N + K)', () => {
    const sorted: DateIndexedItem<string>[] = [
      { dateKey: '2026-12-01', item: 'A' },
      { dateKey: '2026-12-05', item: 'B' },
      { dateKey: '2026-12-05', item: 'C' },
      { dateKey: '2026-12-10', item: 'D' },
    ];
    expect(binarySearchByDateKey(sorted, '2026-12-05')).toEqual(['B', 'C']);
    expect(binarySearchByDateKey(sorted, '2026-12-06')).toEqual([]);
  });

  it('evaluateRPNExpression safely evaluates arithmetic expressions in O(N)', () => {
    expect(evaluateRPNExpression('1200+500*2')).toBe(2200);
    expect(evaluateRPNExpression('(3000-500)/2')).toBe(1250);
    expect(evaluateRPNExpression('100/0')).toBeNull();
  });

  it('slidingWindowMaxSum calculates max window sum in O(N)', () => {
    expect(slidingWindowMaxSum([100, 500, 800, 200, 100], 3)).toBe(1500);
    expect(slidingWindowMaxSum([], 3)).toBe(0);
  });
});
