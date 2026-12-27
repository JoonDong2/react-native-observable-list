# Changelog

# [4.1.0](https://github.com/JoonDong2/react-native-observable-list/compare/v4.0.1...v4.1.0) (2026-12-27)


### Bug Fixes

* accept observeEnabled in the type of observed lists ([df3d97b](https://github.com/JoonDong2/react-native-observable-list/commit/df3d97b53cdfd0f4390662026ee2d861ffd4b371))
* call the leave callback of the item that left in a recycled Observer ([12216bd](https://github.com/JoonDong2/react-native-observable-list/commit/12216bdafc0d153abedcd5954f4629d357dbb499))
* do not let a component enter that React has removed ([7c09a15](https://github.com/JoonDong2/react-native-observable-list/commit/7c09a159f5c34a5ade8475adb40b0c2be1edb0f3))
* do not mix up the visible items of two rows ([0d86603](https://github.com/JoonDong2/react-native-observable-list/commit/0d866037308f79b659698f8ea2cfcb14ed727eb4))
* follow items that a list replaces without a report ([9fe5a72](https://github.com/JoonDong2/react-native-observable-list/commit/9fe5a725f900a92aa3a361519d8d06882e902fab))
* follow items that change before the reported ones were rendered ([295abe9](https://github.com/JoonDong2/react-native-observable-list/commit/295abe9a7c93ad33917578ef336a64af184972ad))
* follow the pages of a carousel by their place ([b1e8ef8](https://github.com/JoonDong2/react-native-observable-list/commit/b1e8ef86c2c3f3ec1097eec0a933fb1177b43932))
* forget the previous item of a recycled cell at once ([3a6a709](https://github.com/JoonDong2/react-native-observable-list/commit/3a6a70914d367b997bb970f982e532453c0ecf86))
* ignore the hidden item that FlashList renders to measure its size ([d44d5bf](https://github.com/JoonDong2/react-native-observable-list/commit/d44d5bfc4df3d111a548829c2cf14a380a4ba4e1))
* ignore the props of a render that React throws away ([84da237](https://github.com/JoonDong2/react-native-observable-list/commit/84da237c42db06d1186ee43bf9ffb85c8f4a6ef3))
* keep enter and leave callbacks paired across toggles, recycling and unmounts ([994b4c8](https://github.com/JoonDong2/react-native-observable-list/commit/994b4c86cccf81b2bd623298de5ad7dd4b406127))
* keep the app mounted when a leave callback throws in a recycled cell ([fea939e](https://github.com/JoonDong2/react-native-observable-list/commit/fea939eab18413f861f8bcaee817df82be133909))
* keep the properties of a list that is a function component ([a8a6b88](https://github.com/JoonDong2/react-native-observable-list/commit/a8a6b88d167eb4000604c988da72f63c5579137e))
* let items leave that changed while their screen was hidden ([bced141](https://github.com/JoonDong2/react-native-observable-list/commit/bced141717aabcc9ea7a08182a59bdb7229f86cc))
* let items wait again when a list is emptied twice ([79a320a](https://github.com/JoonDong2/react-native-observable-list/commit/79a320a04d0cc299063ca1b2b3be85a1bf909e05))
* let new items wait until they were visible for the minimumViewTime ([8cb62af](https://github.com/JoonDong2/react-native-observable-list/commit/8cb62af7ddb72a0437e1d7085e410ca81a69294e))
* let the next item enter when a component hides a visible one ([88c7c68](https://github.com/JoonDong2/react-native-observable-list/commit/88c7c68272565483e961835d39672caf47291d74))
* let TypeScript find the declarations without package exports ([5af1dee](https://github.com/JoonDong2/react-native-observable-list/commit/5af1deeb7c80a8ba92b660e6c232dd32af61e964))
* look up the visible items in the cells instead of the data ([6bfaa1e](https://github.com/JoonDong2/react-native-observable-list/commit/6bfaa1eb64aaa70cc584d2a0355cbfcb98a02df3))
* notice when the visible items of a FlatList change their order ([d3d387f](https://github.com/JoonDong2/react-native-observable-list/commit/d3d387f4455d1812ae45a2ca759ae8057b866b55))
* report the first item when its list is enabled or its row appears ([6658e79](https://github.com/JoonDong2/react-native-observable-list/commit/6658e798d009533c44fd1d5a77a71d9a716f6fa8))
* run the leave callback before a recycled cell changes ([11dc1f2](https://github.com/JoonDong2/react-native-observable-list/commit/11dc1f2ea97af8c07bffa44c3b072a2acec41f3f))
* track lists in the header, footer and empty slot of an observable list ([d1868f8](https://github.com/JoonDong2/react-native-observable-list/commit/d1868f813166c84df5be0214ec93173e374214c4))
* use the current order when a FlatList reports late ([fffb290](https://github.com/JoonDong2/react-native-observable-list/commit/fffb290e24e39918e127d4c10af73b0d0848c25e))


### Features

* add useIsInViewPort ([5009615](https://github.com/JoonDong2/react-native-observable-list/commit/50096150a0455e9cf7004aead276b9f4e71e0450))

## [4.0.1](https://github.com/JoonDong2/react-native-observable-list/compare/v4.0.0...v4.0.1) (2026-07-06)


### Bug Fixes

* keep onViewableItemsChanged identity stable and run the latest handlers ([17b8bc1](https://github.com/JoonDong2/react-native-observable-list/commit/17b8bc1c12ac3905f63fe29cf59685e60a654fca))


### Performance Improvements

* consolidate callbacks context value into a single memoized object ([3f96c07](https://github.com/JoonDong2/react-native-observable-list/commit/3f96c07206db7131e92f04a6d342bc1f2246f40e))
* hoist the empty deps fallback to a module constant ([6c0da61](https://github.com/JoonDong2/react-native-observable-list/commit/6c0da61175c59ebdf6ed88d45b1cc9abc4b46ca4))
* memoize configuration and viewport context values ([02afaaf](https://github.com/JoonDong2/react-native-observable-list/commit/02afaafe7af86dab8de8f94cc6aa04476a1c532d))
* provide the item key as a primitive context value ([30ef52e](https://github.com/JoonDong2/react-native-observable-list/commit/30ef52ef4890912df7843230c6e0cd1bfe33474f))

# 4.0.0 (2026-07-06)


### BREAKING CHANGES

* A change of `deps` no longer runs the callback of `useInViewPort` or `useIsFirst`. It only replaces the registered callback, which runs at the next enter event. In 3.3.1, the new callback ran immediately if the item was visible ([b66ba45](https://github.com/JoonDong2/react-native-observable-list/commit/b66ba4586af45545f7758caab13909316c36d30a))
* Without a `keyExtractor`, items are tracked by `item.key`, `item.id` or their index, like in `FlatList`. In 3.3.1, the item itself was the key. A `keyExtractor` now also receives the index ([0b645ea](https://github.com/JoonDong2/react-native-observable-list/commit/0b645ea40be3144817385a6f33cfbc5c3cd40897))
* The TypeScript type of an observed list is the type of the original list. In 3.3.1, it was a separate type that also contained `$$enabled` ([7e8374c](https://github.com/JoonDong2/react-native-observable-list/commit/7e8374c41f98c99973d21aee15102642efd5939e))
* TypeScript rejects components without the `onViewableItemsChanged` and `renderItem` props ([ab45a9d](https://github.com/JoonDong2/react-native-observable-list/commit/ab45a9d78a7a3fa67bf4d027fc5c37150b00cc1f))


### Bug Fixes

* add comment about callbacksMap and cleansMap ([1099f5a](https://github.com/JoonDong2/react-native-observable-list/commit/1099f5aae8c5c9c4d0e4a01fa00be3977d033c4d))
* allow undefined for cleaner type ([2489cf3](https://github.com/JoonDong2/react-native-observable-list/commit/2489cf3b435d3aa341ac0372348c3052224d1e36))
* apply modified name in useInViewPort ([b4a11a3](https://github.com/JoonDong2/react-native-observable-list/commit/b4a11a3fb63b6833322c13e7d30563b61c588cb0))
* change order of onViewableItemsChaged handlers ([6783384](https://github.com/JoonDong2/react-native-observable-list/commit/67833842cb769f330a7386d9e7bffa227652f4f7))
* change the useInViewPort callback to depend on deps ([f90da0e](https://github.com/JoonDong2/react-native-observable-list/commit/f90da0e40a053d1e7cfdb33d2fb42fd76efe2ea8))
* clean-up error ([27f8ddd](https://github.com/JoonDong2/react-native-observable-list/commit/27f8ddd094a6e5bf720c8ac0ef071ce2a19d7513))
* comment ([17b410a](https://github.com/JoonDong2/react-native-observable-list/commit/17b410ad281ad613c3338814da7f23c46de1fd25))
* constrain observe input to components with onViewableItemsChanged and renderItem ([ab45a9d](https://github.com/JoonDong2/react-native-observable-list/commit/ab45a9d78a7a3fa67bf4d027fc5c37150b00cc1f))
* delete CONTRIBUTING.md, CODE_OF_CONDUCT ([a58f898](https://github.com/JoonDong2/react-native-observable-list/commit/a58f898b3ee4ce95ddcfedc5ffa652b97f0f148c))
* demo.gif ([f86b42c](https://github.com/JoonDong2/react-native-observable-list/commit/f86b42c2af0884582ff2b41c8cd3dd6df98dcf99))
* deps changes no longer affect callback execution timing ([b66ba45](https://github.com/JoonDong2/react-native-observable-list/commit/b66ba4586af45545f7758caab13909316c36d30a))
* example 4 ([6630bc2](https://github.com/JoonDong2/react-native-observable-list/commit/6630bc2dd9ae9e011ecafad9dfb472c789305146))
* example3 ([55f2948](https://github.com/JoonDong2/react-native-observable-list/commit/55f294804c90b74787e1832f1784a943d11f26dc))
* expose useIsFirst ([9fc447e](https://github.com/JoonDong2/react-native-observable-list/commit/9fc447ee1d04c57de9517edb3ed1a665c452015b))
* extract ([d5efe01](https://github.com/JoonDong2/react-native-observable-list/commit/d5efe017bb4eb8e990890e81a562402e0aed4efc))
* extract  related logic ([f064fde](https://github.com/JoonDong2/react-native-observable-list/commit/f064fde83a4bfafd1dc30bff2373500acd6c9b14))
* extract `consumeCallbacks` and `consumeCleans` ([35dda2c](https://github.com/JoonDong2/react-native-observable-list/commit/35dda2c8bc98053217515b883a87b28754ee1f99))
* extract add/removeCallback ([84e2058](https://github.com/JoonDong2/react-native-observable-list/commit/84e20584cb382290284cd36dbaf39b1065044486))
* extract add/removeCallback ([2d1824b](https://github.com/JoonDong2/react-native-observable-list/commit/2d1824bf9d521fdeedf22238d9595407625399fd))
* extract common code ([7809d31](https://github.com/JoonDong2/react-native-observable-list/commit/7809d31084ba5bbd36d9fc5a611ee49b25f485e3))
* extract redundant `isInViewPortRecursively` ([e0cb0e5](https://github.com/JoonDong2/react-native-observable-list/commit/e0cb0e51d40733a15b6cdc2874a4bc6ebd459e81))
* fall back to default key extraction when keyExtractor returns null ([4bb24c0](https://github.com/JoonDong2/react-native-observable-list/commit/4bb24c0e8f0f0ce31a66a1ffbad516cdc979f00d))
* fall back to default key extraction when keyExtractor returns undefined ([c10d466](https://github.com/JoonDong2/react-native-observable-list/commit/c10d466d97e29e99397d5ed10e9461f8fdd59283))
* handle cases where callbacks are dynamically added ([5a21b0a](https://github.com/JoonDong2/react-native-observable-list/commit/5a21b0a209919eba41ea9f4ee6aaf1030f7ebbc2))
* integrate `callbacksMap` and `cleansMap` into `store` ([6325728](https://github.com/JoonDong2/react-native-observable-list/commit/63257281324cc296de847116d7693ef77d9e4926))
* lint ([c1feb39](https://github.com/JoonDong2/react-native-observable-list/commit/c1feb390312a2278cb55601c951b1a4d03acdc9c))
* package.json > description ([d8a58b6](https://github.com/JoonDong2/react-native-observable-list/commit/d8a58b65568536e858d3dd7ea5552d94adaef51e))
* package.json > keywords ([d8ad654](https://github.com/JoonDong2/react-native-observable-list/commit/d8ad654eacdc9c73ebc93acaff6bf1bdc7bc9f62))
* readme ([6365561](https://github.com/JoonDong2/react-native-observable-list/commit/636556101fcf9e5e030e6d436afaed54f9b6c876))
* readme ([752fe08](https://github.com/JoonDong2/react-native-observable-list/commit/752fe0872b9c592a6cc4b7e32c15ad3fa1e60da3))
* readme ([ba5192d](https://github.com/JoonDong2/react-native-observable-list/commit/ba5192d95ab245f585517aa8f748c12e10edc92b))
* readme ([aa8e04b](https://github.com/JoonDong2/react-native-observable-list/commit/aa8e04b0d012874ff3e9ac0d8360596e6a39bfac))
* readme ([f12f107](https://github.com/JoonDong2/react-native-observable-list/commit/f12f107714f2e14dcf964ce6004392ad8c33e97e))
* readme ([548ff79](https://github.com/JoonDong2/react-native-observable-list/commit/548ff79b7dd94f9eec219c6a46e64b1b8a014a9c))
* readme ([2332449](https://github.com/JoonDong2/react-native-observable-list/commit/23324490f3efd7f11c4c3a5a7ac27029e0c4b5dc))
* readme ([a9e9d28](https://github.com/JoonDong2/react-native-observable-list/commit/a9e9d28325ed0f0c228e4333a7ac99214042fcc6))
* readme ([5454b1c](https://github.com/JoonDong2/react-native-observable-list/commit/5454b1c10e67c5faab6cb75fe233424f09558466))
* readme ([4873fba](https://github.com/JoonDong2/react-native-observable-list/commit/4873fba294be001a34e77e6aa5a469dc05be2337))
* readme ([b3d0419](https://github.com/JoonDong2/react-native-observable-list/commit/b3d0419c3de4a7803d36ca8dc6882d31b8c20773))
* readme ([3d07b24](https://github.com/JoonDong2/react-native-observable-list/commit/3d07b24af4164b43843ea0d9704c6503d6abe008))
* readme ([887c2b8](https://github.com/JoonDong2/react-native-observable-list/commit/887c2b8ababee33ebc3e5606e1829f92e52992a8))
* readme ([ac727bc](https://github.com/JoonDong2/react-native-observable-list/commit/ac727bc6acb9f13b53bcc0102a84a4239da7e255))
* readme ([77e3efc](https://github.com/JoonDong2/react-native-observable-list/commit/77e3efc798ee7bf04586594a665520ae67c91eeb))
* readme ([0462c83](https://github.com/JoonDong2/react-native-observable-list/commit/0462c8332ef95766eacd0ea0f6ffb7e648ca2cec))
* readme ([4bfa18d](https://github.com/JoonDong2/react-native-observable-list/commit/4bfa18dfdafdb95242e3d77cf5077ebdbf813aeb))
* readme ([0e764ba](https://github.com/JoonDong2/react-native-observable-list/commit/0e764bac8a57616772f10d7c57c5af8ce2f4f569))
* readme ([866b697](https://github.com/JoonDong2/react-native-observable-list/commit/866b697ab204331648f485be4b3f458a3296f4cf))
* remove enable and enableRef sync effect ([edd2ca5](https://github.com/JoonDong2/react-native-observable-list/commit/edd2ca57e0498af77857b893b1d39fac285804ef))
* remove unnecessary code ([5289ef4](https://github.com/JoonDong2/react-native-observable-list/commit/5289ef446938385f3d42c859b9955bb6809bad1e))
* remove unnecessary logic ([1242af7](https://github.com/JoonDong2/react-native-observable-list/commit/1242af79d2a4d1bbfb34b8186b8ce1c4e71569e2))
* removeCallback task error ([f2325e3](https://github.com/JoonDong2/react-native-observable-list/commit/f2325e3d3e37083bb0b97cffb91eefb6e38b0bb0))
* removed `callback` from dependencies in `useInViewPort` ([b54ac31](https://github.com/JoonDong2/react-native-observable-list/commit/b54ac3127d28b7b05271d7cbef255c5acbf26dbc))
* replace  to ([b6f1ea6](https://github.com/JoonDong2/react-native-observable-list/commit/b6f1ea6f1c65b23274a7b7d3c427bc75dbc70a46))
* replace isInViewPort with isInViewPortRecursively ([5027709](https://github.com/JoonDong2/react-native-observable-list/commit/5027709d2721325c110cfdf02abd5e5ad9cafda2))
* resolve type errors in example app ([746a30a](https://github.com/JoonDong2/react-native-observable-list/commit/746a30ac499fbd0b170fbf8ba09f7660ae8dcff7))
* return input component type as-is from observe ([7e8374c](https://github.com/JoonDong2/react-native-observable-list/commit/7e8374c41f98c99973d21aee15102642efd5939e))
* separate and memoize _isInViewPort ([59b5347](https://github.com/JoonDong2/react-native-observable-list/commit/59b53475f1ab40f8ed19af8acfc0ffa1445d0a65))
* separate example1 ([d32dbb4](https://github.com/JoonDong2/react-native-observable-list/commit/d32dbb416727cb9a4da71d53a314ed1f30a4107d))
* separate isInViewPort ([c60b3d6](https://github.com/JoonDong2/react-native-observable-list/commit/c60b3d63a1f9fb0f7dbd6d0cb371c408250b94e4))
* separate onViewableItemsChanged ([8f6ad8c](https://github.com/JoonDong2/react-native-observable-list/commit/8f6ad8c4589f08166a178b2f57e7c6b8eff6dd1a))
* sync removeCallback to execute after onViewableItemsChanged ([d25e8e3](https://github.com/JoonDong2/react-native-observable-list/commit/d25e8e39c2847e8303d1fad4a9249481d736ac5b))
* track items with falsy keys such as 0 ([3316925](https://github.com/JoonDong2/react-native-observable-list/commit/3316925974aa0b46de9ece6e3921b0cb478df58e))
* type cast ([a8e0e18](https://github.com/JoonDong2/react-native-observable-list/commit/a8e0e186c9652e009bfb784b40cfa987c24138dc))
* version ([cc20b79](https://github.com/JoonDong2/react-native-observable-list/commit/cc20b79db81acfd4310c6a74919bfb0c63e3ebbb))
* version ([2c8765a](https://github.com/JoonDong2/react-native-observable-list/commit/2c8765aee64eca41be71193098450356c93452b9))
* version ([a579025](https://github.com/JoonDong2/react-native-observable-list/commit/a579025145219723d54df8e6192433ffd08d61fa))
* version ([72a58b1](https://github.com/JoonDong2/react-native-observable-list/commit/72a58b104e9ad855ba2469ed745eb8020057dc89))
* version ([c45aa6e](https://github.com/JoonDong2/react-native-observable-list/commit/c45aa6e647bb5dff2470def3f7b1148a4f4636e7))
* version ([1db4b53](https://github.com/JoonDong2/react-native-observable-list/commit/1db4b53c8ae5ad67b58cdf0cdd82ca6f791ebe55))
* version ([31babe4](https://github.com/JoonDong2/react-native-observable-list/commit/31babe4ea5afbb55727c12771a7af3a28241b12a))
* version ([7e4a0e1](https://github.com/JoonDong2/react-native-observable-list/commit/7e4a0e1f65a01197726d35b8e4a88ee35d4f1849))
* version ([dc3e011](https://github.com/JoonDong2/react-native-observable-list/commit/dc3e011da9939bf536129dd6dec582b9461e0d5d))
* version 2.4.7 ([817068d](https://github.com/JoonDong2/react-native-observable-list/commit/817068dd730099b271c9cf60df69832e280e8999))
* version 2.5.0 ([ea73224](https://github.com/JoonDong2/react-native-observable-list/commit/ea73224ea4c70c74b311ad4c5725d32ac9e62a50))
* version 3.0.0 ([ce2a678](https://github.com/JoonDong2/react-native-observable-list/commit/ce2a678b6c3e1f497b62d0ffcbb2ec4fecfda4ed))
* version 3.0.1 ([a81e322](https://github.com/JoonDong2/react-native-observable-list/commit/a81e322a938fabc30ece8646862e56e2d36e6aeb))
* version 3.1.0 ([45ff471](https://github.com/JoonDong2/react-native-observable-list/commit/45ff471b533cc3d872f75b5e4cd5ebb231b58760))
* version 3.2.0 ([6d70edf](https://github.com/JoonDong2/react-native-observable-list/commit/6d70edfb6c36ba25ea1d4054291bce10e414798d))
* version 3.3.0 ([4d3ef1f](https://github.com/JoonDong2/react-native-observable-list/commit/4d3ef1f789ae6c120543df1f9f8794efe8652eb6))
* version: 3.3.1 ([262a674](https://github.com/JoonDong2/react-native-observable-list/commit/262a67483f2a0774273c55aa63ad6dd48c4b5329))
* viersion ([f3d4d7f](https://github.com/JoonDong2/react-native-observable-list/commit/f3d4d7f04cf574b1a2ee54fe0e72a862f4656546))


### Features

* add $$enabled ([7884bdd](https://github.com/JoonDong2/react-native-observable-list/commit/7884bdd94519c701cf55301b0730c5d9cab7439b))
* add $$enabled ([86747f8](https://github.com/JoonDong2/react-native-observable-list/commit/86747f8d597615160fb5e86f7309999ef432ab1a))
* add add/removeIsFirstCallback ([9a4c8de](https://github.com/JoonDong2/react-native-observable-list/commit/9a4c8de9534cec861fcd77e4abd35590d09e5827))
* add Example4 ([1379390](https://github.com/JoonDong2/react-native-observable-list/commit/1379390588309a54ea3f26a0df035ce8871af4d4))
* add Example5 ([de897cd](https://github.com/JoonDong2/react-native-observable-list/commit/de897cd489f6bc1a394984a1bf660ea2c0807d13))
* add IsFirst component ([b496f51](https://github.com/JoonDong2/react-native-observable-list/commit/b496f51b6cbc1db070e06c96631077eb74d6eb44))
* add observeEnabled prop, deprecate $$enabled ([30a1983](https://github.com/JoonDong2/react-native-observable-list/commit/30a1983867e3012570d55ec1996d3ebdf9565e3b))
* add Observer component ([b53480b](https://github.com/JoonDong2/react-native-observable-list/commit/b53480b1ccffc371125eb7a3d72b7fbe634eaad7))
* example ([e48c16a](https://github.com/JoonDong2/react-native-observable-list/commit/e48c16a602d0c211f186fb9f092dd8fba576ce60))
* example1 필요없는 key 삭제 ([7143cfe](https://github.com/JoonDong2/react-native-observable-list/commit/7143cfec80683bb04892f080d193c9b8af743760))
* example2 ([f475305](https://github.com/JoonDong2/react-native-observable-list/commit/f47530502178740eabe6b03449aa519ed1cb7ce4))
* implement useInFirst ([74fb37c](https://github.com/JoonDong2/react-native-observable-list/commit/74fb37c36906c34290acafef1343bd24fb950993))
* observe ([d7b0639](https://github.com/JoonDong2/react-native-observable-list/commit/d7b0639406521dcc88a6df327cace6941a6fd97b))
* use FlatList default key extraction and pass index to keyExtractor ([0b645ea](https://github.com/JoonDong2/react-native-observable-list/commit/0b645ea40be3144817385a6f33cfbc5c3cd40897))
* wrap with React.forwardRef ([a9c8531](https://github.com/JoonDong2/react-native-observable-list/commit/a9c8531780c0f7096df276dd5441736ecd52d465))
* yarn ([bf3809d](https://github.com/JoonDong2/react-native-observable-list/commit/bf3809da321f409bd7828d953e492a7c1dedc9e5))


### Reverts

* Revert "feat: example3" ([06668ec](https://github.com/JoonDong2/react-native-observable-list/commit/06668eca44cbb95aa252d0b777f3104481ac3cb7))