// data가 바뀌었는데 리스트가 보고하지 않을 때도 보이는 항목이 추적되는지 검증하는 테스트
import { act, render } from '@testing-library/react-native';
import { observe } from '../index';
import {
  FakeList,
  FirstItem,
  Item,
  ObservableList,
  showItems,
} from '../__fixtures__/FakeList';

const setup = (listProps?: object) => {
  const log: string[] = [];
  const ui = (data: string[] | null, props?: object) => (
    <ObservableList
      name="list"
      data={data}
      renderItem={({ item }: any) => <Item id={item} log={log} />}
      {...listProps}
      {...props}
    />
  );
  return { log, ui };
};

const wait = (time: number) => {
  act(() => {
    jest.advanceTimersByTime(time);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

// FlashList only reports when the visible indexes change.
describe('when other items take the place of the visible ones', () => {
  test('they enter after the list had the time to report', () => {
    const { log, ui } = setup({
      recycle: true,
      renderItem: ({ item }: any) => (
        <>
          <Item id={item} log={log} />
          <FirstItem id={item} log={log} />
        </>
      ),
    });
    const screen = render(ui(['a', 'b', 'c']));
    showItems('list', 'a', 'b');
    log.length = 0;

    screen.update(ui(['x', 'b', 'c']));
    expect(log.splice(0)).toEqual(['leave a', 'not first a']);

    // Twice the 250 ms that FlashList waits by default.
    wait(499);
    expect(log).toEqual([]);
    wait(1);
    expect(log).toEqual(['enter x', 'first x']);
  });

  test.each([
    [1000, 2000],
    // The list needs some time for the layout as well.
    [50, 250],
  ])(
    'they wait for the `minimumViewTime` of the list, here %i ms',
    (minimumViewTime, time) => {
      const { log, ui } = setup({
        recycle: true,
        viewabilityConfig: { minimumViewTime },
      });
      const screen = render(ui(['a']));
      showItems('list', 'a');
      screen.update(ui(['x']));
      log.length = 0;

      wait(time - 1);
      expect(log).toEqual([]);
      wait(1);
      expect(log).toEqual(['enter x']);
    }
  );

  // FlashList 2 keeps the visible items in view when some are added above them.
  test('they do not enter if the list reports others in time', () => {
    const { log, ui } = setup({ recycle: true });
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    log.length = 0;

    // The visible item moves to the next cell.
    screen.update(ui(['x', 'a', 'b']));
    expect(log.splice(0)).toEqual(['leave a', 'enter a']);

    wait(300);
    showItems('list', 'a');
    expect(jest.getTimerCount()).toBe(0);
    expect(log).toEqual([]);
  });

  test('a new array on every render does not make them wait longer', () => {
    const { log, ui } = setup({ recycle: true });
    const screen = render(ui(['a']));
    showItems('list', 'a');
    screen.update(ui(['x']));
    log.length = 0;

    for (let time = 0; time < 500; time += 50) {
      expect(log).toEqual([]);
      wait(50);
      screen.update(ui(['x']));
    }
    expect(log).toEqual(['enter x']);
  });

  test('items that come later have to wait on their own', () => {
    const { log, ui } = setup({ recycle: true });
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a', 'b');
    screen.update(ui(['x', 'b']));
    wait(400);
    screen.update(ui(['x', 'y']));
    log.length = 0;

    wait(100);
    expect(log.splice(0)).toEqual(['enter x']);
    wait(499);
    expect(log).toEqual([]);
    wait(1);
    expect(log).toEqual(['enter y']);
  });

  test('an item that moves away in the meantime does not enter', () => {
    const { log, ui } = setup({ recycle: true });
    const screen = render(ui(['a', 'b', 'c']));
    showItems('list', 'a');
    screen.update(ui(['x', 'b', 'c']));
    wait(300);
    screen.update(ui(['y', 'b', 'x']));
    log.length = 0;

    wait(200);
    expect(log).toEqual([]);
    wait(500);
    expect(log).toEqual(['enter y']);
  });

  // The list cannot start its own `minimumViewTime` before it gets the events of
  // the time in which JavaScript was busy.
  // The list reports that they left only after its `minimumViewTime`.
  test('they do not enter if they were visible for less than that', () => {
    const { log, ui } = setup({
      recycle: true,
      viewabilityConfig: { minimumViewTime: 1000 },
    });
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    screen.update(ui(['x', 'y']));
    log.length = 0;

    // The user scrolls after 900 ms.
    wait(900 + 1000);
    showItems('list', 'y');
    wait(1000);
    expect(log).toEqual(['enter y']);
  });

  // The list cannot start its own `minimumViewTime` before it gets the events of
  // the time in which JavaScript was busy.
  test('they do not enter if the list reports others late after a busy time', async () => {
    jest.useRealTimers();
    const { log, ui } = setup({ recycle: true });
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    screen.update(ui(['x', 'a', 'b']));
    log.length = 0;

    const reported = new Promise<void>((resolve) => {
      const handleLayout = () => {
        setTimeout(() => {
          showItems('list', 'a');
          resolve();
        }, 250);
      };
      setTimeout(handleLayout, 50);
    });
    const start = Date.now();
    while (Date.now() < start + 500) {
      // Busy.
    }
    await reported;
    expect(log).toEqual([]);
  });

  test('visible places that no longer exist are left out', () => {
    // It fails without an item, as most of them do.
    const keyExtractor = (item: string) => item.toLowerCase();
    const { log, ui } = setup({ recycle: true, keyExtractor });
    const screen = render(ui(['a', 'b', 'c']));
    showItems('list', 'b', 'c');
    screen.update(ui(['a', 'x']));
    log.length = 0;

    wait(500);
    expect(log).toEqual(['enter x']);
  });

  test('a nested list without a key follows the row of its recycled cell', () => {
    const { log, ui } = setup({
      recycle: true,
      renderItem: ({ item: row }: any) => (
        <ObservableList
          recycle
          name="inner"
          data={[`${row}/x`, `${row}/y`]}
          renderItem={({ item }: any) => <Item id={item} log={log} />}
        />
      ),
    });
    const screen = render(ui(['a']));
    showItems('list', 'a');
    showItems('inner', 'a/x');
    expect(log.splice(0)).toEqual(['enter a/x']);

    screen.update(ui(['b']));
    showItems('list', 'b');
    expect(log.splice(0)).toEqual(['leave a/x']);
    wait(500);
    expect(log).toEqual(['enter b/x']);
  });

  test('the list does not wait after it was unmounted', () => {
    const { ui } = setup({ recycle: true });
    const screen = render(ui(['a']));
    showItems('list', 'a');
    screen.update(ui(['x']));

    screen.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  test('`onViewableItemsChanged` is only called for what the list reports', () => {
    const onViewableItemsChanged = jest.fn();
    const { ui } = setup({ recycle: true, onViewableItemsChanged });
    const screen = render(ui(['a']));
    showItems('list', 'a');
    screen.update(ui(['x']));

    wait(500);
    expect(onViewableItemsChanged).toHaveBeenCalledTimes(1);
  });
});

// FlatList reports neither that it is empty nor that the same items are back.
describe.each([
  ['an empty array', []],
  ['null', null],
])('when the data becomes %s', (_name, noData) => {
  test('the same items enter when they are back', () => {
    const { log, ui } = setup();
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    screen.update(ui(noData));
    log.length = 0;

    screen.update(ui(['a', 'b']));
    wait(499);
    expect(log).toEqual([]);
    wait(1);
    expect(log).toEqual(['enter a']);
  });

  test('they do not enter if there are new items above them', () => {
    const { log, ui } = setup();
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    screen.update(ui(noData));
    log.length = 0;

    screen.update(ui(['x', 'a', 'b']));
    wait(110);
    showItems('list', 'x');
    wait(1000);
    expect(log).toEqual(['enter x']);
  });
});

// For example with `maintainVisibleContentPosition`. FlatList reports nothing
// then, because it still shows the same items.
test('items above the visible ones of a FlatList do not enter', () => {
  const { log, ui } = setup();
  const screen = render(ui(['a', 'b']));
  showItems('list', 'a');
  log.length = 0;

  screen.update(ui(['x', 'a', 'b']));
  wait(1000);
  expect(log).toEqual([]);
});

test('a list that shows other items than its `data` is not read again', () => {
  const ListWithIntro = ({ data, ...props }: any) => (
    <FakeList {...props} data={['intro', ...data]} />
  );
  const ObservableListWithIntro = observe(ListWithIntro as any) as any;
  const log: string[] = [];
  const ui = (data: string[]) => (
    <ObservableListWithIntro
      recycle
      name="list"
      data={data}
      keyExtractor={String}
      renderItem={({ item }: any) => <Item id={item} log={log} />}
    />
  );
  const screen = render(ui(['a']));
  showItems('list', 'intro');

  screen.update(ui(['x']));
  screen.update(ui([]));
  wait(1000);
  expect(log).toEqual(['enter intro']);
});
