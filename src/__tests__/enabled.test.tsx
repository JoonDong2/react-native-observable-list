// observeEnabled를 바꾸거나 리스트를 제거할 때 어떤 콜백이 실행되는지 검증하는 테스트
import { render } from '@testing-library/react-native';
import { Item, ObservableList, showItems } from '../__fixtures__/FakeList';

const setup = () => {
  const log: string[] = [];
  const ui = (enabled: boolean, dep?: string) => (
    <ObservableList
      name="list"
      data={['a', 'b', 'c']}
      observeEnabled={enabled}
      renderItem={({ item }: any) => <Item id={item} dep={dep} log={log} />}
    />
  );
  return { log, ui };
};

test('the deprecated `$$enabled` counts as long as `observeEnabled` is not set', () => {
  const log: string[] = [];
  const ui = (props: object) => (
    <ObservableList
      name="list"
      data={['a']}
      renderItem={({ item }: any) => <Item id={item} log={log} />}
      {...props}
    />
  );
  const screen = render(ui({ $$enabled: false }));
  showItems('list', 'a');
  expect(log).toEqual([]);

  screen.update(ui({ $$enabled: false, observeEnabled: true }));
  expect(log).toEqual(['enter a']);
});

test('unmounting a disabled list runs no callbacks', () => {
  const { log, ui } = setup();
  const screen = render(ui(true));
  showItems('list', 'a', 'b');
  screen.update(ui(false));
  expect(log.splice(0)).toEqual(['enter a', 'enter b', 'leave a', 'leave b']);

  screen.unmount();
  expect(log).toEqual([]);
});

test('unmounting an enabled list runs no callbacks', () => {
  const { log, ui } = setup();
  const screen = render(ui(true));
  showItems('list', 'a', 'b');
  expect(log.splice(0)).toEqual(['enter a', 'enter b']);

  screen.unmount();
  expect(log).toEqual([]);
});

test('enabling enters the items that are visible by then', () => {
  const { log, ui } = setup();
  const screen = render(ui(true));
  showItems('list', 'a', 'b');
  screen.update(ui(false));
  log.length = 0;

  showItems('list', 'b', 'c');
  expect(log).toEqual([]);

  screen.update(ui(true));
  expect(log).toEqual(['enter b', 'enter c']);
});

test('a callback whose deps change in the enabling render runs with the new deps', () => {
  const { log, ui } = setup();
  const screen = render(ui(false, 'blurred'));
  showItems('list', 'a');

  screen.update(ui(true, 'focused'));
  expect(log).toEqual(['enter a:focused']);
});

test('an item that mounts in the disabling render does not enter', () => {
  const log: string[] = [];
  const ui = (enabled: boolean, loaded: boolean) => (
    <ObservableList
      name="list"
      data={['a']}
      observeEnabled={enabled}
      renderItem={({ item }: any) =>
        loaded ? <Item id={item} log={log} /> : null
      }
    />
  );
  const screen = render(ui(true, false));
  showItems('list', 'a');

  screen.update(ui(false, true));
  expect(log).toEqual([]);
});
