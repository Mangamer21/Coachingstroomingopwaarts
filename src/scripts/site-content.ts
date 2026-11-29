import type { SiteContent } from '../lib/site-content';

function renderServiceCards(services: SiteContent['services']): void {
	const target = document.querySelector<HTMLElement>('#cms-services');
	if (!target) return;
	const icons = ['🏊', '🧑', '🏆', '💧'];
	const gradients = [
		'linear-gradient(135deg,#caf0f8,#90e0ef)',
		'linear-gradient(135deg,#90e0ef,#48cae4)',
		'linear-gradient(135deg,#48cae4,#00b4d8)',
	];
	target.replaceChildren(...services.map((service, index) => {
		const card = document.createElement('article');
		card.className = 'service-card card';
		const iconWrap = document.createElement('div');
		iconWrap.className = 'service-icon-wrap';
		iconWrap.style.background = gradients[index % gradients.length];
		const icon = document.createElement('span');
		icon.textContent = icons[index % icons.length];
		iconWrap.appendChild(icon);
		const body = document.createElement('div');
		body.className = 'service-body';
		const title = document.createElement('h3');
		title.textContent = service.title;
		const description = document.createElement('p');
		description.textContent = service.description;
		const link = document.createElement('a');
		link.className = 'service-link';
		link.href = `/diensten#${encodeURIComponent(service.id)}`;
		link.textContent = 'Meer info →';
		body.appendChild(title);
		body.appendChild(description);
		body.appendChild(link);
		card.appendChild(iconWrap);
		card.appendChild(body);
		return card;
	}));
}

function renderServiceDetails(services: SiteContent['services']): void {
	const target = document.querySelector<HTMLElement>('#cms-service-details');
	if (!target) return;
	const icons = ['👧', '🧑', '🏆', '🏊'];
	const gradients = [
		'linear-gradient(135deg,#caf0f8,#90e0ef)',
		'linear-gradient(135deg,#90e0ef,#48cae4)',
		'linear-gradient(135deg,#48cae4,#00b4d8)',
	];
	const nodes: HTMLElement[] = [];
	for (const [index, service] of services.entries()) {
		const section = document.createElement('section');
		section.className = 'service-detail section';
		section.id = service.id;
		const container = document.createElement('div');
		container.className = 'container';
		const grid = document.createElement('div');
		grid.className = `detail-grid${index % 2 ? ' reverse' : ''}`;
		const iconColumn = document.createElement('div');
		iconColumn.className = 'detail-icon-col';
		const icon = document.createElement('div');
		icon.className = 'big-icon';
		icon.style.background = gradients[index % gradients.length];
		icon.textContent = icons[index % icons.length];
		iconColumn.appendChild(icon);
		const details = document.createElement('div');
		details.className = 'detail-content';
		const label = document.createElement('span');
		label.className = 'section-label';
		label.style.textAlign = 'left';
		label.textContent = 'Persoonlijke begeleiding';
		const title = document.createElement('h2');
		title.textContent = service.title;
		const description = document.createElement('p');
		description.textContent = service.description;
		const info = document.createElement('div');
		info.className = 'detail-info';
		const infoItem = document.createElement('div');
		infoItem.className = 'info-item';
		const infoTitle = document.createElement('strong');
		infoTitle.textContent = 'Aanpak';
		const infoText = document.createElement('span');
		infoText.textContent = 'Volledig afgestemd op jouw niveau';
		infoItem.appendChild(infoTitle);
		infoItem.appendChild(infoText);
		info.appendChild(infoItem);
		const link = document.createElement('a');
		link.href = '/contact';
		link.className = 'btn btn-primary';
		link.textContent = 'Aanmelden';
		details.appendChild(label);
		details.appendChild(title);
		details.appendChild(description);
		details.appendChild(info);
		details.appendChild(link);
		if (index % 2) {
			grid.appendChild(details);
			grid.appendChild(iconColumn);
		} else {
			grid.appendChild(iconColumn);
			grid.appendChild(details);
		}
		container.appendChild(grid);
		section.appendChild(container);
		nodes.push(section);
		if (index < services.length - 1) {
			const divider = document.createElement('hr');
			divider.className = 'section-divider';
			nodes.push(divider);
		}
	}
	target.replaceChildren(...nodes);
}

function renderPricingCards(services: SiteContent['services']): void {
	const target = document.querySelector<HTMLElement>('#cms-pricing-cards');
	if (!target) return;
	target.replaceChildren(...services.map((service) => {
		const card = document.createElement('article');
		card.className = 'pricing-card card';
		const top = document.createElement('div');
		top.className = 'pricing-top';
		const title = document.createElement('h3');
		title.textContent = service.title;
		const price = document.createElement('div');
		price.className = 'price';
		price.textContent = service.price;
		top.appendChild(title);
		top.appendChild(price);
		const features = document.createElement('ul');
		features.className = 'pricing-features';
		for (const featureText of ['Persoonlijke begeleiding', 'Op jouw tempo', 'Flexibele planning']) {
			const feature = document.createElement('li');
			feature.textContent = `✓ ${featureText}`;
			features.appendChild(feature);
		}
		const link = document.createElement('a');
		link.href = '/contact';
		link.className = 'btn btn-primary';
		link.textContent = 'Contacteer mij';
		card.appendChild(top);
		card.appendChild(features);
		card.appendChild(link);
		return card;
	}));
}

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

	const serviceSelect = document.querySelector<HTMLElement>('#dienst');
	if (serviceSelect) {
		const choose = document.createElement('option');
		choose.value = '';
		choose.textContent = '— Maak een keuze —';
		const other = document.createElement('option');
		other.value = 'andere';
		other.textContent = 'Andere / nog niet zeker';
		serviceSelect.replaceChildren(choose, ...content.services.map((service) => {
			const option = document.createElement('option');
			option.value = service.title;
			option.textContent = service.title;
			return option;
		}), other);
	}

	document.querySelectorAll<HTMLElement>('[data-cms-service]').forEach((element) => {
		const [id, field] = (element.dataset.cmsService ?? '').split(':');
		const service = content.services.find((item) => item.id === id);
		if (service && (field === 'title' || field === 'description' || field === 'price')) {
			element.textContent = service[field];
		}
	});
	renderServiceCards(content.services);
	renderServiceDetails(content.services);
	renderPricingCards(content.services);
	document.querySelectorAll<HTMLElement>('[data-cms-service-count]').forEach((element) => {
		element.textContent = String(content.services.length);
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
