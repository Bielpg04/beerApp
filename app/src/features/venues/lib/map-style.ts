import { useColorScheme } from 'react-native';

const styleUrl = (name: string) => `https://tiles.openfreemap.org/styles/${name}`;

/** The map follows light and dark mode; otherwise the white status bar is lost over a light map. */
export const useMapStyle = (): string => styleUrl(useColorScheme() === 'dark' ? 'dark' : 'liberty');

/**
 * MapLibre's default font is not on this tile server, and a missing font hides the whole source
 * (no venues at all, not just no label). Every text layer has to use one the server has.
 */
export const MAP_FONT = ['Noto Sans Bold'];
