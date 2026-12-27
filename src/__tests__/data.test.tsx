// data가 바뀌었는데 리스트가 보고하지 않을 때도 보이는 항목이 추적되는지 검증하는 테스트
import React, { useState } from 'react';
import { act, render } from '@testing-library/react-native';
import { observe } from '../index';
import {
  createReport,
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
    wait(399);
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
    wait(300);
    expect(log).toEqual(['enter y']);
  });

  test('an item that comes back in the meantime stays', () => {
    const { log, ui } = setup({ recycle: true });
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    screen.update(ui(['x', 'b']));
    log.length = 0;

    wait(100);
    screen.update(ui(['a', 'b']));
    expect(log).toEqual(['enter a']);
    wait(1000);
    expect(log).toEqual(['enter a']);
  });

  test('the list does not wait if the visible places show the same items', () => {
    const { ui } = setup({ recycle: true });
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');

    screen.update(ui(['a', 'x', 'y']));
    expect(jest.getTimerCount()).toBe(0);
  });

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

// FlashList 2 keeps the cell of such an item, and does not render it again.
describe('when items move to other places', () => {
  const setupMovingItems = () => {
    const rendered: string[] = [];
    const { log, ui } = setup({ keepsMovedItems: true });
    // The same function for every render, because a new one renders all items.
    const renderItem = ({ item }: any) => {
      rendered.push(item);
      return (
        <>
          <Item id={item} log={log} />
          <FirstItem id={item} log={log} />
        </>
      );
    };
    return {
      log,
      rendered,
      ui: (data: string[], props?: object) =>
        ui(data, { renderItem, ...props }),
    };
  };

  test('the ones that come to a visible place enter', () => {
    const { log, ui } = setupMovingItems();
    const screen = render(ui(['a', 'b', 'c', 'd']));
    showItems('list', 'b', 'c');
    log.length = 0;

    screen.update(ui(['b', 'c', 'd']));
    wait(499);
    expect(log).toEqual([]);
    wait(1);
    expect(log).toEqual(['enter d', 'leave b', 'not first b', 'first c']);
  });

  test('the ones that come to a visible place with the next change enter', () => {
    const { log, ui } = setupMovingItems();
    const screen = render(ui(['a', 'b', 'c', 'd']));
    showItems('list', 'b', 'c');
    screen.update(ui(['b', 'c', 'd']));
    wait(500);
    log.length = 0;

    screen.update(ui(['c', 'd', 'e']));
    wait(500);
    expect(log).toEqual(['enter e', 'leave c', 'not first c', 'first d']);
  });

  test('the one that comes to the place of a removed one enters', () => {
    const { log, ui } = setupMovingItems();
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    log.length = 0;

    screen.update(ui(['b']));
    wait(500);
    expect(log).toEqual(['enter b', 'first b']);
  });

  test('the ones that the list keeps in view stay', () => {
    const { log, ui } = setupMovingItems();
    const screen = render(ui(['a', 'b', 'c']));
    showItems('list', 'a', 'b');
    screen.update(ui(['x', 'a', 'b', 'c']));
    showItems('list', 'a', 'b');
    log.length = 0;

    screen.update(ui(['x', 'a', 'b', 'c', 'd']));
    wait(1000);
    expect(log).toEqual([]);
  });

  test.each([
    ['below', ['a', 'b', 'new']],
    ['at the visible place', ['new', 'a', 'b']],
  ])('only a new item %s is rendered', (_place, data) => {
    const { rendered, ui } = setupMovingItems();
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    rendered.length = 0;

    screen.update(ui(data));
    wait(1000);
    expect(rendered).toEqual(['new']);
  });

  test('nothing is rendered again if the list scrolls faster than it renders', () => {
    const { rendered, ui } = setupMovingItems();
    render(ui(['a', 'b', 'c'], { rendered: [0, 1] }));
    showItems('list', 'a', 'b');
    rendered.length = 0;

    showItems('list', 'b', 'c');
    expect(rendered).toEqual([]);
  });

  test('nothing is rendered again for more items while the list scrolls', () => {
    const { rendered, ui } = setupMovingItems();
    const screen = render(ui(['a', 'b', 'c']));
    showItems('list', 'a', 'b');
    rendered.length = 0;

    // The list has not reported the new place yet.
    screen.update(ui(['a', 'b', 'c'], { rendered: [2, 2] }));
    screen.update(ui(['a', 'b', 'c', 'd'], { rendered: [2, 2] }));
    wait(249);
    showItems('list', 'c');
    wait(1000);
    expect(rendered).toEqual([]);
  });

  // Such as `Array(3).fill(null)` for a skeleton.
  test('nothing is rendered again if all items are the same', () => {
    const { rendered, ui } = setupMovingItems();
    const skeleton = {
      keepsMovedItems: false,
      recycle: true,
      keyExtractor: (_item: string, index: number) => String(index),
    };
    render(ui(['x', 'x', 'x'], skeleton));
    rendered.length = 0;

    showItems('list', 'x');
    expect(rendered).toEqual([]);
  });
});

