// 셀이 다른 항목에 재활용될 때 이전 항목의 이탈이 사라지지 않는지 검증하는 테스트
import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { Observer, useInViewPort, useIsFirst } from '../index';
import {
  FirstItem,
  Item,
  ObservableList,
  showItems,
} from '../__fixtures__/FakeList';
import { useItemRef } from '../observe';

const list = (data: string[], renderItem: (info: any) => React.ReactNode) => (
  <ObservableList recycle name="list" data={data} renderItem={renderItem} />
);

test('an item whose cell is recycled before the event still leaves', () => {
  const log: string[] = [];
  const renderItem = ({ item }: any) => <Item id={item} log={log} />;
  const screen = render(list(['a'], renderItem));
  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['enter a']);

  screen.update(list(['b'], renderItem));
  showItems('list', 'b');
  expect(log.splice(0)).toEqual(['leave a', 'enter b']);

  showItems('list');
  expect(log).toEqual(['leave b']);
});

test('a first item whose cell is recycled before the event runs its cleanup', () => {
  const log: string[] = [];
  const renderItem = ({ item }: any) => <FirstItem id={item} log={log} />;
  const screen = render(list(['a'], renderItem));
  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['first a']);

  screen.update(list(['b'], renderItem));
  showItems('list', 'b');
  expect(log).toEqual(['not first a', 'first b']);
});

test('Observer calls the leave callback of the item that left, not of the next one', () => {
  const log: string[] = [];
  const renderItem = ({ item }: any) => (
    <Observer
      onInViewPort={() => `value of ${item}`}
      onOutOfViewPort={(value) => {
        log.push(`${item} left with the ${value}`);
      }}
    >
      <Text>{item}</Text>
    </Observer>
  );
  const screen = render(list(['a'], renderItem));
  showItems('list', 'a');

  screen.update(list(['b'], renderItem));
  showItems('list', 'b');
  expect(log).toEqual(['a left with the value of a']);
});

test('visible items that move to other cells leave the old cell and enter the new one', () => {
  const log: string[] = [];
  const renderItem = ({ item }: any) => <Item id={item} log={log} />;
  const screen = render(list(['a', 'b'], renderItem));
  showItems('list', 'a', 'b');
  expect(log.splice(0)).toEqual(['enter a', 'enter b']);

  // The first cell goes from 'a' to 'new', the second one from 'b' to 'a',
  // and 'b' gets a cell of its own.
  screen.update(list(['new', 'a', 'b'], renderItem));
  expect(log).toEqual(['leave a', 'leave b', 'enter a', 'enter b']);
});

test('an item that two cells show leaves only the cell that was recycled', () => {
  const log: string[] = [];
  const renderItem = ({ item, index }: any) => (
    <Item id={`${item} in cell ${index}`} log={log} />
  );
  const screen = render(list(['a', 'a'], renderItem));
  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['enter a in cell 0', 'enter a in cell 1']);

  screen.update(list(['b', 'a'], renderItem));
  expect(log).toEqual(['leave a in cell 0']);
});

describe.each([
  ['useInViewPort', useInViewPort],
  ['useIsFirst', useIsFirst],
])('the cleanup function of %s', (_hook, useHook) => {
  test.each([
    ['stays mounted', () => undefined],
    ['is remounted', (id: string) => id],
  ])('runs before the cell changes if the component %s', (_name, getKey) => {
    const log: string[] = [];
    const Player = ({ id }: { id: string }) => {
      const viewRef = useRef<View>(null);
      useEffect(() => {
        log.push(`create ${id}`);
        return () => {
          log.push(`release ${id}`);
        };
      }, [id]);
      useHook(
        () => () => {
          log.push(`leave ${id}, view of ${viewRef.current?.props.testID}`);
        },
        [id]
      );
      return <View key={id} ref={viewRef} testID={id} />;
    };
    const renderItem = ({ item }: any) => (
      <Player key={getKey(item)} id={item} />
    );
    const screen = render(list(['a'], renderItem));
    showItems('list', 'a');
    expect(log.splice(0)).toEqual(['create a']);

    screen.update(list(['b'], renderItem));
    expect(log).toEqual(['leave a, view of a', 'release a', 'create b']);
  });
});

