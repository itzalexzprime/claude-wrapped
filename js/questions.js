export const QUESTIONS = [
  { id: 'plan', title: 'Which Claude plan are you on?', hint: 'It goes on your picture. Nothing checks it.', options: ['Free', 'Pro', 'Max', 'Ultra', 'Team or Enterprise', 'API only'].map((x) => [x === 'API only' ? 'API' : x, x]) },
  { id: 'use', title: 'What was Claude mostly for this year?', options: [['work', 'Work'], ['personal', 'My own stuff'], ['school', 'School or uni']] },
  { id: 'make', title: 'What have you been doing with it lately?', hint: 'Pick up to 3, biggest first.', max: 3, options: [['code', 'Apps and code'], ['games', 'Games'], ['writing', 'Writing'], ['docs', 'Documents and slides'], ['learning', 'Learning things'], ['data', 'Data and math'], ['plans', 'Advice and plans'], ['art', 'Art, music, video']] },
  { id: 'how', title: 'How do you two work together?', options: [['directive', 'I ask, Claude does it all'], ['iteration', 'Back and forth until it is right'], ['feedback', 'I paste the error, it tries again'], ['teach', 'Claude teaches me'], ['check', 'I do it, Claude checks']] },
  { id: 'city', title: 'Name your city', hint: 'Leave it empty for Promptville.', text: true },
];
