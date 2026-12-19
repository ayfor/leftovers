import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Tabs } from 'expo-router/js-tabs';

import { useTheme } from '@/hooks/use-theme';

type IconName = SymbolViewProps['name'];

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Pantry', icon: { ios: 'refrigerator', android: 'kitchen', web: 'kitchen' } },
  { name: 'ingredients', title: 'Ingredients', icon: { ios: 'carrot', android: 'eco', web: 'eco' } },
  { name: 'recipes', title: 'Recipes', icon: { ios: 'book', android: 'menu_book', web: 'menu_book' } },
  { name: 'grocery', title: 'Grocery', icon: { ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' } },
];

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.colors.ink,
        tabBarInactiveTintColor: t.colors.muted,
        tabBarStyle: {
          backgroundColor: t.colors.paper,
          borderTopColor: t.colors.rule,
          borderTopWidth: t.hairline,
          elevation: 0,
        },
        tabBarLabelStyle: { fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', fontWeight: '600' },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={tab.icon} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