// In a hidden `Activity`, which this version of React does not have, an item
// leaves only after the next one has rendered.
test('the ref for the callbacks of an item is not used for the next item', () => {
  const refs: Array<{ current: string }> = [];
  const Cell = ({ id }: { id: string }) => {
    refs.push(useItemRef(`callback of ${id}`));
    return null;
  };
  const renderItem = ({ item }: any) => <Cell id={item} />;
  const screen = render(list(['a'], renderItem));
  screen.update(list(['b'], renderItem));
  expect(refs.map(({ current }) => current)).toEqual([
    'callback of a',
    'callback of b',
  ]);
});

test('an error in the leave callback of a recycled cell does not unmount the list', () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation();
  const log: string[] = [];
  const Broken = ({ id }: { id: string }) => {
    useInViewPort(
      () => () => {
        throw new Error(`${id} cannot leave`);
      },
      [id]
    );
    return <Item id={id} log={log} />;
  };
  const renderItem = ({ item }: any) => <Broken id={item} />;
  const screen = render(list(['a'], renderItem));
  showItems('list', 'a');

  screen.update(list(['b'], renderItem));
  showItems('list', 'b');
  expect(log).toEqual(['enter a', 'leave a', 'enter b']);
  expect(consoleError.mock.calls).toEqual([[new Error('a cannot leave')]]);
  consoleError.mockRestore();
});

test('after recycling, neither a deps change nor an unmount runs callbacks', () => {
  const log: string[] = [];
  const ui = (item: string, dep: string) =>
    list([item], () => <Item id={item} dep={dep} log={log} />);
  const screen = render(ui('a', '1'));
  showItems('list', 'a');
  screen.update(ui('b', '1'));
  showItems('list', 'b');
  expect(log.splice(0)).toEqual(['enter a:1', 'leave a:1', 'enter b:1']);

  screen.update(ui('b', '2'));
  screen.unmount();
  expect(log).toEqual([]);
});

test.each([
  ['with a key per row', (row: string) => row],
  ['without a key', () => undefined],
])('a nested list %s leaves with the row of its cell', (_name, getKey) => {
  const log: string[] = [];
  const renderItem = ({ item: row }: any) => (
    <ObservableList
      key={getKey(row)}
      name="inner"
      data={[`${row}/x`, `${row}/y`]}
      renderItem={({ item }: any) => (
        <>
          <Item id={item} log={log} />
          <FirstItem id={item} log={log} />
        </>
      )}
    />
  );
  const screen = render(list(['a'], renderItem));
  showItems('list', 'a');
  showItems('inner', 'a/x', 'a/y');
  expect(log.splice(0)).toEqual(['enter a/x', 'enter a/y', 'first a/x']);

  screen.update(list(['b'], renderItem));
  expect(log).toEqual(['leave a/x', 'not first a/x', 'leave a/y']);
});

test('a hook that mounts late in a nested cell belongs to the current row', () => {
  const log: string[] = [];
  let load = () => {};
  const LateItem = () => {
    const [isLoaded, setIsLoaded] = useState(false);
    load = () => setIsLoaded(true);
    return isLoaded ? <Item id="x" log={log} /> : null;
  };
  const sharedData = ['x'];
  const renderItem = () => (
    <ObservableList
      rendersNewDataOnly
      name="inner"
      data={sharedData}
      renderItem={() => <LateItem />}
    />
  );
  const screen = render(list(['a'], renderItem));
  showItems('inner', 'x');
  screen.update(list(['b'], renderItem));
  showItems('list', 'b');

  act(() => load());
  expect(log.splice(0)).toEqual(['enter x']);

  showItems('list');
  expect(log).toEqual(['leave x']);
});

