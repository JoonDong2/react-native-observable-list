// store의 콜백 등록/교체/소비 동작을 검증하는 단위 테스트
import {
  addCallback,
  consumeCallbacks,
  consumeCleans,
  replaceCallback,
  type Store,
} from '../store';

const createStore = (): Store => ({
  callbacksMap: { current: undefined },
  cleansMap: { current: undefined },
});

test('replaceCallback swaps a pending callback without executing it', () => {
  const store = createStore();
  const log: string[] = [];
  const cb1 = () => {
    log.push('cb1');
  };
  const cb2 = () => {
    log.push('cb2');
  };

  addCallback(store, 'key', cb1);
  expect(replaceCallback(store, 'key', cb1, cb2)).toBe(true);
  expect(log).toEqual([]);

  consumeCallbacks('key', store);
  expect(log).toEqual(['cb2']);
});

test('replaceCallback keeps the clean of an executed callback', () => {
  const store = createStore();
  const log: string[] = [];
  const cb1 = () => {
    log.push('cb1');
    return () => {
      log.push('clean1');
    };
  };
  const cb2 = () => {
    log.push('cb2');
    return () => {
      log.push('clean2');
    };
  };

  addCallback(store, 'key', cb1);
  consumeCallbacks('key', store); // cb1 executed, clean1 stored.
  expect(replaceCallback(store, 'key', cb1, cb2)).toBe(true);
  expect(log).toEqual(['cb1']);

  consumeCleans('key', store); // leave: clean1 runs, cb2 is given back.
  consumeCallbacks('key', store); // next enter: cb2 runs.
  expect(log).toEqual(['cb1', 'clean1', 'cb2']);
});

test('replaceCallback returns false when the old callback is not registered', () => {
  const store = createStore();
  expect(
    replaceCallback(
      store,
      'key',
      () => {},
      () => {}
    )
  ).toBe(false);
});
