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
