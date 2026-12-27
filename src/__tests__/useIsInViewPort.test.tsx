// useIsInViewPort가 항목이 보이는 동안에만 true를 반환하는지 검증하는 테스트
import { useEffect } from 'react';
import { render } from '@testing-library/react-native';
import { useIsInViewPort } from '../index';
import { ObservableList, showItems } from '../__fixtures__/FakeList';

// Logs what the effects of the component see, and not only the last render.
const VisibilityLogger = ({ id, log }: { id: string; log: string[] }) => {
  const isInViewPort = useIsInViewPort();
  useEffect(() => {
    log.push(`${id} ${isInViewPort}`);
  }, [id, isInViewPort, log]);
  return null;
};

const list = (log: string[], props: object) => (
  <ObservableList
    name="list"
    renderItem={({ item }: any) => <VisibilityLogger id={item} log={log} />}
    {...props}
  />
);

test('is true while the item is in the viewport', () => {
  const log: string[] = [];
  render(list(log, { data: ['a', 'b'] }));
  expect(log.splice(0)).toEqual(['a false', 'b false']);

  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['a true']);

  showItems('list', 'b');
  expect(log).toEqual(['a false', 'b true']);
});

test('is not true for the next item in a recycled cell until that is visible', () => {
  const log: string[] = [];
  const screen = render(list(log, { recycle: true, data: ['a'] }));
  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['a false', 'a true']);

  screen.update(list(log, { recycle: true, data: ['b'] }));
  expect(log.splice(0)).toEqual(['b false']);

  showItems('list', 'b');
  expect(log).toEqual(['b true']);
});

test('is false while the list is disabled', () => {
  const log: string[] = [];
  const data = ['a'];
  const screen = render(list(log, { data }));
  showItems('list', 'a');
  expect(log.splice(0)).toEqual(['a false', 'a true']);

  screen.update(list(log, { data, observeEnabled: false }));
  expect(log.splice(0)).toEqual(['a false']);

  screen.update(list(log, { data, observeEnabled: true }));
  expect(log).toEqual(['a true']);
});

test('is false outside the items of an observable list', () => {
  const log: string[] = [];
  render(<VisibilityLogger id="a" log={log} />);
  expect(log).toEqual(['a false']);
});
