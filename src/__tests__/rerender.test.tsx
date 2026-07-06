// 리스트 wrapper 재렌더가 memo된 아이템을 재렌더시키지 않는지 검증하는 통합 테스트
import React from 'react';
import { render } from '@testing-library/react-native';
import { observe, useInViewPort } from '../index';

function FakeList(props: any) {
  return (
    <>
      {props.data.map((item: any, index: number) => (
        <React.Fragment key={String(item)}>
          {props.renderItem({ item, index })}
        </React.Fragment>
      ))}
    </>
  );
}

const ObservableList = observe(FakeList as any) as any;

const DATA = ['a', 'b'];

const Item = React.memo(function Item({
  id,
  log,
}: {
  id: string;
  log: string[];
}) {
  log.push(id);
  useInViewPort(() => {});
  return null;
});

// Depends on every context value the item reads (item key, callbacks) being
// identity-stable across wrapper re-renders; it fails if any of them churns.
test('wrapper re-render does not re-render memoized items', () => {
  const log: string[] = [];
  const renderItem = ({ item }: any) => <Item id={item} log={log} />;
  const ui = (extra: number) => (
    <ObservableList data={DATA} extra={extra} renderItem={renderItem} />
  );

  const screen = render(ui(0));
  expect(log).toEqual(['a', 'b']);

  screen.update(ui(1));
  expect(log).toEqual(['a', 'b']);
});
