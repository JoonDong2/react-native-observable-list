// 개발 중에 Fast Refresh로 컴포넌트가 바뀐 뒤에도 콜백이 실행되는지 검증하는 테스트
import { act, render } from '@testing-library/react-native';
import { ObservableList, showItems } from '../__fixtures__/FakeList';
import { useInViewPort } from '../index';

// React Native uses it for Fast Refresh.
const refresh = jest.requireActual('react-refresh/runtime');

// It has to be there before the renderer is loaded.
jest.mock('react-test-renderer', () => {
  jest.requireActual('react-refresh/runtime').injectIntoGlobalHook(globalThis);
  return jest.requireActual('react-test-renderer');
});

test('a component enters again after its file was changed', () => {
  const log: string[] = [];
  const createPlayer = (version: string) => {
    const sign = refresh.createSignatureFunctionForTransform();
    const Player = () => {
      sign();
      useInViewPort(() => {
        log.push(`enter ${version}`);
      });
      return null;
    };
    sign(Player, 'useInViewPort{}', false, () => [useInViewPort]);
    refresh.register(Player, 'Player');
    return Player;
  };

  const Player = createPlayer('old');
  render(
    <ObservableList name="list" data={['a']} renderItem={() => <Player />} />
  );
  showItems('list', 'a');
  showItems('list');
  createPlayer('new');
  act(() => refresh.performReactRefresh());

  showItems('list', 'a');
  expect(log).toEqual(['enter old', 'enter new']);
});
