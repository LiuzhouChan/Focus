export type AnimationKind = 'rain' | 'snow' | 'fire' | 'stars';

export interface SceneTheme {
  /** Primary accent color used for buttons, highlights. */
  primary: string;
  /** Secondary accent / muted glow. */
  accent: string;
  /** Foreground text color on top of glass overlays. */
  textOnGlass: string;
  /** Backdrop tint applied as a translucent overlay above the background image. */
  tint: string;
}

export interface Scene {
  id: string;
  name: string;
  description: string;
  theme: SceneTheme;
  /** Public URL of the background image (in /public/scenes/<id>/bg.jpg). */
  background: string;
  /** Public URL of the looping ambient audio. */
  audio: string;
  animation: AnimationKind;
}

export const SCENES: Scene[] = [
  {
    id: 'rainy-study',
    name: '雨夜书房',
    description: '窗外细雨，台灯暖光，纸页翻动的安宁。',
    theme: {
      primary: '#7dd3fc',
      accent: '#fbbf24',
      textOnGlass: '#f1f5f9',
      tint: 'rgba(15, 23, 42, 0.55)',
    },
    background: '/scenes/rainy-study/bg.jpg',
    audio: '/scenes/rainy-study/ambient.mp3',
    animation: 'rain',
  },
  {
    id: 'starlit-campfire',
    name: '星空篝火营地',
    description: '银河当顶，柴火噼啪，呵气成霜。',
    theme: {
      primary: '#fb923c',
      accent: '#a78bfa',
      textOnGlass: '#fef3c7',
      tint: 'rgba(12, 10, 30, 0.6)',
    },
    background: '/scenes/starlit-campfire/bg.jpg',
    audio: '/scenes/starlit-campfire/ambient.mp3',
    animation: 'fire',
  },
  {
    id: 'seaside',
    name: '海边景色',
    description: '潮汐起落，海风拂面，时间被海浪抚平。',
    theme: {
      primary: '#38bdf8',
      accent: '#f472b6',
      textOnGlass: '#e0f2fe',
      tint: 'rgba(8, 47, 73, 0.45)',
    },
    background: '/scenes/seaside/bg.jpg',
    audio: '/scenes/seaside/ambient.mp3',
    animation: 'stars',
  },
  {
    id: 'snowy-cabin',
    name: '雪夜小屋',
    description: '炉火融融，窗外鹅毛大雪，屋内一壶清茶。',
    theme: {
      primary: '#e0e7ff',
      accent: '#fb7185',
      textOnGlass: '#f1f5f9',
      tint: 'rgba(30, 41, 59, 0.55)',
    },
    background: '/scenes/snowy-cabin/bg.jpg',
    audio: '/scenes/snowy-cabin/ambient.mp3',
    animation: 'snow',
  },
];

export const DEFAULT_SCENE_ID = SCENES[0].id;

export function getScene(id: string): Scene | undefined {
  return SCENES.find((s) => s.id === id);
}

export function getSceneOrDefault(id: string | null | undefined): Scene {
  if (!id) return SCENES[0];
  return getScene(id) ?? SCENES[0];
}
