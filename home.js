// Home page behaviour. Case study pages keep using main.js.
const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const ease = (t) => t * t * (3 - 2 * t);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Puts each word of an element in its own span, so words can light up in turn.
function splitWords(element) {
  const words = element.textContent.trim().split(/\s+/);
  element.replaceChildren();
  return words.map((word) => {
    const span = document.createElement("span");
    span.textContent = word;
    element.append(span, " ");
    return span;
  });
}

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
const pieces = $$(".pieces > *");
const copy = $(".opening-copy");
const ribbon = $(".ribbon-track");
const rail = $(".rail");
const pin = $(".pin");
const track = $(".track");
const panels = $$(".panel");
const arts = panels.map((panel) => panel.querySelector(".art"));
const journey = $(".journey");
const jobs = $$(".job");
const menu = $(".menu");
const indexLinks = $$(".index a");
const peeks = $$(".peek > *");
const endName = $(".end-name");
const litWords = splitWords($(".large"));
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
  // The name at the foot of the page always runs edge to edge on one line.
  root.style.setProperty("--end-size", "100px");
  root.style.setProperty("--end-size", `${(root.clientWidth * 0.95 / endName.scrollWidth) * 100}px`);
  root.style.setProperty("--name-size", `${Math.min((room / line) * 100, tallest)}px`);
}

function measure() {
  const pageY = window.scrollY;
  [...bigWords, ...pieces, copy, track, ...panels, ...arts].forEach((item) => (item.style.transform = ""));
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
    ribbonLoop: ribbon.children[12].offsetLeft - ribbon.children[0].offsetLeft,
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

  menu.classList.toggle("full", y < layout.height * 0.6);
  drawJourney();
  drawIndex();
  drawWords();

  if (!reducedMotion.matches) {
    ribbon.style.transform = `translate3d(${-((y * 0.55) % layout.ribbonLoop)}px, 0, 0)`;
  }

  if (glide) drawOpening(y);
  else root.classList.toggle("at-opening", y < 8);

  if (railOn) drawGallery();
}

// The line beside the jobs draws itself as they come into view.
function drawJourney() {
  const box = journey.getBoundingClientRect();
  if (reducedMotion.matches) {
    journey.style.setProperty("--drawn", 1);
    jobs.forEach((job) => job.classList.add("reached"));
    return;
  }
  const reach = layout.height * 0.68;
  journey.style.setProperty("--drawn", clamp((reach - box.top) / box.height).toFixed(4));
  jobs.forEach((job) => job.classList.toggle("reached", job.getBoundingClientRect().top + 24 < reach));
}

// The project list: an arrow marks the name nearest the middle of the screen.
let pointed = -1;
let shown = -1;
function showProject(index) {
  if (index === shown) return;
  shown = index;
  indexLinks.forEach((link, i) => link.classList.toggle("on", i === index));
  peeks.forEach((peek, i) => peek.classList.toggle("on", i === index));
}

function drawIndex() {
  if (pointed >= 0) return showProject(pointed);
  const first = indexLinks[0].getBoundingClientRect();
  const end = indexLinks[last].getBoundingClientRect();
  // Runs through the whole list while it crosses the screen.
  const t = clamp((layout.height * 0.78 - first.top) / (layout.height * 0.5 + (end.bottom - first.top) * 0.4));
  showProject(Math.min(last, Math.floor(t * (last + 1))));
}

indexLinks.forEach((link, index) => {
  const point = () => {
    pointed = index;
    showProject(index);
  };
  link.addEventListener("pointerenter", (event) => event.pointerType === "mouse" && point());
  link.addEventListener("focus", () => link.matches(":focus-visible") && point());
  const leave = () => {
    pointed = -1;
    requestDraw();
  };
  link.addEventListener("pointerleave", leave);
  link.addEventListener("blur", leave);
  link.addEventListener("click", (event) => {
    event.preventDefault();
    openProject(index);
  });
});

