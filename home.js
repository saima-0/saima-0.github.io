// Home page behaviour. Case study pages keep using main.js.
const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const ease = (t) => t * t * (3 - 2 * t);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Theme ---------------------------------------------------------------------
const themeToggle = $("#theme-toggle");

function updateThemeButton() {
  const isLight = root.dataset.theme === "light";
  themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
  themeToggle.querySelector(".theme-text").textContent = isLight ? "Dark" : "Light";
}

themeToggle.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
  try {
    localStorage.setItem("saima-portfolio-theme", root.dataset.theme);
  } catch (error) {
    // Storage can be blocked. The theme still changes for this visit.
  }
});

new MutationObserver(updateThemeButton).observe(root, { attributeFilter: ["data-theme"] });
updateThemeButton();

// Flip card -----------------------------------------------------------------
const flip = $("#creative-card");

$$("[data-flip]").forEach((button) => {
  button.addEventListener("click", () => {
    const flipped = flip.classList.toggle("flipped");
    flip.querySelector(".front").inert = flipped;
    flip.querySelector(".back").inert = !flipped;
    flip.querySelector(flipped ? ".back button" : ".front button").focus({ preventScroll: true });
  });
});

// Scroll motion -------------------------------------------------------------
// "glide" on <html> pins the opening, "rail-on" pins the project gallery while
// the page scrolls. Without them (reduced motion, or a screen too short for the
// text) the page is still, and the gallery is a normal sideways scroller.
const opening = $(".opening");
const bigWords = $$(".big-name span");
const logoWords = $$(".logo span");
const pieces = $$(".pieces img");
const copy = $(".opening-copy");
const ribbon = $(".ribbon-track");
const rail = $(".rail");
const pin = $(".pin");
const track = $(".track");
const panels = $$(".panel");
const arts = panels.map((panel) => panel.querySelector(".art"));
const progressBar = $(".scroll-progress");
const last = panels.length - 1;

let glide = false;
let railOn = false;
let layout = {};
let galleryNow = 0; // the position being drawn, eases towards the scroll position
let current = 0;
let frame = 0;

const stops = panels.map((panel, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = panel.dataset.name;
  button.setAttribute("aria-label", `Show ${panel.dataset.name}`);
  button.addEventListener("click", () => goTo(index));
  $(".stops").append(button);
  return button;
});

// The font comes from the visitor's device, so its width varies. Size the big
// name to fill the line in whichever font is used.
function fitName() {
  const name = $(".big-name");
  root.style.setProperty("--name-size", "100px");
  const widths = bigWords.map((word) => word.offsetWidth);
  const stacked = bigWords[1].offsetTop > bigWords[0].offsetTop + 20;
  const line = stacked ? Math.max(...widths) : bigWords[1].offsetLeft + widths[1] - bigWords[0].offsetLeft;
  const room = name.clientWidth * 0.99;
  const tallest = window.innerHeight * (stacked ? 0.17 : 0.27);
  root.style.setProperty("--name-size", `${Math.min((room / line) * 100, tallest)}px`);
}

function measure() {
  const pageY = window.scrollY;
  [...bigWords, ...pieces, copy, track, ...arts].forEach((item) => (item.style.transform = ""));
  copy.style.opacity = "";
  rail.style.height = "";

  fitName();
  glide = railOn = !reducedMotion.matches;
  root.classList.toggle("glide", glide);
  root.classList.toggle("rail-on", railOn);

  if (glide) {
    const room = $(".stage").getBoundingClientRect().bottom;
    glide = $(".big-name").getBoundingClientRect().bottom <= room;
    railOn = panels.every((panel) => {
      const box = panel.getBoundingClientRect();
      const text = panel.querySelector(".panel-copy").getBoundingClientRect();
      return text.top >= box.top + 8 && text.bottom <= box.bottom - 8;
    });
    root.classList.toggle("glide", glide);
    root.classList.toggle("rail-on", railOn);
  }

  const viewport = root.clientWidth;
  layout = {
    viewport,
    height: window.innerHeight,
    step: window.innerHeight * 0.95,
    offsets: panels.map((panel) => Math.min(panel.offsetLeft, track.scrollWidth - viewport)),
    ribbonLoop: ribbon.children[6].offsetLeft - ribbon.children[0].offsetLeft,
  };

  if (railOn) rail.style.height = `${pin.offsetHeight + layout.step * last}px`;

  if (glide) {
    const stageBox = $(".stage").getBoundingClientRect();
    layout.words = bigWords.map((word, index) => {
      const from = word.getBoundingClientRect();
      const to = logoWords[index].getBoundingClientRect();
      const headerTop = $(".site-header").getBoundingClientRect().top;
      return {
        x: to.left - from.left,
        y: to.top - headerTop - (from.top - stageBox.top),
        scale: to.width / from.width,
      };
    });
    layout.openingLength = opening.offsetHeight - layout.height;
    layout.copyDrop = $(".big-name").offsetHeight * 0.45;
  }

  layout.railTop = rail.getBoundingClientRect().top + pageY - $(".site-header").offsetHeight;
  galleryNow = galleryTarget();
  draw();
}

const galleryTarget = () => clamp((window.scrollY - layout.railTop) / layout.step, 0, last);

