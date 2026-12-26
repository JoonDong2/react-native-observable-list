// store의 등록, 진입, 이탈 규칙을 검증하는 단위 테스트
import {
  addRegistration,
  createRegistration,
  enter,
  enterItem,
  leave,
  leaveItem,
  removeRegistration,
  type Store,
} from '../store';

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

test('enterItem and leaveItem reach every registration of that key only', () => {
  const log: string[] = [];
  const store: Store = new Map();
  addRegistration(store, 'a', createRegistration(tracked('a1', log)));
  addRegistration(store, 'a', createRegistration(tracked('a2', log)));
  addRegistration(store, 'b', createRegistration(tracked('b', log)));

  enterItem(store, 'a', () => true);
  leaveItem(store, 'a');
  expect(log).toEqual(['enter a1', 'enter a2', 'leave a1', 'leave a2']);
});

test('enterItem stops entering when a callback closes the gate', () => {
  const log: string[] = [];
  const store: Store = new Map();
  let isOpen = true;
  addRegistration(
    store,
    'a',
    createRegistration(() => {
      log.push('enter a1');
      isOpen = false;
    })
  );
  addRegistration(store, 'a', createRegistration(tracked('a2', log)));

  enterItem(store, 'a', () => isOpen);
  expect(log).toEqual(['enter a1']);
});

test('removing the last registration of a key frees the key', () => {
  const log: string[] = [];
  const store: Store = new Map();
  const first = createRegistration(tracked('first', log));
  const second = createRegistration(tracked('second', log));
  addRegistration(store, 'a', first);
  addRegistration(store, 'a', second);

  removeRegistration(store, 'a', first);
  enterItem(store, 'a', () => true);
  expect(log).toEqual(['enter second']);

  removeRegistration(store, 'a', second);
  expect(store.size).toBe(0);
});
