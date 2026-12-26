// store가 리스트의 상태에 맞춰 콜백을 실행하는 규칙을 검증하는 단위 테스트
import {
  createList,
  enter,
  leave,
  register,
  sync,
  type MountedItem,
  type Registration,
} from '../store';
import type { Callback } from '../types';

const createItem = (key: string, list = createList()): MountedItem => ({
  key,
  list,
  parent: undefined,
  isRecycled: false,
});

const createRegistration = (
  callback: Callback,
  item = createItem('a')
): Registration => ({ item, callback, isForFirst: false });

const tracked = (name: string, log: string[]) => () => {
  log.push(`enter ${name}`);
  return () => {
    log.push(`leave ${name}`);
  };
};

test('a registration enters once until it leaves', () => {
  const log: string[] = [];
  const registration = createRegistration(tracked('a', log));

  leave(registration);
  expect(log).toEqual([]);

  enter(registration);
  enter(registration);
  expect(log).toEqual(['enter a']);

  leave(registration);
  leave(registration);
  expect(log).toEqual(['enter a', 'leave a']);

  enter(registration);
  expect(log).toEqual(['enter a', 'leave a', 'enter a']);
});

test('swapping the callback affects only the next enter', () => {
  const log: string[] = [];
  const registration = createRegistration(tracked('old', log));
  enter(registration);

  registration.callback = tracked('new', log);
  leave(registration);
  enter(registration);
  expect(log).toEqual(['enter old', 'leave old', 'enter new']);
});

test('a visit that ends inside its own callback does not take over the next visit', () => {
  const log: string[] = [];
  let visits = 0;
  const registration = createRegistration(() => {
    visits += 1;
    const visit = visits;
    log.push(`enter ${visit}`);
    if (visit === 1) {
      leave(registration);
      enter(registration);
    }
    return () => {
      log.push(`leave ${visit}`);
    };
  });

  enter(registration);
  expect(log).toEqual(['enter 1', 'enter 2', 'leave 1']);

  leave(registration);
  expect(log).toEqual(['enter 1', 'enter 2', 'leave 1', 'leave 2']);
});

test('sync reaches every registration of a visible item only', () => {
  const log: string[] = [];
  const list = createList();
  ['a1', 'a2', 'b'].forEach((name) => {
    const item = createItem(name.charAt(0), list);
    register(item, createRegistration(tracked(name, log), item));
  });

  list.viewableKeys = ['a'];
  sync(list);
  list.viewableKeys = [];
  sync(list);
  expect(log).toEqual(['enter a1', 'enter a2', 'leave a1', 'leave a2']);
});

test('sync stops entering when a callback disables the list', () => {
  const log: string[] = [];
  const list = createList();
  const item = createItem('a', list);
  const disable = () => {
    log.push('disable');
    list.enabled = false;
  };
  register(item, createRegistration(disable, item));
  register(item, createRegistration(tracked('a', log), item));

  list.viewableKeys = ['a'];
  sync(list);
  expect(log).toEqual(['disable']);
});

test('the list forgets a key when nothing is left in its items', () => {
  const list = createList();
  const item = createItem('a', list);
  const removeFirst = register(
    item,
    createRegistration(() => {}, item)
  );
  const removeSecond = register(
    item,
    createRegistration(() => {}, item)
  );

  removeFirst();
  expect(list.contents.has('a')).toBe(true);
  removeSecond();
  expect(list.contents.has('a')).toBe(false);
});