// Such as a pager, which only reports when the page changes.
test('other items enter in a list that only reports other places', () => {
  const { log, ui } = setup();
  const screen = render(ui(['a', 'b']));
  showItems('list', 'b');
  log.length = 0;

  screen.update(ui(['x', 'y']));
  wait(500);
  expect(log).toEqual(['enter y']);
});

test('a new page enters, although the previous one is still rendered', () => {
  const { log, ui } = setup({ reportsPlaces: true });
  const screen = render(ui(['a', 'b']));
  showItems('list', 'a');
  log.length = 0;

  screen.update(ui(['new', 'a', 'b']));
  wait(500);
  expect(log).toEqual(['enter new', 'leave a']);
});

test('other items enter if they replace the reported ones before these were rendered', () => {
  const { log, ui } = setup({ recycle: true });
  const screen = render(ui(['a', 'b'], { rendered: [0, 0] }));
  showItems('list', 'b');

  screen.update(ui(['x', 'y']));
  wait(500);
  expect(log).toEqual(['enter y']);
});

let reportInSections = (..._items: string[]) => {};
const SectionList = ({ sections, renderItem, ...props }: any) => {
  const tokens: any[] = sections.flatMap((section: any) =>
    section.data.map((item: string, index: number) => ({
      item,
      index,
      section,
      isViewable: true,
    }))
  );
  reportInSections = (...items) =>
    props.onViewableItemsChanged({
      viewableItems: tokens.filter(({ item }) => items.includes(item)),
      changed: [],
    });
  return tokens.map(({ item, index, section }) => (
    <React.Fragment key={item}>
      {renderItem({ item, index, section })}
    </React.Fragment>
  ));
};
const ObservableSectionList = observe(SectionList as any) as any;

// The index starts again in every section.
describe('the first item of a SectionList', () => {
  const setupSections = (label: (item: string) => string = String) => {
    const log: string[] = [];
    const ui = (...sections: string[][]) => (
      <ObservableSectionList
        sections={sections.map((data) => ({ data }))}
        keyExtractor={String}
        renderItem={({ item }: any) => <FirstItem id={label(item)} log={log} />}
      />
    );
    return { log, ui };
  };

  test('stays when the visible ones move to other sections', () => {
    const { log, ui } = setupSections();
    const screen = render(ui(['a', 'b']));
    act(() => reportInSections('a', 'b'));

    screen.update(ui(['x', 'a'], ['b']));
    wait(1000);
    expect(log).toEqual(['first a']);
  });

  test('is the same one in the next row if that has the same items', () => {
    let row = 'a';
    const { log, ui } = setupSections((item) => `${row}/${item}`);
    const list = () => (
      <ObservableList
        recycle
        name="list"
        data={[row]}
        renderItem={() => ui(['x', 'y'], ['z'])}
      />
    );
    const screen = render(list());
    showItems('list', 'a');
    act(() => reportInSections('x', 'y', 'z'));
    expect(log.splice(0)).toEqual(['first a/x']);

    row = 'b';
    screen.update(list());
    showItems('list', 'b');
    wait(500);
    expect(log).toEqual(['not first a/x', 'first b/x']);
  });
});

