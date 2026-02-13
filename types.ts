export interface MediaItem {
  id: string;
  url: string;
  title: string;
  type: 'image' | 'video';
}

export interface HandGesture {
  x: number; // Normalized 0-1
  y: number; // Normalized 0-1
  isPinching: boolean;
  isActive: boolean;
}

export enum AppState {
  IDLE = 'IDLE',
  LOADING_MODEL = 'LOADING_MODEL',
  TRACKING = 'TRACKING',
  ERROR = 'ERROR'
}
