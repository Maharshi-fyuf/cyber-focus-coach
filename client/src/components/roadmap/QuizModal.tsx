import React, { useState, useEffect } from 'react';
import type { Quiz } from '@cyber-focus-coach/shared';
import { useQuiz } from '../../hooks/useQuiz';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { CheckCircle2, XCircle, ChevronRight } from 'lucide-react';

interface QuizModalProps {
  topicId: number;
  topicTitle: string;
  onPassed: () => void;
  onClose: () => void;
}

export function QuizModal({ topicId, topicTitle, onPassed, onClose }: QuizModalProps) {
  const { loading, error, fetchQuizzesForTopic, submitAttempt } = useQuiz();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [passedQuizzes, setPassedQuizzes] = useState<Record<string, boolean>>({});
  const [attemptFeedback, setAttemptFeedback] = useState<{
    isCorrect: boolean;
    explanation: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    setInitialLoading(true);
    fetchQuizzesForTopic(topicId).then((data) => {
      if (mounted) {
        setQuizzes(data);
        setInitialLoading(false);
      }
    });
    return () => { mounted = false; };
  }, [topicId, fetchQuizzesForTopic]);

  const handleSelectOption = (index: number) => {
    if (attemptFeedback?.isCorrect) return;
    setSelectedOption(index);
    if (attemptFeedback && !attemptFeedback.isCorrect) {
      setAttemptFeedback(null);
    }
  };

  const handleSubmitAnswer = async () => {
    if (selectedOption === null) return;
    const currentQuiz = quizzes[currentIndex];
    const result = await submitAttempt(currentQuiz.id, selectedOption);
    if (result) {
      setAttemptFeedback({
        isCorrect: result.is_correct,
        explanation: result.explanation,
      });
      if (result.is_correct) {
        setPassedQuizzes((prev) => ({ ...prev, [currentQuiz.id]: true }));
      }
    }
  };

  const handleNextQuestion = () => {
    setAttemptFeedback(null);
    setSelectedOption(null);
    if (currentIndex < quizzes.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.8)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '1rem'
    }}>
      <Card
        title={`MODULE QUIZ: ${topicTitle.toUpperCase()}`}
        className="glow-cyan"
        style={{ width: '100%', maxWidth: '650px', borderColor: 'var(--accent-cyan)', maxHeight: '90vh', overflowY: 'auto' }}
      >
        {initialLoading ? (
          <div style={{ padding: '2rem 0', textAlign: 'center' }}>
            <p className="mono glow-cyan" style={{ color: 'var(--accent-cyan)' }}>LOADING QUIZ DIRECTIVES...</p>
          </div>
        ) : error && quizzes.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
            <p className="mono" style={{ color: 'var(--accent-red)' }}>ERROR: {error}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              <Button variant="secondary" onClick={onClose}>CLOSE</Button>
            </div>
          </div>
        ) : quizzes.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              No quiz available for this module yet.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
              <Button variant="secondary" onClick={onClose}>CLOSE</Button>
              <Button variant="primary" onClick={onPassed}>
                MARK COMPLETE <ChevronRight size={16} style={{ marginLeft: '4px' }} />
              </Button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              <span className="mono" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                QUESTION {currentIndex + 1} OF {quizzes.length}
              </span>
              <span className="mono" style={{ color: 'var(--accent-cyan)', fontSize: '0.85rem' }}>
                {Object.keys(passedQuizzes).length} / {quizzes.length} PASSED
              </span>
            </div>

            <h3 style={{ color: 'var(--text-primary)', fontSize: '1.2rem', margin: 0, lineHeight: 1.5 }}>
              {quizzes[currentIndex].question}
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {[
                quizzes[currentIndex].option_a,
                quizzes[currentIndex].option_b,
                quizzes[currentIndex].option_c,
                quizzes[currentIndex].option_d,
              ].map((optionText, idx) => {
                const isSelected = selectedOption === idx;
                const optionStyle: React.CSSProperties = {
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1rem',
                  padding: '1rem',
                  borderRadius: '4px',
                  border: isSelected ? '1px solid var(--accent-cyan)' : '1px solid var(--border-color)',
                  backgroundColor: isSelected ? 'rgba(0,240,255,0.08)' : 'rgba(255,255,255,0.02)',
                  color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                  cursor: attemptFeedback?.isCorrect ? 'default' : 'pointer',
                  transition: 'all 0.2s ease',
                  textAlign: 'left',
                  width: '100%',
                  fontFamily: 'inherit',
                  fontSize: '0.95rem'
                };

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectOption(idx)}
                    disabled={loading || attemptFeedback?.isCorrect}
                    style={optionStyle}
                  >
                    <span className="mono" style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      border: isSelected ? '1px solid var(--accent-cyan)' : '1px solid var(--border-color)',
                      backgroundColor: isSelected ? 'var(--accent-cyan)' : 'transparent',
                      color: isSelected ? '#000' : 'var(--text-secondary)',
                      fontWeight: 'bold',
                      fontSize: '0.85rem',
                      flexShrink: 0
                    }}>
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span style={{ flex: 1 }}>{optionText}</span>
                  </button>
                );
              })}
            </div>

            {attemptFeedback && (
              <div style={{
                padding: '1rem',
                borderRadius: '4px',
                border: attemptFeedback.isCorrect ? '1px solid var(--accent-green)' : '1px solid var(--accent-red)',
                backgroundColor: attemptFeedback.isCorrect ? 'rgba(0,255,100,0.05)' : 'rgba(255,50,50,0.05)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {attemptFeedback.isCorrect ? (
                    <CheckCircle2 size={20} color="var(--accent-green)" />
                  ) : (
                    <XCircle size={20} color="var(--accent-red)" />
                  )}
                  <span className="mono" style={{
                    color: attemptFeedback.isCorrect ? 'var(--accent-green)' : 'var(--accent-red)',
                    fontWeight: 'bold',
                    fontSize: '0.95rem'
                  }}>
                    {attemptFeedback.isCorrect ? 'CORRECT' : 'INCORRECT — TRY AGAIN'}
                  </span>
                </div>
                {attemptFeedback.explanation && (
                  <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.4 }}>
                    {attemptFeedback.explanation}
                  </p>
                )}
              </div>
            )}

            {error && (
              <p className="mono" style={{ color: 'var(--accent-red)', margin: 0, fontSize: '0.85rem' }}>{error}</p>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
              <Button variant="secondary" onClick={onClose} disabled={loading}>
                CLOSE
              </Button>
              {attemptFeedback?.isCorrect ? (
                currentIndex < quizzes.length - 1 ? (
                  <Button variant="primary" onClick={handleNextQuestion}>
                    NEXT QUESTION <ChevronRight size={16} style={{ marginLeft: '4px' }} />
                  </Button>
                ) : (
                  <Button variant="primary" onClick={onPassed}>
                    COMPLETE MODULE <ChevronRight size={16} style={{ marginLeft: '4px' }} />
                  </Button>
                )
              ) : (
                <Button
                  variant={selectedOption === null ? 'secondary' : 'primary'}
                  onClick={handleSubmitAnswer}
                  disabled={loading || selectedOption === null}
                >
                  {loading ? 'VERIFYING...' : attemptFeedback && !attemptFeedback.isCorrect ? 'SUBMIT AGAIN' : 'SUBMIT ANSWER'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