// Words in the About statement light up as they are read, and the closing name
// rises at the foot of the page.
function drawWords() {
  if (reducedMotion.matches) return;
  const box = litWords[0].parentElement.getBoundingClientRect();
  const read = clamp((layout.height * 0.88 - box.top) / (layout.height * 0.38)) * (litWords.length + 4);
  litWords.forEach((word, index) => (word.style.opacity = (0.22 + 0.78 * clamp((read - index) / 4)).toFixed(2)));
  const foot = endName.parentElement.getBoundingClientRect();
  const rise = clamp((layout.height - foot.top) / Math.min(foot.height, layout.height));
  endName.style.transform = `translateY(${(1 - rise) * 60}%)`;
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
  // Neighbouring projects sit slightly back, and come forward as they arrive.
  panels.forEach((panel, index) => {
    const away = Math.min(1, Math.abs(index - at));
    const side = Math.sign(index - at);
    panel.style.transform = `perspective(1500px) rotateY(${-side * away * 14}deg) scale(${1 - away * 0.08})`;
    panel.style.setProperty("--dim", (away * 0.55).toFixed(3));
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
      const link = $(`.nav-links a[href="#${entry.target.id}"]`);
      link?.classList.toggle("active", entry.isIntersecting);
      if (link && entry.isIntersecting) $(".menu-now span").textContent = link.textContent;
    });
  },
  { rootMargin: "-45% 0px -54% 0px" }
);
$$("main section[id]").forEach((section) => sectionObserver.observe(section));

// Headings and cards rise into place the first time they are seen ------------
if (!reducedMotion.matches) {
  const risers = $$(".section .label, .section h2, .job > *, .about-grid > *, .work-intro > *, .education .wrap > *, .contact .wrap > *");
  const riseObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        entry.target.classList.add("risen");
        riseObserver.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px" }
  );
  risers.forEach((item) => {
    item.classList.add("rise");
    riseObserver.observe(item);
  });
}

// Pictures lean gently towards the cursor -----------------------------------
if (!reducedMotion.matches && window.matchMedia("(pointer: fine)").matches) {
  [$(".stage"), ...panels].forEach((area) => {
    area.addEventListener("pointermove", (event) => {
      const box = area.getBoundingClientRect();
      area.style.setProperty("--mx", ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
      area.style.setProperty("--my", ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
    });
    area.addEventListener("pointerleave", () => {
      area.style.setProperty("--mx", 0);
      area.style.setProperty("--my", 0);
    });
  });
}

// Drag the pictures in the opening. A plain click opens that project --------
let topLayer = 5;
pieces.forEach((piece) => {
  let grab = null;
  let x = 0;
  let y = 0;
  let moved = false;

  piece.addEventListener("dragstart", (event) => event.preventDefault());
  piece.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    grab = { x: event.clientX - x, y: event.clientY - y, startX: event.clientX, startY: event.clientY };
    moved = false;
    piece.setPointerCapture(event.pointerId);
    piece.classList.add("grabbed");
    piece.style.zIndex = topLayer += 1;
  });
  piece.addEventListener("pointermove", (event) => {
    if (!grab) return;
    if (Math.hypot(event.clientX - grab.startX, event.clientY - grab.startY) > 6) moved = true;
    if (!moved) return;
    x = event.clientX - grab.x;
    y = event.clientY - grab.y;
    piece.style.setProperty("--dx", `${x}px`);
    piece.style.setProperty("--dy", `${y}px`);
  });
  const release = () => {
    grab = null;
    piece.classList.remove("grabbed");
  };
  piece.addEventListener("pointerup", release);
  piece.addEventListener("pointercancel", () => {
    moved = true;
    release();
  });
  piece.addEventListener("click", () => {
    if (!moved) openProject(Number(piece.dataset.project));
  });
});

function openProject(index) {
  if (railOn) goTo(index);
  else {
    pin.scrollIntoView();
    goTo(index);
  }
}

// Click a picture in a project to bring it to the front ---------------------
arts.forEach((art) => {
  const items = [...art.children];
  if (items.length < 2) return;
  items.forEach((item, index) => {
    item.dataset.slot = index + 1;
    item.tabIndex = 0;
    item.setAttribute("role", "button");
    const image = item.matches("img") ? item : item.querySelector("img");
    item.setAttribute("aria-label", `Bring to front: ${image.alt}`);
    const bringForward = () => {
      const front = items.find((other) => other.dataset.slot === "3");
      if (front === item) {
        // Clicking the front picture sends it back and shows the next one.
        items.forEach((other) => (other.dataset.slot = (Number(other.dataset.slot) % 3) + 1));
      } else {
        front.dataset.slot = item.dataset.slot;
        item.dataset.slot = "3";
      }
    };
    item.addEventListener("click", bringForward);
    item.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      bringForward();
    });
  });
});

