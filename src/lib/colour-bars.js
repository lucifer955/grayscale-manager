// The bar chart of today's colour allowance.

const BAR_COLOURS = [
  '#e6372e', '#ff6a1f', '#ff9a00', '#ffc400', '#e9dc1c', '#9bd21f', '#3dbb3a', '#12b38a',
  '#14b8cf', '#1f8fe8', '#3a62ee', '#6b48e6', '#a23fdc', '#dd38b4', '#f0406f'
];

// Draws today's colour allowance: 15 bars that drain to gray as it is used.
function drawBars(container, state, now = Date.now()) {
  const total = allowance(state);
  const spent = total ? Math.min(1, minutesUsed(state, now) / total) * BAR_COLOURS.length : 0;
  while (container.children.length < BAR_COLOURS.length) container.append(document.createElement('i'));
  BAR_COLOURS.forEach((colour, index) => {
    const drained = Math.max(0, Math.min(1, spent - index)) * 100;
    container.children[index].style.background =
      `linear-gradient(to bottom, #484848 ${drained}%, ${colour} ${drained}%)`;
  });
  container.setAttribute('aria-label', `${Math.ceil(minutesLeft(state, now))} of ${total} minutes of colour left today`);
}
