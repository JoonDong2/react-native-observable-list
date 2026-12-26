// 실제 FlatList가 보내는 이벤트로 항목이 추적되는지, observe가 리스트의 타입을 유지하는지 검증하는 테스트
import React, { useEffect } from 'react';
import {
  Animated,
  FlatList,
  SectionList,
  Text,
  View,
  type FlatListProps,
} from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { observe } from '../index';
import { FirstItem, Item } from '../__fixtures__/FakeList';

const ObservableFlatList = observe(FlatList);
const ObservableSectionList = observe(SectionList);

const LENGTH = 100;
const toItems = (...ids: string[]) => ids.map((id) => ({ id }));

// Every item is 100 long, and the list shows 200 of its content.
const list = (
  testID: string,
  props: FlatListProps<{ id: string }> & { observeEnabled?: boolean }
) => (
  <ObservableFlatList
    testID={testID}
    getItemLayout={(_data, index) => ({
      length: LENGTH,
      offset: LENGTH * index,
      index,
    })}
    {...props}
  />
);

const scrollTo = (testID: string, offset: number) => {
  const size = { width: 2 * LENGTH, height: 2 * LENGTH };
  fireEvent(screen.getByTestId(testID), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, ...size } },
  });
  fireEvent.scroll(screen.getByTestId(testID), {
    nativeEvent: {
      contentOffset: { x: offset, y: offset },
      contentSize: { width: 10 * LENGTH, height: 10 * LENGTH },
      layoutMeasurement: size,
    },
  });
};

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

test('items enter and leave while the list scrolls', () => {
  const log: string[] = [];
  render(
    list('list', {
      data: toItems('a', 'b', 'c', 'd'),
      renderItem: ({ item }) => (
        <View>
          <Item id={item.id} log={log} />
          <FirstItem id={item.id} log={log} />
        </View>
      ),
    })
  );

  scrollTo('list', 0);
  expect(log.splice(0)).toEqual(['enter a', 'enter b', 'first a']);

  scrollTo('list', 100);
  expect(log).toEqual(['enter c', 'leave a', 'not first a', 'first b']);
});

test('a list in a row and a list in the header follow the outer list', () => {
  const log: string[] = [];
  const inner = (testID: string, id: string) =>
    list(testID, {
      horizontal: true,
      data: toItems(id),
      renderItem: () => <Item id={id} log={log} />,
    });
  const ui = (observeEnabled: boolean) =>
    list('outer', {
      observeEnabled,
      data: toItems('row1', 'row2', 'row3', 'row4'),
      renderItem: ({ item }) =>
        item.id === 'row1' ? inner('inner', 'in the row') : null,
      ListHeaderComponent: inner('header', 'in the header'),
    });
  render(ui(true));

  scrollTo('header', 0);
  scrollTo('inner', 0);
  expect(log.splice(0)).toEqual(['enter in the header']);
  scrollTo('outer', 0);
  expect(log.splice(0)).toEqual(['enter in the row']);

  screen.update(ui(false));
  expect(log.splice(0).sort()).toEqual([
    'leave in the header',
    'leave in the row',
  ]);
  screen.update(ui(true));
  expect(log.splice(0).sort()).toEqual([
    'enter in the header',
    'enter in the row',
  ]);

  scrollTo('outer', 200);
  expect(log.splice(0)).toEqual(['leave in the row']);
  scrollTo('outer', 0);
  expect(log).toEqual(['enter in the row']);
});

test('the ref refers to the list itself', () => {
  const ref = React.createRef<FlatList>();
  render(<ObservableFlatList ref={ref} data={[]} renderItem={null} />);
  expect(ref.current).toBeInstanceOf(FlatList);
});

