import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/client";
import AppShell from "../components/AppShell";
import Modal from "../components/ui/Modal";

const buildFallbackQuizQuestions = (topicName) => [
  {
    question: `Which statement best describes ${topicName}?`,
    options: [
      `${topicName} is unrelated to exam preparation`,
      `${topicName} is a key concept that should be understood with examples`,
      `${topicName} can only be learned by memorization`,
      `${topicName} is only useful in research, not exams`
    ],
    correctAnswer: `${topicName} is a key concept that should be understood with examples`,
    explanation: `A concept-first understanding of ${topicName} helps in solving both direct and applied questions.`
  },
  {
    question: `What is the best first step to study ${topicName}?`,
    options: [
      "Skip basics and attempt hardest questions first",
      "Understand definition and core intuition, then solve simple examples",
      "Memorize answers without understanding",
      "Avoid practice and only read theory once"
    ],
    correctAnswer: "Understand definition and core intuition, then solve simple examples",
    explanation: "Building fundamentals before advanced practice improves retention and accuracy."
  },
  {
    question: `How should you revise ${topicName} for exams?`,
    options: [
      "Read once and move on",
      "Use spaced revision with mixed practice questions",
      "Only watch videos passively",
      "Ignore weak areas"
    ],
    correctAnswer: "Use spaced revision with mixed practice questions",
    explanation: "Spaced retrieval and mixed practice are consistently better for long-term recall."
  },
  {
    question: `Which practice method is most effective for ${topicName}?`,
    options: [
      "Only theoretical reading",
      "Only previous-year questions with no concept revision",
      "Conceptual questions followed by applied problem solving",
      "No timed practice at all"
    ],
    correctAnswer: "Conceptual questions followed by applied problem solving",
    explanation: "Combining conceptual understanding with application builds true exam readiness."
  },
  {
    question: `What indicates strong mastery of ${topicName}?`,
    options: [
      "Can explain clearly and solve unfamiliar variants",
      "Can copy textbook paragraphs",
      "Can guess between options",
      "Can avoid difficult questions"
    ],
    correctAnswer: "Can explain clearly and solve unfamiliar variants",
    explanation: "Mastery means transfer: explaining and applying knowledge in unseen contexts."
  }
];

const getFiveQuizQuestions = (topic) => {
  const fallback = buildFallbackQuizQuestions(topic?.name || "this topic");
  const existing = Array.isArray(topic?.quizQuestions) ? topic.quizQuestions.filter(Boolean) : [];
  if (existing.length >= 5) return existing.slice(0, 5);

  const needed = 5 - existing.length;
  return [...existing, ...fallback.slice(0, needed)];
};

