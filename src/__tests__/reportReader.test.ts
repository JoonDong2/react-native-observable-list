// 리스트가 숨겨졌다가 다시 보일 때의 대기처럼, 이 저장소의 React 버전으로는 렌더링해서 확인할 수 없는 동작을 검증하는 테스트
import { createReportReader } from '../reportReader';
import { createList } from '../store';

const createCell = (key: string) => ({ key, item: key, index: 0 });

// React 19.2 cleans the effects of a hidden `Activity` up and runs them again
// when it is shown. The cells stay mounted in the meantime.
test('a list that is hidden while it waits starts to wait again when it is shown', () => {
  jest.useFakeTimers();
  const list = createList();
  const reader = createReportReader(
    list,
    { data: ['a'], keyExtractor: String, onViewableItemsChanged: undefined },
    () => {}
  );
  const removeCell = reader.addCell(createCell('a'));
  const token = { item: 'a', index: 0, key: 'a', isViewable: true };
  reader.handleViewableItemsChanged({ viewableItems: [token], changed: [] });
  removeCell();
  reader.addCell(createCell('x'));
  reader.followCells();

  reader.stopWaiting();
  jest.advanceTimersByTime(1000);
  expect(list.viewableKeys).toEqual(['a']);

  reader.followCells();
  jest.advanceTimersByTime(500);
  expect(list.viewableKeys).toEqual(['x']);
  jest.useRealTimers();
});
