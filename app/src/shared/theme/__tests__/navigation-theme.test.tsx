import { render, screen } from '@testing-library/react-native';
import { useTheme as useNavigationTheme } from 'expo-router';
import * as ReactNative from 'react-native';

import { darkColors, lightColors, NavigationTheme } from '..';

function Header() {
  const { colors, dark } = useNavigationTheme();
  return <ReactNative.Text>{[dark, colors.text, colors.background].join(' ')}</ReactNative.Text>;
}

it.each([
  ['light', lightColors, false],
  ['dark', darkColors, true],
] as const)('native headers follow the %s theme', async (scheme, colors, dark) => {
  jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);
  await render(
    <NavigationTheme>
      <Header />
    </NavigationTheme>,
  );
  expect(screen.getByText([dark, colors.text, colors.background].join(' '))).toBeOnTheScreen();
});
