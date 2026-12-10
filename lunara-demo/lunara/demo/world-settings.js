export function connectWorldSettings(feedback) {
  const button = document.getElementById('world-settings-open');
  const dialog = document.getElementById('world-settings');
  const inputs = dialog.querySelectorAll('input');
  const studio = document.querySelector('.route-studio');
  const reflectMotion = () => studio.classList.toggle('world-reduced', Boolean(feedback.options.reduced));

  button.addEventListener('click', () => {
    feedback.unlock();
    reflectMotion();
    for (const input of inputs) {
      const value = feedback.options[input.name];
      if (input.type === 'checkbox') input.checked = value;
      else input.value = value;
    }
    dialog.showModal();
  });
  for (const input of inputs) input.addEventListener('input', () => {
    feedback.setting(input.name, input.type === 'checkbox' ? input.checked : input.valueAsNumber);
    reflectMotion();
  });
  reflectMotion();
  button.disabled = false;
}
