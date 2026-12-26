export interface Question {
  topic: string;
  question: string;
  risk: string;
}

// Asked in every integration, whatever the docs say, so plain code adds them, not Claude.
export const CHECKLIST: Question[] = [
  {
    topic: 'setup',
    question: 'What is the production URL of your wallet API?',
    risk: 'Real bets could go to a test wallet, or nowhere.',
  },
  {
    topic: 'setup',
    question: 'What is the brand name, exactly as players should see it?',
    risk: 'Players could see a wrong name in the game.',
  },
  {
    topic: 'setup',
    question: 'Which jurisdiction do the players belong to?',
    risk: 'The game could break the local rules.',
  },
  {
    topic: 'setup',
    question: 'What is the maximum bet in the games?',
    risk: 'Players could bet more than you allow.',
  },
  {
    topic: 'setup',
    question: 'Do you need the mobile version of the games?',
    risk: 'Players on phones could not play.',
  },
  {
    topic: 'setup',
    question: 'Which currencies do you need?',
    risk: 'Players with another currency could not open the game.',
  },
  {
    topic: 'setup',
    question: 'Do you accept requests only from known IP addresses?',
    risk: 'All our requests could be blocked on the first day.',
  },
  {
    topic: 'rounds',
    question: "Do you accept a win or a refund after the player's session has expired?",
    risk: 'The player wins, but the money never arrives.',
  },
  {
    topic: 'setup',
    question: 'Who do we contact if the wallet stops answering, also at night and on weekends?',
    risk: 'An incident could last for hours because nobody knows who to call.',
  },
];

export function addChecklist(fromClaude: Question[]): Question[] {
  return [...fromClaude, ...CHECKLIST];
}