const SubjectDetailPage = () => {
  const { id } = useParams();
  const [subject, setSubject] = useState(null);
  const [topicsInput, setTopicsInput] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [focusMode, setFocusMode] = useState(false);
  const [quizTopicId, setQuizTopicId] = useState("");
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);

  const closeQuizModal = () => {
    setQuizTopicId("");
    setQuizAnswers({});
  };

  const closeQuizResultModal = () => {
    setQuizTopicId("");
    setQuizAnswers({});
    setQuizResult(null);
  };

  const loadSubject = async () => {
    const response = await api.get(`/subjects/${id}`);
    setSubject(response.data);
  };

  useEffect(() => {
    loadSubject().catch(() => {
      setError("Failed to load subject");
    });
  }, [id]);

  const completedTopics = useMemo(
    () => subject?.topics?.filter((topic) => topic.completed).length || 0,
    [subject]
  );

  const getRecommendationStatus = (topic) => {
    if (topic.completed) return { label: "Completed", class: "success-banner" };
    
    const completedTopicNames = new Set(
      subject.topics.filter((t) => t.completed).map((t) => t.name.toLowerCase())
    );
    const dependenciesMet = (topic.dependsOn || []).every((dep) => completedTopicNames.has(dep.toLowerCase()));
    
    if (dependenciesMet) {
      return { label: "Highly Recommended", class: "mint" };
    }
    
    return { 
      label: "Ready (Prerequisites pending)", 
      class: "lilac" 
    };
  };

  const handleAddTopics = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      await api.post("/topics", { subjectId: id, topicsInput });
      setTopicsInput("");
      await loadSubject();
      setMessage("Topics added");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not add topics");
    }
  };

  const handleCompleteTopic = async (topicId) => {
    setMessage("");
    setError("");

    try {
      const response = await api.patch(`/topics/${topicId}/complete`);
      await loadSubject();
      setMessage("Topic marked as completed");
      if (response?.data?.topic?.quizQuestions?.length) {
        setQuizTopicId(response.data.topic._id);
        setQuizAnswers({});
        setQuizResult(null);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not complete topic");
    }
  };

  const activeQuizTopic = subject?.topics?.find((topic) => String(topic._id) === String(quizTopicId) && topic.completed);
  const quizQuestions = activeQuizTopic ? getFiveQuizQuestions(activeQuizTopic) : [];
  const quizFormId = activeQuizTopic ? `quiz-form-${activeQuizTopic._id}` : "quiz-form";

  const submitQuiz = (event) => {
    event.preventDefault();
    if (!quizQuestions.length) return;

    const result = quizQuestions.map((q, index) => {
      const chosen = quizAnswers[index];
      const isCorrect = chosen === q.correctAnswer;
      return {
        index,
        question: q.question,
        selected: chosen || "",
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        isCorrect
      };
    });

    const score = result.filter((item) => item.isCorrect).length;
    setQuizResult({
      topicName: activeQuizTopic?.name || "Topic",
      score,
      total: result.length,
      details: result
    });
    setQuizTopicId("");
    setQuizAnswers({});
  };

  return (
    <AppShell
      title={subject?.name || "Subject"}
      subtitle="Review priority, estimated time, completion status, and progress for this subject."
    >
      {(message || error) && (
        <div className={error ? "banner error-banner" : "banner success-banner"}>
          {error || message}
        </div>
      )}

      <section className="stats-grid">
        <article className="stat-card">
          <div className="stat-icon lilac">T</div>
          <div>
            <p>Total Topics</p>
            <strong>{subject?.topics?.length || 0}</strong>
          </div>
        </article>
        <article className="stat-card">
          <div className="stat-icon mint">C</div>
          <div>
            <p>Completed Topics</p>
            <strong>{completedTopics}</strong>
          </div>
        </article>
        <article className="stat-card">
          <div className="stat-icon peach">P</div>
          <div>
            <p>Progress</p>
            <strong>{subject?.progressPercent || 0}%</strong>
          </div>
        </article>
      </section>

      <section className="feature-grid">
        <form className="wide-card stack" onSubmit={handleAddTopics}>
          <div className="section-heading">
            <h3>Add Topics</h3>
            <span>Automatic priority scoring</span>
          </div>
          <textarea
            rows="6"
            placeholder="For loops, Variables, Syntax, Arrays"
            value={topicsInput}
            onChange={(event) => setTopicsInput(event.target.value)}
          />
          <button className="btn-primary" type="submit">
            Save Topics
          </button>
        </form>

        <section className="wide-card stack">
          <div className="section-heading">
            <h3>Subject Metrics</h3>
            <span>Live details</span>
          </div>
          <p className="muted">
            Exam date: {subject ? new Date(subject.examDate).toLocaleDateString() : "-"}
          </p>
          <p className="muted">Pending workload: {subject?.pendingWorkMinutes || 0} mins</p>
          <p className="muted">Total tasks: {subject?.tasks?.length || 0}</p>
        </section>
      </section>

      <section className="wide-card stack">
        <div className="section-heading">
          <h3>Topics</h3>
          <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
            {subject?.metrics?.isOverloaded && (
              <label className="toggle-container" style={{ margin: 0, fontSize: "0.9rem", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={focusMode}
                  onChange={(e) => setFocusMode(e.target.checked)}
                />
                Focus Mode (Must-Do Only)
              </label>
            )}
            <span className="muted">{subject?.topics?.length || 0} item(s)</span>
          </div>
        </div>
        
        {subject?.metrics?.isOverloaded && (
          <section className="recovery-strategy">
            <div className="section-heading">
              <h3 style={{ color: "#912018" }}>⚠️ Recovery Strategy</h3>
              <span className="at-risk-badge">Overloaded</span>
            </div>
            <p className="completable-estimate">
              Estimate: You can realistically complete approx <strong>{subject.metrics.realisticallyCompletablePercent}%</strong> of the syllabus before the exam.
            </p>
            
            <div className="strategy-grid">
              <div className="strategy-column">
                <h4><span className="category-badge category-must-do">🔴</span> Must-Do Topics</h4>
                <p className="muted" style={{ fontSize: "0.85rem" }}>Focus here first. These are high-priority, foundational, or prerequisites for other topics.</p>
                <div className="stack compact" style={{ marginTop: "1rem" }}>
                  {subject.topics.filter(t => t.category === "must-do" && !t.completed).slice(0, 5).map(t => (
                    <div key={t._id} style={{ fontSize: "0.9rem" }}>• {t.name}</div>
                  ))}
                </div>
              </div>
              <div className="strategy-column">
                <h4><span className="category-badge category-skippable">🟡</span> Can Skip Topics</h4>
                <p className="muted" style={{ fontSize: "0.85rem" }}>Non-critical topics that can be deprioritized if time runs out.</p>
                <div className="stack compact" style={{ marginTop: "1rem" }}>
                  {subject.topics.filter(t => t.category === "skippable" && !t.completed).slice(0, 5).map(t => (
                    <div key={t._id} style={{ fontSize: "0.9rem" }}>• {t.name}</div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {!subject?.topics?.length ? (
          <p className="muted">No topics added yet.</p>
        ) : (
          <>
            {!subject?.metrics?.isOverloaded && (
              <p className="muted" style={{ fontSize: "0.85rem", marginBottom: "0.5rem" }}>
                Follow this order for best results.
              </p>
            )}
            <div className="topic-grid">
              {subject.topics
                .filter((topic) =>
                  !focusMode ||
                  !subject?.metrics?.isOverloaded ||
                  topic.category === "must-do" ||
                  topic.completed
                )
                .map((topic) => {
                  const { label, class: statusClass } = getRecommendationStatus(topic);
                  const isOverloaded = subject?.metrics?.isOverloaded;
                  return (
                    <article
                      className={`topic-card ${
                        isOverloaded && topic.category === "skippable" && !topic.completed
                          ? "skippable-fade"
                          : ""
                      }`}
                      key={topic._id}
                    >
                      <div className="section-heading">
                        <div className="stack compact">
                          <strong>#{topic.recommendedOrder}. {topic.name}</strong>
                          {isOverloaded && topic.category && (
                            <span className={`category-badge category-${topic.category}`}>
                              {topic.category.replace("-", " ")}
                            </span>
                          )}
                        </div>
                        <span
                          className={statusClass}
                          style={{ padding: "0.2rem 0.5rem", borderRadius: "8px", fontSize: "0.8rem" }}
                        >
                          {label}
                        </span>
                      </div>
                      <div className="stack compact" style={{ fontSize: "0.9rem", marginTop: "0.5rem" }}>
                        <p>Priority Score: <strong>{topic.priorityScore}</strong></p>
                        <p>Time: {topic.estimatedTime} mins</p>
                        <p>
                          Prerequisites: {topic.dependsOn?.length ? topic.dependsOn.join(", ") : "None"}
                        </p>
                      </div>
                      {!topic.completed && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ marginTop: "1rem" }}
                          onClick={() => handleCompleteTopic(topic._id)}
                        >
                          Mark Complete
                        </button>
                      )}
                      {topic.completed && topic.quizQuestions?.length ? (
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ marginTop: "1rem" }}
                          onClick={() => {
                            setQuizTopicId(topic._id);
                            setQuizAnswers({});
                            setQuizResult(null);
                          }}
                        >
                          Take MCQ Test
                        </button>
                      ) : null}
                    </article>
                  );
                })}
            </div>
          </>
        )}
      </section>

      <Modal
        open={Boolean(activeQuizTopic)}
        title={activeQuizTopic ? `MCQ Test - ${activeQuizTopic.name}` : "MCQ Test"}
        subtitle="Answer all 5 questions and submit to see detailed feedback."
        onClose={closeQuizModal}
        footer={
          <div className="actions-inline">
            <button type="button" className="btn btn-secondary" onClick={closeQuizModal}>
              Close
            </button>
            {activeQuizTopic ? (
              <button type="submit" form={quizFormId} className="btn btn-primary">
                Submit Test
              </button>
            ) : null}
          </div>
        }
      >
        {activeQuizTopic ? (
          <div className="stack quiz-modal-content">
            <form id={quizFormId} className="stack" onSubmit={submitQuiz}>
              {quizQuestions.map((question, index) => (
                <div key={`${activeQuizTopic._id}-q-${index}`} className="item-card">
                  <strong>{index + 1}. {question.question}</strong>
                  <div className="stack compact" style={{ marginTop: "0.75rem", gap: "0.5rem" }}>
                    {question.options.map((option) => (
                      <label key={option} className="quiz-option-label">
                        <input
                          type="radio"
                          name={`q-${index}`}
                          value={option}
                          checked={quizAnswers[index] === option}
                          onChange={(e) =>
                            setQuizAnswers((prev) => ({ ...prev, [index]: e.target.value }))
                          }
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </form>

            {quizResult ? (
              <section className="stack" />
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(quizResult)}
        title={quizResult ? `Quiz Result - ${quizResult.topicName}` : "Quiz Result"}
        subtitle="Review your score and incorrect answers."
        onClose={closeQuizResultModal}
        footer={
          <div className="actions-inline">
            <button type="button" className="btn btn-primary" onClick={closeQuizResultModal}>
              Close
            </button>
          </div>
        }
      >
        {quizResult ? (
          <section className="stack quiz-modal-content">
            <div className={quizResult.score === quizResult.total ? "success-banner" : "banner"}>
              Score: {quizResult.score}/{quizResult.total}
            </div>
            {quizResult.details.map((item) => (
              <div key={`result-${item.index}`} className="item-card">
                <strong>{item.index + 1}. {item.question}</strong>
                {item.isCorrect ? (
                  <p className="success-banner" style={{ width: "fit-content", marginTop: "0.6rem" }}>Correct</p>
                ) : (
                  <div className="stack compact quiz-wrong-answer" style={{ marginTop: "0.6rem" }}>
                    <p className="error-text"><strong>Wrong answer.</strong></p>
                    <p><strong>Your answer:</strong> {item.selected || "Not answered"}</p>
                    <p><strong>Correct answer:</strong> {item.correctAnswer}</p>
                    <p><strong>Explanation:</strong> {item.explanation || "No explanation available."}</p>
                  </div>
                )}
              </div>
            ))}
          </section>
        ) : null}
      </Modal>
    </AppShell>
  );
};

export default SubjectDetailPage;
