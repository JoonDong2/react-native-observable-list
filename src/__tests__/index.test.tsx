// 패키지가 내보내는 API를 검증하는 테스트
import * as api from '../index';

test('the default export contains everything that is exported by name', () => {
  const { default: defaultExport, ...namedExports } = api;
  expect(defaultExport).toEqual(namedExports);
});