test('a nested list whose rows share their keys starts over in a recycled cell', () => {
  const log: string[] = [];
  const renderItem = ({ item: row }: any) => (
    <ObservableList
      name="inner"
      data={['x', 'y']}
      renderItem={({ item }: any) => (
        <>
          <Item id={`${row}/${item}`} log={log} />
          <FirstItem id={`${row}/${item}`} log={log} />
        </>
      )}
    />
  );
  const screen = render(list(['a'], renderItem));
  showItems('list', 'a');
  showItems('inner', 'x');
  expect(log.splice(0)).toEqual(['enter a/x', 'first a/x']);

  screen.update(list(['b'], renderItem));
  expect(log.splice(0)).toEqual(['leave a/x', 'not first a/x']);

  showItems('list', 'b');
  expect(log).toEqual(['enter b/x', 'first b/x']);
});

describe.each([
  ['FlashList', { recycle: true }],
  ['FlatList', {}],
])('a nested %s whose rows have some items in common', (_name, kind) => {
  test('does not let them enter at places that are not visible', () => {
    const log: string[] = [];
    const itemsByRow: Record<string, string[]> = {
      a: ['x', 'y', 'z'],
      b: ['x', 'z', 'y'],
    };
    const renderItem = ({ item: row }: any) => (
      <ObservableList
        {...kind}
        name="inner"
        data={itemsByRow[row]}
        renderItem={({ item }: any) => <Item id={`${row}/${item}`} log={log} />}
      />
    );
    const screen = render(list(['a'], renderItem));
    showItems('list', 'a');
    showItems('inner', 'x', 'y');
    screen.update(list(['b'], renderItem));
    log.length = 0;

    showItems('list', 'b');
    expect(log.splice(0)).toEqual(['enter b/x']);
    showItems('inner', 'x', 'z');
    expect(log).toEqual(['enter b/z']);
  });

  test('has another first item if the next row has them in another order', () => {
    const log: string[] = [];
    const itemsByRow: Record<string, string[]> = {
      a: ['x', 'y'],
      b: ['y', 'x'],
    };
    const renderItem = ({ item: row }: any) => (
      <ObservableList
        {...kind}
        name="inner"
        data={itemsByRow[row]}
        renderItem={({ item }: any) => (
          <FirstItem id={`${row}/${item}`} log={log} />
        )}
      />
    );
    const screen = render(list(['a'], renderItem));
    showItems('list', 'a');
    showItems('inner', 'x', 'y');
    screen.update(list(['b'], renderItem));
    log.length = 0;

    showItems('list', 'b');
    expect(log).toEqual(['first b/y']);
  });

  test('lets items enter that it was still waiting for in the previous row', () => {
    jest.useFakeTimers();
    const log: string[] = [];
    const ui = (row: string, ...items: string[]) =>
      list([row], () => (
        <ObservableList
          {...kind}
          name="inner"
          data={items}
          renderItem={({ item }: any) => (
            <Item id={`${row}/${item}`} log={log} />
          )}
        />
      ));
    const screen = render(ui('a', 'x'));
    showItems('list', 'a');
    showItems('inner', 'x');
    screen.update(ui('a', 'y'));
    screen.update(ui('b', 'y'));
    showItems('list', 'b');
    log.length = 0;

    act(() => {
      jest.advanceTimersByTime(500);
    });
    jest.useRealTimers();
    expect(log).toEqual(['enter b/y']);
  });
});

// FlashList 2 does not render an item again that only moves.
test('an item that is at another place in the next row does not enter', () => {
  jest.useFakeTimers();
  const log: string[] = [];
  const renderItem = ({ item }: any) => <Item id={item} log={log} />;
  const ui = (row: string, ...items: string[]) =>
    list([row], () => (
      <ObservableList
        keepsMovedItems
        name="inner"
        data={items}
        renderItem={renderItem}
      />
    ));
  const screen = render(ui('a', 'x', 'y'));
  showItems('list', 'a');
  showItems('inner', 'x');
  screen.update(ui('b', 'y', 'x'));
  log.length = 0;

  showItems('list', 'b');
  expect(log).toEqual([]);
  act(() => {
    jest.advanceTimersByTime(500);
  });
  jest.useRealTimers();
  expect(log).toEqual(['enter y']);
});
