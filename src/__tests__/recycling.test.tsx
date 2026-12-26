// 셀이 다른 항목에 재활용될 때 이전 항목의 이탈이 사라지지 않는지 검증하는 테스트
import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { Observer } from '../index';
import {
  FirstItem,
  Item,
  ObservableList,
  showItems,
} from '../__fixtures__/FakeList';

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
