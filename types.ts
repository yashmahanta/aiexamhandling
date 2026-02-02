
export type MarkType = 1 | 2 | 5 | 8;

export interface MathResult {
  question: string;
  given: string;
  solution: string;
  answer: string;
  fullText: string;
  latexCode: string;
  startQNum: string; 
}

export interface AppState {
  images: string[];
  marks: MarkType;
  loading: boolean;
  result: MathResult | null;
  error: string | null;
  statusMessage: string;
  isCropping: boolean;
  pendingImage: string | null;
}
