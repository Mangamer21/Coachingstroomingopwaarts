import type { SiteContent } from '../lib/site-content';

async function applySiteContent(): Promise<void> {
	if (location.pathname.startsWith('/admin') || location.pathname.startsWith('/login')) return;
	const response = await fetch('/api/content');
	if (!response.ok) throw new Error(`Content request failed (${response.status})`);
	const content = await response.json() as SiteContent;

	document.querySelectorAll<HTMLImageElement>('[data-cms-photo]').forEach((image) => {
		const key = image.dataset.cmsPhoto;
		if (key === 'standing' || key === 'teaching') image.src = content.photos[key];
	});

	document.querySelectorAll<HTMLElement>('[data-cms-contact]').forEach((element) => {
		const key = element.dataset.cmsContact;
		if (key === 'email') {
			element.textContent = content.contact.email;
			if (element instanceof HTMLAnchorElement) element.href = `mailto:${content.contact.email}`;
		}
		if (key === 'phone') {
			element.textContent = content.contact.phone;
			if (element instanceof HTMLAnchorElement) {
				const number = content.contact.phone.replace(/[^\d+]/g, '');
				element.href = `tel:${number}`;
			}
		}
		if (key === 'availability') element.textContent = content.contact.availability;
	});
	const contactForm = document.querySelector<HTMLFormElement>('#contact-form');
	if (contactForm) contactForm.dataset.recipient = content.contact.email;

	document.querySelectorAll<HTMLOptionElement>('[data-cms-service-option]').forEach((option) => {
		const service = content.services.find((item) => item.id === option.dataset.cmsServiceOption);
		if (service) option.textContent = service.title;
	});

	document.querySelectorAll<HTMLElement>('[data-cms-service]').forEach((element) => {
		const [id, field] = (element.dataset.cmsService ?? '').split(':');
		const service = content.services.find((item) => item.id === id);
		if (service && (field === 'title' || field === 'description' || field === 'price')) {
			element.textContent = service[field];
		}
	});

	const reviewList = document.querySelector<HTMLElement>('[data-cms-reviews]');
	if (reviewList) {
		reviewList.replaceChildren(...content.reviews.map((review) => {
			const card = document.createElement('article');
			card.className = 'testimonial';
			const stars = document.createElement('div');
			stars.className = 'stars';
			stars.textContent = '★'.repeat(review.rating);
			const text = document.createElement('p');
			text.textContent = `“${review.text}”`;
			const author = document.createElement('div');
			author.className = 'testimonial-author';
			const avatar = document.createElement('div');
			avatar.className = 'author-avatar';
			avatar.textContent = review.name.charAt(0).toUpperCase();
			const details = document.createElement('div');
			const name = document.createElement('strong');
			name.textContent = review.name;
			const subtitle = document.createElement('span');
			subtitle.textContent = review.subtitle;
			details.appendChild(name);
			details.appendChild(subtitle);
			author.appendChild(avatar);
			author.appendChild(details);
			card.appendChild(stars);
			card.appendChild(text);
			card.appendChild(author);
			return card;
		}));
	}
}

applySiteContent().catch((error: unknown) => {
	console.error('Website-aanpassingen konden niet worden geladen.', error);
});
