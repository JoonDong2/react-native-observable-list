// Observer 컴포넌트로 아이템의 뷰포트 체류 시간을 측정해 표시하는 예제
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { observe, Observer } from 'react-native-observable-list';

const ObservableFlatList = observe(FlatList);

const data = Array.from({ length: 100 }).map((_, index) => index);

const DurationItem = ({ label }: { label: number }) => {
  const [lastVisibleMs, setLastVisibleMs] = useState<number>();

  return (
    <Observer
      onInViewPort={() => Date.now()}
      onOutOfViewPort={(enteredAt) => {
        setLastVisibleMs(Date.now() - enteredAt);
      }}
    >
      <View style={styles.item}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.duration}>
          {lastVisibleMs === undefined
            ? 'has not left the viewport yet'
            : `visible for ${lastVisibleMs}ms last time`}
        </Text>
      </View>
    </Observer>
  );
};

const Example5 = () => {
  return (
    <ObservableFlatList
      style={styles.container}
      data={data}
      renderItem={({ item }) => <DurationItem label={item} />}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  item: {
    height: 150,
    marginBottom: 10,
    backgroundColor: 'yellow',
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    color: 'black',
    fontSize: 24,
  },
  duration: {
    color: 'black',
  },
});

export default Example5;