test('the list keeps the cells of its items with the `keyExtractor`', () => {
  const mounted: string[] = [];
  const Name = ({ name }: { name: string }) => {
    useEffect(() => {
      mounted.push(name);
      // Only when it mounts.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
  };
  const ui = (...names: string[]) => (
    <ObservableFlatList
      data={names.map((name) => ({ name }))}
      keyExtractor={({ name }) => name}
      renderItem={({ item }) => <Name name={item.name} />}
    />
  );
  render(ui('a', 'b'));
  screen.update(ui('new', 'a', 'b'));
  expect(mounted).toEqual(['a', 'b', 'new']);
});

test('the first item changes when the visible items change their order', () => {
  const log: string[] = [];
  const ui = (...ids: string[]) =>
    list('list', {
      data: toItems(...ids),
      renderItem: ({ item }) => <FirstItem id={item.id} log={log} />,
    });
  render(ui('a', 'b', 'c'));
  scrollTo('list', 0);
  expect(log.splice(0)).toEqual(['first a']);

  screen.update(ui('b', 'a', 'c'));
  jest.advanceTimersByTime(1000);
  expect(log).toEqual(['not first a', 'first b']);
});

describe.each([
  [
    'FlatList',
    (log: string[], ids: string[]) =>
      list('list', {
        data: toItems(...ids),
        renderItem: ({ item }) => <Item id={item.id} log={log} />,
      }),
  ],
  [
    // The header of the section takes the first place.
    'SectionList',
    (log: string[], ids: string[]) => (
      <ObservableSectionList
        testID="list"
        sections={ids.length > 0 ? [{ data: toItems(...ids) }] : []}
        getItemLayout={(_data, index) => ({
          length: LENGTH,
          offset: LENGTH * index,
          index,
        })}
        renderItem={({ item }) => <Item id={item.id} log={log} />}
      />
    ),
  ],
])('a %s that was emptied and filled again', (_name, ui) => {
  const setup = () => {
    const log: string[] = [];
    render(ui(log, ['a', 'b', 'c']));
    scrollTo('list', 0);
    expect(log.shift()).toBe('enter a');
    log.length = 0;
    screen.update(ui(log, []));
    return log;
  };

  const fill = (log: string[], ids: string[]) => {
    screen.update(ui(log, ids));
    const height = LENGTH * ids.length;
    fireEvent(screen.getByTestId('list'), 'contentSizeChange', 200, height);
    // In small steps, because React renders at the end of each `act`.
    for (let time = 0; time < 1000; time += 10) {
      act(() => {
        jest.advanceTimersByTime(10);
      });
    }
  };

  test('does not let the old items enter below new ones', () => {
    const log = setup();
    fill(log, ['x', 'y', 'z', 'a', 'b', 'c']);
    expect(log[0]).toBe('enter x');
    expect(log).not.toContain('enter a');
  });

  test('lets the same items enter again', () => {
    const log = setup();
    fill(log, ['a', 'b', 'c']);
    expect(log[0]).toBe('enter a');
    expect(log).not.toContain('enter c');
  });
});

// 타입 수준 검증: jest는 타입을 검사하지 않으므로 이 블록은 yarn typecheck(tsc)로 검증된다.
interface Row {
  id: string;
  title: string;
}

function Carousel<T>(_props: {
  data: T[];
  renderItem: (info: { item: T }) => React.ReactElement;
  onViewableItemsChanged?: () => void;
}) {
  return null;
}

type ForwardedList = React.ForwardRefExoticComponent<
  FlatListProps<Row> & React.RefAttributes<FlatList<Row>>
>;

export function typeChecks(
  rows: Row[],
  ref: React.RefObject<FlatList<Row>>,
  Forwarded: ForwardedList,
  Functional: React.FC<FlatListProps<Row>>,
  ClassOrFunction: React.ComponentType<FlatListProps<Row>>,
  OneOfTwo: typeof FlatList | typeof Carousel
) {
  const ObservableAnimatedList = observe(Animated.FlatList);
  const ObservableCarousel = observe(Carousel);

  // A list whose `item` turned into `any` would accept the missing field.
  const inferred = [
    <ObservableFlatList
      ref={ref}
      observeEnabled
      data={rows}
      // @ts-expect-error: `missing` is not a field of the inferred item type.
      renderItem={({ item }) => <Text key={item.title}>{item.missing}</Text>}
    />,
    <ObservableSectionList
      observeEnabled
      sections={[{ data: rows }]}
      // @ts-expect-error: `missing` is not a field of the inferred item type.
      renderItem={({ item }) => <Text key={item.title}>{item.missing}</Text>}
    />,
    <ObservableAnimatedList
      observeEnabled
      data={rows}
      // @ts-expect-error: `missing` is not a field of the inferred item type.
      renderItem={({ item }) => <Text key={item.title}>{item.missing}</Text>}
    />,
    <ObservableCarousel
      observeEnabled
      data={rows}
      // @ts-expect-error: `missing` is not a field of the inferred item type.
      renderItem={({ item }) => <Text key={item.title}>{item.missing}</Text>}
    />,
  ];

  const deprecatedName = (
    <ObservableFlatList $$enabled data={rows} renderItem={() => null} />
  );

  // The result is still the list: it has the same properties, and it can be
  // used wherever the list can.
  const ObservableForwarded = observe(Forwarded);
  const ObservableFunctional = observe(Functional);
  const ObservableClassOrFunction = observe(ClassOrFunction);
  ObservableForwarded.displayName = 'Forwarded';
  ObservableFunctional.displayName = 'Functional';
  ObservableClassOrFunction.displayName = 'ClassOrFunction';
  observe(Animated.createAnimatedComponent(FlatList)).displayName = 'Animated';
  const sameList: ForwardedList = ObservableForwarded;
  const withTypeArgument = [
    observe<ForwardedList>(Forwarded),
    observe<typeof FlatList>(FlatList),
    observe<typeof Carousel>(Carousel),
  ];
  const oneOfTwo: typeof OneOfTwo = observe(OneOfTwo);

  const kept = [
    <ObservableForwarded
      ref={ref}
      observeEnabled
      data={rows}
      renderItem={({ item }) => <Text>{item.title}</Text>}
    />,
    <ObservableFunctional observeEnabled data={rows} renderItem={null} />,
    <ObservableClassOrFunction observeEnabled data={rows} renderItem={null} />,
  ];

  const rejected = [
    // @ts-expect-error: observeEnabled is a boolean.
    <ObservableForwarded observeEnabled="" data={rows} renderItem={null} />,
    // @ts-expect-error: observeEnabled is a boolean.
    <ObservableFlatList observeEnabled="" data={rows} renderItem={null} />,
    // @ts-expect-error: a misspelled prop is still an error.
    <ObservableFlatList observeEnable data={rows} renderItem={null} />,
    // @ts-expect-error: View takes neither of the props that observe needs.
    observe(View),
    // @ts-expect-error: the component does not take onViewableItemsChanged.
    observe((_props: { renderItem: () => null }) => null),
  ];

  return {
    inferred,
    deprecatedName,
    sameList,
    withTypeArgument,
    oneOfTwo,
    kept,
    rejected,
  };
}
