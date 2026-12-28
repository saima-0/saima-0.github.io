// Behaviour for case study pages in the home page style.
const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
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
  updateThemeButton();
  try {
    localStorage.setItem("saima-portfolio-theme", root.dataset.theme);
  } catch (error) {
    // Storage can be blocked. The theme still changes for this visit.
  }
});
updateThemeButton();

// Menu on small screens -----------------------------------------------------
const menu = $(".menu");
const menuButton = $(".menu-now");
const setMenu = (open) => {
  menu.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", String(open));
};
menuButton.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
$(".nav-links").addEventListener("click", () => setMenu(false));
document.addEventListener("pointerdown", (event) => !menu.contains(event.target) && setMenu(false));
document.addEventListener("focusin", (event) => !menu.contains(event.target) && setMenu(false));
document.addEventListener("keydown", (event) => event.key === "Escape" && setMenu(false));

// Reading progress ----------------------------------------------------------
const progress = $(".scroll-progress");
const drawProgress = () => {
  const length = Math.max(1, root.scrollHeight - window.innerHeight);
  progress.style.transform = `scaleX(${Math.min(1, window.scrollY / length)})`;
};
window.addEventListener("scroll", drawProgress, { passive: true });
drawProgress();

// Choose an idea to light up that part of the poster ------------------------
const ideas = $$(".ideas button");
const lights = $$(".spot path");
ideas.forEach((idea, index) => {
  const show = () => {
    ideas.forEach((other, i) => other.setAttribute("aria-pressed", String(i === index)));
    lights.forEach((light, i) => light.classList.toggle("on", i === index));
  };
  idea.addEventListener("click", show);
  idea.addEventListener("pointerenter", (event) => event.pointerType === "mouse" && show());
});

// Larger pictures -----------------------------------------------------------
const zoom = $(".zoom");
$$("[data-zoom]").forEach((button) => {
  const image = button.querySelector("img");
  button.setAttribute("aria-label", `Enlarge: ${image.alt}`);
  button.addEventListener("click", () => {
    const large = zoom.querySelector("img");
    large.src = image.src;
    large.alt = image.alt;
    zoom.showModal();
  });
});
zoom.addEventListener("click", (event) => event.target.tagName !== "IMG" && zoom.close());

// Headings and pictures rise into place the first time they are seen --------
if (!reducedMotion.matches) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        entry.target.classList.add("risen");
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px" }
  );
  $$(".section .label, .section h2, .columns > *, .intro, .study > *, .pair > *, .posters > *, .education .wrap > *, .contact .wrap > *").forEach((item) => {
    item.classList.add("rise");
    observer.observe(item);
  });
}
