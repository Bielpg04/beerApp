import { fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, ScrollView } from 'react-native';

import { i18n } from '@/shared/i18n';
import {
  Avatar,
  Button,
  Input,
  Screen,
  Sheet,
  Text,
  VerificationBadge,
  initials,
  useShowEndOnFocus,
} from '@/shared/ui';

describe('Button', () => {
  it('calls onPress when tapped', async () => {
    const onPress = jest.fn();
    await render(<Button title="Salut" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Salut' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button title="Salut" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows a spinner instead of the title while loading', async () => {
    await render(<Button title="Salut" loading />);
    expect(screen.queryByText('Salut')).toBeNull();
    expect(screen.getByRole('button')).toBeBusy();
  });
});

describe('Input', () => {
  it('renders label and error message', async () => {
    await render(<Input label="Usuari" error="Ja existeix" />);
    expect(screen.getByText('Usuari')).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent('Ja existeix');
  });
});

describe('Avatar', () => {
  it.each([
    ['Biel', 'B'],
    ['Biel Palomar', 'BP'],
    ['  anna maria  garcia ', 'AG'],
    ['', '?'],
  ])('initials(%j) = %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });

  it('falls back to initials without image', async () => {
    await render(<Avatar name="Biel Palomar" />);
    expect(screen.getByText('BP')).toBeOnTheScreen();
  });
});

describe('large text', () => {
  it('keeps the initials inside the avatar, and centres a button on two lines', async () => {
    await render(
      <>
        <Avatar name="Núria Demo" />
        <Button title="Escaneja el codi de barres" onPress={jest.fn()} />
      </>,
    );
    expect(screen.getByText('ND').props.allowFontScaling).toBe(false);
    expect(screen.getByText('Escaneja el codi de barres')).toHaveStyle({ textAlign: 'center' });
  });
});

describe('Sheet', () => {
  it('renders content when visible and closes from the backdrop', async () => {
    const onClose = jest.fn();
    await render(
      <Sheet visible title="Cerveses del bar" onClose={onClose}>
        <Text>Moritz</Text>
      </Sheet>,
    );
    expect(screen.getByText('Cerveses del bar')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('sheet-backdrop'));
    expect(onClose).toHaveBeenCalled();
  });

  it('says when it is off the screen, only after closing', async () => {
    const onClosed = jest.fn();
    const sheet = (visible: boolean) => (
      <Sheet visible={visible} onClose={jest.fn()} onClosed={onClosed}>
        <Text>Moritz</Text>
      </Sheet>
    );
    const { rerender } = await render(sheet(true));
    expect(onClosed).not.toHaveBeenCalled();
    await rerender(sheet(false));
    expect(onClosed).toHaveBeenCalledTimes(1);
  });
});

describe('keyboard', () => {
  const listener = jest.spyOn(Keyboard, 'addListener');
  beforeEach(() => listener.mockClear());

  it('a plain screen follows the keyboard', async () => {
    await render(
      <Screen>
        <Input label="Correu" />
      </Screen>,
    );
    expect(listener).toHaveBeenCalled();
  });

  it('a scrolling screen brings the field into view, and buttons work with the keyboard open', async () => {
    await render(
      <Screen scroll testID="screen">
        <Input label="Correu" />
      </Screen>,
    );
    expect(screen.getByTestId('screen').props).toMatchObject({
      automaticallyAdjustKeyboardInsets: true,
      keyboardShouldPersistTaps: 'handled',
    });
  });

  it('shows the end of the screen, where the send button is, once the keyboard is up', async () => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype as never, 'scrollToEnd' as never);
    function LastField() {
      return <Input label="Comentari" onFocus={useShowEndOnFocus()} />;
    }
    await render(
      <Screen scroll>
        <LastField />
      </Screen>,
    );
    listener.mockClear();
    await fireEvent(screen.getByLabelText('Comentari'), 'focus');
    expect(scrollToEnd).not.toHaveBeenCalled();
    const [event, shown] = listener.mock.calls[0]!;
    expect(event).toBe('keyboardDidShow');
    (shown as () => void)();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
  });

  it('a sheet closes the keyboard of the screen behind it, and follows its own', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await render(
      <Sheet visible onClose={jest.fn()}>
        <Input label="Bar" />
      </Sheet>,
    );
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalled();
  });
});

describe('VerificationBadge', () => {
  it.each([
    ['verified', 'Verified'],
    ['partial', 'Partial'],
    ['unverified', 'Unverified'],
  ] as const)('shows the %s level as a word', async (level, word) => {
    await i18n.changeLanguage('en');
    await render(<VerificationBadge level={level} />);
    expect(screen.getByText(word)).toBeOnTheScreen();
    expect(screen.getByLabelText(word)).toBeOnTheScreen();
  });

  it('accepts a custom label', async () => {
    await render(<VerificationBadge level="partial" label="Sense GPS" />);
    expect(screen.getByText('Sense GPS')).toBeOnTheScreen();
  });
});
