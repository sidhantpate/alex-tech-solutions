// Mobile menu toggle
const menuToggle = document.getElementById('menuToggle');
const nav = document.getElementById('nav');
const header = document.querySelector('.header');
const themeToggle = document.getElementById('themeToggle');

if (themeToggle) {
  const themeStorageKey = 'alex-tech-solutions-theme';
  const syncThemeToggle = () => {
    const isDark = document.documentElement.dataset.theme === 'dark';
    const actionLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    themeToggle.setAttribute('aria-pressed', String(isDark));
    themeToggle.setAttribute('aria-label', actionLabel);
    themeToggle.title = actionLabel;
  };

  syncThemeToggle();
  themeToggle.addEventListener('click', () => {
    const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = nextTheme;
    syncThemeToggle();

    try {
      localStorage.setItem(themeStorageKey, nextTheme);
    } catch (error) {
      console.warn('Unable to save the theme preference:', error);
    }
  });
}

const videoAdOverlay = document.getElementById('videoAdOverlay');
const videoAdClose = document.getElementById('videoAdClose');
const videoAd = document.getElementById('videoAd');

const closeVideoAd = () => {
  if (!videoAdOverlay) return;
  videoAdOverlay.hidden = true;
  document.body.classList.remove('video-ad-open');
  if (videoAd) {
    videoAd.pause();
    videoAd.currentTime = 0;
  }
};

if (videoAdOverlay) {
  document.body.classList.add('video-ad-open');
  videoAdClose?.focus();
  videoAdClose?.addEventListener('click', closeVideoAd);

  videoAdOverlay.addEventListener('click', (event) => {
    if (event.target === videoAdOverlay) closeVideoAd();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !videoAdOverlay.hidden) closeVideoAd();
  });

  videoAd?.play().catch(() => {
    // Keep the native controls available if autoplay is blocked by the browser.
  });
}

let deferredInstallPrompt;
const installButtons = document.querySelectorAll('.pwa-install-button');
const appDownloadOverlay = document.getElementById('appDownloadOverlay');
const appDownloadClose = document.getElementById('appDownloadClose');
const installAppChoice = document.getElementById('installAppChoice');

const hideAppDownloadOptions = () => {
  if (!appDownloadOverlay) return;
  appDownloadOverlay.classList.remove('app-download-visible');
  appDownloadOverlay.classList.add('app-download-hidden');
};

const showAppDownloadOptions = () => {
  if (!appDownloadOverlay) return;
  appDownloadOverlay.classList.remove('app-download-hidden');
  appDownloadOverlay.classList.add('app-download-visible');
};

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButtons.forEach((button) => {
    button.hidden = false;
  });
  if (installAppChoice) installAppChoice.hidden = false;
});

installButtons.forEach((button) => {
  button.addEventListener('click', showAppDownloadOptions);
});

if (installAppChoice) {
  installAppChoice.hidden = true;
  installAppChoice.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;

    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    hideAppDownloadOptions();
    installButtons.forEach((installButton) => {
      installButton.hidden = true;
    });
  });
}

if (appDownloadClose) {
  appDownloadClose.addEventListener('click', hideAppDownloadOptions);
}

if (appDownloadOverlay) {
  appDownloadOverlay.addEventListener('click', (event) => {
    if (event.target === appDownloadOverlay) hideAppDownloadOptions();
  });
}

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  hideAppDownloadOptions();
  if (installAppChoice) installAppChoice.hidden = true;
  installButtons.forEach((button) => {
    button.hidden = true;
  });
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch((error) => {
      console.warn('Service worker registration failed:', error);
    });
  });
}

const progressBar = document.createElement('div');
progressBar.className = 'scroll-progress';
document.body.appendChild(progressBar);

const cursorGlow = document.createElement('div');
cursorGlow.className = 'cursor-glow';
document.body.appendChild(cursorGlow);

const updateScrollProgress = () => {
  const scrollTop = window.scrollY;
  const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
  progressBar.style.width = `${Math.min(progress, 100)}%`;
};