// Drag the gallery sideways with a mouse. Touch already swipes --------------
{
  let hold = null;
  track.addEventListener("dragstart", (event) => event.preventDefault());
  track.addEventListener("pointerdown", (event) => {
    if (!railOn || event.pointerType !== "mouse" || event.button !== 0) return;
    if (event.target.closest("a, button, [role=button], p, h3")) return;
    hold = { x: event.clientX, scroll: window.scrollY, from: current };
    track.setPointerCapture(event.pointerId);
    track.classList.add("dragging");
  });
  track.addEventListener("pointermove", (event) => {
    if (!hold) return;
    const y = hold.scroll - ((event.clientX - hold.x) / panels[0].offsetWidth) * layout.step;
    window.scrollTo({ top: clamp(y, layout.railTop, layout.railTop + last * layout.step), behavior: "instant" });
  });
  const drop = (event) => {
    if (!hold) return;
    const dx = event.clientX - hold.x;
    const { from } = hold;
    hold = null;
    track.classList.remove("dragging");
    if (Math.abs(dx) > 60) goTo(from + (dx < 0 ? Math.max(1, Math.round(-dx / panels[0].offsetWidth)) : Math.min(-1, -Math.round(dx / panels[0].offsetWidth))));
    else goTo(from);
  };
  track.addEventListener("pointerup", drop);
  track.addEventListener("pointercancel", drop);
}

// The flip card tilts with the cursor, and flips when clicked anywhere ------
flip.addEventListener("click", (event) => {
  if (!event.target.closest("button")) flip.querySelector(flip.classList.contains("flipped") ? ".back button" : ".front button").click();
});
if (!reducedMotion.matches && window.matchMedia("(pointer: fine)").matches) {
  flip.addEventListener("pointermove", (event) => {
    const box = flip.getBoundingClientRect();
    flip.style.setProperty("--tilt-y", `${((event.clientX - box.left) / box.width - 0.5) * 16}deg`);
    flip.style.setProperty("--tilt-x", `${((event.clientY - box.top) / box.height - 0.5) * -12}deg`);
  });
  flip.addEventListener("pointerleave", () => {
    flip.style.setProperty("--tilt-x", "0deg");
    flip.style.setProperty("--tilt-y", "0deg");
  });
}

// "Let's connect." letters jump away from the cursor ------------------------
{
  const title = $(".contact h2");
  const words = title.textContent.trim().split(" ");
  title.setAttribute("aria-label", words.join(" "));
  title.replaceChildren();
  words.forEach((word, index) => {
    const group = document.createElement("span");
    group.className = "word";
    group.setAttribute("aria-hidden", "true");
    [...word].forEach((letter) => {
      const span = document.createElement("span");
      span.textContent = letter;
      group.append(span);
    });
    title.append(index ? " " : "", group);
  });
}

// Copy the email address ----------------------------------------------------
$("#copy-email").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText("sba195@sfu.ca");
    button.textContent = "Copied";
  } catch (error) {
    // Clipboard blocked: select the address so it can be copied by hand.
    window.getSelection().selectAllChildren($(".email span"));
    button.textContent = "Selected";
  }
  setTimeout(() => (button.textContent = "Copy"), 2000);
});

// A small label by the cursor says what each picture does -------------------
if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const tag = document.createElement("div");
  tag.className = "cursor-tag";
  tag.setAttribute("aria-hidden", "true");
  document.body.append(tag);

  document.addEventListener("pointermove", (event) => {
    const target = event.target;
    let text = "";
    if (!(target instanceof Element)) return;
    if (target.closest(".pieces > *")) text = "Drag me, or click to open";
    else if (target.closest("[data-slot]")) text = "Click to shuffle";
    else if (target.closest(".flip") && !target.closest("button")) text = "Flip";
    if (text) tag.textContent = text;
    tag.classList.toggle("on", Boolean(text));
    const x = Math.min(event.clientX + 16, root.clientWidth - tag.offsetWidth - 8);
    tag.style.transform = `translate(${x}px, ${event.clientY + 18}px)`;
  });
  window.addEventListener("scroll", () => tag.classList.remove("on"), { passive: true });
}

// The menu folds down to the current section. Click, hover or tab opens it ---
{
  const button = $(".menu-now");
  const setOpen = (open) => {
    menu.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
  };
  button.addEventListener("click", () => setOpen(!menu.classList.contains("open")));
  menu.addEventListener("pointerenter", (event) => event.pointerType === "mouse" && setOpen(true));
  menu.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && setOpen(false));
  $(".nav-links").addEventListener("focusin", () => setOpen(true));
  $(".nav-links").addEventListener("click", () => setOpen(false));
  document.addEventListener("focusin", (event) => !menu.contains(event.target) && setOpen(false));
  document.addEventListener("pointerdown", (event) => !menu.contains(event.target) && setOpen(false));
  document.addEventListener("keydown", (event) => event.key === "Escape" && setOpen(false));
}
