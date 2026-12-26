// useIsFirst가 화면의 첫 항목이 바뀔 때만 실행되는지 검증하는 테스트
import { render } from '@testing-library/react-native';
import { FirstItem, ObservableList, showItems } from '../__fixtures__/FakeList';

const list = (log: string[], props?: object) => (
  <ObservableList
    name="list"
    data={['a', 'b', 'c']}
    renderItem={({ item }: any) => <FirstItem id={item} log={log} />}
    {...props}
  />
);

test('hooks that mount in visible rows run only in the first row', () => {
  const log: string[] = [];
  const ui = (loaded: boolean) =>
    list(log, {
      renderItem: ({ item }: any) =>
        loaded ? <FirstItem id={item} log={log} /> : null,
    });
  const screen = render(ui(false));
  showItems('list', 'a', 'b');

  screen.update(ui(true));
  expect(log.splice(0)).toEqual(['first a']);

  showItems('list', 'b', 'c');
  expect(log).toEqual(['not first a', 'first b']);
});
