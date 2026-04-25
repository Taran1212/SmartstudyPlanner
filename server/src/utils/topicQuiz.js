const defaultQuizForTopic = (topicName) => [
  {
    question: `Which statement best describes ${topicName}?`,
    options: [
      `${topicName} is unrelated to core course understanding`,
      `${topicName} is a key concept that should be understood with examples`,
      `${topicName} can only be learned through memorization`,
      `${topicName} is only useful for advanced research papers`
    ],
    correctAnswer: `${topicName} is a key concept that should be understood with examples`,
    explanation: `${topicName} usually forms part of foundational exam understanding and should be practiced conceptually.`
  },
  {
    question: `What is the best first step when studying ${topicName}?`,
    options: [
      "Skip basics and jump to difficult questions",
      "Read definition, understand intuition, then solve simple examples",
      "Memorize random answers",
      "Avoid practice questions"
    ],
    correctAnswer: "Read definition, understand intuition, then solve simple examples",
    explanation: "A concept-first approach improves retention and exam performance."
  },
  {
    question: `How should you revise ${topicName} effectively?`,
    options: [
      "Single reading once is enough",
      "Revise with spaced practice and mixed questions",
      "Only watch videos without solving",
      "Ignore previous mistakes"
    ],
    correctAnswer: "Revise with spaced practice and mixed questions",
    explanation: "Spaced and mixed retrieval practice is more effective than passive review."
  },
  {
    question: `Which practice style helps most for ${topicName}?`,
    options: [
      "Only theoretical reading",
      "Only previous year papers with no concept review",
      "Conceptual questions followed by applied problems",
      "No timed practice"
    ],
    correctAnswer: "Conceptual questions followed by applied problems",
    explanation: "Combining conceptual and applied practice builds stronger understanding."
  },
  {
    question: `What indicates strong mastery of ${topicName}?`,
    options: [
      "Can explain it clearly and solve unseen problems",
      "Can copy textbook lines",
      "Can guess answers",
      "Can avoid difficult questions"
    ],
    correctAnswer: "Can explain it clearly and solve unseen problems",
    explanation: "True mastery is shown by transfer: explaining and solving new variants."
  }
];

const normalizeQuestion = (item) => {
  if (!item || typeof item !== "object") return null;
  const question = String(item.question || "").trim();
  const options = Array.isArray(item.options) ? item.options.map((o) => String(o || "").trim()).filter(Boolean) : [];
  const correctAnswer = String(item.correctAnswer || "").trim();
  const explanation = String(item.explanation || "").trim();

  if (!question || options.length !== 4 || !correctAnswer || !options.includes(correctAnswer)) return null;
  return { question, options, correctAnswer, explanation };
};

const extractJsonBlock = (text) => {
  const fencedMatch = text.match(/```json\s*([\s\S]*?)```/i);
  if (fencedMatch) return fencedMatch[1];
  return text;
};

const fetchGeminiQuiz = async (topicName) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  if (!apiKey) return null;

  const prompt = `
Generate exactly 5 multiple choice questions for the study topic "${topicName}".
Return only JSON array format.
Each item must contain:
- question
- options (exactly 4 options)
- correctAnswer (must exactly match one option)
- explanation (short)
Keep questions exam-oriented and conceptually clear.
`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    }
  );

  if (!response.ok) return null;
  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;

  try {
    const parsed = JSON.parse(extractJsonBlock(rawText));
    if (!Array.isArray(parsed) || parsed.length < 5) return null;
    const normalized = parsed.map(normalizeQuestion).filter(Boolean);
    return normalized.length >= 5 ? normalized.slice(0, 5) : null;
  } catch {
    return null;
  }
};

export const generateQuizQuestions = async (topicName) => {
  const geminiQuiz = await fetchGeminiQuiz(topicName);
  return geminiQuiz || defaultQuizForTopic(topicName);
};
