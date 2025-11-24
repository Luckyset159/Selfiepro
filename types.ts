export interface PhotoStyle {
  id: string;
  name: string;
  promptSuffix: string;
  imageUrl: string;
}

// Fix: Add ChatMessage interface for use in ChatBot component.
export interface ChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}
