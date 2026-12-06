import { BloomLevel, QuestionFormat } from '@prisma/client';

export interface ExamBankSeedItem {
  id: string;
  subject: 'toan-hoc' | 'tin-hoc';
  grade: 10 | 11 | 12;
  chapterId: number;
  bloomLevel: BloomLevel;
  questionFormat: QuestionFormat;
  topicTag: string;
  trapTag: string;
  title: string;
  question: string;
  defaultPoints: number;
  choices?: Array<{ key: 'A' | 'B' | 'C' | 'D'; content: string }>;
  correctChoice?: 'A' | 'B' | 'C' | 'D';
  statements?: Array<{
    subId: 'a' | 'b' | 'c' | 'd';
    statement: string;
    isCorrect: boolean;
    explain: string;
  }>;
  shortAnswerCorrect?: string;
  explanation: string;
}
