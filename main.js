// 모바일 메뉴 토글 및 계좌번호 복사 기능
document.addEventListener("DOMContentLoaded", () => {
  const toggleBtn = document.getElementById("menuToggle");
  const drawer = document.getElementById("mobileDrawer");

  if (toggleBtn && drawer) {
    toggleBtn.addEventListener("click", () => {
      const open = drawer.classList.toggle("is-open");
      toggleBtn.setAttribute("aria-expanded", open);
      toggleBtn.textContent = open ? "✕ 닫기" : "☰ 메뉴";
    });
  }

  const toast = document.getElementById("toast");
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
  }

  document.querySelectorAll("[data-copy]").forEach(btn => {
    btn.addEventListener("click", () => {
      const text = btn.dataset.copy;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          showToast("계좌번호가 복사되었습니다 (" + text + ")");
        }).catch(() => {
          showToast("계좌번호: " + text);
        });
      } else {
        showToast("계좌번호: " + text);
      }
    });
  });
});

// 계좌번호는 글씨 크기 설정(카카오톡 등)과 상관없이 상자 폭에 맞춰 한 줄로 줄인다
function fitNumbers() {
  document.querySelectorAll('.account-number, .sub-hero h1 span[style*="nowrap"]').forEach(el => {
    el.style.display = el.style.overflow = el.style.fontSize = "";
    // 줄 안에 있는 글자(제목의 계좌번호)는 넘칠 때만 손댄다
    if (getComputedStyle(el).display === "inline" && el.offsetWidth <= el.parentElement.clientWidth) return;
    el.style.display = "block";
    el.style.overflow = "hidden";
    let size = parseFloat(getComputedStyle(el).fontSize);
    for (let i = 0; i < 60 && size > 6 && el.scrollWidth > el.clientWidth; i++) {
      size *= 0.95;
      el.style.fontSize = size + "px";
    }
  });
}
document.addEventListener("DOMContentLoaded", fitNumbers);
window.addEventListener("load", fitNumbers);
window.addEventListener("resize", fitNumbers);
if (document.fonts) document.fonts.ready.then(fitNumbers);
// 앱이 글씨 크기를 늦게 적용하는 경우를 위해 한 번 더 맞춘다
[300, 1000, 2500].forEach(t => setTimeout(fitNumbers, t));