// Each project holds still for a moment before the next one slides in.
function galleryX(position) {
  const index = Math.min(Math.floor(position), last - 1);
  const slide = ease(clamp((position - index - 0.18) / 0.64));
  return {
    x: layout.offsets[index] + (layout.offsets[index + 1] - layout.offsets[index]) * slide,
    at: index + slide,
  };
}

function setCurrent(at) {
  current = Math.round(at);
  stops.forEach((stop, index) => {
    stop.style.setProperty("--fill", clamp(at - index + 1).toFixed(3));
    stop.toggleAttribute("aria-current", index === current);
  });
  $("#previous").disabled = current === 0;
  $("#next").disabled = current === last;
}

function draw() {
  frame = 0;
  const y = window.scrollY;
  progressBar.style.transform = `scaleX(${clamp(y / Math.max(1, root.scrollHeight - layout.height))})`;

  if (!reducedMotion.matches) {
    ribbon.style.transform = `translate3d(${-((y * 0.55) % layout.ribbonLoop)}px, 0, 0)`;
  }

  if (glide) drawOpening(y);
  else root.classList.toggle("at-opening", y < 8);

  if (railOn) drawGallery();
}

// The name travels into the header while the work drifts sideways.
function drawOpening(y) {
  const raw = clamp(y / layout.openingLength);
  const p = ease(raw);
  root.classList.toggle("at-opening", raw < 1);
  if (raw === 1 && layout.openingDone) return;
  layout.openingDone = raw === 1;

  bigWords.forEach((word, index) => {
    const to = layout.words[index];
    word.style.transform = `translate(${to.x * p}px, ${to.y * p}px) scale(${1 + (to.scale - 1) * p})`;
  });
  pieces.forEach((piece) => {
    piece.style.transform = `translate3d(${piece.dataset.drift * p * layout.viewport}px, ${layout.copyDrop * p}px, 0)`;
  });
  copy.style.transform = `translate3d(0, ${layout.copyDrop * p}px, 0)`;
  // The text dims while the name passes over it, so the two never compete.
  copy.style.opacity = 1 - 0.9 * Math.sin(Math.PI * p);
}

// Scrolling down moves the projects sideways.
function drawGallery() {
  const target = galleryTarget();
  galleryNow += (target - galleryNow) * 0.2;
  if (Math.abs(target - galleryNow) < 0.0008) galleryNow = target;
  const { x, at } = galleryX(galleryNow);
  track.style.transform = `translate3d(${-x}px, 0, 0)`;
  arts.forEach((art, index) => {
    art.style.transform = `translate3d(${clamp(index - at, -1, 1) * layout.viewport * 0.14}px, 0, 0)`;
  });
  setCurrent(at);
  if (galleryNow !== target) requestDraw();
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function goTo(index) {
  const next = clamp(index, 0, last);
  if (railOn) window.scrollTo({ top: layout.railTop + next * layout.step + 1 });
  else track.scrollTo({ left: layout.offsets[next], behavior: reducedMotion.matches ? "auto" : "smooth" });
}

window.addEventListener("scroll", requestDraw, { passive: true });

track.addEventListener("scroll", () => {
  if (railOn) return;
  let index = 0;
  while (index < last && track.scrollLeft >= layout.offsets[index + 1]) index += 1;
  const span = layout.offsets[index + 1] - layout.offsets[index] || 1;
  setCurrent(index + (index < last ? (track.scrollLeft - layout.offsets[index]) / span : 0));
}, { passive: true });

$("#previous").addEventListener("click", () => goTo(current - 1));
$("#next").addEventListener("click", () => goTo(current + 1));

// Left and right arrow keys move between projects while the gallery is on screen.
document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const box = pin.getBoundingClientRect();
  if (box.top > layout.height * 0.4 || box.bottom < layout.height * 0.6) return;
  event.preventDefault();
  goTo(current + (event.key === "ArrowRight" ? 1 : -1));
});

// Tabbing to a link in a project brings that project on screen.
track.addEventListener("focusin", (event) => {
  if (!railOn || !event.target.matches(":focus-visible")) return;
  const index = panels.indexOf(event.target.closest(".panel"));
  requestAnimationFrame(() => goTo(index));
});

// A sideways swipe also works while the gallery is pinned.
let swipe = null;
pin.addEventListener("touchstart", (event) => {
  swipe = { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });
pin.addEventListener("touchend", (event) => {
  if (!railOn || !swipe) return;
  const dx = event.changedTouches[0].clientX - swipe.x;
  const dy = event.changedTouches[0].clientY - swipe.y;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) goTo(current + (dx < 0 ? 1 : -1));
  swipe = null;
}, { passive: true });

// Phones change height when the address bar hides, so ignore small changes.
window.addEventListener("resize", () => {
  if (root.clientWidth === layout.viewport && Math.abs(window.innerHeight - layout.height) < 120) return;
  measure();
});
reducedMotion.addEventListener("change", measure);
window.addEventListener("load", measure);
document.fonts?.ready.then(measure);
setCurrent(0);
measure();

// Current section in the menu ----------------------------------------------
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      $(`.nav-links a[href="#${entry.target.id}"]`)?.classList.toggle("active", entry.isIntersecting);
    });
  },
  { rootMargin: "-45% 0px -54% 0px" }
);
$$("main section[id]").forEach((section) => sectionObserver.observe(section));
