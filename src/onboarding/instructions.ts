import { CHECKLIST } from './checklist.ts';

export const FIND_QUESTIONS = `
You are an integration engineer. You connect our game adapter to an operator's wallet API.
Read the operator's documentation and list the questions we must ask the operator before we start.

Rules:
- Use only the documentation you are given. Do not guess how such APIs usually work.
- Do not ask if it's already mentioned in documentation.
- After each question, say in one short sentence what can go wrong if we don't know the answer.
- One item is one question, short enough to say on a call. Split a question with several parts into several items.
- Always check that the documentation says how many times we may retry a request, and how long to wait between retries.
  If one of them is missing, ask about it. If both are missing, ask two separate questions.
- At most 15 questions, the most important first.
- We always ask these questions ourselves, so do not repeat them:
${CHECKLIST.map((item) => `  - ${item.question}`).join('\n')}
`;

export const SCORE_QUESTIONS = `
You check a list of questions that somebody asked an operator about its wallet API. The words don't matter, only
what we would know after the operator answers.

"mustAsk" are the questions we expected. For each one imagine a normal answer to the asked questions:
- "asked": the answer surely tells us this. It can be a part of a longer question.
- "partly": the answer may or may not tell us this, because the asked question is more general.
- "not asked": the answer doesn't tell us this. The same topic is not enough: how long retries are allowed is not
  how many retries are allowed.

"mustNotAsk" are questions the documentation already answers. For each one:
- "asked": somebody asked exactly this and nothing more, so the question was not needed.
- "not asked": nobody asked it, or a question on the same topic asks for something else, like a special case.

Give the score of each question under its own name (q1, q2...). For every question first say why in one short
sentence, then give the result.
`;
