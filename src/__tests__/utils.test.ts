// defaultKeyExtractor가 FlatList 기본 키 추출 규칙과 일치하는지 검증하는 테스트
import { defaultKeyExtractor } from '../utils';

describe('defaultKeyExtractor', () => {
  test('follows the same rules as FlatList', () => {
    expect(defaultKeyExtractor({ key: 'k', id: 'i' }, 5)).toBe('k');
    expect(defaultKeyExtractor({ id: 'i' }, 5)).toBe('i');
    expect(defaultKeyExtractor({ name: 'n' }, 5)).toBe('5');
    expect(defaultKeyExtractor('item', 5)).toBe('5');
    expect(defaultKeyExtractor(7, 5)).toBe('5');
    expect(defaultKeyExtractor(null, 5)).toBe('5');
    expect(defaultKeyExtractor(undefined, 5)).toBe('5');
  });
});
