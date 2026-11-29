const themeButtons = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]');

function updateThemeButton(button: HTMLButtonElement, isDark: boolean): void {
	button.setAttribute('aria-pressed', String(isDark));
	button.title = isDark ? 'Lichte modus' : 'Donkere modus';
	button.setAttribute('aria-label', isDark ? 'Lichte modus' : 'Donkere modus');
	const label = button.querySelector('span');
	if (label) label.textContent = isDark ? 'Lichte modus' : 'Donkere modus';
}

themeButtons.forEach((button) => {
	updateThemeButton(button, document.documentElement.dataset.theme === 'dark');
	button.addEventListener('click', () => {
		const isDark = document.documentElement.dataset.theme !== 'dark';
		document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
		themeButtons.forEach((themeButton) => updateThemeButton(themeButton, isDark));
		try {
			localStorage.setItem('site-theme', isDark ? 'dark' : 'light');
		} catch (error) {
			console.warn('The theme preference could not be saved.', error);
		}
	});
});
