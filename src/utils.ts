import type { KeyExtractor } from './types';

export const isFunction = (f: any): f is (...args: any[]) => any =>
  typeof f === 'function';

// Same extraction rules as FlatList's default keyExtractor
// (@react-native/virtualized-lists VirtualizeUtils).
export const defaultKeyExtractor: KeyExtractor = (item, index) => {
  if (typeof item === 'object' && item?.key != null) {
    return item.key;
  }
  if (typeof item === 'object' && item?.id != null) {
    return item.id;
  }
  return String(index);
};

export function parallelize<F>(...funs: (F | undefined)[]) {
  return ((...props: unknown[]) => {
    for (let i = 0; i < funs.length; i++) {
      const fun = funs[i];
      if (typeof fun === 'function') {
        fun(...props);
      }
    }
  }) as F;
}
