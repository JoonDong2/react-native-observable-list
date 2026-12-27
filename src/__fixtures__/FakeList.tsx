// 보이는 항목을 테스트가 직접 정하는 가짜 리스트와, 콜백 실행을 기록하는 항목 컴포넌트
import React, { useMemo } from 'react';
import { act } from '@testing-library/react-native';
import { observe, useInViewPort, useIsFirst } from '../index';

const propsByListName = new Map<string, any>();

const CellThatKeepsMovedItem = React.memo(
  ({ item, index, renderItem }: any) => renderItem({ item, index }),
  (previous, next) =>
    previous.item === next.item && previous.renderItem === next.renderItem
);

// With `recycle` a cell belongs to its position, so changing the data gives a
// mounted cell another item, as in FlashList. Without it a cell belongs to its
// item, as in FlatList. With `keepsMovedItems` it belongs to its item as well,
// but is not rendered again when that only moves, as in FlashList 2. With
// `rendersNewDataOnly` the cells ignore every other change, as in FlashList 1.
// `measured` adds the hidden copy of an item that a horizontal FlashList
// measures. `rendered` are the first and the last place that have a cell, if that
// is not every place. With `reportsPlaces` the `key` in a report is the index, as
// in the carousel of the README.
export function FakeList(props: any) {
  propsByListName.set(props.name, props);
  const data = props.data ?? [];
  const [first, last] = props.rendered ?? [0, data.length - 1];
  const cells = useMemo(
    () =>
      data.slice(first, last + 1).map((item: string, place: number) => {
        const index = first + place;
        if (props.keepsMovedItems) {
          return (
            <CellThatKeepsMovedItem
              key={item}
              item={item}
              index={index}
              renderItem={props.renderItem}
            />
          );
        }
        return (
          <React.Fragment key={props.recycle ? index : item}>
            {props.renderItem({ item, index })}
          </React.Fragment>
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.rendersNewDataOnly ? props.data : props]
  );
  return (
    <>
      {props.ListHeaderComponent}
      {data.length === 0 ? props.ListEmptyComponent : null}
      {cells}
      {props.measured
        ? props.renderItem({
            item: data[0],
            index: 0,
            target: 'Measurement',
          })
        : null}
      {props.ListFooterComponent}
    </>
  );
}

const ObservedFakeList = observe(FakeList as any) as any;

// Items are strings that serve as their own keys.
export function ObservableList(props: any) {
  return <ObservedFakeList keyExtractor={String} {...props} />;
}

// Returns a function that reports the visible items of a list.
export const createReport = (listName: string, ...items: string[]) => {
  const { data, recycle, keepsMovedItems, reportsPlaces } =
    propsByListName.get(listName);
  const viewableItems = items.map((item) => ({
    item,
    index: data.indexOf(item),
    key: reportsPlaces ? String(data.indexOf(item)) : item,
    isViewable: true,
    // Only FlashList adds it.
    ...(recycle || keepsMovedItems ? { timestamp: Date.now() } : null),
  }));
  return () =>
    propsByListName
      .get(listName)
      .onViewableItemsChanged({ viewableItems, changed: [] });
};

// Reports outside `act`, as a timer or a native event does.
export const emitViewable = (listName: string, ...items: string[]) =>
  createReport(listName, ...items)();

export const showItems = (listName: string, ...items: string[]) => {
  act(() => emitViewable(listName, ...items));
};

export function Item({
  id,
  dep,
  log,
}: {
  id: string;
  dep?: string;
  log: string[];
}) {
  const label = dep === undefined ? id : `${id}:${dep}`;
  useInViewPort(() => {
    log.push(`enter ${label}`);
    return () => {
      log.push(`leave ${label}`);
    };
  }, [label]);
  return null;
}

export function FirstItem({ id, log }: { id: string; log: string[] }) {
  useIsFirst(() => {
    log.push(`first ${id}`);
    return () => {
      log.push(`not first ${id}`);
    };
  }, [id]);
  return null;
}
