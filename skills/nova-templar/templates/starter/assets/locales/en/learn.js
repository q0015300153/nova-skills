/* Lessons. learn.modules.<moduleId>.title and learn.<lessonId>.{title, body[]}. body is an array of paragraphs
 * (inline markdown: **bold**, `code`, [label](https://…)). Write for the learner: plain, friendly, useful. */
PF.addLocale('en', 'learn', {
  modules: { m1: { title: 'Getting started' } },
  welcome: {
    title: 'Welcome',
    body: [
      'This is a starter lesson. Replace it with your first real topic.',
      'Say what the learner will be able to **do** afterwards, in one sentence.',
    ],
  },
  'first-steps': {
    title: 'Your first steps',
    body: ['Try it yourself below. Click **Hint** if you are unsure where to click, or **Do it for me** to watch the step.'],
  },
});
