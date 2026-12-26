// useIsFirst가 화면의 첫 항목이 바뀔 때만 실행되는지 검증하는 테스트
import { render } from '@testing-library/react-native';
import {
  FirstItem,
  Item,
  ObservableList,
  showItems,
} from '../__fixtures__/FakeList';

const list = (log: string[], props?: object) => (
  <ObservableList
    name="list"
    data={['a', 'b', 'c']}
    renderItem={({ item }: any) => <FirstItem id={item} log={log} />}
    {...props}
  />
);

test('hooks that mount in visible rows run only in the first row', () => {
  const log: string[] = [];
  const ui = (loaded: boolean) =>
    list(log, {
      renderItem: ({ item }: any) =>
        loaded ? <FirstItem id={item} log={log} /> : null,
    });
  const screen = render(ui(false));
  showItems('list', 'a', 'b');

  screen.update(ui(true));
  expect(log.splice(0)).toEqual(['first a']);

  showItems('list', 'b', 'c');
  expect(log).toEqual(['not first a', 'first b']);
});

test('the first item changes after the other items of the same event', () => {
  const log: string[] = [];
  render(
    list(log, {
      renderItem: ({ item }: any) => (
        <>
          <Item id={item} log={log} />
          <FirstItem id={item} log={log} />
        </>
      ),
    })
  );
  showItems('list', 'a', 'b');
  log.length = 0;

  showItems('list', 'c');
  expect(log).toEqual([
    'enter c',
    'leave a',
    'leave b',
    'not first a',
    'first c',
  ]);
});

describe('when the list is disabled and enabled', () => {
  test('enabling reports the first item that is already visible', () => {
    const log: string[] = [];
    const screen = render(list(log, { observeEnabled: false }));
    showItems('list', 'a', 'b');
    expect(log).toEqual([]);

    screen.update(list(log, { observeEnabled: true }));
    expect(log).toEqual(['first a']);
  });

  test('a first item that changed in the meantime is reported on enabling', () => {
    const log: string[] = [];
    const screen = render(list(log));
    showItems('list', 'a', 'b');
    screen.update(list(log, { observeEnabled: false }));
    expect(log.splice(0)).toEqual(['first a']);

    showItems('list', 'b', 'c');
    expect(log).toEqual([]);

    screen.update(list(log, { observeEnabled: true }));
    expect(log).toEqual(['not first a', 'first b']);
  });

  test('the same first item is not reported again', () => {
    const log: string[] = [];
    const screen = render(list(log));
    showItems('list', 'a', 'b');
    expect(log.splice(0)).toEqual(['first a']);

    screen.update(list(log, { observeEnabled: false }));
    screen.update(list(log, { observeEnabled: true }));
    expect(log).toEqual([]);
  });
});

describe('in a nested list', () => {
  const nested = (log: string[]) => (
    <ObservableList
      name="outer"
      data={['row1', 'row2']}
      renderItem={({ item }: any) => (item === 'row1' ? list(log) : null)}
    />
  );

  test('the first item is reported once its row becomes visible', () => {
    const log: string[] = [];
    render(nested(log));
    showItems('list', 'a', 'b');
    expect(log).toEqual([]);

    showItems('outer', 'row1');
    expect(log).toEqual(['first a']);
  });

  test('the same first item is not reported again when its row returns', () => {
    const log: string[] = [];
    render(nested(log));
    showItems('outer', 'row1');
    showItems('list', 'a', 'b');
    expect(log.splice(0)).toEqual(['first a']);

    showItems('outer', 'row2');
    showItems('outer', 'row1');
    expect(log).toEqual([]);
  });
});