// Such as a carousel that has to measure itself first.
test('an item enters at once if the list has reported it before it renders it', () => {
  let report = () => {};
  let renderItems = () => {};
  const LateList = ({ data, renderItem, onViewableItemsChanged }: any) => {
    const [isReady, setIsReady] = useState(false);
    const viewableItems = [{ item: data[0], index: 0, isViewable: true }];
    report = () => onViewableItemsChanged({ viewableItems, changed: [] });
    renderItems = () => setIsReady(true);
    return isReady ? renderItem({ item: data[0], index: 0 }) : null;
  };
  const ObservableLateList = observe(LateList as any) as any;
  const log: string[] = [];
  const ui = () => (
    <ObservableLateList
      data={['a']}
      keyExtractor={String}
      renderItem={({ item }: any) => <Item id={item} log={log} />}
    />
  );
  const screen = render(ui());
  act(() => report());

  screen.update(ui());
  act(() => renderItems());
  expect(log).toEqual(['enter a']);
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

  test('they wait again when that happens twice', () => {
    const { log, ui } = setup();
    const screen = render(ui(['a']));
    showItems('list', 'a');
    log.length = 0;
    screen.update(ui(noData));
    screen.update(ui(['a']));
    wait(300);

    screen.update(ui(noData));
    screen.update(ui(['a']));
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
test.each([
  ['', ['a', 'b'], {}],
  [' with ids that look like indexes', ['0', '1'], {}],
  [
    ' that has its own `keyExtractor`',
    ['a', 'b'],
    { keyExtractor: (item: string) => `other key of ${item}` },
  ],
])(
  'items above the visible ones of a FlatList%s do not enter',
  (_, data, props) => {
    const { log, ui } = setup(props);
    const screen = render(ui(data));
    showItems('list', data[0]!);
    log.length = 0;

    screen.update(ui(['x', ...data]));
    wait(1000);
    expect(log).toEqual([]);
  }
);

// For example with `maintainVisibleContentPosition`, as above.
test('the first item changes when the items of a FlatList move and change their order', () => {
  const { log, ui } = setup({
    renderItem: ({ item }: any) => <FirstItem id={item} log={log} />,
  });
  const screen = render(ui(['a', 'b', 'c']));
  showItems('list', 'a', 'b');
  log.length = 0;

  screen.update(ui(['x', 'b', 'a', 'c']));
  wait(500);
  expect(log).toEqual(['not first a', 'first b']);
});

const indexOf = (data: string[], item: string) => data.indexOf(item);

// FlatList looks up the items before it waits for its `minimumViewTime`.
describe('when the `data` changes before a FlatList reports it', () => {
  const setupLateReport = (List: any = ObservableList) => {
    const log: string[] = [];
    const ui = (data: string[]) => (
      <List
        name="list"
        data={data}
        keyExtractor={String}
        viewabilityConfig={{ minimumViewTime: 500 }}
        renderItem={({ item }: any) => (
          <>
            <Item id={item} log={log} />
            <FirstItem id={item} log={log} />
          </>
        )}
      />
    );
    return { log, ui };
  };

  test('the first item is the first one in the new order', () => {
    const { log, ui } = setupLateReport();
    const screen = render(ui(['a', 'b', 'c']));
    const report = createReport('list', 'a', 'b', 'c');
    screen.update(ui(['c', 'a', 'b']));
    wait(100);
    screen.update(ui(['b', 'a', 'c']));
    wait(400);
    act(report);
    expect(log).toContain('first b');
    log.length = 0;

    screen.update(ui(['c', 'b', 'a']));
    wait(1000);
    expect(log).toEqual(['not first b', 'first c']);
  });

  test('items that replace the reported ones do not enter yet', () => {
    const { log, ui } = setupLateReport();
    const screen = render(ui(['a', 'b']));
    const report = createReport('list', 'a', 'b');
    screen.update(ui(['a', 'x']));
    act(report);
    expect(log).toEqual(['enter a', 'first a']);
  });

  // The cells do not have the order of the list then.
  test.each([
    ['leaves out the index', {}, 0, () => undefined],
    // After the `minimumViewTime`, a FlatList knows about the new `data`.
    ['gives the index in its `data`', {}, 500, indexOf],
    // A FlashList always does.
    ['gives the index in its `data`', { recycle: true }, 0, indexOf],
  ])(
    'the first item is the reported one in a component that sorts and %s, %j',
    (_name, kind, time, getIndex) => {
      const SortedList = ({ data, renderItem, ...props }: any) => (
        <FakeList
          {...props}
          {...kind}
          data={[...data].sort()}
          renderItem={({ item }: any) =>
            renderItem({ item, index: getIndex(data, item) })
          }
        />
      );
      const { log, ui } = setupLateReport(observe(SortedList as any));
      const screen = render(ui(['b', 'c']));
      const data = ['b', 'c', 'a'];
      screen.update(ui(data));

      wait(time);
      screen.update(ui(data));
      showItems('list', 'a', 'b', 'c');
      expect(log).toContain('first a');
    }
  );
});

let block = (_item: string) => {};
const Feed = ({ data, sorts = true, ...props }: any) => {
  const [blocked, setBlocked] = useState('');
  block = setBlocked;
  const shownData = data.filter((item: string) => item !== blocked);
  return <FakeList {...props} data={sorts ? shownData.sort() : shownData} />;
};
const ObservableFeed = observe(Feed as any) as any;

describe.each([
  ['FlashList', { recycle: true }],
  ['FlatList', {}],
])('a component that gives a %s other items than its `data`', (_name, kind) => {
  const setupFeed = () => {
    const log: string[] = [];
    const ui = (data: string[]) => (
      <ObservableFeed
        {...kind}
        name="list"
        data={data}
        keyExtractor={String}
        renderItem={({ item }: any) => (
          <>
            <Item id={item} log={log} />
            <FirstItem id={item} log={log} />
          </>
        )}
      />
    );
    const screen = render(ui(['a', 'b', 'c']));
    act(() => block('0'));
    showItems('list', 'a', 'b');
    log.length = 0;
    return { log, ui, screen };
  };

  test.each([
    ['gets an item that it does not show', ['0', 'a', 'b', 'c']],
    ['gets its items in another order', ['b', 'a', 'c']],
  ])('does nothing when it %s', (_change, data) => {
    const { log, ui, screen } = setupFeed();
    screen.update(ui(data));
    wait(1000);
    expect(log).toEqual([]);
  });

  test('lets the items enter that it shows instead of others', () => {
    const { log } = setupFeed();
    act(() => block('a'));
    log.length = 0;
    // A FlatList reports this change by itself.
    if (!('recycle' in kind)) showItems('list', 'b', 'c');
    wait(500);
    expect(log).toContain('enter c');
    expect(log).toContain('first b');
  });
});

test.each([
  // The items may have moved without a render.
  ['FlashList', 'twice', { recycle: true }, 2],
  ['FlatList', 'once', {}, 1],
])(
  'a component with other items than its `data` renders a %s %s for new `data`',
  (_name, _times, kind, times) => {
    const rendered: string[] = [];
    const renderItem = ({ item }: any) => {
      rendered.push(item);
      return null;
    };
    const ui = (data: string[]) => (
      <ObservableFeed
        {...kind}
        name="list"
        data={data}
        keyExtractor={String}
        renderItem={renderItem}
      />
    );
    const screen = render(ui(['a', 'b']));
    showItems('list', 'a');
    rendered.length = 0;

    screen.update(ui(['b', 'a']));
    showItems('list', 'b');
    showItems('list', 'a');
    expect(rendered).toHaveLength(2 * times);
  }
);

describe('a component that filters the `data` for FlashList 2', () => {
  const setupFilter = (...firstData: string[]) => {
    const log: string[] = [];
    const renderItem = ({ item }: any) => <Item id={item} log={log} />;
    const ui = (data: string[]) => (
      <ObservableFeed
        keepsMovedItems
        sorts={false}
        name="list"
        data={data}
        keyExtractor={String}
        renderItem={renderItem}
      />
    );
    const screen = render(ui([]));
    act(() => block('0'));
    screen.update(ui(firstData));
    return { log, update: (...data: string[]) => screen.update(ui(data)) };
  };

  test('follows items that move, also again and again', () => {
    const { log, update } = setupFilter('a', '0', 'b', 'c', 'd');
    showItems('list', 'a', 'b');
    log.length = 0;

    update('a', '0', 'c', 'b', 'd');
    wait(500);
    expect(log.splice(0)).toEqual(['enter c', 'leave b']);

    update('a', '0', 'd', 'c', 'b');
    wait(500);
    expect(log).toEqual(['enter d', 'leave c']);
  });

  // Then the cells of items that moved have an old index that is the same as
  // the new one in the `data`.
  test('follows items that move by as many places as it leaves out', () => {
    const { log, update } = setupFilter('a', '0', 'b', 'c', 'd');
    showItems('list', 'b', 'c');
    log.length = 0;

    update('0', 'b', 'c', 'd');
    wait(500);
    expect(log).toEqual(['enter d', 'leave b']);
  });

  test('follows items that move after the list kept them in view', () => {
    const { log, update } = setupFilter('a', '0', 'x', 'b', 'c', 'd');
    showItems('list', 'b', 'c');
    update('0', 'x', 'b', 'c', 'd');
    showItems('list', 'b', 'c');
    log.length = 0;

    update('0', 'x', 'b', 'd', 'c');
    wait(500);
    expect(log).toEqual(['enter d', 'leave c']);
  });

  // The items below only move then, so no cell has the index of that place.
  test('lets the next items enter when it hides visible ones', () => {
    const { log, update } = setupFilter('a', 'b', 'c', 'd');
    showItems('list', 'a', 'b');
    log.length = 0;

    update('a', '0', 'c', 'd');
    wait(250); // Then the items are rendered again.
    wait(500);
    expect(log.splice(0)).toEqual(['enter c']);

    update('a', '0', '0', 'd');
    wait(250);
    wait(500);
    expect(log).toEqual(['enter d']);
  });

  test.each([
    ['once', ['']],
    ['twice', ['', '0']],
    ['to another item', ['x']],
  ])('follows items that move after its filter changed %s', (_, filters) => {
    const { log, update } = setupFilter('0', 'a', 'x', 'b', 'c');
    showItems('list', 'a', 'b');
    filters.forEach((filter) => {
      act(() => block(filter));
      showItems('list', 'a', 'b');
    });
    log.length = 0;

    update('0', 'a', 'x', 'c', 'b');
    wait(500);
    expect(log).toEqual(['enter c', 'leave b']);
  });
});

// Then nobody knows which cell belongs to the place that the list reports.
describe.each([
  ['leaves out the index', [], () => undefined],
  ['adds a title and leaves out the index', ['title'], () => undefined],
  [
    'adds a title and changes the index',
    ['title'],
    (index: number) => index - 1,
  ],
])('a component that %s of its items', (_name, title, getIndex) => {
  const ListWithTitle = ({ data, renderItem, ...props }: any) => (
    <FakeList
      {...props}
      data={[...title, ...data]}
      renderItem={({ item, index }: any) =>
        item === 'title' ? null : renderItem({ item, index: getIndex(index) })
      }
    />
  );
  const ObservableListWithTitle = observe(ListWithTitle as any) as any;
  const setupTitle = () => {
    const log: string[] = [];
    const rendered: string[] = [];
    const ui = (data: string[]) => (
      <ObservableListWithTitle
        recycle
        name="list"
        data={data}
        keyExtractor={String}
        renderItem={({ item }: any) => {
          rendered.push(item);
          return <Item id={item} log={log} />;
        }}
      />
    );
    const screen = render(ui(['a', 'b']));
    showItems('list', ...title, 'a');
    return { log, rendered, ui, screen };
  };

  test('only follows reports', () => {
    const { log, ui, screen } = setupTitle();
    screen.update(ui(['a', 'b', 'c']));
    wait(1000);
    expect(log).toEqual(['enter a']);
  });

  test('does not render its items again for every report', () => {
    const { rendered } = setupTitle();
    rendered.length = 0;
    showItems('list', 'a', 'b');
    showItems('list', ...title, 'a');
    expect(rendered).toEqual([]);
  });
});