window.addEventListener('scroll', updateScrollProgress, { passive: true });
window.addEventListener('resize', updateScrollProgress);
window.addEventListener('load', updateScrollProgress);

let pointerX = 0;
let pointerY = 0;
let pointerVisible = false;
let rafScheduled = false;

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
  pointerVisible = true;
  if (!rafScheduled) {
    rafScheduled = true;
    requestAnimationFrame(() => {
      cursorGlow.style.opacity = '1';
      cursorGlow.style.transform = `translate3d(${pointerX}px, ${pointerY}px, 0)`;
      rafScheduled = false;
    });
  }
});

window.addEventListener('pointerleave', () => {
  pointerVisible = false;
  cursorGlow.style.opacity = '0';
});

document.addEventListener('mouseleave', () => {
  pointerVisible = false;
  cursorGlow.style.opacity = '0';
});

document.addEventListener('mouseenter', () => {
  if (pointerVisible) {
    cursorGlow.style.opacity = '1';
  }
});

document.querySelectorAll('.service-card, .feature, .about-card, .contact-form, .hero-visual').forEach((card) => {
  card.addEventListener('mousemove', (event) => {
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const maxTilt = card.classList.contains('hero-visual') ? 12 : 8;
    const hoverTranslate = card.classList.contains('hero-visual') ? -10 : -8;
    const rotateY = ((x / rect.width) - 0.5) * maxTilt;
    const rotateX = ((0.5 - (y / rect.height))) * maxTilt;

    card.style.transform = `perspective(1200px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(${hoverTranslate}px) translateZ(10px)`;
    card.style.boxShadow = '0 26px 60px rgba(0, 0, 0, 0.18)';
  });

  card.addEventListener('mouseleave', () => {
    card.style.transform = '';
    card.style.boxShadow = '';
  });
});

if (menuToggle && nav) {
  menuToggle.addEventListener('click', () => {
    nav.classList.toggle('active');
    menuToggle.classList.toggle('active');
    const isExpanded = nav.classList.contains('active');
    menuToggle.setAttribute('aria-expanded', String(isExpanded));
  });

  nav.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      link.classList.add('clicked');
      window.setTimeout(() => link.classList.remove('clicked'), 300);

      if (window.innerWidth <= 900) {
        nav.classList.remove('active');
        menuToggle.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 900) {
      nav.classList.remove('active');
      menuToggle.classList.remove('active');
      menuToggle.setAttribute('aria-expanded', 'false');
    }
  });
}

// Header scroll state and active nav section
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-link');

