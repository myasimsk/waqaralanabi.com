// The style preview uses the storefront theme and links to the working shop.
function rackTheme() {
  try { return localStorage.getItem("wa-theme") === "dark" ? "dark" : "light"; }
  catch { return "light"; }
}
document.documentElement.dataset.theme = rackTheme();
document.addEventListener("DOMContentLoaded", () => {
  const byId = id => document.getElementById(id);
  const theme = byId("themeToggle");
  const menu = byId("mobileMenu");
  const menuToggle = byId("menuToggle");
  const search = byId("searchBar");
  const setTheme = mode => {
    document.documentElement.dataset.theme = mode;
    const label = mode === "dark" ? "Switch to light mode" : "Switch to dark mode";
    theme.setAttribute("aria-label", label);
    theme.title = label;
  };
  setTheme(rackTheme());
  theme.onclick = () => {
    const mode = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    setTheme(mode);
    try { localStorage.setItem("wa-theme", mode); } catch {}
  };
  function setMenu(open) {
    menu.classList.toggle("open", open);
    menu.inert = !open;
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  function setSearch(open, source) {
    search.classList.toggle("open", open);
    search.inert = !open;
    for (const id of ["searchToggle", "mobileSearchAction"]) {
      byId(id).setAttribute("aria-expanded", String(open));
    }
    if (open) {
      setMenu(false);
      byId("searchInput").focus();
      if (source === byId("mobileSearchAction")) search.scrollIntoView({block:"center"});
    } else if (search.contains(document.activeElement)) {
      (byId("searchToggle").offsetWidth ? byId("searchToggle") : byId("mobileSearchAction")).focus();
    }
  }
  menuToggle.onclick = () => {
    setSearch(false);
    setMenu(!menu.classList.contains("open"));
  };
  for (const id of ["searchToggle", "mobileSearchAction"]) {
    const toggle = byId(id);
    toggle.setAttribute("aria-controls","searchBar");
    toggle.setAttribute("aria-expanded","false");
    toggle.onclick = () => setSearch(search.inert, toggle);
  }
  byId("searchClose").onclick = () => setSearch(false);
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) {
      setMenu(false);
      menuToggle.focus({preventScroll:true});
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!event.target.closest("#mobileMenu,#menuToggle")) setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (!menu.inert) {
      setMenu(false);
      menuToggle.focus();
    } else if (!search.inert) setSearch(false);
  });
  byId("countrySwitch").onclick = () => location.assign("/");
  for (const id of ["bagOpen", "mobileBagAction"]) byId(id).onclick = () => location.assign("/?store=pk");
  document.querySelectorAll("a[href^='#footer-policy']").forEach(link => {
    link.addEventListener("click", () => { document.getElementById(link.hash.slice(1)).open = true; });
  });
  const editorials = [byId("explore"),byId("lookbook")];
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        if (!isIntersecting) continue;
        target.classList.add("rack-editorial-ready");
        observer.unobserve(target);
      }
    },{rootMargin:"250px"});
    editorials.forEach(section => observer.observe(section));
  } else editorials.forEach(section => section.classList.add("rack-editorial-ready"));
});
