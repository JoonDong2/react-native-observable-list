// 보이는 항목을 테스트가 직접 정하는 가짜 리스트와, 콜백 실행을 기록하는 항목 컴포넌트
import React, { useMemo } from 'react';
import { act } from '@testing-library/react-native';
import { observe, useInViewPort, useIsFirst } from '../index';

const propsByListName = new Map<string, any>();

// With `recycle` a cell belongs to its position, so changing the data gives a
// mounted cell another item, as in FlashList. Without it a cell belongs to its
// item, as in FlatList. With `rendersNewDataOnly` the cells ignore every other
// change, as in FlashList 1. `measured` adds the hidden copy of an item that a
// horizontal FlashList measures.
export function FakeList(props: any) {
  propsByListName.set(props.name, props);
  const data = props.data ?? [];
  const cells = useMemo(
    () =>
      data.map((item: string, index: number) => (
        <React.Fragment key={props.recycle ? index : item}>
          {props.renderItem({ item, index })}
        </React.Fragment>
      )),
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

// Reports the visible items of a list outside `act`, as a timer or a native
// event does.
export const emitViewable = (listName: string, ...items: string[]) => {
  const { data, onViewableItemsChanged, recycle } =
    propsByListName.get(listName);
  onViewableItemsChanged({
    viewableItems: items.map((item) => ({
      item,
      index: data.indexOf(item),
      key: item,
      isViewable: true,
      // Only FlashList adds it.
      ...(recycle ? { timestamp: Date.now() } : null),
    })),
    changed: [],
  });
};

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
