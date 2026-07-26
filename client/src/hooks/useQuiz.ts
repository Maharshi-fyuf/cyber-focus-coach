import { useState, useCallback } from 'react';
import type { Quiz } from '@cyber-focus-coach/shared';

export interface QuizAttemptResult {
  is_correct: boolean;
  correct_option: number;
  explanation: string;
}

export function useQuiz() {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchQuizzesForTopic = useCallback(async (topicId: number): Promise<Quiz[]> => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/quizzes/topic/${topicId}`);
      if (!res.ok) throw new Error('Failed to fetch quizzes');
      const data: Quiz[] = await res.json();
      return data;
    } catch (err: any) {
      setError(err.message || 'An error occurred while fetching quizzes');
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const submitAttempt = useCallback(async (quizId: string, selectedOption: number): Promise<QuizAttemptResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/quizzes/${quizId}/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selected_option: selectedOption }),
      });
      if (!res.ok) throw new Error('Failed to submit quiz attempt');
      const data: QuizAttemptResult = await res.json();
      return data;
    } catch (err: any) {
      setError(err.message || 'An error occurred while submitting attempt');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, error, fetchQuizzesForTopic, submitAttempt };
}
