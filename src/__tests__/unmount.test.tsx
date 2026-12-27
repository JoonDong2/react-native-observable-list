// 화면에서 제거된 컴포넌트의 콜백이 다시 실행되지 않는지 검증하는 테스트
import React, { useLayoutEffect } from 'react';
import { render } from '@testing-library/react-native';
import { observe, useInViewPort } from '../index';
import { Item, ObservableList, showItems } from '../__fixtures__/FakeList';

test('a removed component is not called when the list is disabled and enabled', () => {
  const log: string[] = [];
  const ui = (enabled: boolean, hasPlayer: boolean) => (
    <ObservableList
      name="list"
      data={['a']}
      observeEnabled={enabled}
      renderItem={() => (hasPlayer ? <Item id="player" log={log} /> : null)}
    />
  );
  const screen = render(ui(true, true));
  showItems('list', 'a');
  screen.update(ui(true, false));
  expect(log.splice(0)).toEqual(['enter player']);

  screen.update(ui(false, false));
  screen.update(ui(true, false));
  expect(log).toEqual([]);
});

test('a component removed from a nested list is not called when its row returns', () => {
  const log: string[] = [];
  const ui = (hasPlayer: boolean) => (
    <ObservableList
      name="outer"
      data={['row1', 'row2']}
      renderItem={({ item }: any) =>
        item === 'row1' ? (
          <ObservableList
            name="inner"
            data={['x']}
            renderItem={() =>
              hasPlayer ? <Item id="player" log={log} /> : null
            }
          />
        ) : null
      }
    />
  );
  const screen = render(ui(true));
  showItems('inner', 'x');
  showItems('outer', 'row1');
  screen.update(ui(false));
  expect(log.splice(0)).toEqual(['enter player']);

  showItems('outer', 'row2');
  showItems('outer', 'row1');
  expect(log).toEqual([]);
});

test('a removed component is not called when its cell is recycled', () => {
  const log: string[] = [];
  const ui = (visibleItem: string, hasPlayers: boolean) => (
    <ObservableList
      recycle
      name="outer"
      data={[visibleItem]}
      renderItem={() => (
        <>
          {hasPlayers ? <Item id="player" log={log} /> : null}
          <ObservableList
            name="inner"
            data={['x']}
            renderItem={() =>
              hasPlayers ? <Item id="nested player" log={log} /> : null
            }
          />
        </>
      )}
    />
  );
  const screen = render(ui('a', true));
  showItems('inner', 'x');
  showItems('outer', 'a');
  screen.update(ui('a', false));
  expect(log.splice(0).sort()).toEqual(['enter nested player', 'enter player']);

  screen.update(ui('b', false));
  expect(log).toEqual([]);
});

test('a remounted component that reuses its callback function stays tracked', () => {
  const log: string[] = [];
  const sharedCallback = () => {
    log.push('enter');
    return () => {
      log.push('leave');
    };
  };
  const Player = () => {
    useInViewPort(sharedCallback, []);
    return null;
  };
  const ui = (generation: number) => (
    <ObservableList
      name="list"
      data={['a', 'b']}
      renderItem={({ item }: any) =>
        item === 'a' ? <Player key={generation} /> : null
      }
    />
  );
  const screen = render(ui(1));
  showItems('list', 'a');
  screen.update(ui(2));
  expect(log.splice(0)).toEqual(['enter', 'enter']);

  showItems('list', 'a', 'b');
  showItems('list', 'b');
  expect(log).toEqual(['leave']);
});

// FlatList can report as soon as it has rendered. React cleans up the effects of
// removed components later.
describe('when a list reports before React has cleaned up', () => {
  const EagerList = ({ data, renderItem, onViewableItemsChanged }: any) => {
    useLayoutEffect(() => {
      const viewableItems = [{ item: data[0], index: 0, isViewable: true }];
      onViewableItemsChanged({ viewableItems: [], changed: [] });
      onViewableItemsChanged({ viewableItems, changed: [] });
    });
    // With `numColumns` an item gets a new cell when its row has other items.
    return (
      <React.Fragment key={data.join()}>
        {renderItem({ item: data[0], index: 0 })}
      </React.Fragment>
    );
  };
  const ObservableEagerList = observe(EagerList as any) as any;

  test('an item with a new cell does not enter in the previous one', () => {
    const log: string[] = [];
    const ui = (...data: string[]) => (
      <ObservableEagerList
        data={data}
        keyExtractor={String}
        renderItem={({ item }: any) => <Item id={item} log={log} />}
      />
    );
    const screen = render(ui('a', 'b'));
    expect(log.splice(0)).toEqual(['enter a']);

    screen.update(ui('a', 'c'));
    expect(log).toEqual(['leave a', 'enter a']);
  });

  test('a removed component does not enter', () => {
    const log: string[] = [];
    const ui = (hasPlayer: boolean) => (
      <ObservableEagerList
        data={['a']}
        keyExtractor={String}
        renderItem={() => (hasPlayer ? <Item id="player" log={log} /> : null)}
      />
    );
    const screen = render(ui(true));
    screen.update(ui(false));
    expect(log).toEqual(['enter player', 'leave player']);
  });
});