const updateActiveSection = () => {
  const scrollY = window.scrollY + 120;

  sections.forEach(section => {
    const sectionTop = section.offsetTop;
    const sectionHeight = section.offsetHeight;
    const sectionId = section.getAttribute('id');

    if (scrollY >= sectionTop && scrollY < sectionTop + sectionHeight) {
      navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${sectionId}`);
      });
    }
  });
};

window.addEventListener('scroll', () => {
  if (header) {
    header.classList.toggle('scrolled', window.scrollY > 20);
  }
  updateActiveSection();
});

updateActiveSection();

const revealElements = document.querySelectorAll('.reveal');
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });

revealElements.forEach(element => revealObserver.observe(element));

// Contact form handling element reference
const contactForm = document.getElementById('contactForm');

// Smooth scroll offset for fixed header (with #track-repair input focus)
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function (e) {
    const targetId = this.getAttribute('href');
    if (targetId === '#') return;

    const target = document.querySelector(targetId);
    if (target) {
      e.preventDefault();
      const headerHeight = document.querySelector('.header')?.offsetHeight || 70;
      const top = target.getBoundingClientRect().top + window.pageYOffset - headerHeight;

      window.scrollTo({
        top: top,
        behavior: 'smooth'
      });

      if (targetId === '#track-repair') {
        document.getElementById('trackTicketId')?.focus({ preventScroll: true });
      }
    }
  });
});

const messageToast = document.getElementById('messageToast');
let toastTimer = null;
let toastInterval = null;

const showToast = (text, duration = 2800) => {
  if (!messageToast) return;
  clearTimeout(toastTimer);
  clearInterval(toastInterval);

  messageToast.textContent = '';
  messageToast.classList.remove('toast-hidden');
  messageToast.classList.add('toast-visible');

  const typeSpan = document.createElement('span');
  typeSpan.className = 'typewriter';
  messageToast.appendChild(typeSpan);

  let i = 0;
  const letters = text.split('');
  toastInterval = setInterval(() => {
    if (i >= letters.length) {
      clearInterval(toastInterval);
      return;
    }
    typeSpan.textContent += letters[i];
    i += 1;
  }, 30);

  toastTimer = window.setTimeout(() => {
    messageToast.classList.remove('toast-visible');
    messageToast.classList.add('toast-hidden');
  }, duration);
};

const orderConfirmOverlay = document.getElementById('orderConfirmOverlay');
const orderConfirmClose = document.getElementById('orderConfirmClose');
const createdTicketNotice = document.getElementById('createdTicketNotice');
let orderConfirmTimer = null;

const hideOrderConfirm = () => {
  if (!orderConfirmOverlay) return;
  clearTimeout(orderConfirmTimer);
  orderConfirmOverlay.classList.remove('order-visible');
  orderConfirmOverlay.classList.add('order-hidden');
  const card = orderConfirmOverlay.querySelector('.order-card');
  if (card) {
    card.classList.remove('order-active');
  }
};

const showOrderConfirm = () => {
  if (!orderConfirmOverlay) return;
  clearTimeout(orderConfirmTimer);
  orderConfirmOverlay.classList.remove('order-hidden');
  orderConfirmOverlay.classList.add('order-visible');

  const card = orderConfirmOverlay.querySelector('.order-card');
  if (card) {
    card.classList.remove('order-active');
    void card.offsetWidth;
    setTimeout(() => card.classList.add('order-active'), 100);
  }

  orderConfirmTimer = window.setTimeout(hideOrderConfirm, 3800);
};

if (orderConfirmClose) {
  orderConfirmClose.addEventListener('click', hideOrderConfirm);
}

if (orderConfirmOverlay) {
  orderConfirmOverlay.addEventListener('click', (event) => {
    if (event.target === orderConfirmOverlay) {
      hideOrderConfirm();
    }
  });
}

window.addEventListener('repair-ticket-created', (event) => {
  const ticketId = event.detail?.ticketId;
  if (!createdTicketNotice || typeof ticketId !== 'string' || !ticketId) return;
  createdTicketNotice.replaceChildren(
    document.createTextNode(`Your Ticket ID is ${ticketId}. Save it to track your repair. `)
  );
  const link = document.createElement('a');
  link.href = '#track-repair';
  link.textContent = 'Track repair status';
  link.addEventListener('click', () => {
    hideOrderConfirm();
  });
  createdTicketNotice.appendChild(link);
  createdTicketNotice.hidden = false;
  if (orderConfirmOverlay?.classList.contains('order-hidden')) {
    showToast(`Repair Ticket ID: ${ticketId}`);
  }
});

const onBookingClick = (event) => {
  if (event.currentTarget.getAttribute('href') === '#contact') {
    showToast('Book repair selected. Fill the form and send your message.');
  }
};

document.querySelectorAll('a[href="#contact"]').forEach(link => {
  link.addEventListener('click', onBookingClick);
});

if (contactForm) {
  const submitButton = contactForm.querySelector('button[type="submit"]');
  const originalButtonText = submitButton ? submitButton.textContent : 'Send Message';
  const formSteps = Array.from(contactForm.querySelectorAll('[data-form-step]'));
  const stepIndicators = Array.from(contactForm.querySelectorAll('[data-step-indicator]'));
  const formStepStatus = document.getElementById('formStepStatus');
  const formReview = document.getElementById('formReview');
  const backButton = contactForm.querySelector('[data-form-back]');
  const nextButton = contactForm.querySelector('[data-form-next]');
  const lastStep = formSteps.length - 1;
  let currentFormStep = 0;

  const setSubmitState = (isSending) => {
    if (!submitButton) return;
    submitButton.disabled = isSending;
    submitButton.textContent = isSending ? 'Sending...' : originalButtonText;
    submitButton.setAttribute('aria-busy', String(isSending));
    contactForm.querySelectorAll('[data-form-back], [data-form-next]').forEach((button) => {
      button.disabled = isSending;
    });
  };

  const updateFormReview = () => {
    if (!formReview) return;

    const service = document.getElementById('service');
    const reviewFields = [
      ['Full name', document.getElementById('name').value.trim()],
      ['Email', document.getElementById('email').value.trim()],
      ['Mobile', document.getElementById('phone').value.trim() || 'Not provided'],
      ['Laptop model', document.getElementById('model').value.trim() || 'Not provided'],
      ['Service needs', service.value ? service.options[service.selectedIndex].textContent : 'Not specified'],
      ['Review notes', document.getElementById('message').value.trim()]
    ];

    formReview.replaceChildren();
    reviewFields.forEach(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'form-review-row';

      const term = document.createElement('dt');
      term.textContent = label;
      const description = document.createElement('dd');
      description.textContent = value;

      row.append(term, description);
      formReview.appendChild(row);
    });
  };

  const setFormStep = (step, focusHeading = false) => {
    currentFormStep = step;
    formSteps.forEach((formStep, index) => {
      formStep.hidden = index !== currentFormStep;
    });

    stepIndicators.forEach((indicator, index) => {
      indicator.classList.toggle('is-active', index === currentFormStep);
      indicator.classList.toggle('is-complete', index < currentFormStep);
      if (index === currentFormStep) {
        indicator.setAttribute('aria-current', 'step');
      } else {
        indicator.removeAttribute('aria-current');
      }
    });

    const currentIndicator = stepIndicators[currentFormStep];
    const stepLabel = currentIndicator?.querySelector('[data-step-label]')?.textContent;
    if (formStepStatus && stepLabel) {
      formStepStatus.textContent = `Step ${currentFormStep + 1} of ${formSteps.length}: ${stepLabel}`;
    }

    if (backButton) backButton.hidden = currentFormStep === 0;
    if (nextButton) nextButton.hidden = currentFormStep === lastStep;
    if (submitButton) submitButton.hidden = currentFormStep !== lastStep;
    if (currentFormStep === lastStep) updateFormReview();

    if (focusHeading) {
      formSteps[currentFormStep]?.querySelector('[data-step-heading]')?.focus();
    }
  };

  const validateCurrentFormStep = () => {
    const fields = formSteps[currentFormStep].querySelectorAll('input, select, textarea');
    for (const field of fields) {
      if (!field.checkValidity()) {
        field.reportValidity();
        return false;
      }
    }
    return true;
  };

  nextButton?.addEventListener('click', () => {
    if (validateCurrentFormStep()) setFormStep(currentFormStep + 1, true);
  });

  backButton?.addEventListener('click', () => {
    setFormStep(currentFormStep - 1, true);
  });

  setFormStep(0);

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (currentFormStep < lastStep) {
      if (validateCurrentFormStep()) setFormStep(currentFormStep + 1, true);
      return;
    }

    for (const field of contactForm.querySelectorAll('input, select, textarea')) {
      if (!field.checkValidity()) {
        const invalidStep = Number(field.closest('[data-form-step]')?.dataset.formStep ?? 0);
        setFormStep(invalidStep, true);
        field.reportValidity();
        return;
      }
    }

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const mobile = document.getElementById('phone').value.trim();
    const serviceSelect = document.getElementById('service');
    const serviceNeeds = serviceSelect.value
      ? serviceSelect.options[serviceSelect.selectedIndex].textContent.trim()
      : '';
    const message = document.getElementById('message').value.trim();

    if (!name || !email || !mobile || !serviceNeeds || !message) {
      showToast('Please fill in all required fields.');
      return;
    }

    setSubmitState(true);
    showToast('Sending your message...');

    let ticketId = '';
    try {
      if (typeof window.saveRepairBooking !== 'function') {
        throw new Error('Repair ticket creation is unavailable. Please try again later.');
      }
      ticketId = await window.saveRepairBooking(contactForm);

      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          name,
          email,
          mobile,
          serviceNeeds,
          message,
          source: 'alextechsolution.com.np'
        })
      });

      if (res.ok) {
        showToast(`Thank you, ${name}! Your message has been received.`);
        showOrderConfirm();
        contactForm.reset();
        setFormStep(0);
      } else {
        const data = await res.json().catch(() => null);
        const errorMsg = typeof data?.error === 'string' && data.error.trim()
          ? data.error
          : `Submission failed (HTTP ${res.status}). Please try again.`;
        if (ticketId) showOrderConfirm();
        showToast(errorMsg, 4500);
      }
    } catch (err) {
      console.error(err);
      if (ticketId) {
        showOrderConfirm();
        showToast(`Your repair ticket is ${ticketId}, but your message could not be sent. Please contact us if you need help.`, 4500);
      } else {
        showToast(err instanceof Error ? err.message : 'Repair ticket creation failed. Please try again.', 4500);
      }
    } finally {
      setSubmitState(false);
    }
  });
}

const trackRepairForm = document.getElementById('trackRepairForm');
if (trackRepairForm) {
  const trackSubmit = document.getElementById('trackSubmit');
  const trackFeedback = document.getElementById('trackFeedback');
  const trackResult = document.getElementById('trackResult');
  const trackMobile = document.getElementById('trackMobile');
  const trackTicketId = document.getElementById('trackTicketId');
  const formatNPR = (value) => {
    const amount = Number(value);
    return `NPR ${Number.isFinite(amount) ? amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}`;
  };

  trackRepairForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    trackResult.hidden = true;
    trackFeedback.hidden = true;
    trackFeedback.textContent = '';
    if (!trackRepairForm.reportValidity()) return;

    const mobile = trackMobile.value.replace(/\D/g, '');
    if (mobile.length < 10) {
      trackFeedback.textContent = 'Enter a valid Mobile Number and Ticket ID.';
      trackFeedback.hidden = false;
      return;
    }

    trackSubmit.disabled = true;
    trackSubmit.textContent = 'Checking...';
    trackSubmit.setAttribute('aria-busy', 'true');

    try {
      const params = new URLSearchParams({
        mobile,
        ticketId: trackTicketId.value.trim()
      });
      const response = await fetch(`/api/track?${params}`, {
        headers: { Accept: 'application/json' }
      });
      const data = await response.json().catch(() => null);
      if (response.status === 404) {
        trackFeedback.textContent = 'No repair matched that Mobile Number and Ticket ID. Check both and try again.';
        trackFeedback.hidden = false;
        return;
      }
      if (!response.ok || !data?.repair) {
        throw new Error('Repair status could not be loaded.');
      }

      const repair = data.repair;
      const values = {
        ticketId: repair.ticketId,
        maskedName: repair.maskedName,
        laptopModel: repair.laptopModel,
        issue: repair.issue,
        condition: repair.condition,
        status: repair.status,
        repairCost: formatNPR(repair.repairCost),
        paymentStatus: repair.paymentStatus,
        lastUpdated: repair.updatedAt || 'Not available'
      };
      trackResult.querySelectorAll('[data-track-field]').forEach((field) => {
        const key = field.dataset.trackField;
        field.textContent = values[key] ?? 'Not available';
        if (key === 'status') field.dataset.status = values.status;
      });
      trackResult.hidden = false;
    } catch (error) {
      console.error('Repair tracking request failed.', error);
      trackFeedback.textContent = 'Unable to load repair status right now. Please try again later.';
      trackFeedback.hidden = false;
    } finally {
      trackSubmit.disabled = false;
      trackSubmit.textContent = 'Track Status';
      trackSubmit.removeAttribute('aria-busy');
    }
  });
}
