/* Words used inside the simulator. Real UI labels (button names, tabs) are written in the app file in the
 * product's own language; only explanations live here. Step keys: sim.labs.<labId>.steps.<stepId>.{title, desc, ok, wrong, a1..a3}. */
PF.addLocale('en', 'sim', {
  ui: { notInSim: 'This part is not available in the practice screen.', stepDone: 'Nice, step done!', hint: 'Hint', listen: 'Listen to this step', doIt: 'Do it for me', finished: 'All steps done. Well done!', restart: 'Practice again', gotIt: 'Got it', tryAgain: 'Not quite. Read the step once more and try again.' },
  demo: { empty: 'Nothing here yet. Create your first item.' },
  labs: {
    firstItem: {
      title: 'Create your first item',
      steps: {
        ask: { title: 'Quick check', desc: 'Where would you start a new item?', a1: 'In the Export menu', a2: 'With the **New item** button', a3: 'By editing the page address', wrong: 'Look at the top bar: the blue button is the one that creates things.', ok: 'Right, the blue button creates things.' },
        open: { title: 'Open the New item dialog', desc: 'Click **New item** in the top bar.', ok: 'The dialog is open.' },
        name: { title: 'Type a name', desc: 'Give the item a name with at least 3 letters, for example `Weekly report`.', ok: 'Good name.' },
        create: { title: 'Create it', desc: 'Click **Create**. The item appears in the list.', ok: 'Your first item is in the list.' },
      },
    },
  },
});
