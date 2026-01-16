
export interface ProcessingState {
  status: 'idle' | 'analyzing' | 'generating' | 'completed' | 'error';
  message: string;
  timeLeft?: number; // Time remaining in seconds
}

export interface VideoResult {
  url: string;
  prompt: string;
}

// Added AIStudio interface to properly type window.aistudio
export interface AIStudio {
  hasSelectedApiKey: () => Promise<boolean>;
  openSelectKey: () => Promise<void>;
}

declare global {
  interface Window {
    // Fixed: Use readonly to match likely global modifier and resolve declaration conflict
    readonly aistudio: AIStudio;
    webkitAudioContext: typeof AudioContext;
  }
}
