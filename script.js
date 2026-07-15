const toggleButton = document.querySelector(".nav-toggle");
const body = document.body;

if (toggleButton) {
  toggleButton.addEventListener("click", () => {
    const isOpen = body.classList.toggle("nav-open");
    toggleButton.setAttribute("aria-expanded", String(isOpen));
  });
}
